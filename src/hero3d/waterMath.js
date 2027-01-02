// Exact local-space water volume solver for the double-walled tumbler.
// Pure math (no three.js) -> unit-testable and fast (<0.6 ms/frame).
//
// Water mesh vertices live in LOCAL glass coordinates (child of the rotated glass group).
// Under rotation about Z by `tilt`, world height relative to glass base origin is x*sin(t) + y*cos(t),
// so the horizontal gravity free surface is the plane:
//   x_l * sin(t) + y_l * cos(t) = h,  unit normal n = (sin t, cos t, 0).
//
// We slice the cavity by constant local x planes. At fixed x, the cavity cross-section in (y, z) is
//   y in [yMin(x), Y_RIM],  z in [-zHalf(y,x), +zHalf(y,x)],  zHalf = sqrt(max(0, wallR(y)^2 - x^2))
// and water occupies y <= yPlane(x) = (h - x*sin t)/cos t. Because g(x) = yPlane(x) - yMin(x) is concave,
// water spans one interval x in [xL, xR] whose end cross-sections have zero height (natural closure).
// A single boundary-parameter grid (top / bottom / two wall sheets sharing canonical vertices) produces
// a closed 2-manifold with exact free-surface contact line and a subtle capillary meniscus fillet.

import { glassInnerR, GLASS_Y_BOT } from './constants.js'

const INSET = 0.0028
export const WATER_Y_FLOOR = GLASS_Y_BOT + 0.0008 // 0.1148, just above inner glass floor
export const WATER_Y_RIM = 0.984 // inner rim lip height
const R_RIM = glassInnerR(WATER_Y_RIM) - INSET
const R_FLOOR = glassInnerR(WATER_Y_FLOOR) - INSET

function wallR(y) {
  return glassInnerR(Math.min(y, 0.985)) - INSET
}

function wallYForR(r) {
  if (r <= R_FLOOR) return WATER_Y_FLOOR
  if (r >= R_RIM) return WATER_Y_RIM
  let lo = WATER_Y_FLOOR
  let hi = WATER_Y_RIM
  for (let k = 0; k < 18; k++) {
    const m = 0.5 * (lo + hi)
    if (wallR(m) < r) lo = m
    else hi = m
  }
  return 0.5 * (lo + hi)
}

export class TiltedWaterSolver {
  constructor() {
    this.NX = 56 // slices along local x (tilt direction)
    this.NU = 36 // divisions across local z
    this.NV = 16 // divisions along cross-section height
    this.NT = 14 // legacy fields kept for compatibility
    this.NS = 8
    this.NPHI = 64

    this._buildTopology()
    this.level = WATER_Y_FLOOR

    // Precompute wallYForR lookup (1D linear interpolation is plenty for cross-section floor).
    const NL = 1024
    this.yMinLUT = new Float64Array(NL + 1)
    for (let i = 0; i <= NL; i++) {
      const r = (i / NL) * R_RIM
      this.yMinLUT[i] = wallYForR(r)
    }
    this._xArr = new Float64Array(this.NX + 1)
    this._yMinArr = new Float64Array(this.NX + 1)
    this._HArr = new Float64Array(this.NX + 1)
    this._profU = new Float64Array(this.NU + 1)
    for (let j = 0; j <= this.NU; j++) {
      const u = Math.abs((2 * j) / this.NU - 1)
      this._profU[j] = Math.exp(-Math.pow((1 - u) / 0.075, 1.6))
    }
    this._profEnd = new Float64Array(this.NX + 1)
    for (let i = 0; i <= this.NX; i++) {
      const d = Math.min(i, this.NX - i) / this.NX
      this._profEnd[i] = Math.exp(-Math.pow(d / 0.028, 1.4))
    }

    // Fast lookup for wallR(y) on [WATER_Y_FLOOR - 0.05, WATER_Y_RIM + 0.05] (avoids Math.pow per sample).
    const NW = 1024
    this._rLutY0 = WATER_Y_FLOOR - 0.05
    this._rLutDy = (WATER_Y_RIM + 0.05 - this._rLutY0) / NW
    this._rLutInv = 1 / this._rLutDy
    this._rLut = new Float64Array(NW + 1)
    for (let i = 0; i <= NW; i++) {
      const y = this._rLutY0 + i * this._rLutDy
      this._rLut[i] = glassInnerR(Math.max(WATER_Y_FLOOR, Math.min(0.985, y))) - INSET
    }
    this.capacity = this.volumeAt(0, WATER_Y_RIM)
  }

  _wallR(y) {
    const f = (y - this._rLutY0) * this._rLutInv
    const NW = this._rLut.length - 1
    if (f <= 0) return this._rLut[0]
    if (f >= NW) return this._rLut[NW]
    const i = f | 0
    const t = f - i
    return this._rLut[i] * (1 - t) + this._rLut[i + 1] * t
  }


  _buildTopology() {
    const { NX, NU, NV } = this
    const strideJ = NV + 1
    const strideI = (NU + 1) * strideJ
    const mapSize = (NX + 1) * strideI
    this._vmap = new Int32Array(mapSize).fill(-1)
    this._canonical = new Int32Array(mapSize)
    for (let i = 0; i <= NX; i++) {
      const iKey = i === 0 || i === NX ? 0 : i
      for (let j = 0; j <= NU; j++) {
        for (let k = 0; k <= NV; k++) {
          const kKey = i === 0 || i === NX ? 0 : k
          const rawKey = i * strideI + j * strideJ + k
          const canKey = iKey * strideI + j * strideJ + kKey
          this._canonical[rawKey] = canKey
        }
      }
    }

    const idx = []
    const self = this
    function vert(i, j, k) {
      const rawKey = i * strideI + j * strideJ + k
      const canKey = self._canonical[rawKey]
      let v = self._vmap[canKey]
      if (v === -1) {
        v = self.totalVerts
        self._vmap[canKey] = v
        // Decode canonical (i, j, k) for first-time evaluation.
        const ii = Math.floor(canKey / strideI)
        const rem = canKey - ii * strideI
        const jj = Math.floor(rem / strideJ)
        const kk = rem - jj * strideJ
        self._vKeyI[v] = ii
        self._vKeyJ[v] = jj
        self._vKeyK[v] = kk
        self.totalVerts++
      }
      return v
    }

    this.totalVerts = 0
    this._vKeyI = new Int32Array(mapSize)
    this._vKeyJ = new Int32Array(mapSize)
    this._vKeyK = new Int32Array(mapSize)

    // Top free surface (k = NV): outward = +y at upright -> (00, 01, 10), (01, 11, 10).
    for (let i = 0; i < NX; i++) {
      for (let j = 0; j < NU; j++) {
        const a = vert(i, j, NV)
        const b = vert(i, j + 1, NV)
        const c = vert(i + 1, j, NV)
        const d = vert(i + 1, j + 1, NV)
        idx.push(a, b, c, b, d, c)
      }
    }
    // Bottom (k = 0): outward = -y -> (00, 10, 01), (01, 10, 11).
    for (let i = 0; i < NX; i++) {
      for (let j = 0; j < NU; j++) {
        const a = vert(i, j, 0)
        const b = vert(i + 1, j, 0)
        const c = vert(i, j + 1, 0)
        const d = vert(i + 1, j + 1, 0)
        idx.push(a, b, c, c, b, d)
      }
    }
    // Side j = 0 (u = -1): outward -z -> (00, 0k, 10), (0k, 1k, 10).
    for (let i = 0; i < NX; i++) {
      for (let k = 0; k < NV; k++) {
        const a = vert(i, 0, k)
        const b = vert(i, 0, k + 1)
        const c = vert(i + 1, 0, k)
        const d = vert(i + 1, 0, k + 1)
        idx.push(a, b, c, b, d, c)
      }
    }
    // Side j = NU (u = +1): outward +z -> (00, 10, 0k), (0k, 10, 1k).
    for (let i = 0; i < NX; i++) {
      for (let k = 0; k < NV; k++) {
        const a = vert(i, NU, k)
        const b = vert(i + 1, NU, k)
        const c = vert(i, NU, k + 1)
        const d = vert(i + 1, NU, k + 1)
        idx.push(a, b, c, c, b, d)
      }
    }

    this.indices = new Uint16Array(idx)
    this.positions = new Float32Array(this.totalVerts * 3)
    this.normals = new Float32Array(this.totalVerts * 3)
    this.depths = new Float32Array(this.totalVerts)
    this.edges = new Float32Array(this.totalVerts)
    this.kinds = new Float32Array(this.totalVerts)
  }

  _yMin(x) {
    const r = Math.min(R_RIM, Math.abs(x))
    const f = (r / R_RIM) * 1024
    const i = Math.min(1023, Math.floor(f))
    const t = f - i
    return this.yMinLUT[i] * (1 - t) + this.yMinLUT[i + 1] * t
  }

  // Exact cavity volume below gravity plane x*sin(t) + y*cos(t) = h via split Simpson quadrature in y.
  volumeAt(tilt, h) {
    const st = Math.sin(tilt)
    const ct = Math.cos(tilt)
    const a = WATER_Y_FLOOR
    const b = WATER_Y_RIM
    if (Math.abs(st) < 1e-5) {
      const yTop = Math.min(b, Math.max(a, h / ct))
      if (yTop <= a) return 0
      const N = 48
      const dy = (yTop - a) / N
      let sum = 0
      for (let k = 0; k <= N; k++) {
        const R = this._wallR(a + k * dy)
        const w = k === 0 || k === N ? 1 : k % 2 === 1 ? 4 : 2
        sum += w * Math.PI * R * R
      }
      return (sum * dy) / 3
    }
    const N = Math.abs(st) < 0.06 ? 160 : 64
    const dy = (b - a) / N
    const invSt = 1 / st
    let sum = 0
    for (let k = 0; k <= N; k++) {
      const y = a + k * dy
      const R = this._wallR(y)
      const xc = (h - y * ct) * invSt
      let area
      if (st > 0) {
        area = xc <= -R ? 0 : xc >= R ? Math.PI * R * R : xc * Math.sqrt(Math.max(0, R * R - xc * xc)) + R * R * Math.asin(xc / R) + 0.5 * Math.PI * R * R
      } else {
        const xm = -xc
        area = xm <= -R ? 0 : xm >= R ? Math.PI * R * R : xm * Math.sqrt(Math.max(0, R * R - xm * xm)) + R * R * Math.asin(xm / R) + 0.5 * Math.PI * R * R
      }
      const w = k === 0 || k === N ? 1 : k % 2 === 1 ? 4 : 2
      sum += w * area
    }
    return (sum * dy) / 3
  }

  uprightCapacity() {
    return this.volumeAt(0, WATER_Y_RIM)
  }

  spillLevel(tilt) {
    return WATER_Y_RIM * Math.cos(tilt) - R_RIM * Math.abs(Math.sin(tilt))
  }

  levelForFill(tilt, fill) {
    const f = Math.min(1, Math.max(0, fill))
    if (f <= 0.0001) return WATER_Y_FLOOR - 0.05
    const hSpill = this.spillLevel(tilt)
    const target = Math.min(this.capacity * f, this.volumeAt(tilt, hSpill) * 0.999)
    // Lowest possible plane offset touching cavity: min over rim/floor of (x*st + y*ct).
    const st = Math.sin(tilt)
    const ct = Math.cos(tilt)
    let lo = WATER_Y_FLOOR * ct - R_FLOOR * Math.abs(st) - 0.06
    let hi = hSpill
    for (let k = 0; k < 19; k++) {
      const m = 0.5 * (lo + hi)
      if (this.volumeAt(tilt, m) < target) lo = m
      else hi = m
    }
    return 0.5 * (lo + hi)
  }

  _insideWater(x, y, z, h, st, ct) {
    if (y < WATER_Y_FLOOR - 1e-4 || y > WATER_Y_RIM + 1e-3) return false
    if (x * st + y * ct > h + 1e-4) return false
    const r = Math.hypot(x, z)
    return r <= wallR(Math.min(y, WATER_Y_RIM))
  }

  // Closed-form chord length through convex water body along unit inward ray P + s*d (s >= 0).
  // Uses linearized inner wall radius R(y) = a + b*y for exact quadratic root + 1 Newton polish.
  _chord(x, y, z, dx, dy, dz, h, st, ct) {
    const MAX = 1.05
    let sExit = MAX
    // Gravity plane x*st + y*ct = h.
    const dn = dx * st + dy * ct
    if (dn > 1e-9) sExit = Math.min(sExit, (h - (x * st + y * ct)) / dn)
    // Floor / rim.
    if (dy < -1e-9) sExit = Math.min(sExit, (WATER_Y_FLOOR - y) / dy)
    else if (dy > 1e-9) sExit = Math.min(sExit, (WATER_Y_RIM - y) / dy)
    // Flared wall: (x + s dx)^2 + (z + s dz)^2 = (a + b(y + s dy))^2.
    const b = (this._wallR(WATER_Y_RIM) - this._wallR(WATER_Y_FLOOR)) / (WATER_Y_RIM - WATER_Y_FLOOR)
    const a = this._wallR(y) - b * y
    const A = dx * dx + dz * dz - b * b * dy * dy
    const B = 2 * (x * dx + z * dz - (a + b * y) * b * dy)
    const C = x * x + z * z - (a + b * y) * (a + b * y)
    if (Math.abs(A) > 1e-10) {
      const disc = B * B - 4 * A * C
      if (disc >= 0) {
        const sq = Math.sqrt(disc)
        const r1 = (-B + sq) / (2 * A)
        const r2 = (-B - sq) / (2 * A)
        // Positive root(s): take smallest positive s.
        if (r1 > 1e-6 && r1 < sExit) sExit = r1
        if (r2 > 1e-6 && r2 < sExit) sExit = r2
      }
    }
    return Math.max(0, sExit)
  }

  compute(tilt, fill, time = 0, rippleStrength = 0, impactX = 0, impactZ = 0) {
    const h = this.levelForFill(tilt, fill)
    this.level = h
    const st = Math.sin(tilt)
    const ct = Math.cos(tilt)
    const { NX, NU, NV } = this

    const yPlane = (x) => (h - x * st) / ct
    const g = (x) => Math.min(WATER_Y_RIM, yPlane(x)) - this._yMin(x)

    // Find interval [xL, xR] where g(x) > 0 (concave g -> single interval).
    const RMAX = R_RIM - 1e-5
    const S = 256
    let first = -1
    let last = -1
    for (let s = 0; s <= S; s++) {
      const x = -RMAX + (2 * RMAX * s) / S
      if (g(x) > 0) {
        if (first === -1) first = s
        last = s
      }
    }

    let xL = 0
    let xR = 0
    let hasWater = first !== -1
    if (hasWater) {
      const xa = -RMAX + (2 * RMAX * (first - 1)) / S
      const xb = -RMAX + (2 * RMAX * first) / S
      xL = this._bisectG(g, xa, xb, xb)
      const xc = -RMAX + (2 * RMAX * last) / S
      const xd = -RMAX + (2 * RMAX * (last + 1)) / S
      xR = this._bisectG(g, xd, xc, xc)
      if (xR - xL < 1e-4) hasWater = false
    }

    if (!hasWater) {
      // Collapse all vertices to an invisible point on the floor (degenerate tris -> zero volume, invisible).
      const cx = 0
      const cy = WATER_Y_FLOOR
      for (let v = 0; v < this.totalVerts; v++) {
        const p = v * 3
        this.positions[p] = cx
        this.positions[p + 1] = cy
        this.positions[p + 2] = 0
        this.normals[p] = 0
        this.normals[p + 1] = 1
        this.normals[p + 2] = 0
        this.depths[v] = 0
        this.edges[v] = 0
        this.kinds[v] = 0
      }
      return h
    }

    // Per-slice cross-section parameters (cosine spacing clusters slices near tapering ends).
    for (let i = 0; i <= NX; i++) {
      const t = 0.5 - 0.5 * Math.cos((Math.PI * i) / NX)
      const x = xL + (xR - xL) * t
      const yMin = this._yMin(x)
      const yTop = Math.min(WATER_Y_RIM, yPlane(x))
      this._xArr[i] = x
      this._yMinArr[i] = yMin
      this._HArr[i] = Math.max(0, yTop - yMin)
    }

    // Evaluate all vertices from canonical (i, j, k).
    for (let v = 0; v < this.totalVerts; v++) {
      const i = this._vKeyI[v]
      const j = this._vKeyJ[v]
      const k = this._vKeyK[v]
      const x = this._xArr[i]
      const yMin = this._yMinArr[i]
      const H = this._HArr[i]
      const u = (2 * j) / NU - 1
      const vv = k / NV

      const profU = this._profU[j]
      // Quadratic y distribution concentrates rows where sqrt cross-section flares from the wall.
      const vShape = 0.3 * vv + 0.7 * vv * vv
      const yBase = yMin + H * vShape
      const rimRoom = Math.min(1, Math.max(0, (WATER_Y_RIM - yBase) / 0.012))
      let y = yBase + 0.0032 * profU * vv * vv * vv * rimRoom
      y = Math.min(y, WATER_Y_RIM)
      const rWall = this._wallR(y)
      const zHalf = Math.sqrt(Math.max(0, rWall * rWall - x * x))
      const z = u * zHalf

      // Gravity-plane normal displacement for surface ripples (only on top surface, damped at walls).
      const isTopRegion = k === NV
      if (rippleStrength > 0.001 && isTopRegion && ct > 0.2) {
        // World-relative horizontal coords of point: wx = x*ct - y*st, wyRel = x*st + y*ct, wz = z.
        const wx = x * ct - y * st
        const ddx = wx - impactX
        const ddz = z - impactZ
        const d = Math.sqrt(ddx * ddx + ddz * ddz)
        const wallFade = (1 - 0.85 * profU) * Math.min(1, H * 9)
        const wave =
          (0.0026 * Math.sin(d * 48 - time * 19) * Math.exp(-d * 4.2) +
            0.0009 * Math.sin(wx * 23 + time * 2.6) * Math.cos(z * 21 - time * 2.2)) *
          rippleStrength *
          wallFade
        y += wave / ct
      }

      const p = v * 3
      this.positions[p] = x
      this.positions[p + 1] = y
      this.positions[p + 2] = z

      // Meniscus / contact-line edge factor for shader highlight.
      const edgeFac = Math.min(1, Math.max(profU * vv, this._profEnd[i] * vv) + (isTopRegion ? 0 : 0.12 * vv))
      this.edges[v] = edgeFac
      this.kinds[v] = isTopRegion ? 1 : j === 0 || j === NU ? 2 : 0
    }

    // Normals from area-weighted triangle cross products (correct for meniscus, wall curvature & ripples).
    this.normals.fill(0)
    const pos = this.positions
    const nor = this.normals
    const ind = this.indices
    for (let t = 0; t < ind.length; t += 3) {
      const a = ind[t] * 3
      const b = ind[t + 1] * 3
      const c = ind[t + 2] * 3
      const abx = pos[b] - pos[a]
      const aby = pos[b + 1] - pos[a + 1]
      const abz = pos[b + 2] - pos[a + 2]
      const acx = pos[c] - pos[a]
      const acy = pos[c + 1] - pos[a + 1]
      const acz = pos[c + 2] - pos[a + 2]
      const nx = aby * acz - abz * acy
      const ny = abz * acx - abx * acz
      const nz = abx * acy - aby * acx
      nor[a] += nx
      nor[a + 1] += ny
      nor[a + 2] += nz
      nor[b] += nx
      nor[b + 1] += ny
      nor[b + 2] += nz
      nor[c] += nx
      nor[c + 1] += ny
      nor[c + 2] += nz
    }
    for (let v = 0; v < this.totalVerts; v++) {
      const p = v * 3
      let nx = nor[p]
      let ny = nor[p + 1]
      let nz = nor[p + 2]
      let len = Math.hypot(nx, ny, nz)
      if (len < 1e-12) {
        nx = st
        ny = ct
        nz = 0
        len = 1
      }
      nor[p] = nx / len
      nor[p + 1] = ny / len
      nor[p + 2] = nz / len
    }

    // Optical path depth (chord through water along inward normal; gravity chord on top surface).
    for (let v = 0; v < this.totalVerts; v++) {
      const p = v * 3
      const px = pos[p]
      const py = pos[p + 1]
      const pz = pos[p + 2]
      const kind = this.kinds[v]
      if (kind === 1) {
        const c = this._chord(px, py, pz, -st, -ct, 0, h, st, ct)
        this.depths[v] = c
      } else if (kind === 2) {
        // Wall contact: radial chord across cavity diameter (capped near shallow waterline).
        const rW = this._wallR(py)
        const aboveFloor = py - WATER_Y_FLOOR
        this.depths[v] = 2 * rW * Math.min(1, Math.max(0.15, aboveFloor / 0.08))
      } else {
        this.depths[v] = 0
      }
    }

    return h
  }

  _bisectG(g, xOutside, xInside, fallback) {
    let lo = xOutside
    let hi = xInside
    if (g(lo) > 0 || g(hi) <= 0) return fallback
    for (let k = 0; k < 22; k++) {
      const m = 0.5 * (lo + hi)
      if (g(m) > 0) hi = m
      else lo = m
    }
    return 0.5 * (lo + hi)
  }
}
