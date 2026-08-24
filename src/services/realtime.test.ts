import assert from 'node:assert/strict'
import test from 'node:test'
import { appendTrendPoint, TREND_LIMIT } from './realtime.ts'

test('appendTrendPoint upserts telemetry into a fixed 30-point window', () => {
  let trend = Array.from({ length: TREND_LIMIT }, (_, index) => ({
    timestamp: index,
    temperature: 40 + index,
    pressure: 0.5,
  }))

  trend = appendTrendPoint(trend, {
    deviceId: 'cnc-01',
    timestamp: '2026-08-24T10:00:00+08:00',
    temperature: 61.4,
    pressure: 0.76,
    voltage: 376.8,
    load: 87,
  })

  assert.equal(trend.length, TREND_LIMIT)
  assert.equal(trend[0]?.timestamp, 1)
  assert.deepEqual(trend.at(-1), {
    timestamp: Date.parse('2026-08-24T10:00:00+08:00'),
    temperature: 61.4,
    pressure: 0.76,
  })
})
