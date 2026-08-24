<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
  alarmLevelMeta,
  alarmStatusMeta,
  type Alarm,
  type AlarmLevel,
  type AlarmStatus,
} from '@/data/alarms'
import type { Device } from '@/data/devices'

type AlarmFilter = 'all' | AlarmStatus

interface Props {
  alarms: readonly Alarm[]
  devices: readonly Device[]
  pendingActionIds: readonly string[]
}

interface Emits {
  focusAlarm: [deviceId: string]
  acknowledge: [alarmId: string]
  close: [alarmId: string]
  assign: [alarmId: string]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const activeFilter = shallowRef<AlarmFilter>('all')
const selectedAlarmId = shallowRef<string | null>(null)

const filters: { value: AlarmFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'pending', label: '待处理' },
  { value: 'acknowledged', label: '已确认' },
  { value: 'closed', label: '已关闭' },
]

const filteredAlarms = computed(() =>
  activeFilter.value === 'all'
    ? props.alarms
    : props.alarms.filter((alarm) => alarm.status === activeFilter.value),
)

const unresolvedCount = computed(
  () => props.alarms.filter((alarm) => alarm.status !== 'closed').length,
)

const levelCounts = computed(() => countBy(props.alarms, (alarm) => alarm.level))
const statusCounts = computed(() => countBy(props.alarms, (alarm) => alarm.status))
const deviceTypeCounts = computed(() => {
  const deviceTypeById = new Map(props.devices.map((device) => [device.id, device.type]))
  return [...countBy(props.alarms, (alarm) => deviceTypeById.get(alarm.deviceId) ?? '未知设备').entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
})

function countBy<T>(items: readonly T[], getKey: (item: T) => string) {
  const counts = new Map<string, number>()
  for (const item of items) {
    const key = getKey(item)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return counts
}

function getDevice(deviceId: string) {
  return props.devices.find((device) => device.id === deviceId) ?? null
}

function filterCount(filter: AlarmFilter) {
  return filter === 'all' ? props.alarms.length : statusCounts.value.get(filter) ?? 0
}

function handleFocus(alarm: Alarm) {
  selectedAlarmId.value = alarm.id
  emit('focusAlarm', alarm.deviceId)
}

function formatOccurredAt(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

function stopAndEmit(event: MouseEvent, action: 'acknowledge' | 'close' | 'assign', alarmId: string) {
  event.stopPropagation()
  if (action === 'acknowledge') emit('acknowledge', alarmId)
  if (action === 'close') emit('close', alarmId)
  if (action === 'assign') emit('assign', alarmId)
}

function isPending(alarmId: string) {
  return props.pendingActionIds.includes(alarmId)
}
</script>

<template>
  <section class="alarm-center" aria-label="报警中心">
    <div class="panel-heading">
      <div>
        <p class="panel-kicker">ALARM OPERATION CENTER</p>
        <h2 class="panel-title">报警中心</h2>
      </div>
      <span class="unresolved-total">未处理 <strong>{{ unresolvedCount }}</strong></span>
    </div>

    <div class="summary-grid">
      <article class="summary-card summary-card--main">
        <span>未处理</span>
        <strong>{{ unresolvedCount }}</strong>
      </article>
      <article v-for="level in (['critical', 'warning', 'info'] as AlarmLevel[])" :key="level" class="summary-card">
        <span>{{ alarmLevelMeta[level].label }}</span>
        <strong :style="{ color: alarmLevelMeta[level].color }">{{ levelCounts.get(level) ?? 0 }}</strong>
      </article>
    </div>

    <div class="aggregate-row">
      <div class="aggregate-block">
        <p>按状态</p>
        <span v-for="status in (['pending', 'acknowledged', 'closed'] as AlarmStatus[])" :key="status">
          {{ alarmStatusMeta[status].label }} {{ statusCounts.get(status) ?? 0 }}
        </span>
      </div>
      <div class="aggregate-block">
        <p>设备类型 TOP</p>
        <span v-for="item in deviceTypeCounts" :key="item[0]">{{ item[0] }} {{ item[1] }}</span>
      </div>
    </div>

    <div class="filter-tabs" role="tablist" aria-label="报警状态过滤">
      <button
        v-for="filter in filters"
        :key="filter.value"
        class="filter-button"
        :class="{ 'filter-button--active': activeFilter === filter.value }"
        type="button"
        @click="activeFilter = filter.value"
      >
        {{ filter.label }}
        <span>{{ filterCount(filter.value) }}</span>
      </button>
    </div>

    <div class="alarm-list">
      <article
        v-for="alarm in filteredAlarms"
        :key="alarm.id"
        class="alarm-item"
        :class="{ 'alarm-item--selected': selectedAlarmId === alarm.id }"
        :style="{ '--level-color': alarmLevelMeta[alarm.level].color }"
        tabindex="0"
        role="button"
        @click="handleFocus(alarm)"
        @keydown.enter="handleFocus(alarm)"
        @keydown.space.prevent="handleFocus(alarm)"
      >
        <div class="alarm-item__top">
          <span class="level-badge">{{ alarmLevelMeta[alarm.level].label }}</span>
          <span class="status-badge">{{ alarmStatusMeta[alarm.status].label }}</span>
          <time :datetime="alarm.occurredAt">{{ formatOccurredAt(alarm.occurredAt) }}</time>
        </div>
        <h3>{{ alarm.title }}</h3>
        <p class="device-label">
          {{ getDevice(alarm.deviceId)?.name ?? alarm.deviceId }}
          <span>· {{ getDevice(alarm.deviceId)?.type ?? '未知设备' }}</span>
        </p>
        <p class="description">{{ alarm.description }}</p>
        <div class="alarm-actions">
          <span class="assignee">{{ alarm.assignee ? `责任人：${alarm.assignee}` : '未指派' }}</span>
          <button
            v-if="alarm.status !== 'closed'"
            type="button"
            :disabled="isPending(alarm.id)"
            @click="stopAndEmit($event, 'assign', alarm.id)"
          >
            {{ isPending(alarm.id) ? '处理中…' : '指派' }}
          </button>
          <button
            v-if="alarm.status === 'pending'"
            class="action-primary"
            type="button"
            :disabled="isPending(alarm.id)"
            @click="stopAndEmit($event, 'acknowledge', alarm.id)"
          >
            {{ isPending(alarm.id) ? '处理中…' : '确认' }}
          </button>
          <button
            v-if="alarm.status === 'acknowledged'"
            class="action-primary"
            type="button"
            :disabled="isPending(alarm.id)"
            @click="stopAndEmit($event, 'close', alarm.id)"
          >
            {{ isPending(alarm.id) ? '处理中…' : '关闭' }}
          </button>
        </div>
      </article>

      <div v-if="filteredAlarms.length === 0" class="empty-list">当前筛选条件下没有报警。</div>
    </div>

    <p class="mock-note">报警操作提交至后端并持久化，状态通过 REST 与 SSE 保持同步。</p>
  </section>
</template>

<style scoped>
.alarm-center {
  display: flex;
  min-height: 0;
  flex-direction: column;
  gap: 14px;
  color: #d9e8f4;
}

.panel-heading,
.unresolved-total,
.filter-tabs,
.alarm-item__top,
.alarm-actions,
.aggregate-row {
  display: flex;
  align-items: center;
}

.panel-heading {
  justify-content: space-between;
  gap: 12px;
}

.panel-kicker,
.panel-title,
.aggregate-block p,
.alarm-item h3,
.device-label,
.description,
.mock-note {
  margin: 0;
}

.panel-kicker {
  color: #4ea7cd;
  font-size: 9px;
  letter-spacing: 0.2em;
}

.panel-title {
  margin-top: 4px;
  font-size: 19px;
}

.unresolved-total {
  gap: 7px;
  color: #829daf;
  font-size: 10px;
}

.unresolved-total strong {
  color: #ffb653;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 22px;
}

.summary-grid {
  display: grid;
  grid-template-columns: 1.25fr repeat(3, 1fr);
  gap: 7px;
}

.summary-card {
  padding: 10px;
  border: 1px solid rgba(96, 172, 205, 0.1);
  border-radius: 5px;
  background: rgba(2, 12, 21, 0.48);
}

.summary-card span {
  color: #708ba0;
  font-size: 9px;
}

.summary-card strong {
  display: block;
  margin-top: 5px;
  color: #dcefff;
  font-family: "DIN Alternate", "SFMono-Regular", Consolas, monospace;
  font-size: 21px;
}

.summary-card--main {
  border-color: rgba(255, 159, 47, 0.2);
  background: rgba(91, 49, 11, 0.18);
}

.summary-card--main strong { color: #ffb653; }

.aggregate-row {
  align-items: stretch;
  gap: 7px;
}

.aggregate-block {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 5px 8px;
  padding: 9px 10px;
  border: 1px solid rgba(96, 172, 205, 0.08);
  background: rgba(5, 18, 29, 0.48);
}

.aggregate-block p {
  width: 100%;
  color: #66869a;
  font-size: 8px;
  letter-spacing: 0.1em;
}

.aggregate-block span {
  color: #99b3c3;
  font-size: 9px;
}

.filter-tabs {
  gap: 5px;
  padding: 4px;
  border: 1px solid rgba(70, 157, 195, 0.13);
  border-radius: 5px;
  background: rgba(2, 11, 19, 0.42);
}

.filter-button {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 30px;
  color: #7894a6;
  border: 0;
  border-radius: 3px;
  background: transparent;
  font-size: 10px;
  cursor: pointer;
}

.filter-button span {
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 8px;
  opacity: 0.7;
}

.filter-button--active {
  color: #ccecff;
  background: rgba(36, 118, 153, 0.3);
}

.alarm-list {
  display: grid;
  min-height: 0;
  gap: 8px;
  overflow: auto;
  padding-right: 3px;
  scrollbar-width: thin;
  scrollbar-color: rgba(67, 199, 255, 0.36) transparent;
}

.alarm-item {
  position: relative;
  padding: 11px 12px;
  border: 1px solid rgba(91, 176, 213, 0.11);
  border-left: 2px solid var(--level-color);
  border-radius: 4px;
  background: rgba(3, 14, 24, 0.66);
  cursor: pointer;
  transition: border-color 150ms ease, background 150ms ease, transform 150ms ease;
}

.alarm-item:hover,
.alarm-item--selected {
  border-color: color-mix(in srgb, var(--level-color) 48%, transparent);
  background: color-mix(in srgb, var(--level-color) 7%, rgba(3, 14, 24, 0.78));
  transform: translateX(-2px);
}

.alarm-item__top { gap: 6px; }
.alarm-item__top time {
  margin-left: auto;
  color: #617e91;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 8px;
}

.level-badge,
.status-badge {
  padding: 3px 5px;
  border-radius: 3px;
  font-size: 8px;
}

.level-badge {
  color: var(--level-color);
  background: color-mix(in srgb, var(--level-color) 11%, transparent);
}

.status-badge {
  color: #8da8b9;
  background: rgba(106, 139, 157, 0.11);
}

.alarm-item h3 {
  margin-top: 9px;
  color: #d8ebf7;
  font-size: 12px;
  font-weight: 600;
}

.device-label {
  margin-top: 5px;
  color: #8eb9ce;
  font-size: 9px;
}

.device-label span { color: #607f92; }

.description {
  margin-top: 6px;
  color: #7893a5;
  font-size: 10px;
  line-height: 1.55;
}

.alarm-actions {
  justify-content: flex-end;
  gap: 6px;
  margin-top: 10px;
}

.assignee {
  margin-right: auto;
  color: #69889b;
  font-size: 9px;
}

.alarm-actions button {
  min-height: 27px;
  padding: 0 8px;
  color: #91b9cd;
  border: 1px solid rgba(80, 185, 255, 0.2);
  border-radius: 3px;
  background: rgba(23, 77, 105, 0.2);
  font-size: 9px;
  cursor: pointer;
}

.alarm-actions button:disabled {
  opacity: 0.48;
  cursor: wait;
}

.alarm-actions .action-primary {
  color: #d9f4ff;
  border-color: rgba(67, 199, 255, 0.38);
  background: rgba(31, 126, 166, 0.32);
}

.empty-list {
  padding: 28px 12px;
  color: #688799;
  text-align: center;
  font-size: 11px;
  border: 1px dashed rgba(82, 171, 211, 0.15);
}

.mock-note {
  color: #506f81;
  font-size: 8px;
  text-align: center;
}

@media (max-width: 480px) {
  .summary-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .aggregate-row { flex-direction: column; }
}
</style>
