export type DeviceStatus = 'running' | 'warning' | 'offline' | 'fault'

export type DeviceType =
  | '机械臂'
  | '数控机床'
  | '传送带'
  | '视觉检测台'
  | '装配工位'
  | '物料缓存站'

export interface DevicePosition {
  x: number
  y: number
  z: number
  rotationY?: number
}

export interface Device {
  id: string
  code: string
  name: string
  type: DeviceType
  status: DeviceStatus
  temperature: number
  load: number
  dailyOutput: number
  lastMaintenance: string
  position: DevicePosition
}

export interface StatusMeta {
  label: string
  color: string
  hex: number
}

export const statusMeta: Record<DeviceStatus, StatusMeta> = {
  running: { label: '运行中', color: '#35e487', hex: 0x35e487 },
  warning: { label: '告警', color: '#ff9f2f', hex: 0xff9f2f },
  offline: { label: '离线', color: '#77828f', hex: 0x77828f },
  fault: { label: '故障', color: '#ff4d5f', hex: 0xff4d5f },
}

export const devices: Device[] = [
  {
    id: 'robot-arm-01',
    code: 'RB-A01',
    name: '一号六轴机械臂',
    type: '机械臂',
    status: 'running',
    temperature: 46.8,
    load: 72,
    dailyOutput: 1280,
    lastMaintenance: '2026-08-12 09:30',
    position: { x: -4.4, y: 0, z: -1.8, rotationY: 0.35 },
  },
  {
    id: 'cnc-01',
    code: 'CNC-B07',
    name: '精密加工中心',
    type: '数控机床',
    status: 'warning',
    temperature: 61.2,
    load: 88,
    dailyOutput: 426,
    lastMaintenance: '2026-08-03 14:20',
    position: { x: 0, y: 0, z: -2.4, rotationY: 0 },
  },
  {
    id: 'inspection-01',
    code: 'VI-C03',
    name: 'AI 视觉检测台',
    type: '视觉检测台',
    status: 'running',
    temperature: 38.5,
    load: 54,
    dailyOutput: 1164,
    lastMaintenance: '2026-08-15 11:05',
    position: { x: 4.1, y: 0, z: -2.1, rotationY: -0.15 },
  },
  {
    id: 'conveyor-01',
    code: 'CV-D12',
    name: '主线传送带',
    type: '传送带',
    status: 'running',
    temperature: 35.6,
    load: 66,
    dailyOutput: 1342,
    lastMaintenance: '2026-08-10 16:40',
    position: { x: -2.4, y: 0, z: 2.3, rotationY: 0 },
  },
  {
    id: 'assembly-01',
    code: 'AS-E05',
    name: '柔性装配工位',
    type: '装配工位',
    status: 'fault',
    temperature: 73.4,
    load: 0,
    dailyOutput: 608,
    lastMaintenance: '2026-07-28 08:15',
    position: { x: 2.3, y: 0, z: 2.2, rotationY: 0 },
  },
  {
    id: 'buffer-01',
    code: 'BF-F02',
    name: '物料缓存站',
    type: '物料缓存站',
    status: 'offline',
    temperature: 26.1,
    load: 0,
    dailyOutput: 0,
    lastMaintenance: '2026-08-01 10:00',
    position: { x: 5.2, y: 0, z: 2.5, rotationY: 0 },
  },
]
