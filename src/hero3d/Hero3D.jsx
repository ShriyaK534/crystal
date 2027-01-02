/* eslint-disable react-hooks/immutability */
// CRYSTAL hero — single continuous photoreal 3D production.
// Kitchen (sun through mullioned window, marble counter, tap, purifier, thick glass, water)
// -> dive into water -> microscopic world (y = MICRO_Y) -> return -> pour -> bay dispense -> finale.
// Refraction is handled by RefractionPipeline (3-pass self-compositing FBO refraction, priority 1).
import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { CAM_SPECS } from './constants.js'
import { createRefractUniforms } from './shaders.js'
import { createController } from './controller.js'
import {
  SceneEnvironment,
  KitchenSet,
  FaucetModel,
  PurifierAssembly,
  GlassAssembly,
} from './sceneParts.jsx'
import { WaterFlows } from './WaterFlows.jsx'
import MicroStage from './MicroStage.jsx'
import { RefractionPipeline } from './RefractionPipeline.jsx'

// Named re-exports for pre-rendered still route (RenderStills) so stills share identical scene building blocks.
export { KitchenSet, PurifierAssembly, FaucetModel, GlassAssembly, SceneEnvironment, KitchenLights } from './sceneParts.jsx'
export { RefractionPipeline } from './RefractionPipeline.jsx'
export { WaterFlows } from './WaterFlows.jsx'
export { MicroStage }

/* ------------------------------------------------------------------ */
/* Camera rig                                                          */
/* ------------------------------------------------------------------ */

const UP_WORLD = new THREE.Vector3(0, 1, 0)

function applyCameraFrame(camera, c) {
  camera.position.set(c.x, c.y, c.z)
  camera.lookAt(c.tx, c.ty, c.tz)
  if (Math.abs(camera.fov - c.fov) > 1e-4) {
    camera.fov = c.fov
    camera.updateProjectionMatrix()
  }
  camera.updateMatrixWorld()
}

// Portrait framing: keep hero subject visible and framed away from typography without mirroring to -z.
function applyPortraitFrame(camera, c) {
  const aspect = camera.aspect
  const fovRad = THREE.MathUtils.degToRad(c.fov)
  const tanHalf = Math.tan(fovRad * 0.5)

  const basePos = new THREE.Vector3(c.x, c.y, c.z)
  const baseTgt = new THREE.Vector3(c.tx, c.ty, c.tz)
  const dirToCam = basePos.clone().sub(baseTgt).normalize()

  // Choose portrait subject anchor from target elevation / position (interpolated smoothly by scene region).
  let P = new THREE.Vector3(c.tx, c.ty, c.tz)
  let sxFrac
  let syFrac
  let fitW
  let fitFrac

  if (c.ty < -15) {
    // Microscopic world on portrait: organisms centered slightly above middle.
    P.set(c.tx + 0.9, c.ty + 0.1, -0.4)
    sxFrac = 0.52
    syFrac = 0.36
    fitW = 3.1
    fitFrac = 0.94
  } else {
    // Blend Act 1 (glass + faucet left-center) and Act 4 / bay (purifier + glass) subject anchors.
    const wAct4 = THREE.MathUtils.clamp((c.tx - 0.35) / 0.85, 0, 1)
    const isPour = THREE.MathUtils.clamp((c.ty - 1.7) / 0.8, 0, 1)
    const pAct1 = new THREE.Vector3(0.55, 1.0, 0.0)
    const pAct4 = new THREE.Vector3(1.95, 1.2, 0.05)
    P.copy(pAct1).lerp(pAct4, wAct4)
    if (isPour > 0.01) {
      P.lerp(new THREE.Vector3(1.15, 2.75, -0.35), isPour)
    }
    syFrac = THREE.MathUtils.lerp(0.64, 0.66, wAct4)
    fitW = THREE.MathUtils.lerp(1.95, 2.6, wAct4)
    if (isPour > 0.01) fitW = THREE.MathUtils.lerp(fitW, 2.5, isPour)
    fitFrac = 0.92
  }

  const dist = fitW / fitFrac / (2 * tanHalf * aspect)
  const pos = P.clone().addScaledVector(dirToCam, dist)

  const right = new THREE.Vector3().crossVectors(UP_WORLD, dirToCam).normalize()
  const up = new THREE.Vector3().crossVectors(dirToCam, right).normalize()
  const dx = (2 * sxFrac - 1) * dist * tanHalf * aspect
  const dy = (1 - 2 * syFrac) * dist * tanHalf
  const aim = P.clone().addScaledVector(right, -dx).addScaledVector(up, -dy)

  camera.position.copy(pos)
  camera.lookAt(aim)
  camera.fov = c.fov
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

function Rig({ ctl }) {
  useFrame(({ camera }) => {
    const c = ctl.cam
    if (camera.aspect < 1.1) applyPortraitFrame(camera, c)
    else applyCameraFrame(camera, c)
  }, -1)
  return null
}

/* ------------------------------------------------------------------ */
/* Canvas / GL setup                                                   */
/* ------------------------------------------------------------------ */

function GlSetup({ onContextLost, shared, ctl, quality }) {
  const { gl, scene } = useThree()
  const levelRef = useRef(null)
  const landRef = useRef([1.8, -0.35])

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = 1.0
    gl.outputColorSpace = THREE.SRGBColorSpace
    gl.shadowMap.enabled = true
    gl.shadowMap.type = THREE.PCFShadowMap
    gl.shadowMap.autoUpdate = false
    scene.fog = null

    const canvas = gl.domElement
    const onLost = (e) => {
      e.preventDefault()
      if (onContextLost) onContextLost()
    }
    canvas.addEventListener('webglcontextlost', onLost)

    if (import.meta.env.DEV && typeof window !== 'undefined') {
      window.__three = { gl, scene }
      window.__ctl = ctl
    }

    return () => {
      canvas.removeEventListener('webglcontextlost', onLost)
    }
  }, [gl, scene, onContextLost, ctl])

  void quality

  return (
    <>
      <Rig ctl={ctl} />
      <SceneEnvironment shared={shared} />
      <KitchenSet quality={quality} ctl={ctl}>
        <PurifierAssembly
          shared={shared}
          ctl={ctl}
          impactXZ={() => landRef.current}
        />
        <FaucetModel />
        <GlassAssembly ctl={ctl} shared={shared} levelRef={levelRef} />
        <WaterFlows ctl={ctl} shared={shared} levelRef={levelRef} landRef={landRef} />
      </KitchenSet>
      <MicroStage ctl={ctl} />
      <RefractionPipeline shared={shared} quality={quality} ctl={ctl} />
    </>
  )
}

export default function Hero3D({
  ctl: ctlProp = null,
  quality = 'high',
  active = true,
  onContextLost,
  still = false,
}) {
  const fallbackCtl = useMemo(() => {
    const c = createController()
    c.tap = 1
    c.kFill = 0.45
    return c
  }, [])
  const ctl = ctlProp || fallbackCtl
  const shared = useMemo(() => createRefractUniforms(), [])
  const initialCam = ctl.cam || CAM_SPECS.act1

  return (
    <Canvas
      shadows={false}
      dpr={1}
      frameloop={active ? 'always' : 'never'}
      camera={{
        fov: initialCam.fov || 31,
        near: 0.05,
        far: 180,
        position: [initialCam.x, initialCam.y, initialCam.z],
      }}
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        stencil: false,
        preserveDrawingBuffer: !!still,
      }}
      style={{ width: '100%', height: '100%', display: 'block' }}
    >
      <Suspense fallback={null}>
        <GlSetup onContextLost={onContextLost} shared={shared} ctl={ctl} quality={quality} />
      </Suspense>
    </Canvas>
  )
}
