/* eslint-disable react-hooks/immutability */
// Real 3D microscopic environment: translucent membrane organisms with
// internal structure, tails, suspended particles and depth haze.
// Positioned below the kitchen at y = MICRO_Y so one camera can travel there.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { MICRO_Y } from './controller.js'

const MEMBRANE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uWobble;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    vec3 p = position;
    float w = sin(p.y * 3.4 + uTime * 0.75 + uSeed) * 0.55
            + sin(p.x * 4.2 + p.z * 2.6 + uTime * 0.5 + uSeed * 2.0) * 0.45;
    p += normal * w * uWobble;
    vLocal = p;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`

const MEMBRANE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uTintA;
  uniform vec3 uTintB;
  uniform vec3 uTintC;
  uniform float uSeed;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vLocal;
  void main() {
    float d = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
    float f = pow(1.0 - d, 2.1);
    float f2 = pow(1.0 - d, 5.0);
    float ribs = smoothstep(0.3, 0.95, 0.5 + 0.5 * sin(vLocal.y * 24.0 + uSeed * 4.0 + sin(vLocal.x * 9.0 + uTime * 0.6) * 1.4));
    float shimmer = 0.5 + 0.5 * sin(vLocal.x * 7.0 + vLocal.z * 6.0 + uTime * 0.7 + uSeed);
    vec3 col = mix(uTintA, uTintB, clamp(f * 0.95 + 0.12, 0.0, 1.0));
    col = mix(col, uTintC, clamp(f2 * 0.8, 0.0, 1.0));
    col += vec3(0.80, 0.95, 1.0) * shimmer * 0.055;
    float a = uOpacity * clamp(0.05 + f * 0.52 + f2 * 0.3 + ribs * 0.06, 0.0, 0.92);
    gl_FragColor = vec4(col, a);
  }
`

function ellipsoidProfile(R, H, n = 30) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI
    pts.push(new THREE.Vector2(Math.max(Math.cos(a) * R, 0.001), Math.sin(a) * H))
  }
  return pts
}

function capsuleProfile(R, L, cap = 10) {
  const pts = []
  for (let i = 0; i <= cap; i++) {
    const a = -Math.PI / 2 + (i / cap) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.max(Math.cos(a) * R, 0.001), -L + Math.sin(a) * R))
  }
  pts.push(new THREE.Vector2(R, -L + (2 * L) / 3))
  pts.push(new THREE.Vector2(R, -L / 3))
  pts.push(new THREE.Vector2(R, L - (2 * L) / 3))
  for (let i = 0; i <= cap; i++) {
    const a = (i / cap) * (Math.PI / 2)
    pts.push(new THREE.Vector2(Math.max(Math.cos(a) * R, 0.001), L + Math.sin(a) * R))
  }
  return pts
}

function makeOrganismGeometry(kind) {
  let g
  if (kind === 'rod') {
    g = new THREE.LatheGeometry(capsuleProfile(0.19, 0.4), 48)
    g.rotateZ(Math.PI / 2)
  } else if (kind === 'needle') {
    g = new THREE.LatheGeometry(capsuleProfile(0.085, 0.62), 40)
    g.rotateZ(Math.PI / 2)
  } else if (kind === 'lens') {
    g = new THREE.LatheGeometry(ellipsoidProfile(0.56, 0.075, 24), 64)
  } else {
    g = new THREE.LatheGeometry(ellipsoidProfile(0.33, 0.56, 30), 56)
  }
  g.computeVertexNormals()
  return g
}

function Membrane({ tintA, tintB, tintC, opacity, wobble, seed }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: seed },
          uWobble: { value: wobble },
          uOpacity: { value: opacity },
          uTintA: { value: new THREE.Color(tintA) },
          uTintB: { value: new THREE.Color(tintB) },
          uTintC: { value: new THREE.Color(tintC) },
        },
        vertexShader: MEMBRANE_VERT,
        fragmentShader: MEMBRANE_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.NormalBlending,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  )
  return mat
}

const CYAN = { tintA: '#1f9aaf', tintB: '#9cebf4', tintC: '#c9c6ff' }
const ICE = { tintA: '#2a86a6', tintB: '#bfe9f7', tintC: '#d7d2ff' }
const VIOLET = { tintA: '#3a6f9e', tintB: '#a9d8f2', tintC: '#b7a6ff' }

function Organism({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  kind = 'ovoid',
  palette = CYAN,
  opacity = 1,
  wobble = 0.022,
  drift = 1,
  seed = 1,
  tail = false,
  nucleus = true,
  nucleusColor = '#b8a8ff',
}) {
  const geo = useMemo(() => makeOrganismGeometry(kind), [kind])
  const mat = Membrane({ ...palette, opacity, wobble, seed })
  const tailMat = Membrane({ ...palette, tintB: '#c4f1fa', opacity: opacity * 0.6, wobble: 0.05, seed: seed + 3 })
  const tailGeo = useMemo(() => {
    if (!tail) return null
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.52, 0),
      new THREE.Vector3(0.1, 0.76, 0.03),
      new THREE.Vector3(0.34, 0.9, 0.0),
      new THREE.Vector3(0.62, 0.84, -0.04),
      new THREE.Vector3(0.84, 0.62, -0.06),
      new THREE.Vector3(1.02, 0.4, -0.04),
    ])
    return new THREE.TubeGeometry(curve, 44, 0.03, 8, false)
  }, [tail])
  const groupRef = useRef()
  const mounted = useRef(false)

  useFrame((state) => {
    const t = state.clock.elapsedTime
    mat.uniforms.uTime.value = t
    if (tailMat) tailMat.uniforms.uTime.value = t
    const g = groupRef.current
    if (!g) return
    // Graceful, slow drift at different rates per organism.
    g.position.x = position[0] + Math.sin(t * 0.1 * drift + seed) * 0.3
    g.position.y = position[1] + Math.cos(t * 0.085 * drift + seed * 1.7) * 0.22
    g.position.z = position[2] + Math.sin(t * 0.065 * drift + seed * 0.6) * 0.2
    g.rotation.y = rotation[1] + t * 0.04 * drift + Math.sin(t * 0.12 + seed) * 0.14
    g.rotation.z = rotation[2] + Math.sin(t * 0.14 + seed * 0.8) * 0.12
    if (!mounted.current) mounted.current = true
  })

  return (
    <group ref={groupRef} position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={1} />
      {tailGeo && <mesh geometry={tailGeo} material={tailMat} frustumCulled={false} renderOrder={1} />}
      {nucleus && (
        <>
          <mesh position={[0.03, 0.06, 0.02]} renderOrder={1}>
            <sphereGeometry args={[kind === 'lens' ? 0.2 : 0.13, 24, 18]} />
            <meshBasicMaterial
              color={nucleusColor}
              transparent
              opacity={0.22 * opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </mesh>
          <mesh position={[kind === 'rod' ? 0.2 : -0.07, kind === 'rod' ? 0.02 : -0.12, 0.04]} renderOrder={1}>
            <sphereGeometry args={[0.05, 16, 12]} />
            <meshBasicMaterial
              color="#d8fbff"
              transparent
              opacity={0.3 * opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </mesh>
          <mesh position={[kind === 'rod' ? -0.22 : 0.11, kind === 'rod' ? 0.03 : -0.05, -0.05]} renderOrder={1}>
            <sphereGeometry args={[0.032, 14, 10]} />
            <meshBasicMaterial
              color="#c6c0ff"
              transparent
              opacity={0.35 * opacity}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
              fog={false}
            />
          </mesh>
        </>
      )}
    </group>
  )
}

const PARTICLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aTint;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vTint;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.11 + aPhase * 6.2831) * 0.45;
    p.y += cos(uTime * 0.085 + aPhase * 9.4248) * 0.32;
    p.z += sin(uTime * 0.07 + aPhase * 4.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(0.6, -mv.z);
    gl_PointSize = aSize * uPixelRatio * (62.0 / dist);
    vTint = aTint;
    vFade = smoothstep(26.0, 6.0, dist) * smoothstep(0.6, 2.2, dist);
  }
`

const PARTICLE_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying float vTint;
  varying float vFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.05, d);
    vec3 aqua = vec3(0.60, 0.92, 1.0);
    vec3 ice = vec3(0.90, 0.97, 1.0);
    vec3 violet = vec3(0.76, 0.70, 1.0);
    vec3 col = mix(aqua, ice, smoothstep(0.0, 0.55, vTint));
    col = mix(col, violet, smoothstep(0.72, 1.0, vTint));
    float alpha = soft * soft * vFade * uOpacity;
    gl_FragColor = vec4(col, alpha);
  }
`

function makeRng(seed) {
  let s = seed >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function Particles({ ctl }) {
  const count = 680
  const geo = useMemo(() => {
    const r = makeRng(4411)
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const phase = new Float32Array(count)
    const tint = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() - 0.5) * 18
      pos[i * 3 + 1] = (r() - 0.5) * 11
      pos[i * 3 + 2] = -13 + r() * 18
      size[i] = 0.7 + r() * r() * 3.4
      phase[i] = r()
      tint[i] = r()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aTint', new THREE.BufferAttribute(tint, 1))
    return g
  }, [])
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0.7 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
        },
        vertexShader: PARTICLE_VERT,
        fragmentShader: PARTICLE_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  )
  useFrame((state) => {
    if (ctl.micro < 0.002) return
    mat.uniforms.uTime.value = state.clock.elapsedTime
    mat.uniforms.uOpacity.value = 0.7 * ctl.micro
  })
  return <points geometry={geo} material={mat} position={[0, MICRO_Y, 0]} frustumCulled={false} renderOrder={3} />
}

function Bokeh({ ctl }) {
  const count = 10
  const meshRef = useRef()
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const seeds = useMemo(() => {
    const r = makeRng(9821)
    return Array.from({ length: count }, () => ({
      x: (r() - 0.5) * 11,
      y: (r() - 0.5) * 6,
      z: -7 + r() * 8.5,
      s: 0.13 + r() * 0.28,
      ph: r() * 6.28,
      sp: 0.05 + r() * 0.08,
    }))
  }, [])
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#8fdfee',
        transparent: true,
        opacity: 0.024,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    []
  )
  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (!meshRef.current || ctl.micro < 0.002) return
    seeds.forEach((s, i) => {
      dummy.position.set(s.x + Math.sin(t * s.sp + s.ph) * 0.5, MICRO_Y + s.y + Math.cos(t * s.sp * 0.8 + s.ph) * 0.35, s.z)
      dummy.scale.setScalar(s.s * ctl.micro)
      dummy.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.matrix)
    })
    meshRef.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} material={mat} frustumCulled={false} renderOrder={-2}>
      <sphereGeometry args={[1, 20, 14]} />
    </instancedMesh>
  )
}

const GLOW_FRAG = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    vec2 c = vUv - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.0, d);
    a = a * a * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`
const GLOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

function GlowSheet({ position, scale, color, opacity, rotation = [0, 0, 0] }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
        vertexShader: GLOW_VERT,
        fragmentShader: GLOW_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [color, opacity]
  )
  return (
    <mesh position={position} scale={scale} rotation={rotation} material={mat} renderOrder={-4}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

const BACKDROP_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const BACKDROP_FRAG = /* glsl */ `
  varying vec3 vDir;
  void main() {
    float up = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 deep = vec3(0.006, 0.045, 0.065);
    vec3 mid = vec3(0.018, 0.115, 0.155);
    vec3 top = vec3(0.035, 0.20, 0.255);
    vec3 col = mix(deep, mid, smoothstep(0.15, 0.62, up));
    col = mix(col, top, smoothstep(0.55, 0.95, up));
    // Soft glow from the upper left, like light entering water.
    float glow = pow(max(0.0, dot(vDir, normalize(vec3(-0.35, 0.55, -0.75)))), 6.0);
    col += vec3(0.04, 0.16, 0.19) * glow;
    // Subtle violet lift low on the right.
    float vio = pow(max(0.0, dot(vDir, normalize(vec3(0.7, -0.25, -0.6)))), 8.0);
    col += vec3(0.07, 0.05, 0.15) * vio * 0.6;
    gl_FragColor = vec4(col, 1.0);
  }
`

export default function MicroStage({ ctl }) {
  const groupRef = useRef()
  const backdrop = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: BACKDROP_VERT,
        fragmentShader: BACKDROP_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  )

  useFrame(() => {
    // Hide the whole micro world when the camera is not in it: no draw calls, no light cost.
    if (groupRef.current) groupRef.current.visible = ctl.micro > 0.002
  })

  return (
    <group ref={groupRef}>
      {/* Deep water colour shell around the microscopic stage */}
      <mesh position={[0, MICRO_Y, 0]} material={backdrop} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[27, 32, 24]} />
      </mesh>

      {/* Stage lights (short range, so they do not touch the kitchen) */}
      <pointLight position={[-3.5, MICRO_Y + 3.2, -1.5]} intensity={26} distance={16} decay={2} color="#bff3ff" />
      <pointLight position={[4.0, MICRO_Y - 1.0, -2.5]} intensity={22} distance={14} decay={2} color="#a794ff" />
      <pointLight position={[0.5, MICRO_Y + 0.5, 3.0]} intensity={9} distance={9} decay={2} color="#7fe3f2" />

      {/* Soft volumetric glows at different depths */}
      <group position={[0, MICRO_Y, 0]}>
        <GlowSheet position={[-3.2, 2.2, -10]} scale={[15, 11, 1]} color="#2fb9cf" opacity={0.2} />
        <GlowSheet position={[4.2, -1.4, -9]} scale={[11, 8, 1]} color="#7b62e0" opacity={0.12} />
        <GlowSheet position={[1.0, 0.4, -5.5]} scale={[8, 6, 1]} color="#5fd4e6" opacity={0.1} />
      </group>

      {/* Organisms, placed at different depths around the camera path */}
      <group position={[0, MICRO_Y, 0]}>
        {/* Hero organism: elegant ovoid with two long flagella */}
        <Organism
          position={[1.45, 0.35, -1.7]}
          rotation={[0.15, -0.35, 0.35]}
          scale={1.18}
          kind="ovoid"
          palette={CYAN}
          wobble={0.03}
          seed={1.2}
          tail
          nucleusColor="#b9a9ff"
        />
        {/* Companion ovoid, smaller and further back */}
        <Organism
          position={[-2.4, 1.35, -4.4]}
          rotation={[-0.2, 0.5, -0.5]}
          scale={0.82}
          kind="ovoid"
          palette={ICE}
          opacity={0.8}
          wobble={0.028}
          seed={4.4}
          drift={0.8}
          tail
          nucleusColor="#9edcff"
        />
        {/* Diatom-like glass discs */}
        <Organism
          position={[3.1, -1.15, -3.6]}
          rotation={[0.55, 0.2, 0.3]}
          scale={1.05}
          kind="lens"
          palette={VIOLET}
          opacity={0.85}
          wobble={0.008}
          seed={2.6}
          drift={0.7}
          nucleusColor="#c7c0ff"
        />
        <Organism
          position={[-1.4, -1.55, -5.6]}
          rotation={[1.0, -0.4, 0.2]}
          scale={0.72}
          kind="lens"
          palette={CYAN}
          opacity={0.6}
          wobble={0.008}
          seed={6.1}
          drift={0.6}
          nucleus={false}
        />
        {/* Elongated rods, floating in the middle distance */}
        <Organism
          position={[-1.9, -0.55, -2.9]}
          rotation={[0.2, 0.35, 0.75]}
          scale={0.92}
          kind="rod"
          palette={ICE}
          opacity={0.82}
          wobble={0.026}
          seed={3.3}
          drift={0.9}
          nucleusColor="#a9e6ff"
        />
        <Organism
          position={[0.4, 1.65, -4.2]}
          rotation={[0.1, -0.3, -0.55]}
          scale={0.7}
          kind="rod"
          palette={CYAN}
          opacity={0.65}
          wobble={0.026}
          seed={5.5}
          drift={1.1}
          nucleus={false}
        />
        {/* Very long, faint needle far away */}
        <Organism
          position={[-0.3, 0.7, -7.5]}
          rotation={[0.3, 0.6, 0.35]}
          scale={1.35}
          kind="needle"
          palette={VIOLET}
          opacity={0.5}
          wobble={0.03}
          seed={7.7}
          drift={0.5}
          nucleus={false}
        />
        {/* Soft foreground form for depth (small, low opacity) */}
        <Organism
          position={[1.95, -1.55, 0.9]}
          rotation={[0.3, -0.6, 0.9]}
          scale={0.62}
          kind="ovoid"
          palette={ICE}
          opacity={0.42}
          wobble={0.03}
          seed={8.8}
          drift={1.2}
          nucleus={false}
        />
        <Organism
          position={[-2.9, 0.5, 0.2]}
          rotation={[0.4, 0.8, -0.2]}
          scale={0.45}
          kind="rod"
          palette={CYAN}
          opacity={0.4}
          wobble={0.03}
          seed={9.9}
          drift={1.15}
          nucleus={false}
        />
      </group>

      <Bokeh ctl={ctl} />
      <Particles ctl={ctl} />
    </group>
  )
}
