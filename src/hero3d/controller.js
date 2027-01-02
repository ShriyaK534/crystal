// Plain state object animated by GSAP ScrollTrigger and read every frame by the 3D scene.
// Keeping it free of three.js lets the page shell load before the 3D bundle.
import { TAP_GLASS_POS, CAM_SPECS } from './constants.js'

export { MICRO_Y } from './constants.js'

export function createController(overrides = {}) {
  const ctl = {
    // One continuous camera in one kitchen (plus the micro world at y = MICRO_Y).
    cam: { ...CAM_SPECS.act1 },
    // Glass base origin (world) and negative-Z tilt (right side tips down).
    kGlass: { x: TAP_GLASS_POS[0], y: TAP_GLASS_POS[1], z: TAP_GLASS_POS[2], tilt: 0 },
    kFill: 0.08, // initial glass water fill (0..1 of usable cavity)
    tap: 0, // faucet jet strength 0..1
    pour: 0, // glass -> reservoir ballistic stream strength 0..1
    disp: 0, // purifier spout -> glass jet strength 0..1
    resFill: 0.35, // top reservoir water level 0..1
    micro: 0, // microscopic world blend 0..1
    ...overrides,
  }
  return ctl
}
