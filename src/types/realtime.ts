import type { Device } from '@/data/devices'

export interface Telemetry {
  deviceId: string
  timestamp: string
  temperature: number
  pressure: number
  voltage: number
  load: number
}

export interface TrendPoint {
  timestamp: number
  temperature: number
  pressure: number
}

export interface RuntimeDevice extends Device {
  pressure: number
  voltage: number
  online: boolean
  trend: readonly TrendPoint[]
}

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline'
