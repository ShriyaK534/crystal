# CRYSTAL — homepage

The homepage hero is one real-time 3D scene (Three.js via React Three Fiber and Drei) driven by a single GSAP ScrollTrigger timeline: kitchen → glass → water → microscopic world → pour → CRYSTAL purifier → final reveal. The 3D bundle is lazy-loaded and falls back to a static poster (`public/hero-fallback.jpg`) on reduced-motion, no-WebGL or low-memory devices. `?quality=medium` or `?quality=test` overrides the automatic quality tier.

- `scripts/build-models.mjs` generates the product GLBs (`public/models/glass.glb`, `water.glb`, `faucet.glb`, `purifier.glb`) procedurally with `node scripts/build-models.mjs`.
- `src/hero3d/` contains the scene (`Hero3D.jsx`, `MicroStage.jsx`, `controller.js`, `textures.js`); `src/components/Hero.jsx` holds the scroll timeline, overlays and fallback detection.
- Environment light: Poly Haven HDRI `studio_small_08` (CC0), `public/env/studio_small_08_1k.hdr`.

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
