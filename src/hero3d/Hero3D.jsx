/* eslint-disable react-hooks/immutability */
// CRYSTAL hero — one real-time Three.js scene for the whole film.
// Kitchen stage at the origin, microscopic stage below it, studio stage at x = 40.
// Every value is read from `ctl`, which GSAP ScrollTrigger animates on scroll.
import { Suspense, useCallback, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, MeshTransmissionMaterial, Preload, useGLTF } from '@react-three/drei'
import MicroStage from './MicroStage.jsx'
import { STAGE_X } from './controller.js'
import { makeBrandTexture, makeMarbleTexture, makePanelTexture } from './textures.js'

const PURIFIER_POS = [1.83, 0, -0.38]
const PURIFIER_ROT = -0.26
const PURIFIER_SCALE = 0.92
// Pour lands in the intake basin on top of the purifier (filter top), world coords.
const BASIN = [1.70, 1.955, -0.17]

/* ------------------------------------------------------------------ */
/* Shaders for water streams                                           */
/* ------------------------------------------------------------------ */
const STREAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const STREAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vV;
  float streak(float v, float x, float speed, float scale, float t) {
    return smoothstep(0.55, 0.96, fract(v * scale + uTime * speed + 0.1 * sin(x * 6.2831 + v * 9.0 + t)));
  }
  void main() {
    float x = vUv.x;
    float v = 1.0 - vUv.y;
    float fres = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
    float s1 = streak(v, x, 1.05, 2.2, uTime * 0.6);
    float s2 = smoothstep(0.68, 0.98, fract(v * 4.2 + uTime * 1.75 + 0.22 * sin(x * 18.85 - uTime * 0.8)));
    float edge = smoothstep(0.0, 0.28, min(x, 1.0 - x));
    float a = uOpacity * clamp(0.15 + 0.36 * s1 + 0.24 * s2 + 0.4 * fres, 0.0, 0.9) * (0.72 + 0.28 * edge);
    vec3 col = mix(uColorB, uColorA, clamp(0.3 + 0.4 * s2 + 0.42 * fres, 0.0, 1.0));
    gl_FragColor = vec4(col, a);
  }
`

function makeStreamMaterial(glow = false) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(glow ? '#8fe4f0' : '#eefcff') },
      uColorB: { value: new THREE.Color(glow ? '#6fd7e8' : '#a3e9f3') },
    },
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  })
}

/* ------------------------------------------------------------------ */
/* Model helpers                                                       */
/* ------------------------------------------------------------------ */
function useModelGeometry(url, name) {
  const { scene } = useGLTF(url)
  return useMemo(() => {
    let geo = null
    scene.traverse((o) => {
      if (o.isMesh && (!name || o.name === name || o.material?.name === name)) geo = o.geometry
    })
    return geo
  }, [scene, name])
}

function PurifierModel({ position, rotation = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF('/models/purifier.glb')
  const brand = useMemo(() => makeBrandTexture(), [])
  const panel = useMemo(() => makePanelTexture(), [])
  const model = useMemo(() => {
    const s = scene.clone(true)
    const mats = {
      GlossBlack: new THREE.MeshPhysicalMaterial({ color: '#0b0c0d', roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.15 }),
      SatinBlack: new THREE.MeshPhysicalMaterial({ color: '#111315', roughness: 0.55, metalness: 0.15, envMapIntensity: 0.7 }),
      Chrome: new THREE.MeshPhysicalMaterial({ color: '#e9eef1', metalness: 1, roughness: 0.1, envMapIntensity: 1.4 }),
      SmokePanel: new THREE.MeshPhysicalMaterial({ color: '#6c7376', roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.15 }),
      PanelGlass: new THREE.MeshPhysicalMaterial({
        map: panel,
        emissiveMap: panel,
        emissive: '#ffffff',
        emissiveIntensity: 0.55,
        color: '#ffffff',
        roughness: 0.06,
        metalness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.2,
      }),
      BrandPlate: new THREE.MeshBasicMaterial({ map: brand, transparent: true, depthWrite: false, toneMapped: false }),
      RedLED: new THREE.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false }),
    }
    s.traverse((o) => {
      if (!o.isMesh) return
      const name = o.material?.name || o.name
      if (mats[name]) o.material = mats[name]
      o.castShadow = !['BrandPlate', 'RedLED'].includes(name)
      o.receiveShadow = true
    })
    return s
  }, [scene, brand, panel])
  return <primitive object={model} position={position} rotation={rotation} scale={scale} />
}

function FaucetModel({ position }) {
  const { scene } = useGLTF('/models/faucet.glb')
  const model = useMemo(() => {
    const s = scene.clone(true)
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#eef2f4', metalness: 1, roughness: 0.065, envMapIntensity: 1.25, clearcoat: 0.35, clearcoatRoughness: 0.06 })
    const satin = new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', metalness: 1, roughness: 0.22, envMapIntensity: 1.0 })
    s.traverse((o) => {
      if (!o.isMesh) return
      o.material = o.material?.name === 'ChromeSatin' ? satin : chrome
      o.castShadow = true
      o.receiveShadow = true
    })
    return s
  }, [scene])
  return <primitive object={model} position={position} />
}

/* ------------------------------------------------------------------ */
/* Real glass (GLB shell) + water body + rippling water surface        */
/* ------------------------------------------------------------------ */
const BUBBLE_SEEDS = Array.from({ length: 9 }, (_, i) => {
  const s = Math.sin(i * 127.1 + 3.7) * 43758.5453
  const r = (n) => {
    const v = Math.sin((i + 1) * n * 12.9898) * 43758.5453
    return v - Math.floor(v)
  }
  return { x: r(1) * 2 - 1, z: r(2) * 2 - 1, ph: r(3), sp: 0.07 + r(4) * 0.08, size: 0.006 + r(5) * 0.007, s: s }
})

function GlassAssembly({ ctl, kind, glassGeo, waterGeo, quality }) {
  const outerRef = useRef()
  const tiltRef = useRef()
  const bodyRef = useRef()
  const bodyMatRef = useRef()
  const surfaceRef = useRef()
  const surfMatRef = useRef()
  const meniscusRef = useRef()
  const bubbleRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])

  const surfaceGeo = useMemo(() => {
    const g = new THREE.RingGeometry(0.001, 1, 48, 6)
    g.rotateX(-Math.PI / 2)
    return g
  }, [])

  useFrame((state) => {
    const outer = outerRef.current
    if (!outer) return
    // Skip all per-frame work for the stage the camera is not looking at.
    const stageActive = kind === 'k' ? ctl.cam.x < 20 && ctl.cam.y > -10 : ctl.cam.x > 20
    if (!stageActive) return
    const t = state.clock.elapsedTime
    const p = kind === 'k' ? ctl.kGlass : ctl.sGlass
    const fill = THREE.MathUtils.clamp(kind === 'k' ? ctl.kFill : ctl.sFill, 0, 1)
    const baseY = 0.108
    const span = 0.877
    const surfaceY = baseY + span * fill

    outer.position.set(p.x, p.y, p.z)
    outer.scale.setScalar(p.scale ?? 1)
    if (tiltRef.current) tiltRef.current.rotation.z = p.tilt ?? 0

    // When the glass tilts to pour, the water reads as a level surface: the top surface
    // stays near-horizontal and the body thins out so it does not look like a solid block.
    const tiltAmt = Math.min(1, Math.abs(p.tilt ?? 0) / 1.0)
    if (bodyMatRef.current) bodyMatRef.current.opacity = 0.32 * (1 - 0.78 * tiltAmt)
    if (surfMatRef.current) surfMatRef.current.opacity = 0.5 * (1 - 0.25 * tiltAmt)

    if (bodyRef.current) {
      bodyRef.current.visible = fill > 0.004
      bodyRef.current.scale.y = Math.max(fill, 0.004)
    }

    const surf = surfaceRef.current
    if (surf) {
      surf.visible = fill > 0.006
      surf.position.y = surfaceY
      surf.rotation.z = -(p.tilt ?? 0) * 0.9
      const R = 0.279 + 0.044 * fill
      surf.scale.set(R, 1, R)
      if (meniscusRef.current) {
        meniscusRef.current.visible = fill > 0.01
        meniscusRef.current.position.y = surfaceY
        meniscusRef.current.scale.set(R * 0.985, 1, R * 0.985)
        meniscusRef.current.material.opacity = 0.16 * (1 - 0.6 * tiltAmt)
      }

      // Ripple vertex displacement: gentle ambient swell plus rings from the falling stream.
      const impactZ = kind === 'k' ? 0.04 : -0.166
      const strength = kind === 'k' ? ctl.tap : ctl.disp * (fill > 0.02 ? 1 : 0)
      const ix = 0
      const iz = impactZ / R
      const pos = surfaceGeo.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i)
        const z = pos.getZ(i)
        let y = (Math.sin(x * 6.5 + t * 1.35) + Math.cos(z * 5.6 - t * 1.1)) * 0.0011
        if (strength > 0.01) {
          const dx = x - ix
          const dz = z - iz
          const d = Math.sqrt(dx * dx + dz * dz)
          y += 0.0052 * strength * Math.sin(d * 17 - t * 10.5) * Math.exp(-d * 2.1)
          y += 0.0026 * strength * Math.sin(d * 28 - t * 14.0) * Math.exp(-d * 3.4)
        }
        pos.setY(i, y)
      }
      pos.needsUpdate = true
      surfaceGeo.computeVertexNormals()
    }

    // Slow air bubbles rising inside the water.
    if (bubbleRef.current) {
      for (let i = 0; i < BUBBLE_SEEDS.length; i++) {
        const b = BUBBLE_SEEDS[i]
        const visible = fill > 0.1
        const life = (t * b.sp + b.ph) % 1
        const y = baseY + 0.02 + life * (span * fill - 0.05)
        const rad = 0.268 + Math.max(0, (y - baseY) / span) * 0.05
        dummy.position.set(b.x * rad * 0.62, y, b.z * rad * 0.62)
        dummy.scale.setScalar(visible ? b.size * (0.7 + 0.4 * Math.sin(life * 9 + i)) : 0)
        dummy.updateMatrix()
        bubbleRef.current.setMatrixAt(i, dummy.matrix)
      }
      bubbleRef.current.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group ref={outerRef}>
      <group ref={tiltRef} position={[0, 0.5, 0]}>
        <group position={[0, -0.5, 0]}>
          <mesh geometry={glassGeo}>
            {quality !== 'high' ? (
              // Medium and low tiers: real glass geometry with a light transparent material, no extra render pass.
              <meshPhysicalMaterial
                color="#eef9fb"
                roughness={0.03}
                metalness={0}
                clearcoat={1}
                clearcoatRoughness={0.03}
                envMapIntensity={1.6}
                transparent
                opacity={0.3}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            ) : (
              <MeshTransmissionMaterial
                backside={false}
                thickness={0.34}
                samples={1}
                resolution={128}
                transmission={1}
                roughness={0.022}
                ior={1.5}
                chromaticAberration={0.012}
                anisotropy={0.1}
                distortion={0}
                distortionScale={0.2}
                temporalDistortion={0}
                color="#ffffff"
                attenuationColor="#c8f1f7"
                attenuationDistance={3.0}
                clearcoat={1}
                clearcoatRoughness={0.04}
                envMapIntensity={1.05}
              />
            )}
          </mesh>

          {/* Water body: GLB shell fitted to the inner wall, height = fill level */}
          <mesh ref={bodyRef} geometry={waterGeo} position={[0, 0.108, 0]} scale={[1, 0.001, 1]} visible={false}>
            <meshPhysicalMaterial
              ref={bodyMatRef}
              transparent
              opacity={0.32}
              color="#8fd6e2"
              roughness={0.035}
              metalness={0}
              clearcoat={1}
              clearcoatRoughness={0.04}
              ior={1.333}
              envMapIntensity={1.5}
              depthWrite={false}
              side={THREE.DoubleSide}
            />
          </mesh>

          {/* Rippling top surface */}
          <mesh ref={surfaceRef} geometry={surfaceGeo} position={[0, 0.108, 0]} visible={false}>
            <meshPhysicalMaterial
              ref={surfMatRef}
              transparent
              opacity={0.5}
              color="#c4eef5"
              roughness={0.015}
              metalness={0}
              clearcoat={1}
              clearcoatRoughness={0.02}
              envMapIntensity={2.0}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Bright meniscus line where the water meets the glass wall */}
          <mesh ref={meniscusRef} rotation={[Math.PI / 2, 0, 0]} visible={false} renderOrder={3}>
            <torusGeometry args={[1, 0.007, 8, 72]} />
            <meshBasicMaterial color="#eafdff" transparent opacity={0.16} depthWrite={false} fog={false} />
          </mesh>

          {/* Tiny air bubbles */}
          <instancedMesh ref={bubbleRef} args={[undefined, undefined, BUBBLE_SEEDS.length]} frustumCulled={false}>
            <sphereGeometry args={[1, 12, 8]} />
            <meshBasicMaterial color="#e8fdff" transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
          </instancedMesh>
        </group>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Water jet (tap stream and dispense stream)                          */
/* ------------------------------------------------------------------ */
function Jet({ ctl, mode }) {
  const meshRef = useRef()
  const glowRef = useRef()
  const isTap = mode === 'tap'
  const geo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1.38, 1, 18, 36, true)
    g.translate(0, -0.5, 0)
    return g
  }, [])
  const mat = useMemo(() => makeStreamMaterial(false), [])
  const glowMat = useMemo(() => makeStreamMaterial(true), [])
  const top = isTap ? [0, 1.378, 0.14] : [STAGE_X, 1.178, 0.714]
  const radius = isTap ? 0.0118 : 0.0165

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const strength = isTap ? ctl.tap : ctl.disp
    mat.uniforms.uTime.value = t
    glowMat.uniforms.uTime.value = t
    mat.uniforms.uOpacity.value = strength
    // Thin, soft halo only: a wide additive glow read as neon.
    glowMat.uniforms.uOpacity.value = strength * 0.3
    const p = isTap ? ctl.kGlass : ctl.sGlass
    const fill = isTap ? ctl.kFill : ctl.sFill
    const surfaceY = (p.y ?? 0) + 0.108 + 0.877 * fill
    const len = Math.max(0.03, top[1] - surfaceY)
    const m = meshRef.current
    const g = glowRef.current
    if (m) {
      m.visible = strength > 0.012
      m.scale.set(radius, len * strength, radius)
      m.rotation.z = Math.sin(t * 2.7) * 0.004
    }
    if (g) {
      g.visible = strength > 0.012
      g.scale.set(radius * 1.6, len * strength, radius * 1.6)
      g.rotation.z = Math.sin(t * 2.7) * 0.004
    }
  })

  return (
    <group position={top}>
      <mesh ref={meshRef} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={5} />
      <mesh ref={glowRef} geometry={geo} material={glowMat} visible={false} frustumCulled={false} renderOrder={4} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* 3D droplets: falling drops near the tap + splashes at each impact   */
/* ------------------------------------------------------------------ */
function DropletMaterial() {
  return (
    <meshPhysicalMaterial
      color="#dcf7fb"
      roughness={0.04}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.02}
      envMapIntensity={1.6}
      transparent
      opacity={0.85}
    />
  )
}

function FallingDrops({ ctl }) {
  const count = 10
  const ref = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        ph: (i * 0.618) % 1,
        sp: 0.42 + ((i * 37) % 10) * 0.035,
        ang: i * 2.399,
        rad: 0.045 + ((i * 53) % 7) * 0.012,
        size: 0.004 + ((i * 29) % 5) * 0.0014,
      })),
    []
  )
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const s = ctl.tap
    const surfaceY = ctl.kGlass.y + 0.108 + 0.877 * ctl.kFill
    for (let i = 0; i < count; i++) {
      const d = seeds[i]
      const life = (t * d.sp + d.ph) % 1
      const y = 1.36 - life * (1.36 - surfaceY)
      dummy.position.set(Math.cos(d.ang) * d.rad * (0.4 + life), y, 0.14 + Math.sin(d.ang) * d.rad * (0.4 + life))
      dummy.scale.setScalar(s > 0.05 && y > surfaceY + 0.01 ? d.size * s : 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={5}>
      <sphereGeometry args={[1, 12, 8]} />
      <DropletMaterial />
    </instancedMesh>
  )
}

function SplashDrops({ ctl, mode }) {
  const count = mode === 'pour' ? 14 : 10
  const ref = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        ph: (i * 0.571 + 0.13) % 1,
        sp: 0.5 + ((i * 41) % 9) * 0.04,
        ang: i * 2.399 + 0.6,
        r: 0.035 + ((i * 23) % 6) * 0.014,
        up: 0.05 + ((i * 31) % 5) * 0.016,
        size: 0.006 + ((i * 19) % 4) * 0.0018,
      })),
    [count]
  )
  useFrame((state) => {
    const t = state.clock.elapsedTime
    let cx
    let cy
    let cz
    let strength
    let gravity
    let spread
    let upK = 1
    if (mode === 'tap') {
      const p = ctl.kGlass
      cx = p.x
      cy = p.y + 0.112 + 0.877 * ctl.kFill
      cz = p.z + 0.04
      strength = ctl.tap
      gravity = 0.13
      spread = 1.0
    } else if (mode === 'pour') {
      cx = BASIN[0]
      cy = BASIN[1]
      cz = BASIN[2]
      strength = ctl.pour
      gravity = 0.07
      spread = 0.3
      upK = 0.5
    } else {
      const p = ctl.sGlass
      cx = p.x
      cy = p.y + 0.108 + 0.877 * ctl.sFill
      cz = p.z - 0.166
      strength = ctl.disp * (ctl.sFill > 0.02 ? 1 : 0)
      gravity = 0.14
      spread = 1.0
    }
    for (let i = 0; i < count; i++) {
      const d = seeds[i]
      const life = (t * d.sp + d.ph) % 1
      const out = d.r * spread * (0.25 + life * 1.4)
      const yy = d.up * upK * Math.sin(Math.min(1, life * 1.35) * Math.PI) - gravity * life * life
      dummy.position.set(cx + Math.cos(d.ang) * out, cy + Math.max(-0.004, yy), cz + Math.sin(d.ang) * out)
      dummy.scale.setScalar(strength > 0.05 ? d.size * strength * (1 - life * 0.55) : 0)
      dummy.updateMatrix()
      ref.current.setMatrixAt(i, dummy.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={6}>
      <sphereGeometry args={[1, 12, 8]} />
      <DropletMaterial />
    </instancedMesh>
  )
}

/* ------------------------------------------------------------------ */
/* Pour stream: one fixed tube mesh whose vertices follow the          */
/* lip -> basin curve each frame (no per-frame geometry allocation).   */
/* ------------------------------------------------------------------ */
const POUR_SEG = 22
const POUR_RAD = 8

function PourStream({ ctl }) {
  const meshRef = useRef()
  const mat = useMemo(() => makeStreamMaterial(false), [])
  const pts = useMemo(() => [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], [])
  const curve = useMemo(() => new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), [pts])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const n = (POUR_SEG + 1) * (POUR_RAD + 1)
    const uv = new Float32Array(n * 2)
    for (let i = 0; i <= POUR_SEG; i++) {
      for (let j = 0; j <= POUR_RAD; j++) {
        const k = i * (POUR_RAD + 1) + j
        uv[k * 2] = j / POUR_RAD
        uv[k * 2 + 1] = 1 - i / POUR_SEG
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const index = []
    for (let i = 0; i < POUR_SEG; i++) {
      for (let j = 0; j < POUR_RAD; j++) {
        const a = i * (POUR_RAD + 1) + j
        const b = a + POUR_RAD + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
    }
    g.setIndex(index)
    return g
  }, [])
  const tmp = useMemo(
    () => ({
      p: new THREE.Vector3(),
      t: new THREE.Vector3(),
      n: new THREE.Vector3(),
      b: new THREE.Vector3(),
      ref: new THREE.Vector3(0, 0, 1),
    }),
    []
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    mat.uniforms.uTime.value = t
    const s = ctl.pour
    mat.uniforms.uOpacity.value = s
    const mesh = meshRef.current
    if (!mesh) return
    const show = s > 0.012 && ctl.cam.x < 20
    mesh.visible = show
    if (!show) return

    // Lip rim of the tilted glass (same pivot as GlassAssembly: y = 0.5).
    const g = ctl.kGlass
    const ct = Math.cos(g.tilt)
    const st = Math.sin(g.tilt)
    const lx = 0.335
    const ly = 0.485
    const lipX = g.x + lx * ct - ly * st
    const lipY = g.y + 0.5 + lx * st + ly * ct
    const lipZ = g.z + 0.02

    pts[0].set(lipX, lipY, lipZ)
    pts[1].set(lipX + 0.1, lipY + 0.03, lipZ - 0.14)
    pts[2].set(BASIN[0] - 0.02, BASIN[1] + 0.3, BASIN[2] + 0.16)
    pts[3].set(BASIN[0], BASIN[1], BASIN[2])

    const pos = geo.attributes.position
    const nor = geo.attributes.normal
    const grow = 0.55 + 0.45 * s
    for (let i = 0; i <= POUR_SEG; i++) {
      const u = i / POUR_SEG
      curve.getPoint(u, tmp.p)
      curve.getTangent(u, tmp.t)
      tmp.n.crossVectors(tmp.t, tmp.ref)
      if (tmp.n.lengthSq() < 1e-6) tmp.n.set(1, 0, 0)
      tmp.n.normalize()
      tmp.b.crossVectors(tmp.t, tmp.n).normalize()
      // Stream thins as it falls, then spreads a little at impact.
      const r = 0.027 * (0.92 - 0.22 * u + 0.25 * u * u) * grow
      for (let j = 0; j <= POUR_RAD; j++) {
        const phi = (j / POUR_RAD) * Math.PI * 2
        const cx = Math.cos(phi)
        const sy = Math.sin(phi)
        const ox = tmp.n.x * cx + tmp.b.x * sy
        const oy = tmp.n.y * cx + tmp.b.y * sy
        const oz = tmp.n.z * cx + tmp.b.z * sy
        const k = i * (POUR_RAD + 1) + j
        pos.setXYZ(k, tmp.p.x + ox * r, tmp.p.y + oy * r, tmp.p.z + oz * r)
        nor.setXYZ(k, ox, oy, oz)
      }
    }
    pos.needsUpdate = true
    nor.needsUpdate = true
  })

  return <mesh ref={meshRef} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={6} />
}

/* ------------------------------------------------------------------ */
/* Kitchen stage                                                       */
/* ------------------------------------------------------------------ */
function lathe(points, seg = 48) {
  const pts = points.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y))
  const g = new THREE.LatheGeometry(pts, seg)
  g.computeVertexNormals()
  return g
}

function KitchenStage({ ctl, quality }) {
  const glassGeo = useModelGeometry('/models/glass.glb', 'Glass')
  const waterGeo = useModelGeometry('/models/water.glb', 'WaterBody')
  const marble = useMemo(() => makeMarbleTexture(), [])
  const groupRef = useRef()
  const keyRef = useRef()
  const fillRef = useRef()
  const spotRef = useRef()

  const vaseGeo = useMemo(
    () =>
      lathe([
        [0.001, 0], [0.11, 0], [0.145, 0.05], [0.155, 0.2], [0.13, 0.33], [0.07, 0.4], [0.062, 0.46], [0.075, 0.475], [0.001, 0.475],
      ]),
    []
  )
  const shelfJarGeo = useMemo(
    () => lathe([[0.001, 0], [0.075, 0], [0.095, 0.04], [0.1, 0.17], [0.07, 0.24], [0.055, 0.27], [0.062, 0.285], [0.001, 0.285]]),
    []
  )
  const bowlGeo = useMemo(
    () => lathe([[0.001, 0], [0.07, 0.005], [0.13, 0.05], [0.16, 0.1], [0.145, 0.1], [0.115, 0.055], [0.06, 0.018], [0.001, 0.016]]),
    []
  )

  useFrame(() => {
    // Directional lights are global, so kitchen lights only run while the camera is in the kitchen.
    const inKitchen = ctl.cam.x < 20 && ctl.cam.y > -10
    // Hide the whole stage when the camera is elsewhere: no draw calls, no shadow passes.
    if (groupRef.current) groupRef.current.visible = inKitchen
    if (keyRef.current) {
      keyRef.current.intensity = inKitchen ? 1.6 : 0
      keyRef.current.castShadow = inKitchen && quality !== 'low'
    }
    if (fillRef.current) fillRef.current.intensity = inKitchen ? 0.32 : 0
    if (spotRef.current) spotRef.current.intensity = inKitchen ? 7 : 0
  })

  return (
    <group ref={groupRef}>
      {/* Room shell */}
      <mesh position={[0.4, 2.3, -2.62]} receiveShadow>
        <boxGeometry args={[16, 8, 0.2]} />
        <meshStandardMaterial color="#b4a591" roughness={0.95} />
      </mesh>
      {/* Dark veined stone panel behind the tap and glass: gives the clear glass real contrast to refract */}
      <mesh position={[0.16, 1.1, -2.08]} receiveShadow>
        <boxGeometry args={[2.32, 2.2, 0.07]} />
        <meshPhysicalMaterial map={marble} color="#7c8883" roughness={0.4} metalness={0} clearcoat={0.35} clearcoatRoughness={0.22} envMapIntensity={0.75} />
      </mesh>

      {/* Bright window with frame and mullions */}
      <group position={[-1.9, 1.98, -2.44]}>
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[1.56, 2.02]} />
          <meshBasicMaterial color="#ffe8c2" toneMapped={false} fog={false} />
        </mesh>
        <mesh position={[0, 0, 0.03]}>
          <boxGeometry args={[0.035, 2.06, 0.05]} />
          <meshStandardMaterial color="#4a4038" roughness={0.5} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0.1, 0.03]}>
          <boxGeometry args={[1.6, 0.035, 0.05]} />
          <meshStandardMaterial color="#4a4038" roughness={0.5} metalness={0.4} />
        </mesh>
        {[-0.8, 0.8].map((x) => (
          <mesh key={x} position={[x, 0, 0.03]}>
            <boxGeometry args={[0.06, 2.1, 0.1]} />
            <meshStandardMaterial color="#5b4f45" roughness={0.5} metalness={0.3} />
          </mesh>
        ))}
        {[-1.03, 1.03].map((y) => (
          <mesh key={y} position={[0, y, 0.03]}>
            <boxGeometry args={[1.66, 0.06, 0.1]} />
            <meshStandardMaterial color="#5b4f45" roughness={0.5} metalness={0.3} />
          </mesh>
        ))}
      </group>
      {/* Window sill */}
      <mesh position={[-1.9, 0.93, -2.3]} castShadow receiveShadow>
        <boxGeometry args={[1.9, 0.06, 0.24]} />
        <meshPhysicalMaterial color="#e2d8c9" roughness={0.4} clearcoat={0.3} />
      </mesh>

      {/* Tall dark cabinetry on the right with brass pulls */}
      <group position={[3.15, 1.95, -2.3]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[3.1, 3.0, 0.42]} />
          <meshStandardMaterial color="#2e3834" roughness={0.6} />
        </mesh>
        {[2.2, 3.15, 4.1].map((x) => (
          <group key={x}>
            <mesh position={[x - 3.15 - 0.46, 0, 0.216]}>
              <boxGeometry args={[0.012, 2.9, 0.004]} />
              <meshStandardMaterial color="#28302d" roughness={0.7} />
            </mesh>
            <mesh position={[x - 3.15 - 0.34, -0.25, 0.24]}>
              <boxGeometry args={[0.026, 0.36, 0.03]} />
              <meshStandardMaterial color="#c8a66a" roughness={0.3} metalness={1} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Oak open shelf with ceramics */}
      <mesh position={[0.45, 2.26, -2.18]} castShadow receiveShadow>
        <boxGeometry args={[2.0, 0.055, 0.32]} />
        <meshStandardMaterial color="#b78d5f" roughness={0.55} />
      </mesh>
      <mesh position={[-0.3, 2.05, -2.27]} castShadow>
        <boxGeometry args={[0.04, 0.36, 0.2]} />
        <meshStandardMaterial color="#2e3633" roughness={0.6} />
      </mesh>
      <mesh position={[1.2, 2.05, -2.27]} castShadow>
        <boxGeometry args={[0.04, 0.36, 0.2]} />
        <meshStandardMaterial color="#2e3633" roughness={0.6} />
      </mesh>
      <mesh geometry={shelfJarGeo} position={[0.05, 2.29, -2.19]} castShadow>
        <meshPhysicalMaterial color="#ddd3c4" roughness={0.35} clearcoat={0.35} clearcoatRoughness={0.3} />
      </mesh>
      <mesh geometry={bowlGeo} position={[0.78, 2.29, -2.2]} castShadow>
        <meshPhysicalMaterial color="#dcd3c4" roughness={0.4} clearcoat={0.3} clearcoatRoughness={0.35} />
      </mesh>

      {/* Marble counter */}
      <mesh position={[0.4, -0.05, -0.42]} receiveShadow>
        <boxGeometry args={[10.0, 0.1, 4.3]} />
        <meshPhysicalMaterial map={marble} color="#e9e1d5" roughness={0.3} metalness={0} clearcoat={0.5} clearcoatRoughness={0.18} envMapIntensity={0.8} />
      </mesh>
      {/* Counter front and cabinet below */}
      <mesh position={[0.4, -0.52, 1.6]} receiveShadow>
        <boxGeometry args={[10.0, 0.9, 0.1]} />
        <meshStandardMaterial color="#87735f" roughness={0.62} />
      </mesh>

      {/* Ceramic vessel on the counter, left of the tap */}
      <mesh geometry={vaseGeo} position={[-1.62, 0, -1.25]} scale={1.05} castShadow receiveShadow>
        <meshPhysicalMaterial color="#d6cab9" roughness={0.46} clearcoat={0.3} clearcoatRoughness={0.35} />
      </mesh>

      {/* Products */}
      <PurifierModel position={PURIFIER_POS} rotation={[0, PURIFIER_ROT, 0]} scale={PURIFIER_SCALE} />
      <FaucetModel position={[-0.02, 0, -0.02]} />

      <GlassAssembly ctl={ctl} kind="k" glassGeo={glassGeo} waterGeo={waterGeo} quality={quality} />

      <Jet ctl={ctl} mode="tap" />
      <FallingDrops ctl={ctl} />
      <SplashDrops ctl={ctl} mode="tap" />
      <PourStream ctl={ctl} />
      <SplashDrops ctl={ctl} mode="pour" />

      <ContactShadows position={[0.55, 0.004, 0.0]} scale={6.2} far={1.35} blur={2.4} opacity={0.55} resolution={256} frames={1} color="#14272d" />

      {/* Lights */}
      <directionalLight
        ref={keyRef}
        position={[-2.9, 4.6, 3.7]}
        intensity={1.6}
        color="#ffe9cc"
        castShadow
        shadow-mapSize={[quality === 'low' ? 256 : 512, quality === 'low' ? 256 : 512]}
        shadow-camera-left={-4.5}
        shadow-camera-right={4.5}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-1.5}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight ref={fillRef} position={[3.4, 2.4, 3.2]} intensity={0.32} color="#d4eaf5" />
      <pointLight ref={spotRef} position={[-1.85, 2.0, -1.75]} intensity={7} distance={6.5} decay={2} color="#ffdcae" />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Studio stage (x = 40)                                               */
/* ------------------------------------------------------------------ */
const STUDIO_BG_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const STUDIO_BG_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    float up = clamp(vDir.y, 0.0, 1.0);
    vec3 horizon = vec3(0.80, 0.885, 0.905);
    vec3 high = vec3(0.93, 0.965, 0.975);
    vec3 col = mix(horizon, high, smoothstep(0.0, 0.55, up));
    float glow = pow(max(0.0, dot(normalize(vDir), normalize(vec3(0.1, 0.3, -0.95)))), 4.0);
    col += vec3(0.04, 0.045, 0.045) * glow;
    gl_FragColor = vec4(col, 1.0);
  }
`

function StudioStage({ ctl, quality }) {
  const glassGeo = useModelGeometry('/models/glass.glb', 'Glass')
  const waterGeo = useModelGeometry('/models/water.glb', 'WaterBody')
  const groupRef = useRef()
  const keyRef = useRef()
  const fillRef = useRef()
  const rimRef = useRef()

  const bgMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STUDIO_BG_VERT,
        fragmentShader: STUDIO_BG_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  )
  // Unlit sweep floor, colour-matched to the cyclorama horizon so there is no hard seam.
  const floorMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          varying vec2 vUv;
          void main(){
            vec3 far = vec3(0.80, 0.885, 0.905);
            vec3 near = vec3(0.70, 0.805, 0.838);
            vec3 col = mix(near, far, smoothstep(0.35, 1.0, vUv.y));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    []
  )

  useFrame(() => {
    const inStudio = ctl.cam.x > 20
    if (groupRef.current) groupRef.current.visible = inStudio
    if (keyRef.current) {
      keyRef.current.intensity = inStudio ? 1.75 : 0
      keyRef.current.castShadow = inStudio && quality !== 'low'
    }
    if (fillRef.current) fillRef.current.intensity = inStudio ? 0.5 : 0
    if (rimRef.current) rimRef.current.intensity = inStudio ? 0.85 : 0
  })

  return (
    <group ref={groupRef}>
      {/* Seamless cyclorama shell and a quiet ice-grey floor */}
      <mesh position={[STAGE_X, -0.09, 0.2]} material={bgMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[26, 40, 28]} />
      </mesh>
      <mesh position={[STAGE_X, -0.09, -2]} rotation={[-Math.PI / 2, 0, 0]} material={floorMat} receiveShadow>
        <planeGeometry args={[80, 80]} />
      </mesh>
      {/* Low round plinth; its top is at y = 0 so products sit exactly on it */}
      <mesh position={[STAGE_X, -0.045, 0.35]} receiveShadow>
        <cylinderGeometry args={[2.25, 2.3, 0.09, 96]} />
        <meshPhysicalMaterial color="#f0f6f7" roughness={0.24} metalness={0} clearcoat={0.8} clearcoatRoughness={0.2} envMapIntensity={0.85} />
      </mesh>
      <mesh position={[STAGE_X, -0.038, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.28, 0.007, 8, 120]} />
        <meshBasicMaterial color="#7fd6e2" transparent opacity={0.5} fog={false} />
      </mesh>
      {/* Restrained halo rings behind the product */}
      <mesh position={[STAGE_X, 1.26, -2.5]}>
        <torusGeometry args={[1.65, 0.008, 8, 120]} />
        <meshBasicMaterial color="#8fdfe9" transparent opacity={0.48} fog={false} />
      </mesh>
      <mesh position={[STAGE_X, 1.26, -2.54]}>
        <torusGeometry args={[2.05, 0.006, 8, 120]} />
        <meshBasicMaterial color="#9fe6ef" transparent opacity={0.26} fog={false} />
      </mesh>

      <PurifierModel position={[STAGE_X, 0, 0]} rotation={[0, 0, 0]} />
      <GlassAssembly ctl={ctl} kind="s" glassGeo={glassGeo} waterGeo={waterGeo} quality={quality} />

      <Jet ctl={ctl} mode="disp" />
      <SplashDrops ctl={ctl} mode="disp" />

      <ContactShadows position={[STAGE_X + 0.22, 0.003, 0.6]} scale={5.2} far={1.9} blur={2.6} opacity={0.42} resolution={256} frames={1} color="#23434d" />

      <directionalLight
        ref={keyRef}
        position={[STAGE_X - 3.2, 5.2, 4.0]}
        intensity={1.75}
        color="#ffffff"
        castShadow
        shadow-mapSize={[quality === 'low' ? 256 : 512, quality === 'low' ? 256 : 512]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4.5}
        shadow-camera-bottom={-1}
        shadow-camera-near={0.5}
        shadow-camera-far={14}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight ref={fillRef} position={[STAGE_X + 3.6, 2.4, 3.0]} intensity={0.5} color="#d5eef6" />
      <directionalLight ref={rimRef} position={[STAGE_X, 3.2, -3.0]} intensity={0.85} color="#c8f1f8" />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Camera rig: one camera, responsive framing, fog and lighting state  */
/* ------------------------------------------------------------------ */
function Rig({ ctl, fogRef }) {
  const { camera, size } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])

  useFrame(() => {
    const aspect = size.width / size.height
    const portrait = aspect < 0.8
    const pull = aspect >= 1.25 ? 1 : Math.min(2.0, 1 + (1.25 - aspect) * 0.8)
    const c = ctl.cam
    const inMicro = c.y < -12
    const aimY = c.ty + (portrait ? (inMicro ? -0.38 : 0.3) : 0)
    const dx = c.x - c.tx
    const dy = c.y - c.ty
    const dz = c.z - c.tz
    camera.position.set(c.tx + dx * pull, aimY + dy * pull, c.tz + dz * pull)
    target.set(c.tx, aimY, c.tz)
    camera.lookAt(target)
    if (Math.abs(camera.fov - c.fov) > 0.01) {
      camera.fov = c.fov
      camera.updateProjectionMatrix()
    }
    if (fogRef.current) fogRef.current.density = THREE.MathUtils.clamp(ctl.fog, 0, 1) * 0.05
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Adaptive quality: if the frame rate stays low, step quality down    */
/* ------------------------------------------------------------------ */
function PerfGuard({ onSlow }) {
  const s = useRef({ frames: 0, sum: 0, checks: 0 })
  useFrame((_, dt) => {
    const st = s.current
    if (st.checks >= 6) return
    st.frames++
    if (st.frames < 24) return // let shaders compile and textures settle
    st.sum += Math.min(dt, 0.25)
    if (st.frames < 72) return // sample 48 frames
    const avg = st.sum / 48
    st.frames = 24
    st.sum = 0
    st.checks++
    if (avg > 1 / 40) onSlow()
  })
  return null
}

/* ------------------------------------------------------------------ */
/* Canvas wrapper                                                      */
/* ------------------------------------------------------------------ */
export default function Hero3D({ ctl, quality = 'high', active = true, onContextLost }) {
  const fogRef = useRef()
  const [tier, setTier] = useState(quality)
  const handleSlow = useCallback(() => setTier((t) => (t === 'high' ? 'medium' : t === 'medium' ? 'low' : t)), [])
  const dpr = tier === 'high' ? 1 : tier === 'medium' ? 0.8 : 0.65
  return (
    <Canvas
      shadows
      frameloop={active ? 'always' : 'never'}
      dpr={dpr}
      camera={{ fov: 33, near: 0.05, far: 170, position: [-0.9, 1.4, 4.75] }}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance', stencil: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.98
        gl.outputColorSpace = THREE.SRGBColorSpace
        gl.shadowMap.enabled = true
        gl.setClearColor(0x000000, 0)
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault()
          if (onContextLost) onContextLost()
        })
      }}
    >
      <fogExp2 ref={fogRef} attach="fog" args={['#04171f', 0]} />
      <Rig ctl={ctl} fogRef={fogRef} />
      <PerfGuard onSlow={handleSlow} />
      <Suspense fallback={null}>
        <Environment files="/env/studio_small_08_1k.hdr" environmentIntensity={0.72} />
        <KitchenStage ctl={ctl} quality={tier} />
        <MicroStage ctl={ctl} />
        <StudioStage ctl={ctl} quality={tier} />
        <Preload all />
      </Suspense>
    </Canvas>
  )
}

useGLTF.preload('/models/glass.glb')
useGLTF.preload('/models/water.glb')
useGLTF.preload('/models/faucet.glb')
useGLTF.preload('/models/purifier.glb')
