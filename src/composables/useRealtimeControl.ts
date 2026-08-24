import { computed, onMounted, onUnmounted, readonly, shallowRef } from 'vue'
import type { Alarm } from '@/data/alarms'
import {
  acknowledgeAlarm as acknowledgeAlarmRequest,
  apiBaseUrl,
  assignAlarm as assignAlarmRequest,
  closeAlarm as closeAlarmRequest,
  getAlarms,
  getDevices,
  getTelemetry,
  type DeviceSnapshot,
} from '@/services/api'
import { appendTrendPoint, TREND_LIMIT } from '@/services/realtime'
import type { ConnectionState, RuntimeDevice, Telemetry } from '@/types/realtime'

const OFFLINE_ERROR_THRESHOLD = 3

function createRuntimeDevice(device: DeviceSnapshot, telemetryHistory: readonly Telemetry[]): RuntimeDevice {
  const latest = telemetryHistory.at(-1)
  return {
    ...device,
    temperature: latest?.temperature ?? device.temperature,
    pressure: latest?.pressure ?? device.pressure,
    voltage: latest?.voltage ?? device.voltage,
    load: latest?.load ?? device.load,
    trend: telemetryHistory.slice(-TREND_LIMIT).map((telemetry) => ({
      timestamp: Date.parse(telemetry.timestamp),
      temperature: telemetry.temperature,
      pressure: telemetry.pressure,
    })),
  }
}

function sortAlarms(alarms: readonly Alarm[]) {
  return [...alarms].sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt))
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : '发生未知错误'
}

export function useRealtimeControl() {
  const devices = shallowRef<RuntimeDevice[]>([])
  const alarms = shallowRef<Alarm[]>([])
  const connectionState = shallowRef<ConnectionState>('connecting')
  const loading = shallowRef(true)
  const errorMessageState = shallowRef('')
  const lastUpdatedAt = shallowRef<Date | null>(null)
  const pendingActionIds = shallowRef<string[]>([])
  let eventSource: EventSource | null = null
  let errorCount = 0
  let disposed = false

  const onlineCount = computed(() => devices.value.filter((device) => device.online).length)
  const unresolvedAlarmCount = computed(() => alarms.value.filter((alarm) => alarm.status !== 'closed').length)
  const latestUnresolvedAlarm = computed(() => alarms.value.find((alarm) => alarm.status !== 'closed') ?? null)

  function updateLastUpdated(timestamp?: string) {
    const parsedTimestamp = timestamp ? new Date(timestamp) : new Date()
    lastUpdatedAt.value = Number.isNaN(parsedTimestamp.getTime()) ? new Date() : parsedTimestamp
  }

  function upsertTelemetry(telemetry: Telemetry) {
    devices.value = devices.value.map((device) => device.id === telemetry.deviceId
      ? {
          ...device,
          temperature: telemetry.temperature,
          pressure: telemetry.pressure,
          voltage: telemetry.voltage,
          load: telemetry.load,
          trend: appendTrendPoint(device.trend, telemetry),
        }
      : device)
    updateLastUpdated(telemetry.timestamp)
  }

  function upsertAlarm(alarm: Alarm) {
    const existingIndex = alarms.value.findIndex((item) => item.id === alarm.id)
    const nextAlarms = existingIndex === -1
      ? [...alarms.value, alarm]
      : alarms.value.map((item) => item.id === alarm.id ? alarm : item)
    alarms.value = sortAlarms(nextAlarms)

    if (alarm.status === 'pending') {
      devices.value = devices.value.map((device) => {
        if (device.id !== alarm.deviceId || device.status === 'fault' || device.status === 'offline') return device
        return { ...device, status: 'warning' }
      })
    }
    updateLastUpdated(alarm.occurredAt)
  }

  function closeEventSource() {
    eventSource?.close()
    eventSource = null
  }

  function connectEvents() {
    closeEventSource()
    connectionState.value = 'connecting'
    errorCount = 0

    const source = new EventSource(`${apiBaseUrl}/api/events`)
    eventSource = source
    source.onopen = () => {
      if (eventSource !== source || disposed) return
      errorCount = 0
      connectionState.value = 'connected'
      errorMessageState.value = ''
      updateLastUpdated()
    }
    source.onerror = () => {
      if (eventSource !== source || disposed) return
      errorCount += 1
      connectionState.value = errorCount >= OFFLINE_ERROR_THRESHOLD ? 'offline' : 'reconnecting'
      errorMessageState.value = '实时连接已中断，浏览器正在尝试重新连接后端。'
    }
    source.addEventListener('telemetry', (event) => {
      if (!(event instanceof MessageEvent)) return
      try {
        upsertTelemetry(JSON.parse(event.data) as Telemetry)
      } catch (error) {
        errorMessageState.value = `遥测事件解析失败：${errorMessage(error)}`
      }
    })
    source.addEventListener('alarm', (event) => {
      if (!(event instanceof MessageEvent)) return
      try {
        upsertAlarm(JSON.parse(event.data) as Alarm)
      } catch (error) {
        errorMessageState.value = `报警事件解析失败：${errorMessage(error)}`
      }
    })
  }

  async function loadInitialData() {
    loading.value = true
    errorMessageState.value = ''
    try {
      const [deviceList, alarmList] = await Promise.all([getDevices(), getAlarms()])
      const histories = await Promise.all(deviceList.map((device) => getTelemetry(device.id, TREND_LIMIT)))
      if (disposed) return
      devices.value = deviceList.map((device, index) => createRuntimeDevice(device, histories[index] ?? []))
      alarms.value = sortAlarms(alarmList)
      updateLastUpdated()
    } catch (error) {
      if (disposed) return
      connectionState.value = 'offline'
      errorMessageState.value = errorMessage(error)
      throw error
    } finally {
      if (!disposed) loading.value = false
    }
  }

  async function start() {
    connectionState.value = 'connecting'
    try {
      await loadInitialData()
      if (!disposed) connectEvents()
    } catch {
      closeEventSource()
    }
  }

  async function retry() {
    closeEventSource()
    await start()
  }

  async function runAlarmAction(alarmId: string, action: () => Promise<Alarm>) {
    if (pendingActionIds.value.includes(alarmId)) return
    pendingActionIds.value = [...pendingActionIds.value, alarmId]
    errorMessageState.value = ''
    try {
      upsertAlarm(await action())
    } catch (error) {
      errorMessageState.value = errorMessage(error)
      throw error
    } finally {
      pendingActionIds.value = pendingActionIds.value.filter((id) => id !== alarmId)
    }
  }

  function acknowledgeAlarm(alarmId: string) {
    return runAlarmAction(alarmId, () => acknowledgeAlarmRequest(alarmId))
  }

  function closeAlarm(alarmId: string) {
    return runAlarmAction(alarmId, () => closeAlarmRequest(alarmId))
  }

  function assignAlarm(alarmId: string) {
    const alarm = alarms.value.find((item) => item.id === alarmId)
    const assignee = alarm?.assignee === '张工' ? '李工' : '张工'
    return runAlarmAction(alarmId, () => assignAlarmRequest(alarmId, assignee))
  }

  onMounted(start)
  onUnmounted(() => {
    disposed = true
    closeEventSource()
  })

  return {
    devices: readonly(devices),
    alarms: readonly(alarms),
    onlineCount,
    unresolvedAlarmCount,
    latestUnresolvedAlarm,
    connectionState: readonly(connectionState),
    loading: readonly(loading),
    errorMessage: readonly(errorMessageState),
    lastUpdatedAt: readonly(lastUpdatedAt),
    pendingActionIds: readonly(pendingActionIds),
    acknowledgeAlarm,
    closeAlarm,
    assignAlarm,
    retry,
  }
}
