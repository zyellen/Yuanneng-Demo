<script setup lang="ts">
import { computed } from 'vue'
import { statusMeta, type Device, type DeviceStatus } from '@/data/devices'

interface Props {
  device: Device | null
}

interface Emits {
  resetView: []
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const statusItems = computed(() =>
  (Object.keys(statusMeta) as DeviceStatus[]).map((status) => ({
    status,
    ...statusMeta[status],
  })),
)

const selectedStatus = computed(() => (props.device ? statusMeta[props.device.status] : null))
</script>

<template>
  <aside class="device-panel" aria-label="设备详情">
    <div class="panel-heading">
      <div>
        <p class="panel-kicker">DEVICE TELEMETRY</p>
        <h2 class="panel-title">设备详情</h2>
      </div>
      <button class="reset-button" type="button" title="恢复默认相机位置" @click="emit('resetView')">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4.7 7.8A8 8 0 1 1 4 14h2.1a6 6 0 1 0 .3-3.3L9 13H3V7l1.7 1.8Z" />
        </svg>
        重置视角
      </button>
    </div>

    <div v-if="props.device && selectedStatus" class="device-content">
      <div class="device-identity">
        <span class="status-orbit" :style="{ '--status-color': selectedStatus.color }">
          <span class="status-dot"></span>
        </span>
        <div>
          <h3 class="device-name">{{ props.device.name }}</h3>
          <p class="device-code">{{ props.device.code }} · {{ props.device.type }}</p>
        </div>
      </div>

      <div class="status-banner" :style="{ '--status-color': selectedStatus.color }">
        <span>{{ selectedStatus.label }}</span>
        <span class="status-code">{{ props.device.status.toUpperCase() }}</span>
      </div>

      <dl class="metrics-grid">
        <div class="metric-card">
          <dt class="metric-label">温度</dt>
          <dd class="metric-value">{{ props.device.temperature.toFixed(1) }}<small>°C</small></dd>
        </div>
        <div class="metric-card">
          <dt class="metric-label">设备负载</dt>
          <dd class="metric-value">{{ props.device.load }}<small>%</small></dd>
          <div class="load-track" aria-hidden="true">
            <span :style="{ width: `${props.device.load}%`, backgroundColor: selectedStatus.color }"></span>
          </div>
        </div>
        <div class="metric-card metric-card--wide">
          <dt class="metric-label">今日产量</dt>
          <dd class="metric-value">{{ props.device.dailyOutput.toLocaleString('zh-CN') }}<small> 件</small></dd>
        </div>
        <div class="metric-card metric-card--wide">
          <dt class="metric-label">最后维护时间</dt>
          <dd class="maintenance-value">{{ props.device.lastMaintenance }}</dd>
        </div>
      </dl>
    </div>

    <div v-else class="empty-state">
      <div class="empty-reticle" aria-hidden="true"></div>
      <h3 class="empty-title">未选择设备</h3>
      <p class="empty-copy">点击三维场景中的设备，查看实时状态与生产数据。</p>
    </div>

    <div class="panel-section">
      <p class="section-title">状态图例</p>
      <ul class="legend-list">
        <li v-for="item in statusItems" :key="item.status" class="legend-item">
          <span class="legend-dot" :style="{ backgroundColor: item.color, boxShadow: `0 0 10px ${item.color}` }"></span>
          <span>{{ item.label }}</span>
        </li>
      </ul>
    </div>

    <div class="interaction-tip">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3a4 4 0 0 0-4 4v4.5l-1.2-1.1a1.5 1.5 0 0 0-2 2.2l4.8 5A4 4 0 0 0 12.5 19H16a4 4 0 0 0 4-4v-4a1.5 1.5 0 0 0-3-.2V10a1.5 1.5 0 0 0-3 0V7a2 2 0 0 0-2-2Zm0 2a2 2 0 0 1 2 2v5h2v-1a.5.5 0 0 1 1 0v2h1v-2a.5.5 0 0 1 1 0v4a3 3 0 0 1-3 3h-3.5a3 3 0 0 1-2.2-1l-4.8-5a.5.5 0 0 1 .7-.7L10 14.8V7a2 2 0 0 1 2-2Z" />
      </svg>
      <p><strong>左键拖动</strong>旋转 · <strong>滚轮</strong>缩放 · <strong>右键拖动</strong>平移</p>
    </div>
  </aside>
</template>

<style scoped>
.device-panel {
  display: flex;
  flex-direction: column;
  gap: 18px;
  width: min(350px, calc(100vw - 32px));
  max-height: calc(100% - 32px);
  padding: 20px;
  overflow: auto;
  color: #d9e8f4;
  border: 1px solid var(--panel-border);
  border-radius: 10px;
  background:
    linear-gradient(145deg, rgba(12, 30, 47, 0.96), rgba(5, 15, 26, 0.9)),
    var(--panel);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.42), inset 0 1px rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(18px);
  scrollbar-width: thin;
  scrollbar-color: rgba(67, 199, 255, 0.36) transparent;
}

.panel-heading,
.device-identity,
.status-banner,
.legend-list,
.interaction-tip {
  display: flex;
  align-items: center;
}

.panel-heading {
  justify-content: space-between;
  gap: 16px;
}

.panel-kicker,
.panel-title,
.device-name,
.device-code,
.empty-title,
.empty-copy,
.section-title,
.interaction-tip p,
.metric-label,
.metric-value,
.maintenance-value {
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
  font-weight: 600;
  letter-spacing: 0.06em;
}

.reset-button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 34px;
  padding: 0 10px;
  color: #a8d9ee;
  border: 1px solid rgba(80, 185, 255, 0.28);
  border-radius: 5px;
  background: rgba(23, 77, 105, 0.26);
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease, transform 160ms ease;
}

.reset-button:hover {
  border-color: rgba(92, 213, 255, 0.62);
  background: rgba(33, 113, 150, 0.34);
  transform: translateY(-1px);
}

.reset-button svg,
.interaction-tip svg {
  width: 16px;
  fill: currentColor;
}

.device-content {
  display: grid;
  gap: 14px;
}

.device-identity {
  gap: 13px;
  padding: 13px 0;
  border-top: 1px solid rgba(91, 176, 213, 0.12);
}

.status-orbit {
  display: grid;
  flex: 0 0 42px;
  width: 42px;
  height: 42px;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--status-color) 55%, transparent);
  border-radius: 50%;
  box-shadow: inset 0 0 16px color-mix(in srgb, var(--status-color) 15%, transparent);
}

.status-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--status-color);
  box-shadow: 0 0 14px var(--status-color);
}

.device-name {
  font-size: 16px;
  font-weight: 600;
}

.device-code {
  margin-top: 4px;
  color: var(--muted);
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 11px;
}

.status-banner {
  justify-content: space-between;
  padding: 10px 12px;
  color: var(--status-color);
  border-left: 2px solid var(--status-color);
  background: color-mix(in srgb, var(--status-color) 9%, transparent);
  font-size: 13px;
  font-weight: 600;
}

.status-code {
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 9px;
  letter-spacing: 0.14em;
  opacity: 0.62;
}

.metrics-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0;
}

.metric-card {
  min-height: 82px;
  padding: 12px;
  border: 1px solid rgba(96, 172, 205, 0.1);
  border-radius: 5px;
  background: rgba(2, 12, 21, 0.46);
}

.metric-card--wide {
  grid-column: span 2;
  min-height: 66px;
}

.metric-label,
.section-title {
  color: #708ba0;
  font-size: 10px;
  letter-spacing: 0.1em;
}

.metric-value {
  margin-top: 9px;
  color: #edf8ff;
  font-family: "DIN Alternate", "SFMono-Regular", Consolas, monospace;
  font-size: 25px;
  line-height: 1;
}

.metric-value small {
  margin-left: 3px;
  color: #7591a4;
  font-size: 11px;
}

.maintenance-value {
  margin-top: 9px;
  color: #c4d9e6;
  font-family: "SFMono-Regular", Consolas, monospace;
  font-size: 13px;
}

.load-track {
  height: 3px;
  margin-top: 9px;
  overflow: hidden;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.08);
}

.load-track span {
  display: block;
  height: 100%;
  box-shadow: 0 0 8px currentColor;
}

.empty-state {
  display: grid;
  min-height: 245px;
  padding: 36px 24px;
  place-items: center;
  align-content: center;
  text-align: center;
  border: 1px dashed rgba(82, 171, 211, 0.18);
  background: rgba(4, 15, 25, 0.34);
}

.empty-reticle {
  width: 58px;
  height: 58px;
  border: 1px solid rgba(67, 199, 255, 0.35);
  border-radius: 50%;
  background:
    linear-gradient(90deg, transparent 48%, rgba(67, 199, 255, 0.35) 49%, rgba(67, 199, 255, 0.35) 51%, transparent 52%),
    linear-gradient(transparent 48%, rgba(67, 199, 255, 0.35) 49%, rgba(67, 199, 255, 0.35) 51%, transparent 52%);
}

.empty-title {
  margin-top: 16px;
  color: #b7d8e8;
  font-size: 15px;
}

.empty-copy {
  max-width: 220px;
  margin-top: 8px;
  color: #6f899b;
  font-size: 12px;
  line-height: 1.7;
}

.panel-section {
  padding-top: 15px;
  border-top: 1px solid rgba(91, 176, 213, 0.12);
}

.legend-list {
  flex-wrap: wrap;
  gap: 10px 17px;
  padding: 0;
  margin: 12px 0 0;
  list-style: none;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 7px;
  color: #a0b8c8;
  font-size: 11px;
}

.legend-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.interaction-tip {
  gap: 9px;
  padding: 10px 12px;
  color: #66889b;
  border-radius: 4px;
  background: rgba(25, 70, 91, 0.17);
  font-size: 10px;
  line-height: 1.55;
}

.interaction-tip strong {
  color: #9cc9dc;
  font-weight: 500;
}

@media (max-width: 700px) {
  .device-panel {
    width: min(100%, 460px);
    max-height: 43vh;
    padding: 14px;
    gap: 12px;
  }

  .device-content {
    grid-template-columns: 1fr 1.4fr;
    align-items: start;
  }

  .device-identity,
  .status-banner {
    grid-column: 1;
  }

  .metrics-grid {
    grid-column: 2;
    grid-row: 1 / span 2;
  }

  .metric-card {
    min-height: 66px;
  }

  .metric-value {
    font-size: 20px;
  }

  .panel-section,
  .interaction-tip {
    display: none;
  }
}

@media (max-width: 480px) {
  .device-content {
    display: grid;
    grid-template-columns: 1fr;
  }

  .device-identity,
  .status-banner,
  .metrics-grid {
    grid-column: 1;
    grid-row: auto;
  }
}
</style>
