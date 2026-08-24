<script setup lang="ts">
import { computed, onMounted, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import AlarmCenter from '@/components/AlarmCenter.vue'
import DevicePanel from '@/components/DevicePanel.vue'
import TelemetryPanel from '@/components/TelemetryPanel.vue'
import WorkstationScene from '@/components/WorkstationScene.vue'
import { useRealtimeControl } from '@/composables/useRealtimeControl'
import type { RuntimeDevice } from '@/types/realtime'

interface WorkstationSceneExpose {
  resetView: () => void
  focusDevice: (deviceId: string) => void
}

type SidePanel = 'details' | 'telemetry' | 'alarms'

const {
  devices,
  alarms,
  onlineCount,
  unresolvedAlarmCount,
  latestUnresolvedAlarm,
  connectionState,
  loading,
  errorMessage,
  lastUpdatedAt,
  pendingActionIds,
  acknowledgeAlarm,
  closeAlarm,
  assignAlarm,
  retry,
} = useRealtimeControl()

const selectedDeviceId = shallowRef<string | null>(null)
const activePanel = shallowRef<SidePanel>('details')
const currentTime = shallowRef(new Date())
const sceneRef = useTemplateRef<WorkstationSceneExpose>('sceneRef')
let clockTimer: number | null = null
let selectionInitialized = false

const selectedDevice = computed<RuntimeDevice | null>(
  () => devices.value.find((device) => device.id === selectedDeviceId.value) ?? null,
)
const formattedTime = computed(() =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
    .format(currentTime.value)
    .split('/')
    .join('-'),
)
const connectionLabel = computed(() => ({
  connecting: 'CONNECTING',
  connected: 'LIVE',
  reconnecting: 'RECONNECTING',
  offline: 'OFFLINE',
})[connectionState.value])
const connectionDetail = computed(() => {
  if (loading.value) return '正在加载设备、报警与遥测历史…'
  if (errorMessage.value) return errorMessage.value
  if (connectionState.value === 'reconnecting') return '实时连接中断，浏览器正在自动重连。'
  if (connectionState.value === 'offline') return '后端当前不可用，请检查服务后重新连接。'
  return ''
})
const lastUpdatedLabel = computed(() => lastUpdatedAt.value
  ? new Intl.DateTimeFormat('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(lastUpdatedAt.value)
  : '--:--:--')

function handleSelectDevice(deviceId: string | null) {
  selectedDeviceId.value = deviceId
}

function handleResetView() {
  sceneRef.value?.resetView()
}

function handleFocusAlarm(deviceId: string) {
  selectedDeviceId.value = deviceId
  sceneRef.value?.focusDevice(deviceId)
}

function toggleAlarmCenter() {
  activePanel.value = activePanel.value === 'alarms' ? 'details' : 'alarms'
}

async function handleAlarmAction(action: (alarmId: string) => Promise<void>, alarmId: string) {
  try {
    await action(alarmId)
  } catch {
    // The composable exposes the backend error through errorMessage.
  }
}

async function handleRetry() {
  try {
    await retry()
  } catch {
    // The composable exposes the backend error through errorMessage.
  }
}

watch(devices, (deviceList) => {
  if (selectionInitialized || deviceList.length === 0) return
  selectedDeviceId.value = deviceList[0]?.id ?? null
  selectionInitialized = true
})

onMounted(() => {
  clockTimer = window.setInterval(() => {
    currentTime.value = new Date()
  }, 1000)
})

onUnmounted(() => {
  if (clockTimer !== null) window.clearInterval(clockTimer)
})
</script>

<template>
  <main class="monitor-shell">
    <WorkstationScene
      ref="sceneRef"
      :devices="devices"
      :selected-device-id="selectedDeviceId"
      @select-device="handleSelectDevice"
    />

    <header class="topbar">
      <div class="brand-block">
        <span class="brand-mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <div>
          <p class="brand-eyebrow">LITHIUM BATTERY EQUIPMENT CONTROL</p>
          <h1 class="page-title">锂电设备 · 集中管控子系统</h1>
        </div>
      </div>

      <div class="topbar-stats">
        <div class="summary-item">
          <span class="summary-dot summary-dot--online"></span>
          <span class="summary-label">在线设备</span>
          <strong class="summary-value">{{ onlineCount }}</strong>
          <small>/ {{ devices.length }}</small>
        </div>
        <div class="summary-item">
          <span class="summary-dot summary-dot--alert"></span>
          <span class="summary-label">未处理报警</span>
          <strong class="summary-value summary-value--alert">{{ unresolvedAlarmCount }}</strong>
        </div>
        <div class="live-indicator" :class="`live-indicator--${connectionState}`">
          <span></span>
          {{ connectionLabel }} · {{ lastUpdatedLabel }}
        </div>
        <button class="alarm-toggle" type="button" @click="toggleAlarmCenter">
          报警中心
          <span v-if="unresolvedAlarmCount > 0">{{ unresolvedAlarmCount }}</span>
        </button>
        <time class="system-time" :datetime="currentTime.toISOString()">{{ formattedTime }}</time>
      </div>
    </header>

    <div
      v-if="connectionDetail"
      class="connection-bar"
      :class="`connection-bar--${connectionState}`"
      role="status"
    >
      <span>{{ connectionDetail }}</span>
      <button v-if="connectionState !== 'connected'" type="button" :disabled="loading" @click="handleRetry">
        {{ loading ? '连接中…' : '重新连接' }}
      </button>
    </div>

    <aside class="side-panel" :class="`side-panel--${activePanel}`" aria-label="设备监控侧边栏">
      <nav class="panel-tabs" aria-label="监控面板切换">
        <button
          type="button"
          :class="{ 'panel-tab--active': activePanel === 'details' }"
          @click="activePanel = 'details'"
        >
          设备详情
        </button>
        <button
          type="button"
          :class="{ 'panel-tab--active': activePanel === 'telemetry' }"
          @click="activePanel = 'telemetry'"
        >
          实时遥测
        </button>
        <button
          type="button"
          :class="{ 'panel-tab--active': activePanel === 'alarms' }"
          @click="activePanel = 'alarms'"
        >
          报警中心
          <span v-if="unresolvedAlarmCount > 0">{{ unresolvedAlarmCount }}</span>
        </button>
      </nav>

      <DevicePanel
        v-if="activePanel === 'details'"
        :device="selectedDevice"
        @reset-view="handleResetView"
      />
      <div v-else-if="activePanel === 'telemetry'" class="feature-panel">
        <TelemetryPanel
          :device="selectedDevice"
          :loading="loading"
          :connection-state="connectionState"
        />
      </div>
      <div v-else class="feature-panel feature-panel--alarms">
        <AlarmCenter
          :alarms="alarms"
          :devices="devices"
          :pending-action-ids="pendingActionIds"
          @focus-alarm="handleFocusAlarm"
          @acknowledge="handleAlarmAction(acknowledgeAlarm, $event)"
          @close="handleAlarmAction(closeAlarm, $event)"
          @assign="handleAlarmAction(assignAlarm, $event)"
        />
      </div>
    </aside>

    <button
      v-if="latestUnresolvedAlarm"
      class="latest-alarm"
      type="button"
      @click="activePanel = 'alarms'"
    >
      <span class="latest-alarm__dot"></span>
      <span>
        <small>最新未处理报警</small>
        <strong>{{ latestUnresolvedAlarm.title }}</strong>
      </span>
      <b>{{ unresolvedAlarmCount }}</b>
    </button>
  </main>
</template>

<style scoped>
.monitor-shell {
  position: relative;
  width: 100%;
  height: 100%;
  min-height: 560px;
  overflow: hidden;
}

.topbar {
  position: absolute;
  z-index: 6;
  top: 0;
  right: 0;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 78px;
  padding: 14px 24px;
  border-bottom: 1px solid rgba(72, 168, 210, 0.14);
  background: linear-gradient(180deg, rgba(4, 13, 23, 0.95), rgba(4, 13, 23, 0.68) 72%, transparent);
  pointer-events: none;
}

.brand-block,
.topbar-stats,
.summary-item,
.brand-mark,
.live-indicator,
.alarm-toggle,
.latest-alarm {
  display: flex;
  align-items: center;
}

.brand-block { gap: 13px; }

.brand-mark {
  width: 34px;
  height: 34px;
  justify-content: center;
  gap: 3px;
  border: 1px solid rgba(67, 199, 255, 0.42);
  transform: rotate(45deg);
  box-shadow: 0 0 20px rgba(67, 199, 255, 0.12);
}

.brand-mark i {
  display: block;
  width: 3px;
  background: #43c7ff;
  box-shadow: 0 0 8px rgba(67, 199, 255, 0.8);
}

.brand-mark i:nth-child(1) { height: 10px; }
.brand-mark i:nth-child(2) { height: 17px; }
.brand-mark i:nth-child(3) { height: 7px; }

.brand-eyebrow,
.page-title { margin: 0; }

.brand-eyebrow {
  color: #4d91ad;
  font-size: 8px;
  letter-spacing: 0.22em;
}

.page-title {
  margin-top: 3px;
  color: #e0f3ff;
  font-size: clamp(17px, 1.55vw, 24px);
  font-weight: 550;
  letter-spacing: 0.08em;
  text-shadow: 0 0 20px rgba(83, 187, 231, 0.16);
}

.topbar-stats { gap: 8px; pointer-events: auto; }

.summary-item,
.system-time,
.live-indicator {
  min-height: 36px;
  padding: 0 11px;
  border-left: 1px solid rgba(75, 155, 190, 0.18);
  background: linear-gradient(90deg, rgba(25, 72, 94, 0.14), transparent);
}

.summary-item { gap: 7px; }

.summary-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.summary-dot--online { background: #35e487; box-shadow: 0 0 9px #35e487; }
.summary-dot--alert { background: #ff9f2f; box-shadow: 0 0 9px #ff9f2f; }

.summary-label,
.summary-item small { color: #7890a3; font-size: 10px; }

.summary-value {
  color: #cfeeff;
  font-family: "DIN Alternate", "SFMono-Regular", Consolas, monospace;
  font-size: 20px;
  font-weight: 500;
}

.summary-value--alert { color: #ffb653; }

.live-indicator {
  gap: 6px;
  color: #69e6a0;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 9px;
  letter-spacing: 0.06em;
}

.live-indicator span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #35e487;
  box-shadow: 0 0 8px #35e487;
  animation: live-pulse 1.2s ease-in-out infinite;
}

.live-indicator--connecting,
.live-indicator--reconnecting { color: #ffb653; }
.live-indicator--connecting span,
.live-indicator--reconnecting span { background: #ff9f2f; box-shadow: 0 0 8px #ff9f2f; }
.live-indicator--offline { color: #ff7a86; }
.live-indicator--offline span { background: #ff4d5f; box-shadow: 0 0 8px #ff4d5f; animation: none; }

.connection-bar {
  position: absolute;
  z-index: 7;
  top: 78px;
  right: 16px;
  left: 16px;
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 7px 12px;
  color: #ffd19b;
  border: 1px solid rgba(255, 159, 47, 0.28);
  border-radius: 0 0 5px 5px;
  background: rgba(60, 35, 15, 0.9);
  font-size: 10px;
  backdrop-filter: blur(12px);
}

.connection-bar--offline { color: #ffb6bd; border-color: rgba(255, 77, 95, 0.32); background: rgba(66, 17, 24, 0.92); }
.connection-bar button {
  min-height: 24px;
  padding: 0 9px;
  color: inherit;
  border: 1px solid currentColor;
  border-radius: 3px;
  background: rgba(0, 0, 0, 0.18);
  font-size: 9px;
  cursor: pointer;
}
.connection-bar button:disabled { opacity: 0.55; cursor: wait; }

.alarm-toggle {
  gap: 7px;
  min-height: 34px;
  padding: 0 10px;
  color: #ffd19b;
  border: 1px solid rgba(255, 159, 47, 0.34);
  border-radius: 4px;
  background: rgba(101, 55, 16, 0.25);
  font-size: 10px;
  cursor: pointer;
}

.alarm-toggle span,
.panel-tabs span {
  display: inline-grid;
  min-width: 17px;
  height: 17px;
  padding: 0 4px;
  place-items: center;
  color: #06111b;
  border-radius: 9px;
  background: #ff9f2f;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 8px;
}

.system-time {
  display: flex;
  align-items: center;
  color: #9bc7d9;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.04em;
}

.side-panel {
  position: absolute;
  z-index: 5;
  top: 92px;
  right: 16px;
  bottom: 16px;
  display: flex;
  width: min(390px, calc(100vw - 32px));
  min-height: 0;
  flex-direction: column;
  gap: 7px;
  pointer-events: none;
}

.side-panel--alarms { width: min(430px, calc(100vw - 32px)); }
.side-panel > * { pointer-events: auto; }

.panel-tabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border: 1px solid rgba(80, 185, 255, 0.16);
  border-radius: 6px;
  background: rgba(5, 16, 27, 0.88);
  backdrop-filter: blur(14px);
}

.panel-tabs button {
  display: flex;
  min-height: 34px;
  align-items: center;
  justify-content: center;
  gap: 5px;
  color: #7895a7;
  border: 0;
  border-radius: 4px;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.panel-tabs .panel-tab--active {
  color: #d2efff;
  background: linear-gradient(135deg, rgba(37, 129, 170, 0.38), rgba(21, 74, 99, 0.2));
  box-shadow: inset 0 0 0 1px rgba(67, 199, 255, 0.16);
}

.side-panel > :deep(.device-panel) {
  width: 100%;
  max-height: none;
  min-height: 0;
  flex: 1;
}

.feature-panel {
  min-height: 0;
  flex: 1;
  padding: 18px;
  overflow: auto;
  border: 1px solid var(--panel-border);
  border-radius: 10px;
  background: linear-gradient(145deg, rgba(12, 30, 47, 0.96), rgba(5, 15, 26, 0.92));
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.42), inset 0 1px rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(18px);
  scrollbar-width: thin;
  scrollbar-color: rgba(67, 199, 255, 0.36) transparent;
}

.feature-panel--alarms {
  display: flex;
  overflow: hidden;
}

.feature-panel--alarms > :deep(*) { flex: 1; }

.latest-alarm {
  position: absolute;
  z-index: 4;
  right: 462px;
  bottom: 18px;
  gap: 9px;
  max-width: 290px;
  padding: 9px 11px;
  color: #b8d3e0;
  border: 1px solid rgba(255, 159, 47, 0.2);
  border-radius: 5px;
  background: rgba(11, 25, 36, 0.82);
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.28);
  cursor: pointer;
  backdrop-filter: blur(12px);
}

.latest-alarm__dot {
  flex: 0 0 7px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ff9f2f;
  box-shadow: 0 0 9px #ff9f2f;
}

.latest-alarm > span:nth-child(2) { min-width: 0; text-align: left; }
.latest-alarm small { display: block; color: #708a9c; font-size: 8px; }
.latest-alarm strong {
  display: block;
  margin-top: 3px;
  overflow: hidden;
  font-size: 10px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.latest-alarm b { color: #ffb653; font-family: "SFMono-Regular", Consolas, monospace; }

@keyframes live-pulse {
  50% { opacity: 0.4; transform: scale(0.72); }
}

@media (max-width: 1100px) {
  .system-time { display: none; }
  .summary-label,
  .summary-item small { display: none; }
}

@media (max-width: 820px) {
  .topbar { align-items: flex-start; padding: 12px 14px; }
  .brand-mark,
  .summary-item,
  .live-indicator { display: none; }
  .side-panel,
  .side-panel--alarms {
    top: auto;
    right: 10px;
    bottom: 10px;
    left: 10px;
    width: auto;
    max-height: 58vh;
  }
  .latest-alarm { right: 12px; bottom: calc(58vh + 22px); }
}

@media (max-width: 520px) {
  .monitor-shell { min-height: 640px; }
  .brand-eyebrow { display: none; }
  .page-title { max-width: 185px; font-size: 14px; }
  .topbar-stats { gap: 4px; }
  .alarm-toggle { padding: 0 8px; }
  .side-panel,
  .side-panel--alarms { max-height: 64vh; }
  .feature-panel { padding: 13px; }
  .latest-alarm { display: none; }
}
</style>
