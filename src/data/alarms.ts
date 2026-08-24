export type AlarmLevel = 'critical' | 'warning' | 'info'

export type AlarmStatus = 'pending' | 'acknowledged' | 'closed'

export interface Alarm {
  id: string
  level: AlarmLevel
  deviceId: string
  title: string
  description: string
  occurredAt: string
  status: AlarmStatus
  assignee?: string | null
}

export const alarmLevelMeta: Record<AlarmLevel, { label: string; color: string }> = {
  critical: { label: '严重', color: '#ff4d5f' },
  warning: { label: '警告', color: '#ff9f2f' },
  info: { label: '提示', color: '#43c7ff' },
}

export const alarmStatusMeta: Record<AlarmStatus, { label: string }> = {
  pending: { label: '待处理' },
  acknowledged: { label: '已确认' },
  closed: { label: '已关闭' },
}

export const initialAlarms: Alarm[] = [
  {
    id: 'alarm-cnc-temperature',
    level: 'warning',
    deviceId: 'cnc-01',
    title: 'CNC 主轴超温预警',
    description: '主轴温度持续高于 60°C，建议检查冷却液循环。',
    occurredAt: '2026-08-18T00:12:36+08:00',
    status: 'pending',
    assignee: '张工',
  },
  {
    id: 'alarm-assembly-fault',
    level: 'critical',
    deviceId: 'assembly-01',
    title: '装配工位执行器故障',
    description: '扭矩执行器反馈中断，工位已停止生产。',
    occurredAt: '2026-08-17T23:48:09+08:00',
    status: 'pending',
  },
  {
    id: 'alarm-cnc-pressure',
    level: 'warning',
    deviceId: 'cnc-01',
    title: '液压压力波动',
    description: '最近 10 分钟压力波动超过建议范围。',
    occurredAt: '2026-08-17T23:35:22+08:00',
    status: 'acknowledged',
    assignee: '李工',
  },
  {
    id: 'alarm-buffer-offline',
    level: 'info',
    deviceId: 'buffer-01',
    title: '缓存站离线',
    description: '设备处于计划停机窗口，实时数据暂停。',
    occurredAt: '2026-08-17T22:10:00+08:00',
    status: 'acknowledged',
    assignee: '张工',
  },
  {
    id: 'alarm-inspection-camera',
    level: 'info',
    deviceId: 'inspection-01',
    title: '视觉相机标定完成',
    description: '相机标定参数已更新，检测任务恢复正常。',
    occurredAt: '2026-08-17T20:26:41+08:00',
    status: 'closed',
    assignee: '李工',
  },
  {
    id: 'alarm-conveyor-load',
    level: 'warning',
    deviceId: 'conveyor-01',
    title: '传送带负载偏高',
    description: '短时负载达到 82%，已自动降低输送速度。',
    occurredAt: '2026-08-17T18:42:15+08:00',
    status: 'closed',
    assignee: '张工',
  },
]
