import type { Alarm, AlarmStatus } from '@/data/alarms'
import type { Device } from '@/data/devices'
import type { Telemetry } from '@/types/realtime'

export interface DeviceSnapshot extends Device {
  pressure: number
  voltage: number
  online: boolean
}

export interface ApiError {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
}

export class ApiClientError extends Error {
  readonly status: number
  readonly details: ApiError | null

  constructor(message: string, status: number, details: ApiError | null = null) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.details = details
  }
}

export const apiBaseUrl = (import.meta.env?.VITE_API_BASE_URL || 'http://127.0.0.1:8080').replace(/\/$/, '')

function isApiError(value: unknown): value is ApiError {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.status === 'number'
    && typeof candidate.error === 'string'
    && typeof candidate.message === 'string'
    && typeof candidate.path === 'string'
    && typeof candidate.timestamp === 'string'
}

async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null

  try {
    return JSON.parse(text) as unknown
  } catch {
    return text
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers)
  if (init?.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}${path}`, { ...init, headers })
  } catch (error) {
    const message = error instanceof Error ? error.message : '网络请求失败'
    throw new ApiClientError(`无法连接后端：${message}`, 0)
  }

  const body = await parseResponseBody(response)
  if (!response.ok) {
    const details = isApiError(body) ? body : null
    throw new ApiClientError(details?.message ?? `请求失败（HTTP ${response.status}）`, response.status, details)
  }

  return body as T
}

export function getDevices() {
  return request<DeviceSnapshot[]>('/api/devices')
}

export function getTelemetry(deviceId: string, limit = 30) {
  return request<Telemetry[]>(`/api/devices/${encodeURIComponent(deviceId)}/telemetry?limit=${limit}`)
}

export function getAlarms(status?: AlarmStatus) {
  const query = status ? `?status=${encodeURIComponent(status)}` : ''
  return request<Alarm[]>(`/api/alarms${query}`)
}

export function acknowledgeAlarm(alarmId: string) {
  return request<Alarm>(`/api/alarms/${encodeURIComponent(alarmId)}/acknowledge`, { method: 'POST' })
}

export function closeAlarm(alarmId: string) {
  return request<Alarm>(`/api/alarms/${encodeURIComponent(alarmId)}/close`, { method: 'POST' })
}

export function assignAlarm(alarmId: string, assignee: string) {
  return request<Alarm>(`/api/alarms/${encodeURIComponent(alarmId)}/assign`, {
    method: 'POST',
    body: JSON.stringify({ assignee }),
  })
}
