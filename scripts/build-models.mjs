// Builds the canonical 3D product models (GLB) used by the CRYSTAL experience.
// Run with: node scripts/build-models.mjs
// Units: 1 unit = glass height (1.0). Y is up. Origin = base centre on the counter.
import fs from 'node:fs/promises'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf
        if (this.onloadend) this.onloadend()
      })
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = 'data:application/octet-stream;base64,' + Buffer.from(buf).toString('base64')
        if (this.onloadend) this.onloadend()
      })
    }
  }
}

const OUT = path.resolve('public/models')
await fs.mkdir(OUT, { recursive: true })

// Shared inner-wall radius of the tumbler. waterMath.js uses the exact same function.
export const GLASS_R = (y) => {
  const t = Math.min(1, Math.max(0, (y - 0.114) / 0.871))
  return 0.282 + 0.051 * Math.pow(t, 0.95)
}

function cubic(p0, c1, c2, p3, n = 14) {
  const pts = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = 1 - t
    pts.push([
      u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1],
    ])
  }
  return pts
}

function chain(start, segments) {
  const out = [start]
  for (const seg of segments) {
    const pts = cubic(seg[0], seg[1], seg[2], seg[3], seg[4] ?? 14)
    for (let i = 1; i < pts.length; i++) out.push(pts[i])
  }
  return out.map(([r, y]) => new THREE.Vector2(r, y))
}

/* ------------------------------------------------------------------ */
/* GLASS: closed double-walled crystal tumbler with real wall thickness */
/* Profile winds clockwise in (r, y) so LatheGeometry normals face out */
/* of the glass solid: inner wall -> cavity, outer wall -> room.        */
/* ------------------------------------------------------------------ */
function buildGlass() {
  // LatheGeometry uses normal = (dy, -dx) in (r, y):
  //   underside r: 0 -> out (normal -Y), outer wall y: up (normal +r),
  //   rim r: out -> in (normal +Y), inner wall y: down (normal -r), inner floor r: in -> 0 (normal +Y).
  const pts = chain([0.0, 0.012], [
    [[0.0, 0.012], [0.12, 0.007], [0.22, 0.0], [0.288, 0.0], 12],
    [[0.288, 0.0], [0.296, 0.0015], [0.3, 0.009], [GLASS_R(0.024) + 0.0185, 0.024], 10],
  ])
  const v2 = (r, y) => pts.push(new THREE.Vector2(r, y))
  for (let i = 1; i <= 48; i++) {
    const y = 0.024 + (i / 48) * (0.982 - 0.024)
    v2(GLASS_R(y) + 0.0185, y)
  }
  v2(0.352, 0.984)
  v2(0.3515, 0.993)
  v2(0.348, 0.9985)
  v2(0.342, 1.0)
  v2(0.336, 0.997)
  v2(0.3332, 0.991)
  for (let i = 0; i <= 64; i++) {
    const y = 0.984 - (i / 64) * (0.984 - 0.12)
    v2(GLASS_R(y), y)
  }
  v2(0.282, 0.119)
  v2(0.2805, 0.116)
  v2(0.277, 0.1145)
  v2(0.255, 0.114)
  v2(0.14, 0.114)
  v2(0.0, 0.114)

  const geo = new THREE.LatheGeometry(pts, 128)
  geo.computeVertexNormals()

  // Verify winding numerically before export.
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  let innerDot = 0
  let outerDot = 0
  let floorDot = 0
  let underDot = 0
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const r = Math.hypot(x, z)
    const ny = nor.getY(i)
    const radialN = r > 1e-4 ? (nor.getX(i) * x + nor.getZ(i) * z) / r : 0
    if (y > 0.3 && y < 0.8) {
      if (r < GLASS_R(y) + 0.008) innerDot += radialN // expect negative (toward axis)
      else if (r > GLASS_R(y) + 0.01) outerDot += radialN // expect positive (away from axis)
    }
    if (Math.abs(y - 0.114) < 0.0005 && r < 0.2) floorDot += ny
    if (y < 0.013 && r < 0.1) underDot += ny
  }
  console.log('Glass normal check (inner<0, outer>0, floor>0, under<0):', {
    innerDot: innerDot.toFixed(1),
    outerDot: outerDot.toFixed(1),
    floorDot: floorDot.toFixed(1),
    underDot: underDot.toFixed(1),
  })
  if (!(innerDot < 0 && outerDot > 0 && floorDot > 0 && underDot < 0)) {
    throw new Error('Glass LatheGeometry winding is inverted!')
  }

  const mat = new THREE.MeshPhysicalMaterial({
    name: 'GlassClear',
    color: 0xffffff,
    roughness: 0.03,
    metalness: 0,
    ior: 1.52,
    transparent: true,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Glass'
  return mesh
}

/* ------------------------------------------------------------------ */
/* FAUCET: refined chrome architectural gooseneck with side lever      */
/* Outlet: (0.02, 1.373, 0.16)                                         */
/* ------------------------------------------------------------------ */
function buildFaucet() {
  const group = new THREE.Group()
  group.name = 'Faucet'
  const chrome = new THREE.MeshPhysicalMaterial({ name: 'Chrome', color: 0xeceff1, metalness: 1, roughness: 0.085, clearcoat: 0.25, clearcoatRoughness: 0.08 })
  const chromeSoft = new THREE.MeshPhysicalMaterial({ name: 'ChromeSatin', color: 0xd6dde1, metalness: 1, roughness: 0.22 })
  const dark = new THREE.MeshStandardMaterial({ name: 'NozzleDark', color: 0x1a2226, roughness: 0.45, metalness: 0.6 })

  const path = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.52, 0.03, 0.06),
      new THREE.Vector3(0.52, 0.45, 0.06),
      new THREE.Vector3(0.52, 0.95, 0.06),
      new THREE.Vector3(0.515, 1.27, 0.062),
      new THREE.Vector3(0.485, 1.455, 0.075),
      new THREE.Vector3(0.39, 1.565, 0.1),
      new THREE.Vector3(0.24, 1.578, 0.128),
      new THREE.Vector3(0.095, 1.52, 0.15),
      new THREE.Vector3(0.02, 1.455, 0.16),
    ],
    false,
    'catmullrom',
    0.5
  )
  const neck = new THREE.Mesh(new THREE.TubeGeometry(path, 140, 0.039, 32, false), chrome)
  neck.name = 'FaucetNeck'
  group.add(neck)

  const parts = [
    ['BaseEscutcheon', new THREE.CylinderGeometry(0.108, 0.118, 0.026, 64), chrome, [0.52, 0.013, 0.06]],
    ['BaseCollar', new THREE.CylinderGeometry(0.056, 0.076, 0.08, 48), chrome, [0.52, 0.065, 0.06]],
    ['BaseRing', new THREE.TorusGeometry(0.055, 0.004, 12, 64), chromeSoft, [0.52, 0.108, 0.06], [Math.PI / 2, 0, 0]],
    ['SpoutSleeve', new THREE.CylinderGeometry(0.043, 0.042, 0.06, 40), chromeSoft, [0.02, 1.43, 0.16]],
    ['Aerator', new THREE.CylinderGeometry(0.042, 0.045, 0.052, 48), chrome, [0.02, 1.401, 0.16]],
    ['AeratorTip', new THREE.CylinderGeometry(0.043, 0.044, 0.014, 48), chromeSoft, [0.02, 1.38, 0.16]],
    ['AeratorMesh', new THREE.CircleGeometry(0.033, 32), dark, [0.02, 1.3728, 0.16], [Math.PI / 2, 0, 0]],
    ['LeverBoss', new THREE.CylinderGeometry(0.036, 0.038, 0.075, 32), chrome, [0.52, 0.32, 0.125], [Math.PI / 2, 0, 0]],
  ]
  for (const [name, geo, mat, pos, rot = [0, 0, 0]] of parts) {
    const m = new THREE.Mesh(geo, mat)
    m.name = name
    m.position.set(...pos)
    m.rotation.set(...rot)
    group.add(m)
  }

  const leverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.52, 0.32, 0.16),
    new THREE.Vector3(0.52, 0.325, 0.27),
    new THREE.Vector3(0.52, 0.345, 0.37),
    new THREE.Vector3(0.52, 0.375, 0.43),
  ])
  const lever = new THREE.Mesh(new THREE.TubeGeometry(leverCurve, 32, 0.016, 20, false), chrome)
  lever.name = 'Lever'
  group.add(lever)
  return group
}

/* ------------------------------------------------------------------ */
/* PURIFIER: canonical pearl-satin ceramic squircle monolith           */
/* - smoked ocean-glass recessed dispensing bay                        */
/* - machined chrome spout + slotted chrome drip grille                */
/* - one thin aqua seam + clean OLED arc-gauge display                 */
/* - pearl top collar (reservoir glass/rim/water added in 3D scene)    */
/* ------------------------------------------------------------------ */
function buildPurifier() {
  const group = new THREE.Group()
  group.name = 'Purifier'

  const pearl = new THREE.MeshPhysicalMaterial({ name: 'PearlSatin', color: 0xf3f0ea, roughness: 0.27, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.22 })
  const ocean = new THREE.MeshPhysicalMaterial({ name: 'OceanGlass', color: 0x16424f, roughness: 0.14, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.07 })
  const oceanSatin = new THREE.MeshStandardMaterial({ name: 'OceanSatin', color: 0x173540, roughness: 0.42, metalness: 0.15 })
  const chrome = new THREE.MeshPhysicalMaterial({ name: 'Chrome', color: 0xeceff2, metalness: 1, roughness: 0.11 })
  const chromeSatin = new THREE.MeshPhysicalMaterial({ name: 'ChromeSatin', color: 0xd7dfe3, metalness: 1, roughness: 0.24 })
  const dark = new THREE.MeshStandardMaterial({ name: 'SatinDark', color: 0x16242b, roughness: 0.38, metalness: 0.4 })
  const panel = new THREE.MeshPhysicalMaterial({ name: 'PanelGlass', color: 0x08151b, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 })
  const seam = new THREE.MeshStandardMaterial({ name: 'AquaSeam', color: 0x1b5c68, emissive: 0x63e9f6, emissiveIntensity: 1.8, roughness: 0.3 })
  const displayUI = new THREE.MeshBasicMaterial({ name: 'DisplayUI', color: 0xffffff, transparent: true })
  const wordmark = new THREE.MeshBasicMaterial({ name: 'Wordmark', color: 0xffffff, transparent: true })

  const add = (name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat)
    m.name = name
    m.position.set(...pos)
    m.rotation.set(...rot)
    group.add(m)
    return m
  }
  const RB = (w, h, d, s, r) => new RoundedBoxGeometry(w, h, d, s, r)

  // Base plinth and bay pillars: outer width 1.30 (x in [-0.65, 0.65]), bay clear width 0.84.
  add('Plinth', RB(1.28, 0.12, 1.08, 4, 0.05), pearl, [0, 0.06, -0.01])
  add('LeftPillar', RB(0.23, 1.56, 1.08, 4, 0.042), pearl, [-0.535, 0.9, -0.01])
  add('RightPillar', RB(0.23, 1.56, 1.08, 4, 0.042), pearl, [0.535, 0.9, -0.01])

  // Upper brow block: y 1.68..2.18, front at z = +0.57.
  add('Brow', RB(1.3, 0.5, 1.12, 5, 0.055), pearl, [0, 1.93, 0.01])
  // Rear body behind bay.
  add('RearSpine', RB(1.26, 1.58, 0.34, 5, 0.04), pearl, [0, 0.9, -0.39])

  // Smoked ocean-glass bay interior: BayBack front at z = -0.225.
  add('BayBack', RB(0.86, 1.56, 0.17, 4, 0.02), ocean, [0, 0.9, -0.31])
  add('BayLinerL', new THREE.BoxGeometry(0.012, 1.5, 0.76), ocean, [-0.418, 0.9, 0.15])
  add('BayLinerR', new THREE.BoxGeometry(0.012, 1.5, 0.76), ocean, [0.418, 0.9, 0.15])
  add('BayCeiling', new THREE.BoxGeometry(0.85, 0.012, 0.76), ocean, [0, 1.674, 0.15])

  // Drip tray: dark basin with slotted chrome grille whose top is exactly y = 0.15.
  add('TrayBasin', RB(0.86, 0.024, 0.79, 3, 0.01), oceanSatin, [0, 0.126, 0.15])
  add('TrayFrameF', new THREE.BoxGeometry(0.84, 0.012, 0.026), chrome, [0, 0.144, 0.528])
  add('TrayFrameB', new THREE.BoxGeometry(0.84, 0.012, 0.026), chrome, [0, 0.144, -0.228])
  add('TrayFrameL', new THREE.BoxGeometry(0.026, 0.012, 0.78), chrome, [-0.407, 0.144, 0.15])
  add('TrayFrameR', new THREE.BoxGeometry(0.026, 0.012, 0.78), chrome, [0.407, 0.144, 0.15])
  for (let i = 0; i < 13; i++) {
    const x = -0.354 + i * 0.059
    add(`GrilleSlat${i}`, new THREE.BoxGeometry(0.032, 0.012, 0.728), chrome, [x, 0.144, 0.15])
  }

  // Machined chrome dispensing spout under the brow at local z = 0.16, outlet y = 1.338.
  add('SpoutEscutcheon', new THREE.CylinderGeometry(0.094, 0.094, 0.016, 64), chrome, [0, 1.668, 0.16])
  add('SpoutBody', new THREE.CylinderGeometry(0.07, 0.056, 0.29, 64), chrome, [0, 1.518, 0.16])
  add('SpoutCollar', new THREE.TorusGeometry(0.062, 0.0035, 12, 64), chromeSatin, [0, 1.44, 0.16], [Math.PI / 2, 0, 0])
  add('SpoutAccent', new THREE.TorusGeometry(0.0605, 0.0022, 8, 64), seam, [0, 1.405, 0.16], [Math.PI / 2, 0, 0])
  add('SpoutNozzle', new THREE.CylinderGeometry(0.056, 0.05, 0.032, 64), chromeSatin, [0, 1.354, 0.16])
  add('SpoutAperture', new THREE.CircleGeometry(0.033, 32), dark, [0, 1.3378, 0.16], [Math.PI / 2, 0, 0])

  // Thin aqua seam recessed flush on the brow front (no floating geometry).
  add('AquaSeam', new THREE.BoxGeometry(0.8, 0.008, 0.006), seam, [0, 1.692, 0.57])

  // Clean OLED display (bezel + emissive graphics plane, no splash art).
  add('Display', RB(0.58, 0.24, 0.014, 4, 0.028), panel, [0, 1.98, 0.571])
  add('DisplayUI', new THREE.PlaneGeometry(0.54, 0.21), displayUI, [0, 1.98, 0.5785])

  // Quiet wordmark below the display on the pearl brow.
  add('Wordmark', new THREE.PlaneGeometry(0.28, 0.046), wordmark, [0, 1.775, 0.5705])

  // Pearl top collar with circular cut-out (r = 0.425) for the glass reservoir.
  const w = 1.24
  const d = 1.06
  const r = 0.09
  const s = new THREE.Shape()
  s.moveTo(-w / 2 + r, -d / 2)
  s.lineTo(w / 2 - r, -d / 2)
  s.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r)
  s.lineTo(w / 2, d / 2 - r)
  s.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2)
  s.lineTo(-w / 2 + r, d / 2)
  s.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r)
  s.lineTo(-w / 2, -d / 2 + r)
  s.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2)
  const hole = new THREE.Path()
  hole.absarc(0, 0, 0.425, 0, Math.PI * 2, true)
  s.holes.push(hole)
  const collarGeo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 3, curveSegments: 64 })
  collarGeo.rotateX(-Math.PI / 2)
  collarGeo.translate(0, 2.182, 0)
  add('PearlCollar', collarGeo, pearl)
  // Dark inner throat inside the collar hole so the reservoir opening reads deep.
  const throatGeo = new THREE.CylinderGeometry(0.424, 0.424, 0.08, 64, 1, true)
  const throat = add('CollarThroat', throatGeo, dark, [0, 2.21, 0])
  throat.material.side = THREE.DoubleSide

  return group
}

async function exportGlb(object, file) {
  const exporter = new GLTFExporter()
  const scene = new THREE.Scene()
  scene.name = file.replace('.glb', '')
  scene.add(object)
  const result = await new Promise((resolve, reject) => {
    exporter.parse(scene, resolve, reject, { binary: true, onlyVisible: true })
  })
  const buf = Buffer.from(result)
  await fs.writeFile(path.join(OUT, file), buf)
  let tris = 0
  object.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3
    }
  })
  console.log(`${file}: ${(buf.length / 1024).toFixed(1)} KB, ~${Math.round(tris)} triangles`)
}

await exportGlb(buildGlass(), 'glass.glb')
await exportGlb(buildFaucet(), 'faucet.glb')
await exportGlb(buildPurifier(), 'purifier.glb')

