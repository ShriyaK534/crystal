/* eslint-disable react-hooks/immutability */
// Microscopic world at y = MICRO_Y.
// Art direction: real darkfield / phase-contrast macro cinematography — delicate translucent gelatin
// membranes with subsurface scattering, 8 shimmering ctenophore comb rows (cyan -> soft violet),
// glassy silica diatoms with pore striae, subtle flagella (no spikes, no faces, no slime),
// multi-depth bokeh marine snow and luminous sun-shaft aqua water.
// No refractClass tags here: micro meshes render directly into rtBack, rtScene and screen.
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { MICRO_Y } from './constants.js'
import { getKitchenTextures } from './kitchenTextures.js'

const BACKDROP_VERT = /* glsl */ `
varying vec3 vDir;
varying vec4 vClip;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vClip = projectionMatrix * mv;
  gl_Position = vClip;
}
`

const BACKDROP_FRAG = /* glsl */ `
uniform float uTime;
uniform sampler2D uCausticTex;
varying vec3 vDir;
varying vec4 vClip;

void main() {
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;

  // Deep darkfield water column: abyssal teal below, soft sunlit aqua shaft zone upper-right (never washed out).
  vec3 deepTeal = vec3(0.006, 0.034, 0.052);
  vec3 midTeal = vec3(0.016, 0.092, 0.124);
  vec3 sunAqua = vec3(0.072, 0.245, 0.29);

  float vert = smoothstep(0.0, 1.0, uv.y);
  vec3 col = mix(deepTeal, midTeal, smoothstep(0.05, 0.85, vert));
  float glow = exp(-pow((uv.x - 0.74) / 0.52, 2.0) - pow((uv.y - 0.95) / 0.58, 2.0));
  col = mix(col, sunAqua, glow * 0.8);

  // Volumetric sun shafts slanting from upper-right into dark water.
  float axis = uv.x * 0.72 + uv.y * 0.56;
  float raysA = pow(0.5 + 0.5 * sin(axis * 34.0 + uTime * 0.11 + 1.4 * sin(axis * 11.0 - uTime * 0.07)), 3.0);
  float raysB = pow(0.5 + 0.5 * sin(axis * 13.0 - uTime * 0.05 + 0.9 * cos(axis * 23.0 + uTime * 0.09)), 2.0);
  float shaftMask = smoothstep(0.12, 1.0, uv.y) * smoothstep(0.22, 0.75, uv.x) * (0.3 + 0.7 * glow);
  col += vec3(0.03, 0.082, 0.092) * (raysA * 0.45 + raysB * 0.55) * shaftMask;

  // Subtle surface caustic lace very high in the column.
  vec2 cuv1 = uv * vec2(2.4, 1.7) + vec2(uTime * 0.012, -uTime * 0.009);
  vec2 cuv2 = uv * vec2(1.9, 2.3) + vec2(-uTime * 0.01, uTime * 0.011);
  float cWeb = texture2D(uCausticTex, cuv1).r * texture2D(uCausticTex, cuv2).g;
  col += vec3(0.08, 0.22, 0.24) * cWeb * 0.95 * pow(uv.y, 2.8) * smoothstep(0.2, 0.75, uv.x);

  // Gentle depth vignette at bottom edge (stays deep teal, never pure black).
  col *= mix(0.78, 1.02, smoothstep(0.0, 0.32, uv.y));

  // Left-hand dark-teal optical scrim for porcelain typography — blends into deep water (no black border).
  vec3 scrimCol = vec3(0.005, 0.027, 0.042);
  col = mix(col, scrimCol, (1.0 - smoothstep(0.05, 0.50, uv.x)) * 0.82);

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const ORG_VERT = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform float uWobble;
uniform float uFlag;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocal;
varying vec2 vUv;

void main() {
  vec3 p = position;
  vec3 n = normal;
  vUv = uv;

  if (uFlag > 0.5) {
    // Delicate tapered flagellum: uv.x runs 0 (base) -> 1 (tip).
    float f = clamp(uv.x, 0.0, 1.0);
    p.x += sin(f * 7.5 - uTime * 2.6 + uSeed) * 0.085 * f * f;
    p.z += cos(f * 6.2 - uTime * 2.1 + uSeed * 1.3) * 0.065 * f * f;
  } else {
    // Soft gelatin peristalsis + swimming bend (smooth, rounded — never spiky).
    float w = sin(p.y * 3.2 - uTime * 1.25 + uSeed) * 0.55
            + sin(p.x * 3.8 + p.z * 3.1 + uTime * 0.85 + uSeed * 1.7) * 0.45;
    p += n * w * uWobble;
    p.x += sin(p.y * 2.4 - uTime * 1.05 + uSeed) * 0.04 * (p.y * p.y + 0.2);
  }

  vLocal = p;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * n);
  vec4 mv = viewMatrix * wp;
  vViewPos = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
`

const ORG_FRAG = /* glsl */ `
uniform float uTime;
uniform float uSeed;
uniform vec3 uRadii;
uniform float uComb;
uniform float uViolet;
uniform float uStriae;
uniform float uOpacity;
uniform float uFocusDist;
uniform float uDiatom; // 0 membrane, 1 round silica disc, 2 boat diatom
uniform float uDiscR;
uniform float uFlag;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec3 vViewPos;
varying vec3 vLocal;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);
  float fresSharp = pow(1.0 - ndv, 5.5);

  vec3 L = normalize(vec3(-0.42, 0.82, 0.38));
  float wrap = pow(clamp((dot(N, L) + 0.68) / 1.68, 0.0, 1.0), 1.65);
  vec3 R = reflect(-V, N);
  float spec = pow(max(dot(R, normalize(vec3(-0.45, 0.78, 0.42))), 0.0), 110.0);
  float sheen = pow(max(dot(R, L), 0.0), 16.0) * 0.16;

  vec3 q = vLocal / max(uRadii, vec3(0.001));
  float ang = atan(vLocal.z, vLocal.x);

  // Translucent gelatin base with subsurface scattering.
  vec3 aquaDeep = vec3(0.14, 0.42, 0.50);
  vec3 aquaIce = vec3(0.60, 0.92, 0.97);
  vec3 baseCol = mix(aquaDeep, aquaIce, clamp(wrap * 0.62 + fres * 0.38, 0.0, 1.0));

  // Occasional violet membrane tint.
  vec3 violetCol = vec3(0.54, 0.44, 0.90);
  baseCol = mix(baseCol, violetCol, uViolet * (0.28 + 0.72 * fres));

  // Internal pearl-like organelles / density lobes (soft, out of focus).
  vec3 q0 = q - vec3(0.10, -0.14, 0.06);
  float core = exp(-dot(q0 * vec3(1.5, 1.1, 1.5), q0 * vec3(1.5, 1.1, 1.5)) * 4.2);
  vec3 q1 = q - vec3(-0.24, 0.34, -0.08);
  float vesicle = exp(-dot(q1, q1) * 15.0);

  // Fine organic cytoplasm texture + pellicle striae (no ribs, no spikes).
  float gran = sin(q.x * 31.0 + sin(q.y * 23.0 + uSeed)) * sin(q.y * 37.0 + sin(q.z * 29.0)) * sin(q.z * 27.0);
  float striae = uStriae > 0.5 ? sin(ang * uStriae + q.y * 1.6) * 0.5 + 0.5 : 0.0;

  vec3 col = baseCol * (0.44 + 0.95 * wrap);
  col += vec3(0.8, 0.98, 1.0) * fresSharp * 0.98;
  col += vec3(0.32, 0.86, 1.0) * fres * 0.3;
  col += vec3(0.88, 0.99, 1.0) * core * 0.22;
  col += mix(vec3(0.45, 0.88, 0.96), vec3(0.72, 0.56, 1.0), uViolet) * vesicle * 0.18;
  col *= 1.0 + (gran * 0.05 + striae * 0.055);

  float alpha = uOpacity * clamp(0.14 + fres * 0.56 + wrap * 0.13 + core * 0.16 + spec * 0.5, 0.0, 0.92);

  if (uFlag > 0.5) {
    col = mix(vec3(0.42, 0.85, 0.96), vec3(0.85, 0.99, 1.0), fres) * 1.25;
    alpha = uOpacity * clamp(0.26 + fres * 0.55, 0.0, 0.85) * (1.0 - vUv.x * 0.4);
  } else if (uDiatom < 0.5 && uComb > 0.01) {
    // 8 ctenophore comb rows: narrow meridional bands of beating cilia with cyan-violet diffraction.
    float band = pow(max(0.0, cos(ang * 8.0)), 60.0) * smoothstep(0.96, 0.42, abs(q.y));
    float beat = 0.6 + 0.4 * sin(q.y * 48.0 - uTime * 9.0 + uSeed);
    float iri = 0.5 + 0.5 * sin(q.y * 11.0 + uTime * 0.75 + uSeed * 2.0 + ndv * 3.0);
    vec3 combCol = mix(vec3(0.42, 0.94, 1.0), vec3(0.68, 0.52, 1.0), iri);
    col += combCol * band * beat * uComb * 1.25;
    col += combCol * pow(band, 0.35) * uComb * 0.085; // faint adjacent comb glow
    alpha = clamp(alpha + band * beat * uComb * 0.38, 0.0, 0.94);
  } else if (uDiatom > 0.5 && uDiatom < 1.5) {
    // Round Coscinodiscus silica frustule: radial + concentric pore lattice and central rosette.
    float r = clamp(length(vLocal.xz) / max(uDiscR, 0.001), 0.0, 1.2);
    float a = atan(vLocal.z, vLocal.x);
    float radLines = pow(0.5 + 0.5 * sin(a * 108.0), 2.2);
    float rings = pow(0.5 + 0.5 * sin(r * 145.0), 1.8);
    float pores = radLines * rings;
    float rosette = exp(-r * r * 160.0) * (0.5 + 0.5 * pow(max(0.0, cos(a * 10.0)), 4.0));
    float rimBand = smoothstep(0.86, 1.0, r) * (1.0 - smoothstep(1.0, 1.06, r));
    vec3 laceCol = mix(vec3(0.55, 0.92, 1.0), vec3(0.78, 0.68, 1.0), uViolet + 0.18 * sin(r * 12.0 + uTime * 0.4));
    col = mix(col, laceCol * 1.05, pores * 0.45);
    col += laceCol * (rosette * 0.85 + rimBand * 0.88);
    alpha = uOpacity * clamp(0.14 + pores * 0.28 + fres * 0.55 + rimBand * 0.32 + spec * 0.4, 0.0, 0.9);
  } else if (uDiatom >= 1.5) {
    // Navicula boat diatom: fine parallel striae across length and central raphe line along x.
    float lines = pow(0.5 + 0.5 * sin(q.x * 82.0), 2.0);
    float raphe = exp(-q.z * q.z * 900.0);
    col += vec3(0.62, 0.95, 1.0) * (lines * 0.28 + raphe * 0.34);
    alpha = uOpacity * clamp(alpha + lines * 0.08 + raphe * 0.1, 0.0, 0.86);
  }

  // Specular window glints & broad satin sheen (restrained, jewel-like).
  col += vec3(1.0, 0.99, 0.95) * spec * 1.35 + vec3(0.75, 0.97, 1.0) * sheen;

  // Depth-of-field optical softening & water haze with distance from focal plane.
  float viewDist = -vViewPos.z;
  float dof = smoothstep(1.2, 6.8, abs(viewDist - uFocusDist));
  vec3 haze = vec3(0.018, 0.085, 0.12);
  col = mix(col, haze, dof * 0.48);
  alpha *= 1.0 - dof * 0.28;

  gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const BOKEH_VERT = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute float aSeed;
uniform float uTime;
uniform float uPixelH;
uniform float uFocusZ;
varying float vAlpha;
varying float vSeed;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.13 + aSeed * 12.3) * 0.32;
  p.y += sin(uTime * 0.10 + aSeed * 23.7) * 0.26 + sin(uTime * 0.04 + aSeed * 5.0) * 0.3;
  p.z += cos(uTime * 0.09 + aSeed * 17.1) * 0.18;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float viewZ = max(0.35, -mv.z);
  float dz = abs(p.z - uFocusZ);
  // Circle of confusion grows away from focal plane; brightness conserves energy (dims).
  float coc = 1.0 + dz * 0.42;
  float worldSize = aSize * coc;
  gl_PointSize = clamp(worldSize * (uPixelH * projectionMatrix[1][1] * 0.5) / viewZ, 1.2, 210.0);
  float nearFade = smoothstep(0.45, 1.9, viewZ);
  float farFade = exp(-viewZ * 0.045);
  float energy = 1.0 / (1.0 + dz * dz * 0.22);
  vAlpha = aAlpha * nearFade * farFade * energy;
  vSeed = aSeed;
  gl_Position = projectionMatrix * mv;
}
`

const BOKEH_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uBokeh;
uniform float uVis;
varying float vAlpha;
varying float vSeed;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float disc;
  if (uBokeh > 0.5) {
    // Smooth optical bokeh disc with soft Gaussian falloff (no outlined ring).
    disc = pow(smoothstep(1.0, 0.12, d), 1.45);
  } else {
    disc = exp(-d * d * 4.2) * smoothstep(1.0, 0.65, d);
  }
  vec3 col = uColor * (0.85 + 0.3 * vSeed);
  gl_FragColor = vec4(col, vAlpha * disc * uVis);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

/* ------------------------------------------------------------------ */
/* Geometry builders                                                   */
/* ------------------------------------------------------------------ */

function makeOvalGeo(rx, ry, rz, pinch = 0) {
  const g = new THREE.SphereGeometry(1, 72, 56)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const k = 1 - pinch * y
    pos.setXYZ(i, x * rx * k, y * ry, z * rz * k)
  }
  g.computeVertexNormals()
  return g
}

function makeDiscGeo(R, halfH) {
  const prof = [
    [0.0, -1.0],
    [0.36, -1.0],
    [0.8, -0.93],
    [0.965, -0.62],
    [1.0, 0.0],
    [0.965, 0.62],
    [0.8, 0.93],
    [0.36, 1.0],
    [0.0, 1.0],
  ].map(([r, y]) => new THREE.Vector2(Math.max(0.0002, r * R), y * halfH))
  return new THREE.LatheGeometry(prof, 96)
}

function makeFlagellumGeo(radius, length, bendX, bendZ) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(bendX * 0.3, -length * 0.33, bendZ * 0.2),
    new THREE.Vector3(bendX * 0.75, -length * 0.68, bendZ * 0.7),
    new THREE.Vector3(bendX, -length, bendZ),
  ])
  return new THREE.TubeGeometry(curve, 36, radius, 8, false)
}

/* ------------------------------------------------------------------ */
/* Organism catalogue                                                  */
/* ------------------------------------------------------------------ */

const ORGANISMS = [
  // Hero ctenophore-like comb jellies (smooth ovals, 8 shimmering comb rows, zero spikes).
  { kind: 'jelly', pos: [1.42, 0.48, 0.55], radii: [0.42, 0.62, 0.38], rot: [0.14, 0.4, -0.22], pinch: 0.08, wobble: 0.014, comb: 1.0, violet: 0.1, opacity: 0.95, seed: 1.3, sway: 1.0 },
  { kind: 'jelly', pos: [2.82, -0.28, -1.35], radii: [0.48, 0.72, 0.44], rot: [-0.1, -0.45, 0.3], pinch: 0.1, wobble: 0.016, comb: 1.0, violet: 0.44, opacity: 0.95, seed: 4.7, sway: 0.85 },
  { kind: 'jelly', pos: [0.92, -0.82, -1.9], radii: [0.28, 0.42, 0.26], rot: [0.2, 0.8, -0.32], pinch: 0.08, wobble: 0.012, comb: 0.9, violet: 0.06, opacity: 0.92, seed: 7.1, sway: 1.2 },
  { kind: 'jelly', pos: [3.55, 1.05, -3.4], radii: [0.5, 0.76, 0.46], rot: [0.1, 0.3, 0.26], pinch: 0.1, wobble: 0.015, comb: 0.85, violet: 0.3, opacity: 0.92, seed: 9.4, sway: 0.7 },
  { kind: 'jelly', pos: [0.68, 1.18, -0.6], radii: [0.22, 0.33, 0.2], rot: [0.2, 0.2, 0.34], pinch: 0.08, wobble: 0.01, comb: 0.95, violet: 0.22, opacity: 0.9, seed: 12.2, sway: 1.15 },

  // Slender translucent ciliates with delicate trailing flagella at posterior tip only.
  { kind: 'ciliate', pos: [2.02, -1.02, 1.0], radii: [0.24, 0.68, 0.22], rot: [0.08, 0.5, -0.48], pinch: 0.16, wobble: 0.011, comb: 0, striae: 46, violet: 0.08, opacity: 0.95, seed: 15.8, sway: 1.1, flagella: true },
  { kind: 'ciliate', pos: [3.25, 0.22, -0.25], radii: [0.2, 0.76, 0.19], rot: [0.05, -0.3, 0.42], pinch: 0.18, wobble: 0.01, comb: 0, striae: 54, violet: 0.28, opacity: 0.92, seed: 21.3, sway: 0.9, flagella: true },

  // Glassy silica diatoms (round pillbox & boat-shaped).
  { kind: 'diatom', pos: [2.48, 0.92, 0.85], radii: [0.45, 0.45, 0.45], discR: 0.45, halfH: 0.045, rot: [1.15, 0.3, 0.32], wobble: 0, violet: 0.14, opacity: 0.95, seed: 26.0, sway: 0.8 },
  { kind: 'diatom', pos: [1.02, -0.18, -2.8], radii: [0.33, 0.33, 0.33], discR: 0.33, halfH: 0.034, rot: [1.32, -0.4, -0.24], wobble: 0, violet: 0.34, opacity: 0.92, seed: 31.7, sway: 1.0 },
  { kind: 'boat', pos: [3.0, -1.22, 0.15], radii: [0.44, 0.13, 0.17], rot: [0.28, 0.2, 0.36], wobble: 0.003, striae: 0, violet: 0.2, opacity: 0.95, seed: 37.5, sway: 0.9 },
  { kind: 'boat', pos: [0.86, 1.05, -3.1], radii: [0.36, 0.11, 0.14], rot: [-0.2, 0.5, -0.28], wobble: 0.003, striae: 0, violet: 0.0, opacity: 0.9, seed: 42.1, sway: 1.05 },
]

export default function MicroStage({ ctl = null, frozenTime = null }) {
  const groupRef = useRef()
  const backdropRef = useRef()
  const itemRefs = useRef([])
  const timeU = useMemo(() => ({ value: 0 }), [])
  const focusDistU = useMemo(() => ({ value: 6.0 }), [])
  const focusZU = useMemo(() => ({ value: 0.0 }), [])
  const visU = useMemo(() => ({ value: 0 }), [])
  const { size } = useThree()
  const tmpV = useMemo(() => new THREE.Vector3(), [])

  const items = useMemo(() => {
    return ORGANISMS.map((o, idx) => {
      let geo
      let radii = o.radii
      if (o.kind === 'diatom') {
        geo = makeDiscGeo(o.discR, o.halfH)
        // For disc shader radial math uses local xz; set uRadii uniform for generic code path.
        radii = [o.discR, o.halfH, o.discR]
      } else {
        geo = makeOvalGeo(o.radii[0], o.radii[1], o.radii[2], o.pinch || 0)
      }
      const uDiatom = o.kind === 'diatom' ? 1 : o.kind === 'boat' ? 2 : 0
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: timeU,
          uSeed: { value: o.seed },
          uWobble: { value: o.wobble || 0 },
          uFlag: { value: 0 },
          uRadii: { value: new THREE.Vector3(...radii) },
          uComb: { value: o.comb || 0 },
          uViolet: { value: o.violet || 0 },
          uStriae: { value: o.striae || 0 },
          uOpacity: { value: o.opacity ?? 1 },
          uFocusDist: focusDistU,
          uDiatom: { value: uDiatom },
          uDiscR: { value: o.discR || o.radii[0] },
        },
        vertexShader: ORG_VERT,
        fragmentShader: ORG_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: true,
      })

      const flagMat = o.flagella
        ? new THREE.ShaderMaterial({
            uniforms: {
              uTime: timeU,
              uSeed: { value: o.seed + 3.1 },
              uWobble: { value: 0 },
              uFlag: { value: 1 },
              uRadii: { value: new THREE.Vector3(...radii) },
              uComb: { value: 0 },
              uViolet: { value: o.violet || 0 },
              uStriae: { value: 0 },
              uOpacity: { value: 0.95 },
              uFocusDist: focusDistU,
              uDiatom: { value: 0 },
              uDiscR: { value: o.radii[0] },
            },
            vertexShader: ORG_VERT,
            fragmentShader: ORG_FRAG,
            transparent: true,
            depthWrite: false,
            side: THREE.FrontSide,
            toneMapped: true,
          })
        : null

      const flagGeos = []
      if (o.flagella) {
        const ry = o.radii[1]
        flagGeos.push({
          geo: makeFlagellumGeo(0.0034, ry * 1.15, 0.05, 0.02),
          pos: [0.02, -ry * 0.96, 0],
        })
        flagGeos.push({
          geo: makeFlagellumGeo(0.0028, ry * 0.88, -0.04, 0.04),
          pos: [-0.02, -ry * 0.95, 0.01],
        })
      }

      return { cfg: o, geo, mat, flagMat, flagGeos, idx }
    })
  }, [timeU, focusDistU])

  const backdropMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeU,
        uCausticTex: { value: getKitchenTextures().caustic },
      },
      vertexShader: BACKDROP_VERT,
      fragmentShader: BACKDROP_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      transparent: false,
      toneMapped: true,
    })
  }, [timeU])

  const particles = useMemo(() => {
    const make = (count, seedBase, bokeh) => {
      const pos = new Float32Array(count * 3)
      const aSize = new Float32Array(count)
      const aAlpha = new Float32Array(count)
      const aSeed = new Float32Array(count)
      let s = seedBase >>> 0
      const rnd = () => {
        s = (s * 1664525 + 1013904223) >>> 0
        return s / 4294967296
      }
      for (let i = 0; i < count; i++) {
        pos[i * 3] = -4.5 + rnd() * 11.5
        pos[i * 3 + 1] = -4.2 + rnd() * 8.4
        pos[i * 3 + 2] = -13 + rnd() * 15.5
        aSize[i] = bokeh ? 0.035 + rnd() * 0.075 : 0.012 + rnd() * 0.016
        aAlpha[i] = bokeh ? 0.035 + rnd() * 0.06 : 0.08 + rnd() * 0.16
        aSeed[i] = rnd()
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
      geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1))
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(aAlpha, 1))
      geo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 1))
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: timeU,
          uPixelH: { value: 900 },
          uFocusZ: focusZU,
          uColor: { value: new THREE.Color(0.68, 0.95, 1.0) },
          uBokeh: { value: bokeh ? 1 : 0 },
          uVis: visU,
        },
        vertexShader: BOKEH_VERT,
        fragmentShader: BOKEH_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: true,
      })
      return { geo, mat }
    }
    return [make(240, 771, true), make(620, 991, false)]
  }, [timeU, focusZU, visU])

  useFrame((state) => {
    const t = frozenTime != null ? frozenTime : state.clock.elapsedTime
    const micro = ctl ? THREE.MathUtils.clamp(ctl.micro, 0, 1) : 1
    const grp = groupRef.current
    if (grp) grp.visible = micro > 0.004
    visU.value = micro
    timeU.value = t

    const cam = state.camera
    if (backdropRef.current) {
      // Sphere centered on camera -> seamless infinite water volume.
      backdropRef.current.position.set(cam.position.x, cam.position.y - MICRO_Y, cam.position.z)
    }

    // Focal plane tracks mid-field organisms in view space for optical depth-of-field softening.
    tmpV.set(1.8, MICRO_Y + 0.15, -0.5).applyMatrix4(cam.matrixWorldInverse)
    focusDistU.value = Math.max(1.0, -tmpV.z)
    focusZU.value = -0.5

    const dpr = state.gl.getPixelRatio()
    for (const p of particles) p.mat.uniforms.uPixelH.value = size.height * dpr

    for (let i = 0; i < items.length; i++) {
      const it = items[i]
      const g = itemRefs.current[i]
      if (!g) continue
      const o = it.cfg
      const s = o.sway || 1
      g.position.set(
        o.pos[0] + Math.sin(t * 0.19 * s + o.seed) * 0.16,
        o.pos[1] + Math.sin(t * 0.24 * s + o.seed * 1.7) * 0.14,
        o.pos[2] + Math.cos(t * 0.15 * s + o.seed * 2.3) * 0.11
      )
      if (o.kind === 'diatom') {
        g.rotation.set(
          o.rot[0] + Math.sin(t * 0.18 + o.seed) * 0.09,
          o.rot[1] + Math.sin(t * 0.13 + o.seed * 1.3) * 0.18,
          o.rot[2] + Math.cos(t * 0.16 + o.seed) * 0.07
        )
      } else {
        g.rotation.set(
          o.rot[0] + Math.sin(t * 0.17 + o.seed) * 0.06,
          o.rot[1] + Math.sin(t * 0.15 + o.seed * 1.3) * 0.24,
          o.rot[2] + Math.sin(t * 0.21 + o.seed * 3.0) * 0.07
        )
      }
    }
  })

  return (
    <group ref={groupRef} position={[0, MICRO_Y, 0]} visible={false}>
      <mesh
        ref={backdropRef}
        material={backdropMat}
        renderOrder={-1000}
        frustumCulled={false}
      >
        <sphereGeometry args={[42, 48, 32]} />
      </mesh>

      {items.map((it, i) => (
        <group
          key={i}
          ref={(el) => {
            itemRefs.current[i] = el
          }}
          position={it.cfg.pos}
          rotation={it.cfg.rot}
        >
          <mesh
            geometry={it.geo}
            material={it.mat}
            renderOrder={it.cfg.pos[2] < -2 ? -5 : 0}
          />
          {it.flagMat &&
            it.flagGeos.map((fg, k) => (
              <mesh key={k} geometry={fg.geo} material={it.flagMat} position={fg.pos} renderOrder={-1} />
            ))}
        </group>
      ))}

      {particles.map((p, i) => (
        <points key={`p${i}`} geometry={p.geo} material={p.mat} renderOrder={20 + i} frustumCulled={false} />
      ))}
    </group>
  )
}
