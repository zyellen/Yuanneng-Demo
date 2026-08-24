import assert from 'node:assert/strict'
import test from 'node:test'
import { ApiClientError, acknowledgeAlarm, assignAlarm, request } from './api.ts'

const originalFetch = globalThis.fetch

test.afterEach(() => {
  globalThis.fetch = originalFetch
})

test('request parses backend ApiError for non-2xx responses', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({
    timestamp: '2026-08-24T10:00:00+08:00',
    status: 400,
    error: 'Bad Request',
    message: '只有待处理报警可以确认',
    path: '/api/alarms/alarm-1/acknowledge',
  }), { status: 400, headers: { 'Content-Type': 'application/json' } })

  await assert.rejects(
    () => request('/api/alarms/alarm-1/acknowledge', { method: 'POST' }),
    (error: unknown) => error instanceof ApiClientError
      && error.status === 400
      && error.message === '只有待处理报警可以确认'
      && error.details?.path === '/api/alarms/alarm-1/acknowledge',
  )
})

test('alarm actions send POST requests and assignment JSON', async () => {
  const calls: { url: string; init?: RequestInit }[] = []
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init })
    return new Response(JSON.stringify({
      id: 'alarm-1',
      level: 'warning',
      deviceId: 'cnc-01',
      title: '设备参数波动',
      description: '模拟报警',
      occurredAt: '2026-08-24T10:00:00+08:00',
      status: 'acknowledged',
      assignee: '张工',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }

  await acknowledgeAlarm('alarm-1')
  await assignAlarm('alarm-1', '张工')

  assert.equal(calls[0]?.url, 'http://127.0.0.1:8080/api/alarms/alarm-1/acknowledge')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.equal(calls[1]?.url, 'http://127.0.0.1:8080/api/alarms/alarm-1/assign')
  assert.equal(calls[1]?.init?.method, 'POST')
  assert.equal(calls[1]?.init?.body, JSON.stringify({ assignee: '张工' }))
})
