/* eslint-disable react-hooks/immutability */
// Real 3D water flows: laminar vertical jets (tap + purifier dispense), ballistic lip-pour sheet with
// Rayleigh-Plateau pinch-off and gravity-driven tail detachment, splash crowns, instanced droplets.
// All stream/droplet meshes live at world origin (identity transform) because their shaders compute
// world-space positions directly. Tagged with refractClass so RefractionPipeline composites them.
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { TAP_OUTLET, SPOUT_WORLD, POUR_LAND_X, RESERVOIR_CENTER, resWaterY } from './constants.js'
import { makeStreamMaterial, makeDropletMaterial, makeStreamTubeGeometry } from './shaders.js'

const UP = new THREE.Vector3(0, 1, 0)
const RES_N = 112
const JET_N = 52
const MAX_DROPS = RES_N + JET_N

function mulberry32(seed) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function WaterFlows({ ctl, shared, levelRef, landRef = null, frozenTime = null }) {
  const tubeGeo = useMemo(() => makeStreamTubeGeometry(32, 88), [])
  const crownGeo = useMemo(() => makeStreamTubeGeometry(52, 24), [])
  const dropGeo = useMemo(() => new THREE.SphereGeometry(1, 16, 12), [])

  const tapMat = useMemo(() => makeStreamMaterial(shared, { mode: 0, r0: 0.0145, v0: 1.05, lensK: 0.45 }), [shared])
  const dispMat = useMemo(() => makeStreamMaterial(shared, { mode: 0, r0: 0.016, v0: 1.0, lensK: 0.45 }), [shared])
  const pourMat = useMemo(() => makeStreamMaterial(shared, { mode: 1, lensK: 0.52 }), [shared])
  const tapCrownMat = useMemo(() => makeStreamMaterial(shared, { mode: 2 }), [shared])
  const dispCrownMat = useMemo(() => makeStreamMaterial(shared, { mode: 2 }), [shared])
  const pourCrownMat = useMemo(() => makeStreamMaterial(shared, { mode: 2 }), [shared])
  const dropMat = useMemo(() => makeDropletMaterial(shared, { lensK: 0.3 }), [shared])

  const tapJetRef = useRef()
  const tapCrownRef = useRef()
  const dispJetRef = useRef()
  const dispCrownRef = useRef()
  const pourRef = useRef()
  const pourCrownRef = useRef()
  const dropsRef = useRef()

  const seeds = useMemo(() => {
    const rnd = mulberry32(90127)
    const out = []
    for (let i = 0; i < MAX_DROPS; i++) {
      const isRes = i < RES_N
      out.push({
        a: rnd() * Math.PI * 2,
        sr: isRes ? 0.22 + rnd() * 0.62 : 0.1 + rnd() * 0.22,
        vy: isRes ? 0.65 + rnd() * 0.85 : 0.42 + rnd() * 0.5,
        size: isRes ? 0.0032 + rnd() * 0.004 : 0.0028 + rnd() * 0.0034,
        phase: rnd(),
        rate: 1.9 + rnd() * 1.8,
      })
      out[i].life = (2 * out[i].vy) / 9.8
    }
    return out
  }, [])

  const sim = useMemo(
    () => ({
      prevPour: 0,
      detached: false,
      headU: 1,
      tailU: 0,
      dummy: new THREE.Object3D(),
      vel: new THREE.Vector3(),
      dir: new THREE.Vector3(),
    }),
    []
  )

  useEffect(() => {
    const inst = dropsRef.current
    if (!inst) return
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    const zero = new THREE.Matrix4().makeScale(0, 0, 0)
    for (let i = 0; i < MAX_DROPS; i++) inst.setMatrixAt(i, zero)
    inst.instanceMatrix.needsUpdate = true
  }, [])

  useFrame((state, delta) => {
    const time = frozenTime != null ? frozenTime : state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    const g = ctl.kGlass
    const surfY =
      levelRef && levelRef.current && levelRef.current.surfaceWorldY != null
        ? levelRef.current.surfaceWorldY
        : g.y + 0.115 + 0.86 * (ctl.kFill ?? 0)

    const st = sim

    /* ---------------- Tap jet + crown ---------------- */
    const tapAmt = ctl.tap || 0
    const tapActive =
      tapAmt > 0.012 &&
      Math.hypot(g.x - TAP_OUTLET[0], g.z - TAP_OUTLET[2]) < 0.32 &&
      g.y < 0.35 &&
      (g.tilt || 0) > -0.25
    if (tapJetRef.current) tapJetRef.current.visible = tapActive
    if (tapActive) {
      tapMat.uniforms.uP0.value.set(TAP_OUTLET[0], TAP_OUTLET[1], TAP_OUTLET[2])
      tapMat.uniforms.uLen.value = Math.max(0.03, TAP_OUTLET[1] - surfY + 0.016)
      tapMat.uniforms.uStrength.value = THREE.MathUtils.clamp(tapAmt, 0, 1)
    }
    const tapCrownOn = tapActive && (ctl.kFill || 0) > 0.008
    if (tapCrownRef.current) tapCrownRef.current.visible = tapCrownOn
    if (tapCrownOn) {
      tapCrownMat.uniforms.uP0.value.set(TAP_OUTLET[0], surfY - 0.003, TAP_OUTLET[2])
      tapCrownMat.uniforms.uSplash.value = tapAmt * 0.8
      tapCrownMat.uniforms.uHead.value = 1
      tapCrownMat.uniforms.uTail.value = 0
    }

    /* ---------------- Dispense jet + crown ---------------- */
    const dispAmt = ctl.disp || 0
    const dispActive =
      dispAmt > 0.012 &&
      Math.hypot(g.x - SPOUT_WORLD[0], g.z - SPOUT_WORLD[2]) < 0.32 &&
      g.y > -0.05 &&
      g.y < 0.5 &&
      Math.abs(g.tilt || 0) < 0.25
    if (dispJetRef.current) dispJetRef.current.visible = dispActive
    if (dispActive) {
      dispMat.uniforms.uP0.value.set(SPOUT_WORLD[0], SPOUT_WORLD[1], SPOUT_WORLD[2])
      dispMat.uniforms.uLen.value = Math.max(0.03, SPOUT_WORLD[1] - surfY + 0.016)
      dispMat.uniforms.uStrength.value = THREE.MathUtils.clamp(dispAmt, 0, 1)
    }
    const dispCrownOn = dispActive && (ctl.kFill || 0) > 0.008
    if (dispCrownRef.current) dispCrownRef.current.visible = dispCrownOn
    if (dispCrownOn) {
      dispCrownMat.uniforms.uP0.value.set(SPOUT_WORLD[0], surfY - 0.003, SPOUT_WORLD[2])
      dispCrownMat.uniforms.uSplash.value = dispAmt * 0.85
      dispCrownMat.uniforms.uHead.value = 1
      dispCrownMat.uniforms.uTail.value = 0
    }

    /* ---------------- Ballistic pour ---------------- */
    const p = THREE.MathUtils.clamp(ctl.pour || 0, 0, 1)
    const dp = p - st.prevPour
    st.prevPour = p

    const tilt = g.tilt || 0
    const ct = Math.cos(tilt)
    const stilt = Math.sin(tilt)
    // Inner lip point in local glass coords (just inside rounded rim peak).
    const lx = 0.322
    const ly = 0.984
    const p0x = g.x + lx * ct - ly * stilt
    const p0y = g.y + lx * stilt + ly * ct
    const p0z = g.z

    const landY = resWaterY(ctl.resFill ?? 0.35)
    const vy0 = -0.85
    const dy = Math.max(0.08, p0y - landY)
    const T = (vy0 + Math.sqrt(vy0 * vy0 + 2 * 9.8 * dy)) / 9.8
    const vx0 = THREE.MathUtils.clamp((POUR_LAND_X - p0x) / T, 0.25, 2.6)
    const landX = p0x + vx0 * T
    const landZ = p0z
    if (landRef) landRef.current = [landX, landZ]

    if (p <= 0.004 || p >= 0.985 || dp > 0.002) st.detached = false
    else if (!st.detached && dp < -0.0012 && p < 0.9) {
      st.detached = true
      st.headU = Math.max(0.05, Math.min(1, p / 0.28))
      st.tailU = 0
    }

    let head = 0
    let tail = 0
    let strength = 0
    if (st.detached) {
      // Detached stream tail & head keep falling along ballistic parameter u at real-time gravity rate.
      st.headU = Math.min(1, st.headU + (dt * 1.35) / Math.max(0.12, T))
      st.tailU = Math.min(1.05, st.tailU + (dt * 1.05) / Math.max(0.12, T))
      head = st.headU
      tail = st.tailU
      strength = 0.85
      if (tail >= head - 0.02) head = tail = 0 // fully landed
    } else if (p > 0.004) {
      head = THREE.MathUtils.clamp(p / 0.28, 0, 1)
      tail = 0
      strength = THREE.MathUtils.clamp(p * 1.5, 0, 1)
    }

    const streamLen = head - tail
    const pourVisible = streamLen > 0.018 && (p > 0.004 || st.detached)
    if (pourRef.current) pourRef.current.visible = pourVisible
    if (pourVisible) {
      pourMat.uniforms.uP0.value.set(p0x, p0y, p0z)
      pourMat.uniforms.uV0Vec.value.set(vx0, vy0, 0)
      pourMat.uniforms.uFlightT.value = T
      pourMat.uniforms.uHead.value = head
      pourMat.uniforms.uTail.value = tail
      pourMat.uniforms.uStrength.value = strength
    }

    // Landing energy: active when stream leading edge is arriving and before tail finishes landing.
    const landEnv = st.detached
      ? THREE.MathUtils.smoothstep(st.headU, 0.86, 1.0) * (1 - THREE.MathUtils.smoothstep(st.tailU, 0.65, 1.0))
      : THREE.MathUtils.smoothstep(head, 0.86, 1.0) * THREE.MathUtils.smoothstep(p, 0.08, 0.45)

    const landInsideRes = Math.hypot(landX - RESERVOIR_CENTER[0], landZ - RESERVOIR_CENTER[2]) < 0.37
    if (pourCrownRef.current) pourCrownRef.current.visible = landEnv > 0.03 && landInsideRes
    if (landEnv > 0.03) {
      pourCrownMat.uniforms.uP0.value.set(landX, landY - 0.004, landZ)
      pourCrownMat.uniforms.uSplash.value = landEnv * 1.15
      pourCrownMat.uniforms.uHead.value = 1
      pourCrownMat.uniforms.uTail.value = 0
    }

    /* ---------------- Instanced refractive droplets ---------------- */
    const inst = dropsRef.current
    if (inst) {
      const dummy = st.dummy
      const dir = st.dir
      const rxC = RESERVOIR_CENTER[0]
      const rzC = RESERVOIR_CENTER[2]
      const jetAmt = dispActive ? dispAmt : tapActive ? tapAmt : 0
      const jetX = dispActive ? SPOUT_WORLD[0] : TAP_OUTLET[0]
      const jetZ = dispActive ? SPOUT_WORLD[2] : TAP_OUTLET[2]

      for (let i = 0; i < MAX_DROPS; i++) {
        const s = seeds[i]
        if (i < RES_N) {
          if (landEnv > 0.04 && landInsideRes) {
            const tau = ((time * s.rate + s.phase) % 1) * s.life
            const x = landX + Math.cos(s.a) * s.sr * tau
            const z = landZ + Math.sin(s.a) * s.sr * tau
            const y = landY + s.vy * tau - 4.9 * tau * tau
            const rFromCenter = Math.hypot(x - rxC, z - rzC)
            if (y > landY - 0.004 && rFromCenter < 0.382) {
              const env = landEnv
              const rad = s.size * Math.max(0.02, env)
              const vx = Math.cos(s.a) * s.sr
              const vz = Math.sin(s.a) * s.sr
              const vyNow = s.vy - 9.8 * tau
              const sp = Math.hypot(vx, vyNow, vz)
              dir.set(vx / sp, vyNow / sp, vz / sp)
              dummy.quaternion.setFromUnitVectors(UP, dir)
              const stretch = THREE.MathUtils.clamp(1 + sp * 0.28, 1, 1.85)
              const inv = rad / Math.sqrt(stretch)
              dummy.position.set(x, y, z)
              dummy.scale.set(inv, rad * stretch, inv)
              dummy.updateMatrix()
              inst.setMatrixAt(i, dummy.matrix)
              continue
            }
          }
        } else if (jetAmt > 0.08) {
          const tau = ((time * (s.rate * 1.25) + s.phase) % 1) * s.life
          const x = jetX + Math.cos(s.a) * s.sr * tau
          const z = jetZ + Math.sin(s.a) * s.sr * tau
          const y = surfY + s.vy * tau - 4.9 * tau * tau
          if (y > surfY && Math.hypot(x - jetX, z - jetZ) < 0.21) {
            const env = Math.min(1, jetAmt)
            const rad = s.size * env
            const vx = Math.cos(s.a) * s.sr
            const vz = Math.sin(s.a) * s.sr
            const vyNow = s.vy - 9.8 * tau
            const sp = Math.hypot(vx, vyNow, vz)
            dir.set(vx / sp, vyNow / sp, vz / sp)
            dummy.quaternion.setFromUnitVectors(UP, dir)
            const stretch = THREE.MathUtils.clamp(1 + sp * 0.25, 1, 1.6)
            const inv = rad / Math.sqrt(stretch)
            dummy.position.set(x, y, z)
            dummy.scale.set(inv, rad * stretch, inv)
            dummy.updateMatrix()
            inst.setMatrixAt(i, dummy.matrix)
            continue
          }
        }
        dummy.position.set(0, -500, 0)
        dummy.quaternion.identity()
        dummy.scale.set(0, 0, 0)
        dummy.updateMatrix()
        inst.setMatrixAt(i, dummy.matrix)
      }
      inst.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <mesh ref={tapJetRef} geometry={tubeGeo} material={tapMat} userData={{ refractClass: 'stream' }} visible={false} frustumCulled={false} />
      <mesh ref={dispJetRef} geometry={tubeGeo} material={dispMat} userData={{ refractClass: 'stream' }} visible={false} frustumCulled={false} />
      <mesh ref={pourRef} geometry={tubeGeo} material={pourMat} userData={{ refractClass: 'stream' }} visible={false} frustumCulled={false} />
      <mesh ref={tapCrownRef} geometry={crownGeo} material={tapCrownMat} userData={{ refractClass: 'droplet' }} visible={false} frustumCulled={false} />
      <mesh ref={dispCrownRef} geometry={crownGeo} material={dispCrownMat} userData={{ refractClass: 'droplet' }} visible={false} frustumCulled={false} />
      <mesh ref={pourCrownRef} geometry={crownGeo} material={pourCrownMat} userData={{ refractClass: 'droplet' }} visible={false} frustumCulled={false} />
      <instancedMesh
        ref={dropsRef}
        args={[dropGeo, dropMat, MAX_DROPS]}
        userData={{ refractClass: 'droplet' }}
        frustumCulled={false}
      />
    </group>
  )
}
