import * as THREE from 'three'

function rng(seed) {
  let s = seed >>> 0
  return () => {
    s += 0x6d2b79f5
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Periodic value noise (period in cells) for tileable textures.
function makePeriodicNoise(period, seed) {
  const rand = rng(seed)
  const grid = new Float32Array(period * period)
  for (let i = 0; i < grid.length; i++) grid[i] = rand()
  const fade = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const xi = Math.floor(x)
    const yi = Math.floor(y)
    const xf = fade(x - xi)
    const yf = fade(y - yi)
    const x0 = ((xi % period) + period) % period
    const x1 = (x0 + 1) % period
    const y0 = ((yi % period) + period) % period
    const y1 = (y0 + 1) % period
    const a = grid[y0 * period + x0]
    const b = grid[y0 * period + x1]
    const c = grid[y1 * period + x0]
    const d = grid[y1 * period + x1]
    return (a * (1 - xf) + b * xf) * (1 - yf) + (c * (1 - xf) + d * xf) * yf
  }
}

function fbmTile(n1, n2, n3, u, v) {
  return 0.55 * n1(u, v) + 0.3 * n2(u * 2, v * 2) + 0.15 * n3(u * 4, v * 4)
}

// Honed warm ivory marble with domain-warped mineral veins.
export function makeMarbleTexture(size = 1024) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  const nA = makePeriodicNoise(8, 101)
  const nB = makePeriodicNoise(8, 202)
  const nC = makePeriodicNoise(8, 303)
  const fine = makePeriodicNoise(64, 404)
  const cloudA = makePeriodicNoise(4, 505)
  const cloudB = makePeriodicNoise(4, 606)
  const rand = rng(707)

  // Precompute static speckles into a small grid for speed.
  const speck = new Float32Array(size * size)
  for (let i = 0; i < 26000; i++) {
    const idx = Math.floor(rand() * size * size)
    speck[idx] = rand() * 0.7
  }

  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size
      const wx = fbmTile(nA, nA, nB, u * 2 + 0.37, v * 2 + 0.11) * 2.2
      const wy = fbmTile(nB, nB, nC, u * 2 + 0.73, v * 2 + 0.53) * 2.2
      // Two families of veins with domain warping.
      const s1 = Math.sin((u * 3.0 + v * 1.6 + wx * 0.85) * Math.PI * 2)
      const s2 = Math.sin((u * 1.3 - v * 4.1 + wy * 0.7) * Math.PI * 2 + 1.4)
      const v1 = Math.pow(Math.max(0, 1 - Math.abs(s1) * 3.4), 4)
      const v2 = Math.pow(Math.max(0, 1 - Math.abs(s2) * 5.2), 5) * 0.55
      const halo1 = Math.pow(Math.max(0, 1 - Math.abs(s1) * 1.2), 2) * 0.35
      const cl = cloudA(u * 4, v * 4) * 0.6 + cloudB(u * 4 + 0.5, v * 4) * 0.4
      const grain = fine(u * 64, v * 64)
      const vein = Math.min(1, v1 + v2)

      // Base warm honed ivory (linear-ish values encoded sRGB below via canvas RGB directly).
      let r = 237 + (cl - 0.5) * 9 + (grain - 0.5) * 4
      let g = 232 + (cl - 0.5) * 9 + (grain - 0.5) * 4
      let b = 222 + (cl - 0.5) * 10 + (grain - 0.5) * 4
      // Warm grey-taupe halo then sharper vein core.
      r -= halo1 * 13 + vein * 66
      g -= halo1 * 12 + vein * 60
      b -= halo1 * 11 + vein * 52
      const sp = speck[py * size + px]
      r -= sp * 18
      g -= sp * 18
      b -= sp * 16

      const i = (py * size + px) * 4
      d[i] = Math.max(0, Math.min(255, r))
      d[i + 1] = Math.max(0, Math.min(255, g))
      d[i + 2] = Math.max(0, Math.min(255, b))
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

export function makeMarbleRoughnessTexture(size = 512) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  const nA = makePeriodicNoise(16, 811)
  const nB = makePeriodicNoise(8, 812)
  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size
      const val = 0.26 + nA(u * 16, v * 16) * 0.12 + nB(u * 8, v * 8) * 0.1
      const g = Math.round(val * 255)
      const i = (py * size + px) * 4
      d[i] = g
      d[i + 1] = g
      d[i + 2] = g
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

// Rift-sawn natural oak with straight grain and fine pores.
export function makeWoodTexture(w = 512, h = 1024) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(w, h)
  const d = img.data
  const nA = makePeriodicNoise(16, 1201)
  const nB = makePeriodicNoise(64, 1202)
  for (let py = 0; py < h; py++) {
    const v = py / h
    for (let px = 0; px < w; px++) {
      const u = px / w
      const warp = nA(u * 4, v * 2) * 0.025
      const ring = Math.sin((u + warp) * Math.PI * 2 * 38) * 0.5 + 0.5
      const streak = nB(u * 48, v * 2) * 0.65 + nB(u * 96, v * 4) * 0.35
      const pore = streak < 0.31 ? (0.31 - streak) * 2.2 : 0
      const tone = 0.86 + (ring - 0.5) * 0.13 + (streak - 0.5) * 0.22 - pore * 0.5
      // Plank seams every quarter width.
      const seamDist = Math.min(u % 0.25, 0.25 - (u % 0.25)) * w
      const seam = seamDist < 1.2 ? 0.82 : 1
      const r = 176 * tone * seam
      const g = 145 * tone * seam
      const b = 108 * tone * seam
      const i = (py * w + px) * 4
      d[i] = r
      d[i + 1] = g
      d[i + 2] = b
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

export function makePlasterTexture(size = 512) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  const nA = makePeriodicNoise(6, 1301)
  const nB = makePeriodicNoise(24, 1302)
  const nC = makePeriodicNoise(64, 1303)
  for (let py = 0; py < size; py++) {
    const v = py / size
    for (let px = 0; px < size; px++) {
      const u = px / size
      const t = nA(u * 6, v * 6) * 0.55 + nB(u * 24, v * 24) * 0.3 + nC(u * 64, v * 64) * 0.15
      const k = 232 + (t - 0.5) * 12
      const i = (py * size + px) * 4
      d[i] = k
      d[i + 1] = k - 5
      d[i + 2] = k - 14
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  return tex
}

function drawTracked(x, text, cx, cy, track) {
  const chars = text.split('')
  const widths = chars.map((ch) => x.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + track * (chars.length - 1)
  let cursor = cx - total / 2
  chars.forEach((ch, i) => {
    x.fillText(ch, cursor + widths[i] / 2, cy)
    cursor += widths[i] + track
  })
  return total
}

// Clean OLED arc gauge for the brow display plane (0.54 x 0.21 -> aspect 2.571).
export function makeDisplayTexture() {
  const W = 1024
  const H = 398
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.clearRect(0, 0, W, H)

  const cx = 236
  const cy = 206
  const R = 142
  const a0 = (135 * Math.PI) / 180
  const a1 = (405 * Math.PI) / 180

  // Outer micro tick ring.
  for (let i = 0; i <= 36; i++) {
    const a = a0 + ((a1 - a0) * i) / 36
    const major = i % 6 === 0
    const rIn = R + 18
    const rOut = rIn + (major ? 13 : 7)
    x.strokeStyle = major ? 'rgba(190,246,255,0.85)' : 'rgba(120,205,220,0.36)'
    x.lineWidth = major ? 2.6 : 1.6
    x.lineCap = 'round'
    x.beginPath()
    x.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn)
    x.lineTo(cx + Math.cos(a) * rOut, cy + Math.sin(a) * rOut)
    x.stroke()
  }

  // Track ring.
  x.strokeStyle = 'rgba(96,188,206,0.24)'
  x.lineWidth = 9
  x.lineCap = 'round'
  x.beginPath()
  x.arc(cx, cy, R, a0, a1)
  x.stroke()

  // Active arc (97% sweep) in luminous ice-aqua with soft glow.
  const aEnd = a0 + (a1 - a0) * 0.97
  x.save()
  x.shadowColor = 'rgba(95,232,255,0.65)'
  x.shadowBlur = 18
  const grad = x.createLinearGradient(cx - R, cy + R, cx + R, cy - R)
  grad.addColorStop(0, '#3ec9dc')
  grad.addColorStop(0.55, '#8bf0ff')
  grad.addColorStop(1, '#e8fdff')
  x.strokeStyle = grad
  x.lineWidth = 9
  x.beginPath()
  x.arc(cx, cy, R, a0, aEnd)
  x.stroke()
  // Leading dot.
  x.fillStyle = '#f2feff'
  x.beginPath()
  x.arc(cx + Math.cos(aEnd) * R, cy + Math.sin(aEnd) * R, 7.5, 0, Math.PI * 2)
  x.fill()
  x.restore()

  // Centre readout.
  x.fillStyle = '#eafcff'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '500 96px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'
  x.fillText('99.9', cx - 8, cy - 4)
  x.font = '500 34px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'
  x.fillStyle = 'rgba(168,238,250,0.92)'
  x.textAlign = 'left'
  x.fillText('%', cx + 92, cy - 28)
  x.textAlign = 'center'
  x.font = '600 20px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'
  x.fillStyle = 'rgba(150,224,238,0.86)'
  drawTracked(x, 'PURITY', cx, cy + 64, 5)

  // Right column: minimal mode selector, one active.
  const rows = [
    ['PURE', true],
    ['CHILL', false],
    ['FILTER', false],
  ]
  rows.forEach(([label, active], i) => {
    const y = 118 + i * 80
    x.textAlign = 'left'
    x.font = `${active ? '700' : '500'} 26px Manrope, "Segoe UI", Helvetica, Arial, sans-serif`
    x.fillStyle = active ? 'rgba(226,252,255,0.96)' : 'rgba(128,196,210,0.42)'
    drawTrackedLeft(x, label, 492, y, 5.5)
    if (active) {
      x.fillStyle = '#7ef0ff'
      x.shadowColor = 'rgba(95,232,255,0.8)'
      x.shadowBlur = 14
      x.beginPath()
      x.arc(462, y, 5.5, 0, Math.PI * 2)
      x.fill()
      x.shadowBlur = 0
      x.fillStyle = 'rgba(126,240,255,0.75)'
      x.fillRect(492, y + 24, 88, 2)
    }
  })
  // Hairline vertical divider.
  x.fillStyle = 'rgba(110,195,210,0.2)'
  x.fillRect(428, 98, 1.5, 200)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function drawTrackedLeft(x, text, leftX, cy, track) {
  let cursor = leftX
  for (const ch of text) {
    const w = x.measureText(ch).width
    x.textAlign = 'left'
    x.fillText(ch, cursor, cy)
    cursor += w + track
  }
}

// Graphite tracked wordmark for light pearl brow.
export function makeWordmarkTexture() {
  const W = 768
  const H = 126
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')
  x.clearRect(0, 0, W, H)
  x.fillStyle = 'rgba(34,48,56,0.92)'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '600 62px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'
  drawTracked(x, 'CRYSTAL', W / 2, H / 2 + 3, 15)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// Tileable Voronoi caustic web texture: R = fine web, G = broad web, B = blend.
export function makeCausticTexture(size = 512, cells = 7, seed = 3301) {
  const rand = rng(seed)
  const pts = []
  for (let cy = 0; cy < cells; cy++) {
    for (let cx = 0; cx < cells; cx++) {
      pts.push([(cx + 0.15 + rand() * 0.7) / cells, (cy + 0.15 + rand() * 0.7) / cells])
    }
  }
  const evalLayer = (u, v, shiftX, shiftY) => {
    let f1 = 99
    let f2 = 99
    for (let i = 0; i < pts.length; i++) {
      let dx = u + shiftX - pts[i][0]
      let dy = v + shiftY - pts[i][1]
      dx -= Math.round(dx)
      dy -= Math.round(dy)
      const d = dx * dx + dy * dy
      if (d < f1) {
        f2 = f1
        f1 = d
      } else if (d < f2) {
        f2 = d
      }
    }
    const edge = Math.sqrt(f2) - Math.sqrt(f1)
    return Math.pow(Math.max(0, 1 - edge * 13.5), 3.2)
  }

  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  const d = img.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size
      const v = y / size
      const r = evalLayer(u, v, 0, 0)
      const g = evalLayer((u * 2) % 1, (v * 2) % 1, 0.13, 0.29)
      // Soft interior glow plus bright filaments.
      const b = Math.min(1, r * 0.85 + g * 0.45 + 0.04)
      const i = (y * size + x) * 4
      d[i] = Math.round(r * 255)
      d[i + 1] = Math.round(g * 255)
      d[i + 2] = Math.round(b * 255)
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.NoColorSpace
  return tex
}

// Soft sunlit sky gradient for window panes (bright, never clipped harshly).
export function makeWindowGlowTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 512
  const x = c.getContext('2d')
  const g = x.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#f4f8ff')
  g.addColorStop(0.45, '#fff8ea')
  g.addColorStop(0.85, '#ffefd6')
  g.addColorStop(1, '#e7dcc8')
  x.fillStyle = g
  x.fillRect(0, 0, 256, 512)
  // Soft sky haze clouds.
  const rg = x.createRadialGradient(92, 170, 10, 92, 170, 150)
  rg.addColorStop(0, 'rgba(255,255,255,0.85)')
  rg.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = rg
  x.fillRect(0, 0, 256, 512)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Linear HDR sunlit kitchen equirectangular environment matching equirectUv():
//   u = atan(dir.z, dir.x) / (2*PI) + 0.5, v = asin(dir.y)/PI + 0.5, flipY = false (DataTexture).
// Used for BOTH PMREM scene.environment (PBR chrome/pearl) and custom glass/water shaders.
export function makeEnvEquirectTexture(W = 512, H = 256) {
  const data = new Uint16Array(W * H * 4)
  const toH = THREE.DataUtils.toHalfFloat

  const smoothstep = (e0, e1, x) => {
    const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)
  }

  // Window rectangle on z = -2.6 wall (matches 3D set window position).
  const winZ = -2.6
  const originY = 1.0
  const wx0 = -0.85
  const wx1 = 1.88
  const wy0 = 0.22
  const wy1 = 3.25
  const mullionX = 0.18
  const transomY = 2.15

  // Right-front soft cool sky fill direction.
  const fillDir = [0.8, 0.4, 0.65]
  const fl = Math.hypot(...fillDir)
  fillDir[0] /= fl
  fillDir[1] /= fl
  fillDir[2] /= fl

  for (let j = 0; j < H; j++) {
    const v = (j + 0.5) / H
    const phi = (v - 0.5) * Math.PI
    const sinPhi = Math.sin(phi)
    const cosPhi = Math.cos(phi)
    for (let i = 0; i < W; i++) {
      const u = (i + 0.5) / W
      const theta = (u - 0.5) * Math.PI * 2
      const dx = Math.cos(theta) * cosPhi
      const dy = sinPhi
      const dz = Math.sin(theta) * cosPhi

      // Base room radiance (linear HDR): restrained warm room + darker floor so reflections have contrast.
      let r
      let g
      let b
      if (dy < -0.05) {
        const t = smoothstep(-0.05, -0.8, dy)
        r = 0.22 * (1 - t) + 0.07 * t
        g = 0.20 * (1 - t) + 0.065 * t
        b = 0.18 * (1 - t) + 0.06 * t
      } else {
        const t = smoothstep(-0.05, 0.85, dy)
        r = 0.31 * (1 - t) + 0.36 * t
        g = 0.29 * (1 - t) + 0.35 * t
        b = 0.26 * (1 - t) + 0.33 * t
      }

      // Warm oak bounce on far right side.
      const oak = smoothstep(0.35, 0.9, dx) * (1 - smoothstep(0.25, 0.7, Math.abs(dy))) * (dz < 0.2 ? 1 : 0.4)
      r += oak * 0.12
      g += oak * 0.06
      b += oak * 0.012

      // Studio negative-fill flags (dark charcoal vertical panels): create real dark chrome/glass ribbons.
      // Wrap angle helper around target azimuth.
      const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
      // Left-front flag (front-left of scene, toward camera-left) and right-front flag.
      const flagL = Math.exp(-Math.pow(angDiff(theta, 2.18) / 0.20, 2.0)) * smoothstep(-0.55, -0.25, dy) * (1 - smoothstep(0.62, 0.85, dy))
      const flagR = Math.exp(-Math.pow(angDiff(theta, 0.70) / 0.21, 2.0)) * smoothstep(-0.5, -0.22, dy) * (1 - smoothstep(0.65, 0.88, dy))
      const flagAmt = Math.min(1, Math.max(flagL, flagR)) * 0.94
      r = r * (1 - flagAmt) + 0.028 * flagAmt
      g = g * (1 - flagAmt) + 0.034 * flagAmt
      b = b * (1 - flagAmt) + 0.042 * flagAmt

      // Tall strip softbox just inside right-front flag -> clean vertical specular ribbon on glass/chrome.
      const strip = Math.exp(-Math.pow(angDiff(theta, 1.10) / 0.085, 2.0)) * smoothstep(-0.22, -0.06, dy) * (1 - smoothstep(0.62, 0.8, dy))
      r += strip * 3.1
      g += strip * 3.15
      b += strip * 3.2

      // Gentle cool sky fill high right (restrained).
      const fd = dx * fillDir[0] + dy * fillDir[1] + dz * fillDir[2]
      const fill = Math.pow(Math.max(0, fd), 22) * 0.95
      r += fill * 0.82
      g += fill * 0.94
      b += fill * 1.08

      // Exact ray-plane window intersection for crisp mullioned window reflections.
      if (dz < -0.04) {
        const t = winZ / dz
        if (t > 0) {
          const px = t * dx
          const py = originY + t * dy
          // Soft rectangle mask (0.05 unit edge feather).
          const mx = Math.min(smoothstep(wx0, wx0 + 0.06, px), smoothstep(wx1, wx1 - 0.06, px))
          const my = Math.min(smoothstep(wy0, wy0 + 0.06, py), smoothstep(wy1, wy1 - 0.06, py))
          const mask = mx * my
          if (mask > 0.001) {
            // Mullion / transom dark bars in reflection.
            const barX = 1 - smoothstep(0.028, 0.046, Math.abs(px - mullionX))
            const barY = 1 - smoothstep(0.024, 0.042, Math.abs(py - transomY))
            const frameX = 1 - smoothstep(0.03, 0.065, Math.min(px - wx0, wx1 - px))
            const frameY = 1 - smoothstep(0.03, 0.065, Math.min(py - wy0, wy1 - py))
            const bar = Math.min(1, Math.max(barX, barY, frameX, frameY))
            // Bright warm daylight sky, slightly warmer lower down.
            const hGrad = smoothstep(wy0, wy1, py)
            const sr = 5.6 - hGrad * 0.35
            const sg = 5.25 - hGrad * 0.08
            const sb = 4.65 + hGrad * 0.4
            const br = 0.22
            const bg = 0.21
            const bb = 0.2
            const wr = sr * (1 - bar) + br * bar
            const wg = sg * (1 - bar) + bg * bar
            const wb = sb * (1 - bar) + bb * bar
            r = r * (1 - mask) + wr * mask
            g = g * (1 - mask) + wg * mask
            b = b * (1 - mask) + wb * mask
          }
        }
      }

      const idx = (j * W + i) * 4
      data[idx] = toH(r)
      data[idx + 1] = toH(g)
      data[idx + 2] = toH(b)
      data[idx + 3] = toH(1)
    }
  }

  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.LinearSRGBColorSpace
  tex.flipY = false
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  tex.minFilter = THREE.LinearMipmapLinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
