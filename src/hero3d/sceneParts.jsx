/* eslint-disable react-hooks/immutability */
// Reusable CRYSTAL 3D building blocks — shared by the live hero and pre-rendered stills.
// Art direction: one sunlit architectural kitchen, warm limewash plaster, honed veined marble,
// rift oak, pearl & ocean-glass purifier, double-walled crystal tumbler, real refracted water.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import {
  PURIFIER_POS,
  PURIFIER_ROT_Y,
  PURIFIER_SCALE,
  TAP_POS,
  TAP_OUTLET,
  SPOUT_WORLD,
  RESERVOIR_BASE_Y,
  RESERVOIR_H,
} from './constants.js'
import { TiltedWaterSolver } from './waterMath.js'
import { makeEnvEquirectTexture } from './textures.js'
import { getKitchenTextures } from './kitchenTextures.js'
import { makeGlassMaterial, makeWaterMaterial } from './shaders.js'

/* ------------------------------------------------------------------ */
/* Environment map (PMREM for PBR + raw HDR equirect for custom water) */
/* ------------------------------------------------------------------ */

export function SceneEnvironment({ shared, envIntensity = 0.34 }) {
  const { gl, scene } = useThree()
  const pack = useMemo(() => {
    const equirect = makeEnvEquirectTexture(512, 256)
    const pmrem = new THREE.PMREMGenerator(gl)
    pmrem.compileEquirectangularShader()
    const rt = pmrem.fromEquirectangular(equirect)
    pmrem.dispose()
    return { equirect, rt }
  }, [gl])

  useEffect(() => {
    scene.environment = pack.rt.texture
    scene.environmentIntensity = envIntensity
    shared.uEnvTex.value = pack.equirect
    shared.uCausticTex.value = getKitchenTextures().caustic
    shared.uSunDir.value.set(-2.5, 4.0, -5.2).normalize()
  }, [scene, shared, pack, envIntensity])

  useEffect(() => {
    return () => {
      pack.rt.dispose()
      pack.equirect.dispose()
    }
  }, [pack])

  return null
}

/* ------------------------------------------------------------------ */
/* Lighting — real sun through the mullioned window + soft room fills   */
/* ------------------------------------------------------------------ */

export function KitchenLights({ quality = 'high' }) {
  const sunTarget = useMemo(() => new THREE.Object3D(), [])
  const shadowRes = quality === 'high' ? 2048 : 1024
  return (
    <>
      <primitive object={sunTarget} position={[0.9, 0.4, -0.2]} />
      <directionalLight
        position={[-1.6, 4.4, -5.4]}
        target={sunTarget}
        intensity={3.6}
        color="#ffe1b8"
        castShadow
        shadow-mapSize={[shadowRes, shadowRes]}
        shadow-camera-left={-5.5}
        shadow-camera-right={5.5}
        shadow-camera-top={5.5}
        shadow-camera-bottom={-4.5}
        shadow-camera-near={0.5}
        shadow-camera-far={22}
        shadow-bias={-0.0002}
        shadow-normalBias={0.02}
      />
      {/* Gentle frontal room bounce so pearl faces & OLED stay legible without flattening contrast. */}
      <directionalLight position={[-0.6, 2.6, 7.2]} intensity={0.42} color="#fbf0e2" />
      {/* Cool sky fill from the right side. */}
      <directionalLight position={[6.2, 3.0, 2.4]} intensity={0.24} color="#cfe9f6" />
      <hemisphereLight args={['#dceef8', '#9e8b73', 0.26]} />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Kitchen set                                                         */
/* ------------------------------------------------------------------ */

function latheFromPairs(pairs, seg = 64) {
  const pts = pairs.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y))
  return new THREE.LatheGeometry(pts, seg)
}

function makeFlutedVaseGeo() {
  const g = latheFromPairs(
    [
      [0.0, 0.0],
      [0.085, 0.0],
      [0.105, 0.012],
      [0.122, 0.07],
      [0.126, 0.16],
      [0.112, 0.26],
      [0.074, 0.335],
      [0.062, 0.37],
      [0.072, 0.392],
      [0.066, 0.398],
      [0.054, 0.385],
      [0.052, 0.34],
      [0.0, 0.33],
    ],
    96
  )
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    if (r > 0.02 && y < 0.37) {
      const a = Math.atan2(z, x)
      const env = Math.sin(Math.min(1, y / 0.36) * Math.PI) * 0.045
      const k = 1 + env * Math.cos(a * 28)
      pos.setX(i, x * k)
      pos.setZ(i, z * k)
    }
  }
  g.computeVertexNormals()
  return g
}

export function KitchenSet({ quality = 'high', ctl = null, children, lights = true }) {
  const groupRef = useRef()
  const fxRef = useRef()
  const tex = getKitchenTextures()

  const woodDoors = useMemo(() => {
    return [0, 1, 2, 3].map((i) => {
      const m = tex.wood.clone()
      m.needsUpdate = true
      m.repeat.set(0.238, 1.0)
      m.offset.set(i * 0.25 + 0.006, 0)
      return new THREE.MeshStandardMaterial({ map: m, color: '#c8a77f', roughness: 0.5, metalness: 0.0, envMapIntensity: 0.4 })
    })
  }, [tex])

  const mats = useMemo(() => {
    const marbleTop = new THREE.MeshPhysicalMaterial({
      map: tex.marble,
      roughnessMap: tex.marbleRough,
      roughness: 0.95,
      metalness: 0,
      clearcoat: 0.18,
      clearcoatRoughness: 0.34,
      color: '#f2ede3',
      envMapIntensity: 0.42,
    })
    const plaster = new THREE.MeshStandardMaterial({
      map: tex.plaster,
      bumpMap: tex.plaster,
      bumpScale: 0.0065,
      color: '#e4dac6',
      roughness: 0.94,
      metalness: 0,
      envMapIntensity: 0.32,
    })
    const framePaint = new THREE.MeshPhysicalMaterial({ color: '#ece6da', roughness: 0.4, clearcoat: 0.15, envMapIntensity: 0.45 })
    const sillStone = new THREE.MeshPhysicalMaterial({ color: '#e2dacb', roughness: 0.38, clearcoat: 0.2, envMapIntensity: 0.45 })
    const oak = new THREE.MeshStandardMaterial({ map: tex.wood, color: '#c3a37d', roughness: 0.54, envMapIntensity: 0.38 })
    const ceramic = new THREE.MeshPhysicalMaterial({ color: '#e7e0d3', roughness: 0.42, clearcoat: 0.18, clearcoatRoughness: 0.3, envMapIntensity: 0.45 })
    const stoneBowl = new THREE.MeshPhysicalMaterial({ color: '#cfc5b5', roughness: 0.55, clearcoat: 0.1, envMapIntensity: 0.4 })
    const seamDark = new THREE.MeshStandardMaterial({ color: '#2c2319', roughness: 0.9, metalness: 0 })
    const windowPane = new THREE.MeshBasicMaterial({ map: tex.windowGlow, toneMapped: true })
    windowPane.color.setRGB(1.52, 1.48, 1.4)
    const aoMat = new THREE.MeshBasicMaterial({
      color: '#101c22',
      alphaMap: tex.aoSoft,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    })
    const cTex = tex.caustic.clone()
    cTex.needsUpdate = true
    const causticMat = new THREE.MeshBasicMaterial({
      map: cTex,
      alphaMap: tex.causticFade,
      color: '#d9fbf6',
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: true,
    })
    return { marbleTop, plaster, framePaint, sillStone, oak, ceramic, stoneBowl, seamDark, windowPane, aoMat, causticMat, causticTex: cTex }
  }, [tex])

  const vaseGeo = useMemo(() => makeFlutedVaseGeo(), [])
  const bowlGeo = useMemo(
    () =>
      latheFromPairs(
        [
          [0.001, 0.0],
          [0.07, 0.0],
          [0.115, 0.025],
          [0.14, 0.072],
          [0.132, 0.078],
          [0.105, 0.035],
          [0.06, 0.016],
          [0.001, 0.014],
        ],
        64
      ),
    []
  )

  const baseWood = useMemo(() => {
    const m = tex.wood.clone()
    m.needsUpdate = true
    m.repeat.set(0.24, 1.0)
    return new THREE.MeshStandardMaterial({ map: m, color: '#b38e66', roughness: 0.58, envMapIntensity: 0.32 })
  }, [tex])

  useFrame((_, dt) => {
    if (ctl && groupRef.current) {
      groupRef.current.visible = ctl.micro < 0.5
    }
    const d = Math.min(dt, 0.05)
    mats.causticTex.offset.x += d * 0.013
    mats.causticTex.offset.y -= d * 0.009
    if (ctl && mats.causticMat) {
      // Glass caustics + contact AO track the hero glass on the counter.
      const g = ctl.kGlass
      const fill = ctl.kFill ?? 0
      const groundFactor = Math.exp(-Math.max(0, g.y) * 3.2)
      if (fxRef.current) {
        fxRef.current.visible = groundFactor > 0.02
        fxRef.current.position.set(g.x + 0.1, 0.0022, g.z + 0.13)
        const s = 0.95 + g.y * 0.45
        fxRef.current.scale.set(s, s, 1)
        mats.causticMat.opacity = (0.16 + 0.2 * Math.min(1, fill)) * groundFactor
      }
      const aoMesh = groupRef.current ? groupRef.current.getObjectByName('GlassAO') : null
      if (aoMesh) {
        aoMesh.position.set(g.x, 0.0012, g.z)
        const as = 0.78 + Math.max(0, g.y) * 0.7
        aoMesh.scale.set(as, as, 1)
        mats.aoMat.opacity = 0.56 * groundFactor
      }
    }
  })

  return (
    <group ref={groupRef}>
      {lights ? <KitchenLights quality={quality} /> : null}

      {/* Honed marble counter: top face exactly y = 0, front edge at z = 1.26 with oak base cabinets below. */}
      <mesh position={[0, -0.06, -0.68]} receiveShadow material={mats.marbleTop}>
        <boxGeometry args={[18, 0.12, 3.88]} />
      </mesh>
      {/* Shadow reveal under countertop overhang + handleless rift-oak base cabinet doors. */}
      <mesh position={[0, -0.13, 1.16]} material={mats.seamDark}>
        <boxGeometry args={[18, 0.022, 0.04]} />
      </mesh>
      <mesh position={[0, -0.75, -0.72]} material={baseWood} receiveShadow>
        <boxGeometry args={[18, 1.26, 3.72]} />
      </mesh>
      {[-7, -5, -3, -1, 1, 3, 5, 7].map((cx) => (
        <mesh key={cx} position={[cx, -0.755, 1.155]} receiveShadow material={baseWood}>
          <boxGeometry args={[1.982, 1.23, 0.024]} />
        </mesh>
      ))}

      {/* Limewash plaster back wall around window opening x in [-0.85,1.88], y in [0.22,3.25]. */}
      <mesh position={[0, 0.11, -2.62]} castShadow receiveShadow material={mats.plaster}>
        <boxGeometry args={[18, 0.22, 0.16]} />
      </mesh>
      <mesh position={[0, 4.625, -2.62]} castShadow receiveShadow material={mats.plaster}>
        <boxGeometry args={[18, 2.75, 0.16]} />
      </mesh>
      <mesh position={[-4.925, 1.735, -2.62]} castShadow receiveShadow material={mats.plaster}>
        <boxGeometry args={[8.15, 3.03, 0.16]} />
      </mesh>
      <mesh position={[5.44, 1.735, -2.62]} castShadow receiveShadow material={mats.plaster}>
        <boxGeometry args={[7.12, 3.03, 0.16]} />
      </mesh>

      {/* Window panes, outer frame, mullion x = 0.18, transom y = 2.15, deep stone sill. */}
      <mesh position={[0.515, 1.735, -2.66]} material={mats.windowPane}>
        <planeGeometry args={[2.73, 3.03]} />
      </mesh>
      <group position={[0.515, 1.735, -2.575]}>
        {[-1.365 + 0.0425, 1.365 - 0.0425].map((x, i) => (
          <mesh key={`v${i}`} position={[x, 0, 0]} castShadow receiveShadow material={mats.framePaint}>
            <boxGeometry args={[0.085, 3.03, 0.09]} />
          </mesh>
        ))}
        {[-1.515 + 0.0425, 1.515 - 0.0425].map((y, i) => (
          <mesh key={`h${i}`} position={[0, y, 0]} castShadow receiveShadow material={mats.framePaint}>
            <boxGeometry args={[2.73, 0.085, 0.09]} />
          </mesh>
        ))}
        {/* Asymmetric mullion & transom (cast crisp architectural shadow on marble). */}
        <mesh position={[0.18 - 0.515, 0, 0.004]} castShadow receiveShadow material={mats.framePaint}>
          <boxGeometry args={[0.052, 2.86, 0.075]} />
        </mesh>
        <mesh position={[0, 2.15 - 1.735, 0.004]} castShadow receiveShadow material={mats.framePaint}>
          <boxGeometry args={[2.56, 0.046, 0.075]} />
        </mesh>
      </group>
      <mesh position={[0.515, 0.193, -2.44]} castShadow receiveShadow material={mats.sillStone}>
        <boxGeometry args={[2.96, 0.056, 0.32]} />
      </mesh>

      {/* Rift oak tall cabinetry on the far right, handleless shadow-gap reveals. */}
      <group position={[0, 0, 0]}>
        <mesh position={[5.4, 1.8, -2.32]} receiveShadow material={mats.oak}>
          <boxGeometry args={[4.4, 3.6, 0.42]} />
        </mesh>
        {[0, 1, 2, 3].map((i) => {
          const w = 1.08
          const cx = 3.22 + w * 0.5 + i * (w + 0.012)
          return (
            <mesh key={i} position={[cx, 1.8, -2.105]} castShadow receiveShadow material={woodDoors[i]}>
              <boxGeometry args={[w, 3.58, 0.024]} />
            </mesh>
          )
        })}
      </group>

      {/* Slim floating oak shelf on left pier, clear of window and product silhouettes. */}
      <mesh position={[-2.15, 2.15, -2.42]} castShadow receiveShadow material={mats.oak}>
        <boxGeometry args={[1.0, 0.042, 0.25]} />
      </mesh>
      <mesh geometry={vaseGeo} position={[-2.38, 2.171, -2.41]} scale={0.86} castShadow receiveShadow material={mats.ceramic} />
      <mesh geometry={bowlGeo} position={[-1.96, 2.171, -2.42]} scale={0.8} castShadow receiveShadow material={mats.stoneBowl} />

      {/* Static soft grounding AO under purifier & faucet footprints (directional shadows add structure). */}
      <mesh position={[1.95, 0.0008, -0.35]} rotation={[-Math.PI / 2, 0, 0]} scale={[1.85, 1.45, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#1c2a2e" alphaMap={tex.aoSoft} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.0009, 0.02]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.65, 0.65, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial color="#1c2a2e" alphaMap={tex.aoSoft} transparent opacity={0.3} depthWrite={false} />
      </mesh>

      {/* Dynamic hero-glass contact shadow + projected sun caustics (named for lookup). */}
      <mesh name="GlassAO" position={[0.02, 0.0012, 0.16]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.78, 0.78, 1]} material={mats.aoMat} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={fxRef} position={[0.12, 0.0022, 0.29]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.95, 0.95, 1]}>
        <mesh material={mats.causticMat} renderOrder={3}>
          <planeGeometry args={[1.25, 1.25]} />
        </mesh>
      </group>

      {children}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Product models (GLB geometry with bespoke PBR materials, no trans.) */
/* ------------------------------------------------------------------ */

export function FaucetModel({ position = TAP_POS, rotation = [0, 0, 0], scale = 1 }) {
  const { scene } = useGLTF('/models/faucet.glb')
  const model = useMemo(() => {
    const s = scene.clone(true)
    const chrome = new THREE.MeshPhysicalMaterial({
      color: '#eef2f4',
      metalness: 1,
      roughness: 0.065,
      clearcoat: 0.25,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
    })
    const satin = new THREE.MeshPhysicalMaterial({ color: '#dde5ea', metalness: 1, roughness: 0.2, envMapIntensity: 1.2 })
    const dark = new THREE.MeshStandardMaterial({ color: '#182126', roughness: 0.45, metalness: 0.5 })
    s.traverse((o) => {
      if (!o.isMesh) return
      const mn = o.material?.name || ''
      o.material = mn === 'ChromeSatin' ? satin : mn === 'NozzleDark' ? dark : chrome
      o.castShadow = true
      o.receiveShadow = true
    })
    return s
  }, [scene])
  return <primitive object={model} position={position} rotation={rotation} scale={scale} />
}

// Double-walled reservoir glass lathe in local y in [0, 0.27] (inner r 0.40, outer r 0.43).
function makeReservoirGlassGeo() {
  const pairs = [
    [0.0, 0.0],
    [0.39, 0.0],
    [0.418, 0.004],
    [0.43, 0.016],
  ]
  for (let i = 0; i <= 12; i++) {
    pairs.push([0.43, 0.016 + (i / 12) * (0.258 - 0.016)])
  }
  pairs.push([0.429, 0.266], [0.424, 0.27], [0.415, 0.27], [0.405, 0.268], [0.4, 0.262])
  for (let i = 0; i <= 12; i++) {
    pairs.push([0.4, 0.26 - (i / 12) * (0.26 - 0.016)])
  }
  pairs.push([0.395, 0.012], [0.36, 0.011], [0.0, 0.011])
  return latheFromPairs(pairs, 112)
}

// Closed cylinder normalized to local y in [0, 1] with shader attributes for water material.
function makeReservoirWaterGeo() {
  const g = new THREE.CylinderGeometry(0.392, 0.392, 1, 80, 1, false)
  g.translate(0, 0.5, 0)
  const pos = g.attributes.position
  const nor = g.attributes.normal
  const n = pos.count
  const depth = new Float32Array(n)
  const edge = new Float32Array(n)
  const kind = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const y = pos.getY(i)
    const ny = nor.getY(i)
    if (ny > 0.5) {
      const r = Math.hypot(pos.getX(i), pos.getZ(i)) / 0.392
      kind[i] = 1
      edge[i] = THREE.MathUtils.smoothstep(r, 0.86, 1.0)
      depth[i] = 0.5
    } else if (ny < -0.5) {
      kind[i] = 0
      edge[i] = 0
      depth[i] = 0
    } else {
      // Side wall: top ring (y ~ 1) carries aKind = 1 so it rides the same surface wave -> watertight.
      kind[i] = y > 0.99 ? 1 : 0
      edge[i] = y > 0.99 ? 1.0 : 0.0
      depth[i] = 0.42
    }
  }
  g.setAttribute('aDepth', new THREE.BufferAttribute(depth, 1))
  g.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1))
  g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1))
  return g
}

export function PurifierAssembly({
  shared,
  position = PURIFIER_POS,
  rotationY = PURIFIER_ROT_Y,
  scale = PURIFIER_SCALE,
  ctl = null,
  resFill = null, // static number or function for stills
  ripple = null, // reservoir ripple strength override (0..1)
  impactXZ = null, // world [x, z] of pour impact for reservoir ripples
}) {
  const { scene } = useGLTF('/models/purifier.glb')
  const tex = getKitchenTextures()
  const resWaterMesh = useRef()

  const mats = useMemo(() => {
    const pearl = new THREE.MeshPhysicalMaterial({
      color: '#f3f0ea',
      roughness: 0.27,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.85,
    })
    const ocean = new THREE.MeshPhysicalMaterial({
      color: '#16424f',
      roughness: 0.14,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.07,
      envMapIntensity: 1.0,
    })
    const oceanSatin = new THREE.MeshStandardMaterial({ color: '#173540', roughness: 0.42, metalness: 0.15, envMapIntensity: 0.8 })
    const chrome = new THREE.MeshPhysicalMaterial({ color: '#eceff2', metalness: 1, roughness: 0.09, clearcoat: 0.2, envMapIntensity: 1.3 })
    const chromeSatin = new THREE.MeshPhysicalMaterial({ color: '#d7dfe3', metalness: 1, roughness: 0.22, envMapIntensity: 1.1 })
    const dark = new THREE.MeshStandardMaterial({ color: '#16242b', roughness: 0.38, metalness: 0.4, side: THREE.DoubleSide, envMapIntensity: 0.6 })
    const panel = new THREE.MeshPhysicalMaterial({ color: '#08151b', roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 })
    const seam = new THREE.MeshStandardMaterial({
      color: '#1b5c68',
      emissive: '#63e9f6',
      emissiveIntensity: 1.25,
      roughness: 0.3,
    })
    const displayUI = new THREE.MeshBasicMaterial({ map: tex.display, transparent: true, depthWrite: false, toneMapped: true })
    const wordmark = new THREE.MeshBasicMaterial({ map: tex.wordmark, transparent: true, depthWrite: false, toneMapped: true })
    return { PearlSatin: pearl, OceanGlass: ocean, OceanSatin: oceanSatin, Chrome: chrome, ChromeSatin: chromeSatin, SatinDark: dark, PanelGlass: panel, AquaSeam: seam, DisplayUI: displayUI, Wordmark: wordmark }
  }, [tex])

  const model = useMemo(() => {
    const s = scene.clone(true)
    s.traverse((o) => {
      if (!o.isMesh) return
      if (o.name === 'DisplayUI') {
        o.material = mats.DisplayUI
        o.position.z = 0.5795
        o.renderOrder = 4
        o.castShadow = false
        o.receiveShadow = false
        return
      }
      if (o.name === 'Wordmark') {
        o.material = mats.Wordmark
        o.position.z = 0.572
        o.renderOrder = 4
        o.castShadow = false
        o.receiveShadow = false
        return
      }
      const mn = o.material?.name || o.name
      if (mats[mn]) o.material = mats[mn]
      o.castShadow = o.material !== mats.seam
      o.receiveShadow = true
    })
    return s
  }, [scene, mats])

  const resGlassGeo = useMemo(() => makeReservoirGlassGeo(), [])
  const resGlassMat = useMemo(
    () =>
      makeGlassMaterial(shared, {
        refrK: 0.85,
        ior: 1.5,
        rimY: 0.27,
        baseY: 0.0,
        tint: [0.965, 0.995, 0.995],
        reflBoost: 1.1,
      }),
    [shared]
  )

  const resWaterGeo = useMemo(() => makeReservoirWaterGeo(), [])
  const resWaterMat = useMemo(() => {
    const m = makeWaterMaterial(shared, { refrK: 0.9, absorb: [0.68, 0.065, 0.038], meniscus: 0.8 })
    m.uniforms.uTurbidity = { value: 0 }
    return m
  }, [shared])

  useFrame((state) => {
    const time = state.clock.elapsedTime
    const rf = typeof resFill === 'function' ? resFill() : resFill != null ? resFill : ctl ? ctl.resFill : 0.35
    const hScale = Math.max(0.004, RESERVOIR_H * rf)
    if (resWaterMesh.current) {
      resWaterMesh.current.scale.y = hScale
      resWaterMesh.current.visible = rf > 0.01
    }
    const pourAmt = ripple != null ? (typeof ripple === 'function' ? ripple() : ripple) : ctl ? THREE.MathUtils.clamp(ctl.pour * 1.4, 0, 1.2) : 0
    resWaterMat.uniforms.uRipple.value = pourAmt
    const ixz = typeof impactXZ === 'function' ? impactXZ() : impactXZ
    if (ixz) {
      resWaterMat.uniforms.uImpactWorld.value.set(ixz[0], 0, ixz[1])
    } else {
      resWaterMat.uniforms.uImpactWorld.value.set(1.8, 0, -0.35)
    }
    void time
  })

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <primitive object={model} />
      {/* Glass reservoir seated in pearl collar cut-out */}
      <mesh geometry={resGlassGeo} material={resGlassMat} position={[0, 2.22, 0]} userData={{ refractClass: 'glass' }} frustumCulled={false} />
      <mesh position={[0, 2.495, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow material={mats.Chrome}>
        <torusGeometry args={[0.418, 0.0105, 16, 112]} />
      </mesh>
      <mesh
        ref={resWaterMesh}
        geometry={resWaterGeo}
        material={resWaterMat}
        position={[0, RESERVOIR_BASE_Y, 0]}
        scale={[1, 0.08, 1]}
        userData={{ refractClass: 'water' }}
        frustumCulled={false}
      />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Hero tumbler: double-walled GLB glass + local-space solver water    */
/* ------------------------------------------------------------------ */

export function GlassAssembly({
  ctl = null,
  shared,
  pose = null, // static {x,y,z,tilt} for stills (overrides ctl.kGlass)
  fill = null, // static number or () => number (overrides ctl.kFill)
  ripple = null, // number or () => number
  impactWorld = null, // [wx, wy, wz] override for ripple center
  turbidity = 0,
  levelRef = null, // optional shared object receiving surfaceWorldY
  glassMatOverride = null,
  waterMatOverride = null,
  showGlass = true,
  frozenTime = null,
}) {
  const { scene } = useGLTF('/models/glass.glb')
  const glassGeo = useMemo(() => {
    let g = null
    scene.traverse((o) => {
      if (o.isMesh && (!g || o.name === 'Glass')) g = o.geometry
    })
    return g
  }, [scene])

  const outerRef = useRef()
  const waterMeshRef = useRef()

  const { solver, waterGeo } = useMemo(() => {
    const s = new TiltedWaterSolver()
    s.compute(0, 0.08, 0, 0, 0, 0)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(s.positions, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('normal', new THREE.BufferAttribute(s.normals, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aDepth', new THREE.BufferAttribute(s.depths, 1).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aEdge', new THREE.BufferAttribute(s.edges, 1))
    g.setAttribute('aKind', new THREE.BufferAttribute(s.kinds, 1))
    g.setIndex(new THREE.BufferAttribute(s.indices, 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.5)
    return { solver: s, waterGeo: g }
  }, [])

  const glassMat = useMemo(() => {
    return (
      glassMatOverride ||
      makeGlassMaterial(shared, {
        refrK: 1.0,
        ior: 1.5,
        rimY: 1.0,
        baseY: 0.114,
        tint: [0.965, 0.995, 0.995],
        reflBoost: 1.15,
      })
    )
  }, [shared, glassMatOverride])

  const waterMat = useMemo(() => {
    const m =
      waterMatOverride ||
      makeWaterMaterial(shared, {
        refrK: 1.0,
        absorb: [0.66, 0.06, 0.035],
        meniscus: 1.0,
      })
    // Decouple turbidity from global shared uniform so comparison renders can set it per glass.
    m.uniforms.uTurbidity = { value: turbidity }
    m.uniforms.uRipple.value = 0 // CPU solver handles tumbler free-surface waves
    return m
  }, [shared, waterMatOverride, turbidity])

  useFrame((state) => {
    const g = pose || (ctl ? ctl.kGlass : { x: 0.02, y: 0, z: 0.16, tilt: 0 })
    const f =
      typeof fill === 'function'
        ? fill()
        : fill != null
          ? fill
          : ctl
            ? ctl.kFill
            : 0.5
    const outer = outerRef.current
    if (outer) {
      outer.position.set(g.x, g.y, g.z)
      outer.rotation.set(0, 0, g.tilt || 0)
    }

    let rStrength = 0
    let impW = impactWorld
    if (ripple != null) {
      rStrength = typeof ripple === 'function' ? ripple() : ripple
    } else if (ctl) {
      rStrength = Math.max(ctl.tap || 0, ctl.disp || 0)
      impW = ctl.disp > (ctl.tap || 0) ? SPOUT_WORLD : TAP_OUTLET
    }
    impW = impW || [g.x, g.y + 1.2, g.z]
    const fClamped = THREE.MathUtils.clamp(f, 0, 1)
    const activeRipple = rStrength * (fClamped > 0.012 ? 1 : 0)

    solver.compute(g.tilt || 0, fClamped, frozenTime != null ? frozenTime : state.clock.elapsedTime, activeRipple, impW[0] - g.x, impW[2] - g.z)
    waterGeo.attributes.position.needsUpdate = true
    waterGeo.attributes.normal.needsUpdate = true
    waterGeo.attributes.aDepth.needsUpdate = true

    if (waterMeshRef.current) waterMeshRef.current.visible = fClamped > 0.006

    if (levelRef) {
      levelRef.current = levelRef.current || {}
      levelRef.current.surfaceWorldY = g.y + solver.level
      levelRef.current.fill = fClamped
      levelRef.current.tilt = g.tilt || 0
      levelRef.current.glassX = g.x
      levelRef.current.glassY = g.y
      levelRef.current.glassZ = g.z
    }
  })

  return (
    <group ref={outerRef}>
      {showGlass ? (
        <mesh
          geometry={glassGeo}
          material={glassMat}
          userData={{ refractClass: 'glass' }}
          castShadow={false}
          receiveShadow={false}
          frustumCulled={false}
        />
      ) : null}
      <mesh
        ref={waterMeshRef}
        geometry={waterGeo}
        material={waterMat}
        userData={{ refractClass: 'water' }}
        castShadow={false}
        receiveShadow={false}
        frustumCulled={false}
      />
    </group>
  )
}

useGLTF.preload('/models/glass.glb')
useGLTF.preload('/models/faucet.glb')
useGLTF.preload('/models/purifier.glb')
