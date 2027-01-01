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

// Soft cream stone with faint veins. Used as a map on the 3D counter.
export function makeMarbleTexture() {
  const size = 1024
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const x = c.getContext('2d')
  const rand = rng(20260101)

  x.fillStyle = '#ece6dc'
  x.fillRect(0, 0, size, size)

  // Broad warm and cool clouds.
  for (let i = 0; i < 26; i++) {
    const px = rand() * size
    const py = rand() * size
    const r = 120 + rand() * 260
    const g = x.createRadialGradient(px, py, 0, px, py, r)
    const warm = rand() > 0.45
    g.addColorStop(0, warm ? 'rgba(214,198,178,0.20)' : 'rgba(255,255,255,0.22)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(px - r, py - r, r * 2, r * 2)
  }

  // Fine veins, drawn as soft wandering curves.
  for (let v = 0; v < 30; v++) {
    const startX = rand() * size
    const startY = rand() * size
    const len = 180 + rand() * 460
    const angle = (rand() - 0.5) * 1.3 + 0.35
    const alpha = 0.035 + rand() * 0.085
    x.strokeStyle = `rgba(112,98,86,${alpha})`
    x.lineWidth = 0.6 + rand() * 2.2
    x.lineCap = 'round'
    x.beginPath()
    let px = startX
    let py = startY
    let a = angle
    x.moveTo(px, py)
    const steps = 16
    for (let s = 0; s < steps; s++) {
      a += (rand() - 0.5) * 0.5
      px += Math.cos(a) * (len / steps)
      py += Math.sin(a) * (len / steps)
      x.lineTo(px, py)
    }
    x.stroke()

    // Soft echo beside the vein.
    x.strokeStyle = `rgba(120,106,94,${alpha * 0.35})`
    x.lineWidth = 5 + rand() * 9
    x.stroke()
  }

  // Speckle.
  for (let i = 0; i < 1600; i++) {
    x.fillStyle = `rgba(${rand() > 0.5 ? '255,252,246' : '130,118,104'},${0.03 + rand() * 0.05})`
    x.fillRect(rand() * size, rand() * size, 1 + rand() * 1.6, 1 + rand() * 1.6)
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(2.2, 1.2)
  tex.anisotropy = 4
  return tex
}

// Small tracked wordmark drawn by hand so spacing is equal in every browser.
function drawTracked(x, text, cx, cy, track) {
  const widths = text.split('').map((ch) => x.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + track * (text.length - 1)
  let cursor = cx - total / 2
  text.split('').forEach((ch, i) => {
    x.fillText(ch, cursor + widths[i] / 2, cy)
    cursor += widths[i] + track
  })
  return total
}

// Brand plate for the purifier mid band: star mark, wordmark and thin rule.
export function makeBrandTexture() {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 128
  const x = c.getContext('2d')
  x.clearRect(0, 0, c.width, c.height)
  x.fillStyle = 'rgba(236,244,246,0.96)'
  x.strokeStyle = 'rgba(236,244,246,0.96)'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '600 46px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'

  // Six-point star mark on the left.
  x.lineWidth = 5
  x.lineCap = 'round'
  const sx = 108
  const sy = 62
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    x.beginPath()
    x.moveTo(sx, sy)
    x.lineTo(sx + Math.cos(a) * 22, sy + Math.sin(a) * 22)
    x.stroke()
  }

  drawTracked(x, 'CRYSTAL', 452, 56, 7)

  // Thin rule under the wordmark.
  x.fillRect(232, 90, 440, 3.5)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// Dark glass display panel: deep black glass with a glossy water splash,
// LED level ticks on the right and a small wordmark below them.
export function makePanelTexture() {
  const W = 1024
  const H = 660
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')

  // Deep glass base.
  const base = x.createLinearGradient(0, 0, W, H)
  base.addColorStop(0, '#0c1116')
  base.addColorStop(0.45, '#04070a')
  base.addColorStop(1, '#070b0f')
  x.fillStyle = base
  x.fillRect(0, 0, W, H)

  // Soft reflected sheen so the panel reads as glass, not paint.
  const sheen = x.createLinearGradient(0, 0, W, 0)
  sheen.addColorStop(0, 'rgba(160,200,215,0)')
  sheen.addColorStop(0.26, 'rgba(160,200,215,0.1)')
  sheen.addColorStop(0.36, 'rgba(160,200,215,0.02)')
  sheen.addColorStop(0.68, 'rgba(160,200,215,0.075)')
  sheen.addColorStop(1, 'rgba(160,200,215,0)')
  x.fillStyle = sheen
  x.fillRect(0, 0, W, H)

  // Glossy dark water splash band across the middle.
  x.save()
  x.beginPath()
  x.moveTo(W * 0.28, H * 0.5)
  x.bezierCurveTo(W * 0.4, H * 0.38, W * 0.54, H * 0.56, W * 0.67, H * 0.47)
  x.bezierCurveTo(W * 0.8, H * 0.4, W * 0.9, H * 0.5, W * 1.02, H * 0.43)
  x.lineTo(W * 1.02, H * 0.7)
  x.bezierCurveTo(W * 0.88, H * 0.77, W * 0.76, H * 0.64, W * 0.62, H * 0.72)
  x.bezierCurveTo(W * 0.5, H * 0.79, W * 0.4, H * 0.64, W * 0.28, H * 0.68)
  x.closePath()
  const sg = x.createLinearGradient(0, H * 0.36, 0, H * 0.8)
  sg.addColorStop(0, 'rgba(52,72,82,0.92)')
  sg.addColorStop(0.5, 'rgba(24,36,44,0.8)')
  sg.addColorStop(1, 'rgba(8,12,16,0.15)')
  x.fillStyle = sg
  x.fill()
  x.strokeStyle = 'rgba(150,192,204,0.35)'
  x.lineWidth = 2.5
  x.beginPath()
  x.moveTo(W * 0.28, H * 0.495)
  x.bezierCurveTo(W * 0.4, H * 0.375, W * 0.54, H * 0.555, W * 0.67, H * 0.465)
  x.bezierCurveTo(W * 0.8, H * 0.395, W * 0.9, H * 0.495, W, H * 0.43)
  x.stroke()

  // Small droplets thrown off the splash.
  const seeds = [0.36, 0.44, 0.58, 0.64, 0.71, 0.77, 0.83, 0.89, 0.93, 0.49, 0.6, 0.73, 0.86]
  seeds.forEach((sx, i) => {
    const px = W * (0.34 + sx * 0.62)
    const py = H * (0.3 + ((i * 37) % 23) / 100)
    const r = 4 + ((i * 13) % 9)
    x.fillStyle = 'rgba(46,66,76,0.88)'
    x.beginPath()
    x.arc(px, py, r, 0, Math.PI * 2)
    x.fill()
    x.strokeStyle = 'rgba(165,205,216,0.4)'
    x.lineWidth = 1.4
    x.beginPath()
    x.arc(px - r * 0.25, py - r * 0.25, r * 0.8, Math.PI * 1.05, Math.PI * 1.6)
    x.stroke()
  })
  x.restore()

  // LED level ticks on the right.
  x.save()
  x.lineCap = 'round'
  for (let i = 0; i < 7; i++) {
    const y = H * (0.1 + i * 0.056)
    const x0 = W * 0.645
    const w = W * (0.095 - i * 0.004)
    const g = x.createLinearGradient(x0, 0, x0 + w, 0)
    g.addColorStop(0, 'rgba(244,250,252,0.95)')
    g.addColorStop(1, 'rgba(244,250,252,0.2)')
    x.fillStyle = g
    x.fillRect(x0, y, w, 5)
  }
  x.restore()

  // Small wordmark at the lower right.
  x.fillStyle = 'rgba(238,246,248,0.92)'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.font = '600 34px Manrope, "Segoe UI", Helvetica, Arial, sans-serif'
  drawTracked(x, 'CRYSTAL', W * 0.8, H * 0.82, 6)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
