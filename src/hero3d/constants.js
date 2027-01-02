// Shared spatial constants for the single-kitchen world.
// Units: 1 unit = hero tumbler height (1.0 m-ish scene scale). Counter top = y 0.

export const MICRO_Y = -60

// Canonical purifier pose in the kitchen.
export const PURIFIER_POS = [1.95, 0, -0.35]
export const PURIFIER_ROT_Y = -0.36
export const PURIFIER_SCALE = 1
const COS_RY = Math.cos(PURIFIER_ROT_Y) // 0.935897
const SIN_RY = Math.sin(PURIFIER_ROT_Y) // -0.352274

// Direction the purifier front faces in world space.
export const FRONT_DIR = [SIN_RY, 0, COS_RY] // [-0.352274, 0, 0.935897]

export function purifierLocalToWorld(lx, ly, lz) {
  return [
    PURIFIER_POS[0] + lx * COS_RY + lz * SIN_RY,
    PURIFIER_POS[1] + ly,
    PURIFIER_POS[2] - lx * SIN_RY + lz * COS_RY,
  ]
}

// Spout outlet and glass positions (all derived from purifier local space so they never drift).
export const SPOUT_WORLD = purifierLocalToWorld(0, 1.338, 0.16) // [1.8936, 1.338, -0.2003]
export const BAY_GLASS_POS = purifierLocalToWorld(0, 0.15, 0.16) // [1.8936, 0.15, -0.2003]
export const RESERVOIR_CENTER = purifierLocalToWorld(0, 0, 0) // [1.95, *, -0.35]
export const RESERVOIR_BASE_Y = 2.23
export const RESERVOIR_H = 0.23
export const RESERVOIR_R = 0.4
export const resWaterY = (resFill) => RESERVOIR_BASE_Y + RESERVOIR_H * resFill

// Faucet sits at origin; its aerator outlet and the glass below it:
export const TAP_POS = [0, 0, 0]
export const TAP_OUTLET = [0.02, 1.373, 0.16]
export const TAP_GLASS_POS = [0.02, 0, 0.16]

// Glass cavity dimensions (must match scripts/build-models.mjs).
export const GLASS_Y_BOT = 0.114
export const GLASS_Y_TOP = 0.968
export const GLASS_INNER_MAX_Y = 0.985
export const GLASS_RIM_Y = 1.0
export function glassInnerR(y) {
  const t = Math.min(1, Math.max(0, (y - GLASS_Y_BOT) / (0.985 - GLASS_Y_BOT)))
  return 0.282 + 0.051 * Math.pow(t, 0.95)
}
export const GLASS_LIP = [0.334, 0.998] // local (x, y) of pouring lip

// Given glass base origin (x, y, z) and negative-Z tilt theta (right side down), return world lip position.
export function lipWorldFromOrigin(x, y, z, tilt) {
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  const lx = GLASS_LIP[0]
  const ly = GLASS_LIP[1]
  return [x + lx * c - ly * s, y + lx * s + ly * c, z]
}

// Given desired world lip position and tilt, solve base origin (rotation is around glass origin).
export function originFromLip(lipX, lipY, lipZ, tilt) {
  const c = Math.cos(tilt)
  const s = Math.sin(tilt)
  const lx = GLASS_LIP[0]
  const ly = GLASS_LIP[1]
  return [lipX - (lx * c - ly * s), lipY - (lx * s + ly * c), lipZ]
}

// Hero finale foreground glass on the counter, right-front of the purifier.
export const HERO_GLASS_POS = [2.34, 0, 0.72]

// Choreography camera presets (verified by projection math at 1440x900).
export const CAM_SPECS = {
  act1: { x: -0.78, y: 1.5, z: 6.1, tx: 0.08, ty: 1.16, tz: 0.0, fov: 31 },
  act1End: { x: -0.45, y: 1.32, z: 4.5, tx: 0.05, ty: 0.95, tz: 0.12, fov: 30 },
  wideReturn: { x: -0.55, y: 1.55, z: 5.4, tx: 0.75, ty: 1.18, tz: -0.05, fov: 32 },
  pourPrep: { x: 0.1, y: 2.0, z: 6.5, tx: 1.0, ty: 1.9, tz: -0.25, fov: 33 },
  pour: { x: 0.2, y: 2.55, z: 6.9, tx: 1.05, ty: 2.85, tz: -0.35, fov: 34 },
  bay: { x: 0.65, y: 1.15, z: 4.6, tx: 1.55, ty: 0.95, tz: -0.15, fov: 32 },
  act4: { x: -0.05, y: 1.36, z: 6.35, tx: 1.2, ty: 1.2, tz: 0.1, fov: 30 },
}

// Pour staging: lip anchored above-left of top reservoir rim (rim y = 2.49, x span ~1.52..2.38).
export const POUR_LIP = [1.42, 3.38, -0.35]
export const POUR_TILT = -1.12
export const POUR_LAND_X = 1.95 // ballistic landing x inside reservoir (aligned with purifier center x)

// Pre-pour staging poses (counter height y = 0 unless inside bay y = 0.15).
export const BAY_EXIT_POS = purifierLocalToWorld(0, 0.15, 0.62) // just outside drip grille, local z = 0.62
export const BAY_CLEAR_POS = (() => {
  // Clear of purifier footprint (front pillar face local z = 0.53, depth half = 0.54) along FRONT_DIR.
  const base = purifierLocalToWorld(0, 0, 0)
  return [base[0] + FRONT_DIR[0] * 1.16, 0, base[2] + FRONT_DIR[2] * 1.16]
})()
