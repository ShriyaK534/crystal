// Plain state object animated by GSAP ScrollTrigger and read every frame by the 3D scene.
// Keeping it free of three.js lets the page shell load before the 3D bundle.
export function createController() {
  return {
    // One camera for the whole film: kitchen -> water -> micro -> kitchen -> studio.
    cam: { x: -0.9, y: 1.42, z: 4.95, tx: 0.36, ty: 0.98, tz: 0.0, fov: 33 },
    // Kitchen glass (position of its base on the counter, tilt in radians around its centre).
    kGlass: { x: 0, y: 0, z: 0.1, tilt: 0 },
    kFill: 0,
    tap: 0,
    pour: 0,
    // Studio glass (world coordinates on the studio stage at x = 40).
    sGlass: { x: 40.0, y: 0, z: 0.88, scale: 1, tilt: 0 },
    sFill: 0,
    disp: 0,
    // Scene helpers.
    micro: 0,
    fog: 0,
  }
}

export const STAGE_X = 40
export const MICRO_Y = -40
