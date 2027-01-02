/* eslint-disable react-hooks/immutability */
// Three-pass self-compositing refraction pipeline (no MeshTransmissionMaterial, no feedback loops):
//   Pass 1 -> rtBack  : all refractive meshes hidden (linear HDR background, shadow map rendered here once).
//   Pass 2 -> rtScene : only 'water' among refractive classes shown; water samples uBackTex (rtBack).
//   Pass 3 -> screen  : everything shown; glass/streams/droplets sample uSceneTex (rtScene, which already
//                       contains refracted water), water samples uBackTex.
// All refractive materials are opaque (depthWrite: true) so sorting and occlusion are hardware-exact.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'

export function RefractionPipeline({ shared, quality = 'high', ctl = null, frozenTime = null }) {
  const { gl, scene, camera, size } = useThree()
  const high = quality !== 'medium'
  const backScale = high ? 0.62 : 0.5
  const sceneScale = high ? 0.9 : 0.78

  const rts = useMemo(() => {
    const opts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
      samples: 0,
    }
    const back = new THREE.WebGLRenderTarget(16, 16, opts)
    const sceneRT = new THREE.WebGLRenderTarget(16, 16, opts)
    back.texture.generateMipmaps = false
    sceneRT.texture.generateMipmaps = false
    return { back, scene: sceneRT }
  }, [])

  useEffect(() => {
    shared.uBackTex.value = rts.back.texture
    shared.uSceneTex.value = rts.scene.texture
  }, [shared, rts])

  useEffect(() => {
    const dpr = gl.getPixelRatio()
    const w = Math.max(16, Math.floor(size.width * dpr))
    const h = Math.max(16, Math.floor(size.height * dpr))
    rts.back.setSize(Math.max(16, Math.floor(w * backScale)), Math.max(16, Math.floor(h * backScale)))
    rts.scene.setSize(Math.max(16, Math.floor(w * sceneScale)), Math.max(16, Math.floor(h * sceneScale)))
  }, [size.width, size.height, gl, rts, backScale, sceneScale])

  useEffect(() => {
    return () => {
      rts.back.dispose()
      rts.scene.dispose()
    }
  }, [rts])

  const state = useMemo(
    () => ({
      items: [],
      warmClear: new THREE.Color('#efe8dc'),
      microClear: new THREE.Color('#0c3d4a'),
      clearCol: new THREE.Color(),
    }),
    []
  )

  useFrame((frameState) => {
    shared.uTime.value = frozenTime != null ? frozenTime : frameState.clock.elapsedTime
    shared.uProj.value.copy(camera.projectionMatrix)

    const items = state.items
    items.length = 0
    scene.traverse((o) => {
      if (!o.isMesh) return
      const cls = o.userData.refractClass || (o.material && o.material.userData && o.material.userData.refractClass)
      if (cls === 'glass' || cls === 'water' || cls === 'stream' || cls === 'droplet') {
        items.push({ o, cls, vis: o.visible })
      }
    })

    const microMix = ctl ? THREE.MathUtils.clamp(ctl.micro, 0, 1) : 0
    state.clearCol.copy(state.warmClear).lerp(state.microClear, microMix)
    gl.setClearColor(state.clearCol, 1)

    // Pass 1: opaque background only.
    for (let i = 0; i < items.length; i++) items[i].o.visible = false
    gl.shadowMap.needsUpdate = true
    gl.setRenderTarget(rts.back)
    gl.clear()
    gl.render(scene, camera)

    // Pass 2: background + water (water refracts rtBack).
    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      it.o.visible = it.vis && it.cls === 'water'
    }
    gl.shadowMap.needsUpdate = false
    gl.setRenderTarget(rts.scene)
    gl.clear()
    gl.render(scene, camera)

    // Pass 3: full scene to screen.
    for (let i = 0; i < items.length; i++) items[i].o.visible = items[i].vis
    gl.setRenderTarget(null)
    gl.render(scene, camera)
  }, 1)

  return null
}
