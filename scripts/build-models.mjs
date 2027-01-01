// Builds the real 3D product models (GLB) used by the CRYSTAL hero.
// Run with: node scripts/build-models.mjs
// Units: 1 unit = glass height (1.0). Y is up. Origin = base centre on the counter.
import fs from 'node:fs/promises'
import path from 'node:path'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// GLTFExporter needs FileReader in Node.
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
/* GLASS: closed double-walled tumbler (real wall thickness)           */
/* ------------------------------------------------------------------ */
function buildGlass() {
  const profile = chain([0.0, 0.068], [
    // outer underside, from centre punt to the base edge
    [[0.0, 0.068], [0.07, 0.068], [0.16, 0.058], [0.236, 0.046], 10],
    [[0.236, 0.046], [0.262, 0.043], [0.276, 0.03], [0.279, 0.006], 10],
    // base fillet
    [[0.279, 0.006], [0.28, 0.0], [0.283, 0.0], [0.286, 0.004], 6],
    // outer wall, gentle taper with very slight belly
    [[0.286, 0.004], [0.287, 0.03], [0.288, 0.08], [0.292, 0.16], 6],
    [[0.292, 0.16], [0.298, 0.42], [0.306, 0.72], [0.318, 0.95], 16],
    [[0.318, 0.95], [0.320, 0.975], [0.326, 0.992], [0.334, 1.0], 8],
    // rounded rim top
    [[0.334, 1.0], [0.340, 1.006], [0.348, 0.999], [0.349, 0.988], 8],
    // inner rim and inner wall going down
    [[0.349, 0.988], [0.345, 0.95], [0.335, 0.72], [0.322, 0.42], 16],
    [[0.322, 0.42], [0.314, 0.24], [0.309, 0.15], [0.298, 0.125], 10],
    // inner bottom fillet and floor
    [[0.298, 0.125], [0.292, 0.108], [0.276, 0.102], [0.252, 0.102], 8],
    [[0.252, 0.102], [0.17, 0.101], [0.07, 0.1], [0.0, 0.1], 8],
  ])

  const geo = new THREE.LatheGeometry(profile, 160)
  geo.computeVertexNormals()

  const mat = new THREE.MeshPhysicalMaterial({
    name: 'GlassClear',
    color: 0xffffff,
    roughness: 0.02,
    metalness: 0,
    transmission: 1,
    thickness: 0.32,
    ior: 1.5,
    side: THREE.DoubleSide,
    transparent: true,
    attenuationColor: new THREE.Color(0xc7f1f7),
    attenuationDistance: 2.4,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'Glass'
  return mesh
}

/* ------------------------------------------------------------------ */
/* WATER BODY: fits the inner cavity, scaled in Y by fill level        */
/* ------------------------------------------------------------------ */
function buildWaterBody() {
  // Inset by ~0.006 from the inner wall so it never z-fights with the glass.
  const inner = chain([0.0, 0.108], [
    [[0.0, 0.108], [0.08, 0.108], [0.17, 0.109], [0.245, 0.109], 8],
    [[0.245, 0.109], [0.262, 0.11], [0.272, 0.117], [0.279, 0.132], 8],
    [[0.279, 0.132], [0.298, 0.24], [0.311, 0.5], [0.323, 0.985], 20],
  ])
  const geo = new THREE.LatheGeometry(inner, 96)
  geo.computeVertexNormals()
  // Geometry spans y = 0.108 .. 0.985. Move origin to its bottom so Y scale = fill.
  geo.translate(0, -0.108, 0)
  const mat = new THREE.MeshPhysicalMaterial({
    name: 'WaterBody',
    color: 0xbfeef4,
    roughness: 0.02,
    metalness: 0,
    transmission: 0.96,
    thickness: 0.5,
    ior: 1.333,
    transparent: true,
    attenuationColor: new THREE.Color(0x63d3e2),
    attenuationDistance: 1.4,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'WaterBody'
  mesh.userData.baseY = 0.108
  mesh.userData.height = 0.877
  return mesh
}

/* ------------------------------------------------------------------ */
/* FAUCET: chrome gooseneck with lever handle                          */
/* ------------------------------------------------------------------ */
function buildFaucet() {
  const group = new THREE.Group()
  group.name = 'Faucet'
  const chrome = new THREE.MeshPhysicalMaterial({ name: 'Chrome', color: 0xe8edf0, metalness: 1, roughness: 0.07, clearcoat: 0.4, clearcoatRoughness: 0.05 })
  const chromeSoft = new THREE.MeshPhysicalMaterial({ name: 'ChromeSatin', color: 0xdfe6ea, metalness: 1, roughness: 0.2 })

  const path = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0.52, 0.03, 0.06),
      new THREE.Vector3(0.52, 0.4, 0.06),
      new THREE.Vector3(0.52, 0.9, 0.06),
      new THREE.Vector3(0.52, 1.26, 0.06),
      new THREE.Vector3(0.495, 1.43, 0.065),
      new THREE.Vector3(0.40, 1.535, 0.08),
      new THREE.Vector3(0.25, 1.55, 0.105),
      new THREE.Vector3(0.10, 1.505, 0.14),
      new THREE.Vector3(0.02, 1.45, 0.16),
    ],
    false,
    'catmullrom',
    0.5
  )
  const neck = new THREE.Mesh(new THREE.TubeGeometry(path, 120, 0.046, 28, false), chrome)
  neck.name = 'FaucetNeck'
  group.add(neck)

  const parts = [
    ['Base', new THREE.CylinderGeometry(0.115, 0.125, 0.045, 48), chrome, [0.52, 0.0225, 0.06]],
    ['BaseRing', new THREE.CylinderGeometry(0.092, 0.105, 0.06, 48), chrome, [0.52, 0.075, 0.06]],
    ['RiserSleeve', new THREE.CylinderGeometry(0.058, 0.052, 0.16, 40), chrome, [0.52, 0.18, 0.06]],
    ['Aerator', new THREE.CylinderGeometry(0.05, 0.053, 0.075, 40), chrome, [0.02, 1.425, 0.16]],
    ['AeratorTip', new THREE.CylinderGeometry(0.038, 0.04, 0.02, 32), chromeSoft, [0.02, 1.383, 0.16]],
    ['LeverPin', new THREE.CylinderGeometry(0.036, 0.036, 0.12, 24), chrome, [0.52, 0.16, 0.185]],
  ]
  for (const [name, geo, mat, pos] of parts) {
    const m = new THREE.Mesh(geo, mat)
    m.name = name
    m.position.set(...pos)
    if (name === 'LeverPin') m.rotation.x = Math.PI / 2
    group.add(m)
  }
  const lever = new THREE.Mesh(new RoundedBoxGeometry(0.035, 0.03, 0.24, 4, 0.012), chrome)
  lever.name = 'Lever'
  lever.position.set(0.52, 0.175, 0.26)
  group.add(lever)
  return group
}

/* ------------------------------------------------------------------ */
/* PURIFIER: glossy black countertop tower with display and bay        */
/* Shape follows the reference: tall glossy black shell, dark glass    */
/* display up top, brand band, recessed smoky-grey dispensing bay and  */
/* a chrome dispensing head that reaches over the glass.               */
/* ------------------------------------------------------------------ */
function buildPurifier() {
  const group = new THREE.Group()
  group.name = 'Purifier'

  const gloss = new THREE.MeshPhysicalMaterial({ name: 'GlossBlack', color: 0x0b0c0d, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 })
  const satin = new THREE.MeshPhysicalMaterial({ name: 'SatinBlack', color: 0x111315, roughness: 0.55, metalness: 0.15 })
  const chrome = new THREE.MeshPhysicalMaterial({ name: 'Chrome', color: 0xe9eef1, metalness: 1, roughness: 0.1 })
  const smoke = new THREE.MeshPhysicalMaterial({ name: 'SmokePanel', color: 0x6c7376, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 })
  const panel = new THREE.MeshPhysicalMaterial({ name: 'PanelGlass', color: 0x05080a, roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 })
  const brand = new THREE.MeshBasicMaterial({ name: 'BrandPlate', color: 0xffffff })
  const red = new THREE.MeshStandardMaterial({ name: 'RedLED', color: 0xff3b30, emissive: 0xff2a1f, emissiveIntensity: 2.4 })

  const add = (name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) => {
    const m = new THREE.Mesh(geo, mat)
    m.name = name
    m.position.set(...pos)
    m.rotation.set(...rot)
    group.add(m)
    return m
  }
  const RB = (w, h, d, s, r) => new RoundedBoxGeometry(w, h, d, s, r)

  // Base plinth with thin chrome trim
  add('Plinth', RB(1.0, 0.1, 0.76, 4, 0.04), gloss, [0, 0.05, 0])
  add('PlinthTrim', RB(1.01, 0.012, 0.77, 2, 0.005), chrome, [0, 0.088, 0])

  // Lower shell: thick left column, slim right column, rear spine
  add('LeftColumn', RB(0.3, 1.68, 0.72, 5, 0.075), gloss, [-0.35, 0.94, -0.02])
  add('RightColumn', RB(0.11, 1.68, 0.72, 5, 0.05), gloss, [0.445, 0.94, -0.02])
  add('RearBody', RB(0.62, 1.68, 0.3, 4, 0.06), gloss, [0.09, 0.94, -0.21])

  // Recessed dispensing bay (smoky grey acrylic interior)
  add('BayBack', RB(0.6, 1.05, 0.04, 4, 0.02), smoke, [0.09, 0.66, -0.05])
  add('BayLeft', RB(0.03, 1.05, 0.38, 3, 0.012), smoke, [-0.2, 0.66, 0.15])
  add('BayRight', RB(0.03, 1.05, 0.38, 3, 0.012), smoke, [0.38, 0.66, 0.15])
  add('BayFloor', RB(0.61, 0.06, 0.42, 3, 0.02), smoke, [0.09, 0.15, 0.14])
  add('DripTray', RB(0.56, 0.022, 0.3, 3, 0.009), satin, [0.09, 0.19, 0.2])

  // Upper glossy band, display housing and overhanging top cap
  add('MidBand', RB(0.995, 0.2, 0.76, 5, 0.06), gloss, [0, 1.27, 0])
  add('UpperBody', RB(0.995, 0.66, 0.76, 6, 0.1), gloss, [0, 1.7, 0])
  add('TopCap', RB(1.01, 0.09, 0.78, 4, 0.035), gloss, [0, 2.075, -0.005])
  add('TopTrim', RB(1.0, 0.012, 0.765, 2, 0.005), chrome, [0, 2.032, 0])

  // Top intake basin on the cap: dark well with a thin chrome ring; the glass pours in here.
  add('IntakeWell', new THREE.CylinderGeometry(0.17, 0.17, 0.012, 48), satin, [-0.08, 2.118, 0.26])
  add('IntakeRing', new THREE.TorusGeometry(0.185, 0.011, 12, 48), chrome, [-0.08, 2.123, 0.26], [Math.PI / 2, 0, 0])

  // Dark glass display panel; the runtime texture adds ticks, splash and wordmark
  add('Display', RB(0.86, 0.56, 0.05, 5, 0.045), panel, [0.005, 1.7, 0.365])
  add('DisplayTrim', RB(0.88, 0.008, 0.02, 2, 0.004), chrome, [0.005, 1.405, 0.38])

  // Brand plate and red status LED on the mid band
  add('BrandPlate', new THREE.PlaneGeometry(0.5, 0.085), brand, [-0.03, 1.275, 0.3825])
  add('RedLED', new THREE.CircleGeometry(0.011, 20), red, [0.42, 1.278, 0.382])

  // Dispensing head: short bracket from the band, chrome shroud, black nozzle.
  // Nozzle outlet sits at y = 1.178 so the water jet starts inside it.
  add('HeadArm', RB(0.18, 0.12, 0.42, 4, 0.04), chrome, [0, 1.3, 0.56])
  add('HeadShroud', RB(0.15, 0.14, 0.16, 4, 0.045), chrome, [0, 1.245, 0.7])
  add('Nozzle', new THREE.CylinderGeometry(0.058, 0.062, 0.06, 40), satin, [0, 1.2, 0.7])
  add('NozzleRing', new THREE.CylinderGeometry(0.066, 0.068, 0.012, 40), chrome, [0, 1.181, 0.7])

  return group
}

/* ------------------------------------------------------------------ */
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
await exportGlb(buildWaterBody(), 'water.glb')
await exportGlb(buildFaucet(), 'faucet.glb')
await exportGlb(buildPurifier(), 'purifier.glb')
