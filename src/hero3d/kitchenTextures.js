// Cached procedural kitchen textures (pure JS module so JSX scene files only export components).
import * as THREE from 'three'
import {
  makeMarbleTexture,
  makeMarbleRoughnessTexture,
  makeWoodTexture,
  makePlasterTexture,
  makeDisplayTexture,
  makeWordmarkTexture,
  makeCausticTexture,
  makeWindowGlowTexture,
} from './textures.js'

let _texCache = null

function radialAlphaTexture(size = 128, inner = 0.0, power = 1.6) {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = ((x + 0.5) / size) * 2 - 1
      const dy = ((y + 0.5) / size) * 2 - 1
      const r = Math.hypot(dx, dy)
      const t = Math.max(0, Math.min(1, (1 - r) / (1 - inner)))
      const v = Math.round(255 * Math.pow(t, power))
      const i = (y * size + x) * 4
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.NoColorSpace
  return tex
}

export function getKitchenTextures() {
  if (_texCache) return _texCache
  const marble = makeMarbleTexture(1024)
  marble.repeat.set(3.0, 0.65)
  const marbleRough = makeMarbleRoughnessTexture(512)
  marbleRough.repeat.set(3.0, 0.65)
  const plaster = makePlasterTexture(512)
  plaster.repeat.set(4, 2)
  const wood = makeWoodTexture(512, 1024)
  const caustic = makeCausticTexture(512, 7, 3301)
  const windowGlow = makeWindowGlowTexture()
  const aoSoft = radialAlphaTexture(128, 0, 1.9)
  const causticFade = radialAlphaTexture(128, 0, 1.5)
  _texCache = {
    marble,
    marbleRough,
    wood,
    plaster,
    caustic,
    windowGlow,
    aoSoft,
    causticFade,
    display: makeDisplayTexture(),
    wordmark: makeWordmarkTexture(),
  }
  // Refresh canvas text once webfonts finish loading so Manrope renders crisply on OLED & wordmark.
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!_texCache) return
      const d = makeDisplayTexture()
      const w = makeWordmarkTexture()
      _texCache.display.image = d.image
      _texCache.display.needsUpdate = true
      _texCache.wordmark.image = w.image
      _texCache.wordmark.needsUpdate = true
    })
  }
  return _texCache
}
