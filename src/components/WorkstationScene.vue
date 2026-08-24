<script setup lang="ts">
import { computed, toRef, useTemplateRef } from 'vue'
import { useWorkstationScene } from '@/composables/useWorkstationScene'
import type { Device } from '@/data/devices'

interface Props {
  devices: readonly Device[]
  selectedDeviceId: string | null
}

interface Emits {
  selectDevice: [deviceId: string | null]
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()
const sceneContainer = useTemplateRef<HTMLElement>('sceneContainer')
const devicesRef = computed(() => props.devices)
const selectedDeviceIdRef = toRef(props, 'selectedDeviceId')

const { resetView, focusDevice } = useWorkstationScene({
  container: sceneContainer,
  devices: devicesRef,
  selectedDeviceId: selectedDeviceIdRef,
  onSelect: (deviceId) => emit('selectDevice', deviceId),
})

defineExpose({ resetView, focusDevice })
</script>

<template>
  <div ref="sceneContainer" class="scene-container">
    <div class="scene-vignette" aria-hidden="true"></div>
    <div class="scene-label scene-label--left" aria-hidden="true">DIGITAL TWIN / LINE 01</div>
    <div class="scene-label scene-label--right" aria-hidden="true">LIVE · 3D</div>
  </div>
</template>

<style scoped>
.scene-container {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: #050b13;
  cursor: grab;
}

.scene-container:active {
  cursor: grabbing;
}

.scene-vignette {
  position: absolute;
  z-index: 1;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(180deg, rgba(4, 10, 17, 0.34), transparent 18%, transparent 75%, rgba(4, 9, 15, 0.52)),
    radial-gradient(circle at center, transparent 48%, rgba(0, 0, 0, 0.36) 100%);
}

.scene-label {
  position: absolute;
  z-index: 2;
  bottom: 18px;
  color: rgba(119, 202, 240, 0.58);
  font-size: 10px;
  letter-spacing: 0.18em;
  pointer-events: none;
}

.scene-label--left {
  left: 22px;
}

.scene-label--right {
  right: 22px;
}
</style>
