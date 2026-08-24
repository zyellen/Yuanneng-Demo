import type { Telemetry, TrendPoint } from '@/types/realtime'

export const TREND_LIMIT = 30

export function appendTrendPoint(points: readonly TrendPoint[], telemetry: Telemetry): TrendPoint[] {
  const point = {
    timestamp: Date.parse(telemetry.timestamp),
    temperature: telemetry.temperature,
    pressure: telemetry.pressure,
  }
  return [...points, point].slice(-TREND_LIMIT)
}
