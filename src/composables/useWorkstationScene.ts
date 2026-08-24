import {
  Box3,
  BoxGeometry,
  BoxHelper,
  Clock,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EdgesGeometry,
  Group,
  GridHelper,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { onMounted, onUnmounted, watch, type Ref } from 'vue'
import { statusMeta, type Device, type DeviceStatus } from '@/data/devices'

interface UseWorkstationSceneOptions {
  container: Ref<HTMLElement | null>
  devices: Readonly<Ref<readonly Device[]>>
  selectedDeviceId: Readonly<Ref<string | null>>
  onSelect: (deviceId: string | null) => void
}

interface PointerStart {
  x: number
  y: number
  pointerId: number
}

interface AnimatedPart {
  object: Object3D
  speed: number
  axis: 'x' | 'y' | 'z'
  enabled: boolean
}

interface MovingPart {
  object: Object3D
  speed: number
  axis: 'x' | 'y' | 'z'
  min: number
  max: number
  enabled: boolean
}

interface PulsingLight {
  mesh: Mesh
  material: MeshStandardMaterial
  baseIntensity: number
  offset: number
  enabled: boolean
}

interface DeviceVisualReferences {
  root: Group
  status: DeviceStatus
  statusMaterials: readonly MeshStandardMaterial[]
  statusLight: PulsingLight
  animatedParts: readonly AnimatedPart[]
  movingParts: readonly MovingPart[]
}

interface DeviceBuild {
  root: Group
  statusMaterials: readonly MeshStandardMaterial[]
  statusLight: PulsingLight
  animatedParts?: readonly AnimatedPart[]
  movingParts?: readonly MovingPart[]
}

const CAMERA_POSITION = new Vector3(12.5, 10.5, 14.5)
const CAMERA_TARGET = new Vector3(0, 1.2, 0)
const CLICK_MOVE_THRESHOLD = 6

export function useWorkstationScene(options: UseWorkstationSceneOptions) {
  let scene: Scene | null = null
  let camera: PerspectiveCamera | null = null
  let renderer: WebGLRenderer | null = null
  let controls: OrbitControls | null = null
  let resizeObserver: ResizeObserver | null = null
  let animationFrameId = 0
  let pointerStart: PointerStart | null = null
  let isDisposed = false
  let selectionHelper: BoxHelper | null = null
  let selectionRing: Mesh | null = null

  const raycaster = new Raycaster()
  const pointer = new Vector2()
  const clock = new Clock()
  const deviceRoots = new Map<string, Group>()
  const deviceVisuals = new Map<string, DeviceVisualReferences>()
  const animatedParts: AnimatedPart[] = []
  const movingParts: MovingPart[] = []
  const pulsingLights: PulsingLight[] = []

  function createMaterial(
    color: number,
    options: { metalness?: number; roughness?: number; emissive?: number } = {},
  ) {
    return new MeshStandardMaterial({
      color,
      metalness: options.metalness ?? 0.55,
      roughness: options.roughness ?? 0.36,
      emissive: options.emissive ?? 0x000000,
      emissiveIntensity: options.emissive ? 0.35 : 0,
    })
  }

  function addEdges(mesh: Mesh, color = 0x234c68) {
    const edges = new LineSegments(
      new EdgesGeometry(mesh.geometry),
      new LineBasicMaterial({ color, transparent: true, opacity: 0.52 }),
    )
    mesh.add(edges)
  }

  function configureMesh(mesh: Mesh, castShadow = true, receiveShadow = true) {
    mesh.castShadow = castShadow
    mesh.receiveShadow = receiveShadow
    return mesh
  }

  function createBase(width: number, depth: number) {
    const base = configureMesh(
      new Mesh(new BoxGeometry(width, 0.28, depth), createMaterial(0x172a38)),
    )
    base.position.y = 0.14
    addEdges(base, 0x2b688a)
    return base
  }

  function addAnimatedPart(
    object: Object3D,
    speed: number,
    axis: AnimatedPart['axis'],
    status: DeviceStatus,
  ) {
    const part: AnimatedPart = { object, speed, axis, enabled: status === 'running' }
    animatedParts.push(part)
    return part
  }

  function addMovingPart(
    object: Object3D,
    speed: number,
    axis: MovingPart['axis'],
    min: number,
    max: number,
    status: DeviceStatus,
  ) {
    const part: MovingPart = { object, speed, axis, min, max, enabled: status === 'running' }
    movingParts.push(part)
    return part
  }

  function addStatusLight(root: Group, device: Device, position: Vector3) {
    const meta = statusMeta[device.status]
    const material = new MeshStandardMaterial({
      color: meta.hex,
      emissive: meta.hex,
      emissiveIntensity: device.status === 'offline' ? 0.12 : 1.1,
      metalness: 0.1,
      roughness: 0.3,
    })
    const light = configureMesh(new Mesh(new SphereGeometry(0.11, 16, 12), material), false)
    light.position.copy(position)
    root.add(light)

    const pulsingLight: PulsingLight = {
      mesh: light,
      material,
      baseIntensity: device.status === 'fault' ? 1.25 : 0.85,
      offset: pulsingLights.length * 0.7,
      enabled: device.status !== 'offline',
    }
    pulsingLights.push(pulsingLight)
    return pulsingLight
  }

  function createRobotArm(device: Device) {
    const root = new Group()
    const deviceAnimatedParts: AnimatedPart[] = []
    const dark = createMaterial(0x1a2731)
    const body = createMaterial(statusMeta[device.status].hex, {
      metalness: 0.65,
      roughness: 0.3,
    })

    root.add(createBase(2.2, 2.2))

    const turntable = configureMesh(new Mesh(new CylinderGeometry(0.62, 0.78, 0.42, 32), dark))
    turntable.position.y = 0.48
    root.add(turntable)

    const shoulder = new Group()
    shoulder.position.set(0, 0.85, 0)
    root.add(shoulder)

    const column = configureMesh(new Mesh(new CylinderGeometry(0.35, 0.46, 1.75, 24), body))
    column.position.y = 0.75
    column.rotation.z = -0.18
    shoulder.add(column)

    const joint = configureMesh(new Mesh(new SphereGeometry(0.44, 24, 18), dark))
    joint.position.set(0.16, 1.62, 0)
    shoulder.add(joint)

    const forearmPivot = new Group()
    forearmPivot.position.copy(joint.position)
    forearmPivot.rotation.z = -0.62
    shoulder.add(forearmPivot)

    const forearm = configureMesh(new Mesh(new BoxGeometry(0.48, 1.72, 0.52), body))
    forearm.position.y = 0.82
    addEdges(forearm)
    forearmPivot.add(forearm)

    const wrist = configureMesh(new Mesh(new CylinderGeometry(0.26, 0.26, 0.52, 20), dark))
    wrist.position.y = 1.72
    wrist.rotation.z = Math.PI / 2
    forearmPivot.add(wrist)

    const gripper = configureMesh(new Mesh(new BoxGeometry(0.7, 0.18, 0.25), body))
    gripper.position.set(0.42, 1.72, 0)
    forearmPivot.add(gripper)

    deviceAnimatedParts.push(addAnimatedPart(shoulder, 0.16, 'y', device.status))

    const statusLight = addStatusLight(root, device, new Vector3(0.78, 0.52, 0.75))
    loadEmbeddedGltfPart(forearmPivot)
    return { root, statusMaterials: [body], statusLight, animatedParts: deviceAnimatedParts }
  }

  function createCnc(device: Device) {
    const root = new Group()
    const shell = createMaterial(0x284454)
    const accent = createMaterial(statusMeta[device.status].hex, { metalness: 0.4 })
    root.add(createBase(3.05, 2.45))

    const cabinet = configureMesh(new Mesh(new BoxGeometry(2.7, 2.55, 2.1), shell))
    cabinet.position.y = 1.55
    addEdges(cabinet)
    root.add(cabinet)

    const door = configureMesh(new Mesh(new BoxGeometry(1.52, 1.62, 0.08), createMaterial(0x07131d)))
    door.position.set(-0.35, 1.63, 1.09)
    root.add(door)

    const windowPanel = configureMesh(
      new Mesh(
        new PlaneGeometry(1.05, 0.85),
        new MeshStandardMaterial({
          color: 0x1d6681,
          emissive: 0x0a3142,
          emissiveIntensity: 0.6,
          metalness: 0.2,
          roughness: 0.2,
          transparent: true,
          opacity: 0.76,
          side: DoubleSide,
        }),
      ),
      false,
    )
    windowPanel.position.set(-0.35, 1.78, 1.135)
    root.add(windowPanel)

    const console = configureMesh(new Mesh(new BoxGeometry(0.58, 1.35, 0.34), accent))
    console.position.set(1.04, 1.58, 1.18)
    root.add(console)
    const statusLight = addStatusLight(root, device, new Vector3(1.05, 2.42, 1.39))
    return { root, statusMaterials: [accent], statusLight }
  }

  function createConveyor(device: Device) {
    const root = new Group()
    const deviceAnimatedParts: AnimatedPart[] = []
    const deviceMovingParts: MovingPart[] = []
    const frameMaterial = createMaterial(0x263b49)
    const beltMaterial = createMaterial(0x111a21, { metalness: 0.1, roughness: 0.75 })
    const statusMaterial = createMaterial(statusMeta[device.status].hex)
    root.add(createBase(4.4, 1.8))

    const belt = configureMesh(new Mesh(new BoxGeometry(4.05, 0.18, 1.2), beltMaterial))
    belt.position.y = 1.05
    root.add(belt)

    for (let index = -4; index <= 4; index += 1) {
      const roller = configureMesh(
        new Mesh(new CylinderGeometry(0.13, 0.13, 1.28, 16), frameMaterial),
      )
      roller.position.set(index * 0.46, 1.08, 0)
      roller.rotation.x = Math.PI / 2
      root.add(roller)
      deviceAnimatedParts.push(addAnimatedPart(roller, -2.4, 'z', device.status))
    }

    for (const x of [-1.75, 1.75]) {
      for (const z of [-0.55, 0.55]) {
        const leg = configureMesh(new Mesh(new BoxGeometry(0.16, 0.86, 0.16), frameMaterial))
        leg.position.set(x, 0.58, z)
        root.add(leg)
      }
    }

    const packageBox = configureMesh(new Mesh(new BoxGeometry(0.62, 0.5, 0.72), statusMaterial))
    packageBox.position.set(-1.65, 1.42, 0)
    addEdges(packageBox)
    root.add(packageBox)
    deviceMovingParts.push(addMovingPart(packageBox, 0.85, 'x', -1.65, 1.65, device.status))
    const statusLight = addStatusLight(root, device, new Vector3(1.75, 1.35, 0.72))
    return {
      root,
      statusMaterials: [statusMaterial],
      statusLight,
      animatedParts: deviceAnimatedParts,
      movingParts: deviceMovingParts,
    }
  }

  function createInspectionStation(device: Device) {
    const root = new Group()
    const frame = createMaterial(0x243c4c)
    const accent = createMaterial(statusMeta[device.status].hex)
    root.add(createBase(2.5, 2.3))

    const table = configureMesh(new Mesh(new BoxGeometry(2.15, 0.22, 1.75), frame))
    table.position.y = 1.05
    root.add(table)

    for (const x of [-0.9, 0.9]) {
      for (const z of [-0.68, 0.68]) {
        const leg = configureMesh(new Mesh(new BoxGeometry(0.14, 0.9, 0.14), frame))
        leg.position.set(x, 0.56, z)
        root.add(leg)
      }
    }

    const archTop = configureMesh(new Mesh(new BoxGeometry(2.05, 0.16, 0.2), accent))
    archTop.position.set(0, 2.55, 0)
    root.add(archTop)
    for (const x of [-0.92, 0.92]) {
      const post = configureMesh(new Mesh(new BoxGeometry(0.16, 1.45, 0.2), frame))
      post.position.set(x, 1.82, 0)
      root.add(post)
    }

    const cameraBody = configureMesh(new Mesh(new BoxGeometry(0.48, 0.34, 0.42), frame))
    cameraBody.position.set(0, 2.32, 0)
    root.add(cameraBody)
    const lens = configureMesh(new Mesh(new CylinderGeometry(0.12, 0.16, 0.28, 18), accent))
    lens.position.set(0, 2.08, 0)
    root.add(lens)
    const statusLight = addStatusLight(root, device, new Vector3(0.82, 2.54, 0.16))
    return { root, statusMaterials: [accent], statusLight }
  }

  function createAssemblyStation(device: Device) {
    const root = new Group()
    const frame = createMaterial(0x293e4b)
    const status = createMaterial(statusMeta[device.status].hex)
    root.add(createBase(2.8, 2.3))

    const bench = configureMesh(new Mesh(new BoxGeometry(2.45, 0.24, 1.8), frame))
    bench.position.y = 1.02
    root.add(bench)

    const backboard = configureMesh(new Mesh(new BoxGeometry(2.45, 1.5, 0.16), frame))
    backboard.position.set(0, 1.85, -0.8)
    addEdges(backboard)
    root.add(backboard)

    for (const x of [-0.82, 0, 0.82]) {
      const tool = configureMesh(new Mesh(new BoxGeometry(0.34, 0.52, 0.18), status))
      tool.position.set(x, 1.92, -0.68)
      root.add(tool)
    }

    for (const x of [-0.92, 0.92]) {
      const leg = configureMesh(new Mesh(new BoxGeometry(0.17, 0.9, 0.17), frame))
      leg.position.set(x, 0.55, 0)
      root.add(leg)
    }
    const statusLight = addStatusLight(root, device, new Vector3(1.0, 2.48, -0.68))
    return { root, statusMaterials: [status], statusLight }
  }

  function createBufferStation(device: Device) {
    const root = new Group()
    const frame = createMaterial(0x263946)
    const status = createMaterial(statusMeta[device.status].hex, { metalness: 0.35 })
    root.add(createBase(2.4, 2.1))

    for (const x of [-0.94, 0.94]) {
      const post = configureMesh(new Mesh(new BoxGeometry(0.15, 2.25, 0.15), frame))
      post.position.set(x, 1.3, 0)
      root.add(post)
    }
    for (const y of [0.55, 1.3, 2.05]) {
      const shelf = configureMesh(new Mesh(new BoxGeometry(2.08, 0.12, 1.55), frame))
      shelf.position.y = y
      root.add(shelf)
      for (const x of [-0.52, 0.52]) {
        const bin = configureMesh(new Mesh(new BoxGeometry(0.72, 0.42, 0.86), status))
        bin.position.set(x, y + 0.27, 0)
        addEdges(bin)
        root.add(bin)
      }
    }
    const statusLight = addStatusLight(root, device, new Vector3(0.94, 2.58, 0.1))
    return { root, statusMaterials: [status], statusLight }
  }

  function createDevice(device: Device) {
    let build: DeviceBuild
    switch (device.type) {
      case '机械臂':
        build = createRobotArm(device)
        break
      case '数控机床':
        build = createCnc(device)
        break
      case '传送带':
        build = createConveyor(device)
        break
      case '视觉检测台':
        build = createInspectionStation(device)
        break
      case '装配工位':
        build = createAssemblyStation(device)
        break
      case '物料缓存站':
        build = createBufferStation(device)
        break
    }

    const { root } = build
    root.name = device.name
    root.userData.deviceId = device.id
    root.position.set(device.position.x, device.position.y, device.position.z)
    root.rotation.y = device.position.rotationY ?? 0
    deviceRoots.set(device.id, root)
    const visualReferences: DeviceVisualReferences = {
      root,
      status: device.status,
      statusMaterials: build.statusMaterials,
      statusLight: build.statusLight,
      animatedParts: build.animatedParts ?? [],
      movingParts: build.movingParts ?? [],
    }
    deviceVisuals.set(device.id, visualReferences)
    updateDeviceStatus(visualReferences, device.status, true)
    return root
  }

  function updateDeviceStatus(
    visualReferences: DeviceVisualReferences,
    status: DeviceStatus,
    force = false,
  ) {
    if (!force && visualReferences.status === status) return

    const meta = statusMeta[status]
    const materialEmissiveIntensity = {
      running: 0.08,
      warning: 0.2,
      offline: 0.03,
      fault: 0.34,
    } satisfies Record<DeviceStatus, number>

    for (const material of visualReferences.statusMaterials) {
      material.color.setHex(meta.hex)
      material.emissive.setHex(meta.hex)
      material.emissiveIntensity = materialEmissiveIntensity[status]
    }

    const { statusLight } = visualReferences
    statusLight.material.color.setHex(meta.hex)
    statusLight.material.emissive.setHex(meta.hex)
    statusLight.enabled = status !== 'offline'
    statusLight.baseIntensity = status === 'fault' ? 1.25 : status === 'warning' ? 0.95 : 0.85
    if (!statusLight.enabled) {
      statusLight.material.emissiveIntensity = 0.12
      statusLight.mesh.scale.setScalar(0.94)
    }

    const animateDevice = status === 'running'
    for (const part of visualReferences.animatedParts) part.enabled = animateDevice
    for (const part of visualReferences.movingParts) part.enabled = animateDevice
    visualReferences.status = status
  }

  function syncDevices(devices: readonly Device[]) {
    if (!scene) return
    for (const device of devices) {
      const visualReferences = deviceVisuals.get(device.id)
      if (visualReferences) {
        updateDeviceStatus(visualReferences, device.status)
      } else {
        scene.add(createDevice(device))
      }
    }
  }

  function createEmbeddedGltfDataUri() {
    const positions = new Float32Array([
      -0.36, 0, 0.12,
      0.36, 0, 0.12,
      0, 0.52, 0.12,
    ])
    const normals = new Float32Array([
      0, 0, 1,
      0, 0, 1,
      0, 0, 1,
    ])
    const indices = new Uint16Array([0, 1, 2])
    const bytes = new Uint8Array(80)
    bytes.set(new Uint8Array(positions.buffer), 0)
    bytes.set(new Uint8Array(normals.buffer), 36)
    bytes.set(new Uint8Array(indices.buffer), 72)

    let binary = ''
    for (const byte of bytes) binary += String.fromCharCode(byte)

    const gltf = {
      asset: { version: '2.0', generator: 'threejs-workstation-demo' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
      materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.16, 0.72, 0.95, 1], metallicFactor: 0.65, roughnessFactor: 0.28 } }],
      buffers: [{ byteLength: 80, uri: `data:application/octet-stream;base64,${btoa(binary)}` }],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
        { buffer: 0, byteOffset: 36, byteLength: 36, target: 34962 },
        { buffer: 0, byteOffset: 72, byteLength: 6, target: 34963 },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-0.36, 0, 0.12], max: [0.36, 0.52, 0.12] },
        { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
        { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
      ],
    }

    return `data:model/gltf+json;charset=utf-8,${encodeURIComponent(JSON.stringify(gltf))}`
  }

  function addGltfFallback(parent: Object3D) {
    const fallback = configureMesh(
      new Mesh(new TorusGeometry(0.28, 0.08, 12, 24), createMaterial(0x43c7ff, { emissive: 0x0b435c })),
    )
    fallback.position.set(0.42, 1.72, 0)
    fallback.rotation.y = Math.PI / 2
    parent.add(fallback)
  }

  function loadEmbeddedGltfPart(parent: Object3D) {
    const loader = new GLTFLoader()
    loader.load(
      createEmbeddedGltfDataUri(),
      (gltf) => {
        if (isDisposed) {
          disposeObject(gltf.scene)
          return
        }
        gltf.scene.position.set(0.38, 1.68, -0.12)
        gltf.scene.rotation.y = Math.PI / 2
        gltf.scene.scale.setScalar(0.9)
        gltf.scene.traverse((object) => {
          if (object instanceof Mesh) {
            object.castShadow = true
            object.receiveShadow = true
          }
        })
        parent.add(gltf.scene)
      },
      undefined,
      () => {
        if (!isDisposed) addGltfFallback(parent)
      },
    )
  }

  function createEnvironment(targetScene: Scene) {
    targetScene.background = new Color(0x050b13)
    targetScene.fog = null

    const floor = configureMesh(
      new Mesh(new PlaneGeometry(30, 24), createMaterial(0x09131d, { metalness: 0.15, roughness: 0.82 })),
      false,
      true,
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.02
    targetScene.add(floor)

    const grid = new GridHelper(30, 30, 0x1e759d, 0x143043)
    grid.position.y = 0.01
    const gridMaterials = Array.isArray(grid.material) ? grid.material : [grid.material]
    for (const material of gridMaterials) {
      material.transparent = true
      material.opacity = 0.42
    }
    targetScene.add(grid)

    const platform = configureMesh(
      new Mesh(new BoxGeometry(15.8, 0.3, 10.4), createMaterial(0x0d202e, { metalness: 0.35, roughness: 0.62 })),
      false,
      true,
    )
    platform.position.y = 0.02
    addEdges(platform, 0x27789c)
    targetScene.add(platform)

    const platformRing = new LineSegments(
      new EdgesGeometry(new BoxGeometry(16.05, 0.34, 10.65)),
      new LineBasicMaterial({ color: 0x43c7ff, transparent: true, opacity: 0.38 }),
    )
    platformRing.position.y = 0.03
    targetScene.add(platformRing)

    const hemisphere = new HemisphereLight(0x9edcff, 0x07101a, 1.7)
    targetScene.add(hemisphere)

    const directional = new DirectionalLight(0xd9f3ff, 3.3)
    directional.position.set(8, 13, 7)
    directional.castShadow = true
    directional.shadow.mapSize.set(2048, 2048)
    directional.shadow.camera.near = 1
    directional.shadow.camera.far = 35
    directional.shadow.camera.left = -12
    directional.shadow.camera.right = 12
    directional.shadow.camera.top = 12
    directional.shadow.camera.bottom = -12
    directional.shadow.bias = -0.0004
    targetScene.add(directional)

    const fill = new PointLight(0x287cff, 12, 18, 2)
    fill.position.set(-7, 5, 5)
    targetScene.add(fill)

    const warmFill = new PointLight(0xff8f42, 7, 14, 2)
    warmFill.position.set(6, 3.5, -5)
    targetScene.add(warmFill)
  }

  function findDeviceId(object: Object3D | null) {
    let current = object
    while (current) {
      const value: unknown = current.userData.deviceId
      if (typeof value === 'string') return value
      current = current.parent
    }
    return null
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0) return
    pointerStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId }
  }

  function handlePointerUp(event: PointerEvent) {
    if (!pointerStart || pointerStart.pointerId !== event.pointerId || !renderer || !camera || !scene) {
      pointerStart = null
      return
    }

    const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y)
    pointerStart = null
    if (distance > CLICK_MOVE_THRESHOLD) return

    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)

    const intersections = raycaster.intersectObjects([...deviceRoots.values()], true)
    const deviceId = findDeviceId(intersections[0]?.object ?? null)
    options.onSelect(deviceId)
  }

  function handlePointerCancel() {
    pointerStart = null
  }

  function clearSelectionVisual() {
    if (selectionHelper?.parent) selectionHelper.parent.remove(selectionHelper)
    if (selectionRing?.parent) selectionRing.parent.remove(selectionRing)
    selectionHelper?.geometry.dispose()
    if (selectionHelper?.material instanceof LineBasicMaterial) selectionHelper.material.dispose()
    selectionRing?.geometry.dispose()
    if (selectionRing?.material instanceof MeshStandardMaterial) selectionRing.material.dispose()
    selectionHelper = null
    selectionRing = null
  }

  function updateSelectionVisual(deviceId: string | null) {
    clearSelectionVisual()
    if (!scene || !deviceId) return
    const root = deviceRoots.get(deviceId)
    if (!root) return

    selectionHelper = new BoxHelper(root, 0x64dfff)
    const helperMaterials = Array.isArray(selectionHelper.material)
      ? selectionHelper.material
      : [selectionHelper.material]
    for (const material of helperMaterials) {
      material.transparent = true
      material.opacity = 0.95
      material.depthTest = false
    }
    selectionHelper.renderOrder = 10
    scene.add(selectionHelper)

    const bounds = new Box3().setFromObject(root)
    const size = bounds.getSize(new Vector3())
    const radius = Math.max(size.x, size.z) * 0.62
    selectionRing = new Mesh(
      new RingGeometry(radius, radius + 0.055, 64),
      new MeshStandardMaterial({
        color: 0x43c7ff,
        emissive: 0x43c7ff,
        emissiveIntensity: 1.2,
        transparent: true,
        opacity: 0.74,
        side: DoubleSide,
        depthWrite: false,
      }),
    )
    selectionRing.rotation.x = -Math.PI / 2
    selectionRing.position.set(root.position.x, 0.2, root.position.z)
    selectionRing.renderOrder = 9
    scene.add(selectionRing)
  }

  function resize() {
    const element = options.container.value
    if (!element || !renderer || !camera) return
    const width = Math.max(element.clientWidth, 1)
    const height = Math.max(element.clientHeight, 1)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function animate() {
    if (!renderer || !scene || !camera || !controls) return
    const delta = Math.min(clock.getDelta(), 0.05)
    const elapsed = clock.elapsedTime

    for (const part of animatedParts) {
      if (part.enabled) part.object.rotation[part.axis] += part.speed * delta
    }
    for (const part of movingParts) {
      if (!part.enabled) continue
      const range = part.max - part.min
      const nextPosition = part.object.position[part.axis] + part.speed * delta
      part.object.position[part.axis] = part.min + ((((nextPosition - part.min) % range) + range) % range)
    }
    for (const light of pulsingLights) {
      if (!light.enabled) continue
      const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + light.offset)
      light.material.emissiveIntensity = light.baseIntensity + wave * 0.65
      light.mesh.scale.setScalar(0.94 + wave * 0.1)
    }
    if (selectionRing) {
      const pulse = 0.82 + Math.sin(elapsed * 2.1) * 0.12
      const material = selectionRing.material
      if (material instanceof MeshStandardMaterial) material.opacity = pulse
    }

    controls.update()
    renderer.render(scene, camera)
    animationFrameId = requestAnimationFrame(animate)
  }

  function resetView() {
    if (!camera || !controls) return
    camera.position.copy(CAMERA_POSITION)
    controls.target.copy(CAMERA_TARGET)
    controls.update()
  }

  function focusDevice(deviceId: string) {
    if (!camera || !controls) return
    const root = deviceRoots.get(deviceId)
    if (!root) return

    const bounds = new Box3().setFromObject(root)
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    const viewDirection = camera.position.clone().sub(controls.target).normalize()
    const distance = MathUtils.clamp(Math.max(size.x, size.y, size.z) * 3.1, 7.5, 12)

    controls.target.copy(center)
    camera.position.copy(center).add(viewDirection.multiplyScalar(distance))
    camera.lookAt(center)
    controls.update()
    updateSelectionVisual(deviceId)
  }

  function disposeMaterial(material: unknown) {
    if (material && typeof material === 'object' && 'dispose' in material) {
      const disposable = material as { dispose: () => void }
      disposable.dispose()
    }
  }

  function disposeObject(root: Object3D) {
    root.traverse((object) => {
      if (object instanceof Mesh || object instanceof LineSegments || object instanceof GridHelper) {
        object.geometry.dispose()
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) disposeMaterial(material)
      }
    })
  }

  function init() {
    const element = options.container.value
    if (!element) return

    isDisposed = false
    scene = new Scene()
    camera = new PerspectiveCamera(43, 1, 0.1, 100)
    camera.position.copy(CAMERA_POSITION)

    renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    renderer.outputColorSpace = SRGBColorSpace
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFSoftShadowMap
    renderer.domElement.setAttribute('aria-label', '设备工位三维交互场景')
    renderer.domElement.style.display = 'block'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    element.appendChild(renderer.domElement)

    controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.075
    controls.enablePan = true
    controls.minDistance = 7
    controls.maxDistance = 28
    controls.minPolarAngle = MathUtils.degToRad(24)
    controls.maxPolarAngle = MathUtils.degToRad(78)
    controls.target.copy(CAMERA_TARGET)
    controls.update()

    createEnvironment(scene)
    for (const device of options.devices.value) scene.add(createDevice(device))

    renderer.domElement.addEventListener('pointerdown', handlePointerDown)
    renderer.domElement.addEventListener('pointerup', handlePointerUp)
    renderer.domElement.addEventListener('pointercancel', handlePointerCancel)
    renderer.domElement.addEventListener('pointerleave', handlePointerCancel)

    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(element)
    resize()
    updateSelectionVisual(options.selectedDeviceId.value)
    clock.start()
    animate()
  }

  function destroy() {
    isDisposed = true
    cancelAnimationFrame(animationFrameId)
    animationFrameId = 0
    resizeObserver?.disconnect()
    resizeObserver = null
    clearSelectionVisual()

    if (renderer) {
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown)
      renderer.domElement.removeEventListener('pointerup', handlePointerUp)
      renderer.domElement.removeEventListener('pointercancel', handlePointerCancel)
      renderer.domElement.removeEventListener('pointerleave', handlePointerCancel)
    }

    controls?.dispose()
    if (scene) disposeObject(scene)
    deviceRoots.clear()
    deviceVisuals.clear()
    animatedParts.length = 0
    movingParts.length = 0
    pulsingLights.length = 0

    if (renderer) {
      renderer.dispose()
      renderer.forceContextLoss()
      renderer.domElement.remove()
    }

    scene = null
    camera = null
    renderer = null
    controls = null
  }

  watch(options.selectedDeviceId, updateSelectionVisual)
  watch(options.devices, syncDevices)
  onMounted(init)
  onUnmounted(destroy)

  return { resetView, focusDevice }
}
