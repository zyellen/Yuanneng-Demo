<script setup lang="ts">
import { computed } from 'vue'
import type { ConnectionState, RuntimeDevice, TrendPoint } from '@/types/realtime'

interface Props {
  device: RuntimeDevice | null
  loading: boolean
  connectionState: ConnectionState
}

interface ChartSeries {
  key: 'temperature' | 'pressure'
  label: string
  unit: string
  color: string
}

const props = defineProps<Props>()

const chartWidth = 300
const chartHeight = 132
const chartPadding = 12
const series: ChartSeries[] = [
  { key: 'temperature', label: '温度', unit: '°C', color: '#ff9f2f' },
  { key: 'pressure', label: '压力', unit: 'MPa', color: '#43c7ff' },
]

const timeRangeLabel = computed(() => {
  const trend = props.device?.trend ?? []
  const firstTimestamp = trend[0]?.timestamp
  const lastTimestamp = trend.at(-1)?.timestamp
  const seconds = firstTimestamp !== undefined && lastTimestamp !== undefined
    ? Math.max(0, Math.round((lastTimestamp - firstTimestamp) / 1000))
    : 0
  return `最近 ${seconds} 秒 · ${trend.length} 点`
})

const connectionLabel = computed(() => ({
  connecting: 'CONNECTING',
  connected: 'LIVE',
  reconnecting: 'RECONNECTING',
  offline: 'OFFLINE',
})[props.connectionState])

function createPolyline(points: readonly TrendPoint[], key: ChartSeries['key']) {
  if (points.length === 0) return ''
  const values = points.map((point) => point[key]).filter(Number.isFinite)
  if (values.length === 0) return ''
  const minimum = Math.min(...values)
  const maximum = Math.max(...values)
  const valueRange = Math.max(maximum - minimum, key === 'pressure' ? 0.01 : 0.1)
  const plotWidth = chartWidth - chartPadding * 2
  const plotHeight = chartHeight - chartPadding * 2
  const denominator = Math.max(points.length - 1, 1)

  return values
    .map((value, index) => {
      const x = chartPadding + (index / denominator) * plotWidth
      const normalized = (value - minimum) / valueRange
      const y = chartPadding + (1 - normalized) * plotHeight
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

function currentValue(item: ChartSeries) {
  if (!props.device) return '--'
  const value = props.device[item.key]
  return item.key === 'pressure' ? value.toFixed(2) : value.toFixed(1)
}
</script>

<template>
  <section class="telemetry-panel" aria-label="实时遥测">
    <div class="panel-heading">
      <div>
        <p class="panel-kicker">REALTIME TELEMETRY</p>
        <h2 class="panel-title">实时遥测</h2>
      </div>
      <span class="live-chip" :class="`live-chip--${props.connectionState}`"><i></i> {{ connectionLabel }}</span>
    </div>

    <div v-if="props.device" class="telemetry-content">
      <div class="device-line">
        <div>
          <h3 class="device-name">{{ props.device.name }}</h3>
          <p class="device-code">{{ props.device.code }} · {{ props.device.type }}</p>
        </div>
        <span class="online-state" :class="{ 'online-state--offline': !props.device.online }">
          {{ props.device.online ? 'ONLINE' : 'OFFLINE' }}
        </span>
      </div>

      <dl class="metric-grid">
        <div class="metric-card">
          <dt>温度</dt>
          <dd>{{ props.device.temperature.toFixed(1) }}<small>°C</small></dd>
        </div>
        <div class="metric-card">
          <dt>压力</dt>
          <dd>{{ props.device.pressure.toFixed(2) }}<small>MPa</small></dd>
        </div>
        <div class="metric-card">
          <dt>电压</dt>
          <dd>{{ props.device.voltage.toFixed(1) }}<small>V</small></dd>
        </div>
        <div class="metric-card">
          <dt>负载</dt>
          <dd>{{ props.device.load }}<small>%</small></dd>
        </div>
      </dl>

      <div v-if="props.device.trend.length > 0" class="trend-card">
        <div class="trend-heading">
          <div>
            <p class="trend-title">温度 / 压力趋势</p>
            <p class="trend-range">{{ timeRangeLabel }}</p>
          </div>
          <div class="trend-legend">
            <span v-for="item in series" :key="item.key">
              <i :style="{ backgroundColor: item.color }"></i>
              {{ item.label }} {{ currentValue(item) }} {{ item.unit }}
            </span>
          </div>
        </div>

        <svg class="trend-chart" :viewBox="`0 0 ${chartWidth} ${chartHeight}`" role="img" aria-label="温度和压力趋势曲线">
          <line v-for="gridY in [12, 48, 84, 120]" :key="gridY" x1="12" x2="288" :y1="gridY" :y2="gridY" class="grid-line" />
          <polyline
            v-for="item in series"
            :key="item.key"
            :points="createPolyline(props.device.trend, item.key)"
            :stroke="item.color"
            class="trend-line"
          />
        </svg>
      </div>
      <div v-else class="trend-empty">
        <span class="empty-wave" aria-hidden="true"></span>
        <h3>{{ props.loading ? '正在加载遥测历史' : '暂无遥测历史' }}</h3>
        <p>{{ props.loading ? '正在从后端读取最近 30 条数据。' : '等待后端采集并推送新的遥测数据。' }}</p>
      </div>
    </div>

    <div v-else class="empty-state">
      <span class="empty-wave" aria-hidden="true"></span>
      <h3>等待设备选择</h3>
      <p>从三维场景或报警列表选择设备，查看实时指标与双曲线趋势。</p>
    </div>
  </section>
</template>

<style scoped>
.telemetry-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  color: #d9e8f4;
}

.panel-heading,
.device-line,
.trend-heading,
.trend-legend,
.live-chip,
.online-state {
  display: flex;
  align-items: center;
}

.panel-heading,
.device-line,
.trend-heading {
  justify-content: space-between;
  gap: 12px;
}

.panel-kicker,
.panel-title,
.device-name,
.device-code,
.trend-title,
.trend-range,
.empty-state h3,
.empty-state p,
.trend-empty h3,
.trend-empty p,
.metric-card dt,
.metric-card dd {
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

.live-chip,
.online-state {
  gap: 6px;
  color: #69e6a0;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 9px;
  letter-spacing: 0.08em;
}

.live-chip i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #35e487;
  box-shadow: 0 0 9px #35e487;
  animation: live-pulse 1.2s ease-in-out infinite;
}

.live-chip--reconnecting,
.live-chip--connecting { color: #ffb653; }
.live-chip--reconnecting i,
.live-chip--connecting i { background: #ff9f2f; box-shadow: 0 0 8px #ff9f2f; }
.live-chip--offline { color: #ff7a86; }
.live-chip--offline i { background: #ff4d5f; box-shadow: 0 0 8px #ff4d5f; animation: none; }

.telemetry-content {
  display: grid;
  gap: 12px;
}

.device-line {
  padding-top: 12px;
  border-top: 1px solid rgba(91, 176, 213, 0.12);
}

.device-name {
  font-size: 15px;
}

.device-code,
.trend-range {
  margin-top: 4px;
  color: #708ba0;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 10px;
}

.online-state--offline {
  color: #77828f;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
  margin: 0;
}

.metric-card {
  min-width: 0;
  padding: 10px;
  border: 1px solid rgba(96, 172, 205, 0.1);
  border-radius: 5px;
  background: rgba(2, 12, 21, 0.5);
}

.metric-card dt {
  color: #708ba0;
  font-size: 9px;
}

.metric-card dd {
  margin-top: 7px;
  color: #edf8ff;
  font-family: "DIN Alternate", "SFMono-Regular", Consolas, monospace;
  font-size: 18px;
  white-space: nowrap;
}

.metric-card small {
  margin-left: 2px;
  color: #7591a4;
  font-size: 8px;
}

.trend-card {
  padding: 12px;
  border: 1px solid rgba(67, 199, 255, 0.12);
  border-radius: 6px;
  background: rgba(3, 13, 23, 0.62);
}

.trend-title {
  color: #bcd7e5;
  font-size: 11px;
}

.trend-legend {
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 5px 10px;
  color: #8aa7b8;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 8px;
}

.trend-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.trend-legend i {
  width: 8px;
  height: 2px;
}

.trend-chart {
  display: block;
  width: 100%;
  height: 132px;
  margin-top: 10px;
  overflow: visible;
}

.grid-line {
  stroke: rgba(112, 153, 176, 0.14);
  stroke-width: 1;
}

.trend-line {
  fill: none;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
  filter: drop-shadow(0 0 3px currentColor);
}

.empty-state,
.trend-empty {
  display: grid;
  min-height: 310px;
  padding: 32px 18px;
  place-items: center;
  align-content: center;
  text-align: center;
  border: 1px dashed rgba(82, 171, 211, 0.18);
}

.trend-empty { min-height: 190px; }

.empty-wave {
  width: 70px;
  height: 34px;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 70 34'%3E%3Cpath d='M1 20h10l5-12 8 22 8-18 7 8h30' fill='none' stroke='%2343c7ff' stroke-opacity='.55'/%3E%3C/svg%3E") center / contain no-repeat;
}

.empty-state h3,
.trend-empty h3 {
  margin-top: 14px;
  color: #b7d8e8;
  font-size: 14px;
}

.empty-state p,
.trend-empty p {
  max-width: 250px;
  margin-top: 8px;
  color: #6f899b;
  font-size: 11px;
  line-height: 1.7;
}

@keyframes live-pulse {
  50% { opacity: 0.38; transform: scale(0.72); }
}

@media (max-width: 480px) {
  .metric-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .trend-heading { align-items: flex-start; flex-direction: column; }
  .trend-legend { justify-content: flex-start; }
}
</style>
