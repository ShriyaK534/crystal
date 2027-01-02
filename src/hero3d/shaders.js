// Physically grounded custom refraction materials for CRYSTAL's 3D glass, water, streams & droplets.
// Compatible with three r188 GLSL3 pipeline:
//   - screen UV via vClip varying
//   - dispersion via 3 taps
//   - Beer-Lambert tint via aDepth
//   - ends with tonemapping_fragment + colorspace_fragment, toneMapped = true (linear HDR in FBOs, ACES on screen)
//   - opaque shaders (transparent: false, depthWrite: true) that composite their sampled FBO color themselves.
import * as THREE from 'three'

export function createRefractUniforms() {
  return {
    uBackTex: { value: null }, // linear HDR scene without water/glass/streams/droplets
    uSceneTex: { value: null }, // linear HDR scene with water (no glass/streams/droplets)
    uEnvTex: { value: null }, // equirect linear HDR kitchen environment
    uCausticTex: { value: null },
    uTime: { value: 0 },
    uTurbidity: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-3.2, 4.4, -2.8).normalize() },
    uProj: { value: new THREE.Matrix4() },
  }
}

const COMMON_GLSL = /* glsl */ `
#ifndef PI
#define PI 3.141592653589793
#endif
uniform sampler2D uBackTex;
uniform sampler2D uSceneTex;
uniform sampler2D uEnvTex;
uniform sampler2D uCausticTex;
uniform float uTime;
uniform float uTurbidity;
uniform vec3 uSunDir;
uniform mat4 uProj;

vec2 worldToUv(vec3 p) {
  vec4 clip = uProj * viewMatrix * vec4(p, 1.0);
  return clip.xy / max(abs(clip.w), 1e-4) * 0.5 + 0.5;
}

vec2 eqUv(vec3 d) {
  d = normalize(d);
  return vec2(atan(d.z, d.x) * 0.159154943 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.318309886 + 0.5);
}

vec3 envSample(vec3 dir, float lod) {
  return textureLod(uEnvTex, eqUv(dir), lod).rgb;
}

vec3 dispersedTex(sampler2D tex, vec2 uv, vec2 off) {
  vec2 lo = vec2(0.0015);
  vec2 hi = vec2(0.9985);
  float r = texture2D(tex, clamp(uv + off * 1.06, lo, hi)).r;
  float g = texture2D(tex, clamp(uv + off, lo, hi)).g;
  float b = texture2D(tex, clamp(uv + off * 0.94, lo, hi)).b;
  return vec3(r, g, b);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
`

/* ------------------------------------------------------------------ */
/* GLASS: double-walled crystal tumbler & reservoir glass               */
/* Samples uSceneTex (already contains refracted water + background).   */
/* ------------------------------------------------------------------ */

const GLASS_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec4 vClip;
void main() {
  vLocalPos = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * wp;
  vViewPos = mv.xyz;
  vViewNormal = normalize(normalMatrix * normal);
  vClip = projectionMatrix * mv;
  gl_Position = vClip;
}
`

const GLASS_FRAG = /* glsl */ `
${COMMON_GLSL}
uniform float uRefrK;
uniform float uIor;
uniform float uRimY;
uniform float uBaseY;
uniform vec3 uTint;
uniform float uReflBoost;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying vec4 vClip;

// Parallel-wall refraction + curved-shell edge lensing computed in world space, then projected.
vec2 glassSampleUv(vec3 wp, vec3 N, vec3 V, float ior, float wallT, float bgDist, float baseZone, float ndv) {
  vec3 rd = refract(-V, N, 1.0 / ior);
  float cosT = max(0.18, -dot(rd, N));
  float travel = wallT / cosT;
  vec3 exitP = wp + rd * travel;
  // Lateral background displacement from curved shell near silhouette & heavy base punt.
  vec3 toCam = V;
  vec3 perpN = N + toCam * dot(N, toCam); // tangent-plane component pointing outward to silhouette
  float pnLen = length(perpN);
  if (pnLen > 1e-4) perpN /= pnLen; else perpN = vec3(1.0, 0.0, 0.0);
  float edgeBend = (pow(1.0 - ndv, 3.0) * 0.052 + baseZone * 0.045) * uRefrK;
  vec3 hitP = exitP + (-V) * bgDist - perpN * edgeBend;
  return worldToUv(hitP);
}

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.055 + 0.945 * pow(1.0 - ndv, 4.2);

  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;

  // Thickness shaping: thin parallel wall (~0.028), heavy crystal base (~0.13), rolled lip.
  float baseZone = 1.0 - smoothstep(uBaseY, uBaseY + 0.095, vLocalPos.y);
  float rimZone = exp(-pow((vLocalPos.y - (uRimY - 0.01)) / 0.018, 2.0));
  float wallT = mix(0.028, 0.13, baseZone) + rimZone * 0.018;
  float bgDist = mix(0.75, 1.15, baseZone);

  // Chromatic dispersion: three slightly different IORs (Abbe number feel).
  vec2 uvR = glassSampleUv(vWorldPos, N, V, uIor - 0.012, wallT, bgDist, baseZone, ndv);
  vec2 uvG = glassSampleUv(vWorldPos, N, V, uIor, wallT, bgDist, baseZone, ndv);
  vec2 uvB = glassSampleUv(vWorldPos, N, V, uIor + 0.014, wallT, bgDist, baseZone, ndv);
  vec2 lo = vec2(0.002);
  vec2 hi = vec2(0.998);
  vec3 refrCol = vec3(
    texture2D(uSceneTex, clamp(uvR, lo, hi)).r,
    texture2D(uSceneTex, clamp(uvG, lo, hi)).g,
    texture2D(uSceneTex, clamp(uvB, lo, hi)).b
  );

  // Subtle glass volume tint (crystal clear with cool edge thickness).
  float pathTint = clamp(0.3 + 0.7 * (1.0 - ndv) + baseZone * 0.35, 0.0, 1.3);
  refrCol *= mix(vec3(1.0), uTint, pathTint);

  // Reflection of contrasty studio flags + mullioned window (linear HDR equirect).
  vec3 R = reflect(-V, N);
  vec3 envSharp = envSample(R, 0.6);
  vec3 envSoft = envSample(R, 3.0);
  vec3 reflCol = mix(envSharp, envSoft, 0.24) * uReflBoost;

  vec3 col = mix(refrCol, reflCol, clamp(fres * 1.3, 0.0, 0.88));

  // Total-internal-reflection / multi-bounce silhouette structure: cool slate inner contour + bright hairline.
  float innerBand = smoothstep(0.48, 0.17, ndv) * (1.0 - smoothstep(0.12, 0.035, ndv));
  col *= mix(vec3(1.0), vec3(0.44, 0.55, 0.61), innerBand * 0.62);
  float hairline = pow(1.0 - ndv, 22.0);
  col += vec3(1.05, 1.14, 1.16) * hairline * 0.95;

  // Crisp solar / window specular glints.
  vec3 H = normalize(uSunDir + V);
  float spec = pow(max(dot(N, H), 0.0), 480.0) * 3.2 + pow(max(dot(N, H), 0.0), 44.0) * 0.13;
  col += vec3(1.0, 0.97, 0.91) * spec;

  // Polished rim ellipse (bright lip crest + fine shadow line just beneath) & heavy base ring.
  float lipBand = exp(-pow((vLocalPos.y - (uRimY - 0.0045)) / 0.0040, 2.0));
  float lipShade = exp(-pow((vLocalPos.y - (uRimY - 0.016)) / 0.0045, 2.0));
  col *= 1.0 - lipShade * 0.24 * (1.0 - baseZone);
  col += vec3(1.0, 1.02, 1.0) * lipBand * (0.32 + 0.55 * fres);
  float baseRing = exp(-pow((vLocalPos.y - (uBaseY - 0.006)) / 0.007, 2.0));
  float baseGlassBand = smoothstep(uBaseY + 0.075, uBaseY + 0.01, vLocalPos.y) * smoothstep(uBaseY - 0.025, uBaseY + 0.005, vLocalPos.y);
  col = mix(col, col * vec3(1.06, 1.1, 1.12) + vec3(0.03, 0.06, 0.07), baseGlassBand * 0.45);
  col += vec3(0.95, 1.0, 1.0) * baseRing * 0.34;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeGlassMaterial(shared, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uRefrK: { value: opts.refrK ?? 1.0 },
      uIor: { value: opts.ior ?? 1.5 },
      uRimY: { value: opts.rimY ?? 1.0 },
      uBaseY: { value: opts.baseY ?? 0.114 },
      uTint: { value: new THREE.Color(...(opts.tint ?? [0.965, 0.994, 0.992])) },
      uReflBoost: { value: opts.reflBoost ?? 1.0 },
    },
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    side: opts.side ?? THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    toneMapped: true,
  })
  mat.userData.refractClass = 'glass'
  return mat
}

/* ------------------------------------------------------------------ */
/* WATER: tumbler solver mesh & reservoir water                         */
/* Samples uBackTex (scene without water/glass) + Beer-Lambert depth.   */
/* ------------------------------------------------------------------ */

const WATER_VERT = /* glsl */ `
attribute float aDepth;
attribute float aEdge;
attribute float aKind;
uniform float uTime;
uniform float uRipple;
uniform vec3 uImpactWorld;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying float vDepth;
varying float vEdge;
varying float vKind;
varying vec4 vClip;

void main() {
  vec3 pos = position;
  vec3 nor = normal;
  vec4 wp = modelMatrix * vec4(pos, 1.0);
  // Reservoir water: analytic surface ripples on upward-facing vertices (aKind ~ 1) in world units.
  if (aKind > 0.5 && aKind < 1.5) {
    vec2 d = wp.xz - uImpactWorld.xz;
    float r = length(d);
    float env = exp(-r * 4.5) * uRipple;
    float w = 0.0022 * sin(r * 68.0 - uTime * 21.0) * env
            + 0.0006 * sin(wp.x * 27.0 + uTime * 3.1) * cos(wp.z * 25.0 - uTime * 2.7) * (0.25 + uRipple);
    wp.y += w;
  }
  vWorldPos = wp.xyz;
  vWorldNormal = normalize(mat3(modelMatrix) * nor);
  vLocalPos = position;
  vDepth = aDepth;
  vEdge = aEdge;
  vKind = aKind;
  vec4 mv = viewMatrix * wp;
  vViewPos = mv.xyz;
  vViewNormal = normalize(normalMatrix * nor);
  vClip = projectionMatrix * mv;
  gl_Position = vClip;
}
`

const WATER_FRAG = /* glsl */ `
${COMMON_GLSL}
uniform float uRefrK;
uniform vec3 uAbsorb;
uniform float uRipple;
uniform vec3 uImpactWorld;
uniform float uMeniscus;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewNormal;
varying vec3 vViewPos;
varying vec3 vLocalPos;
varying float vDepth;
varying float vEdge;
varying float vKind;
varying vec4 vClip;

// Procedural capillary normal detail on free surface (fine shimmer beyond mesh resolution).
vec3 surfaceDetailNormal(vec3 N, vec3 wp, float edgeMask) {
  if (vKind < 0.5) return N;
  vec2 d = wp.xz - uImpactWorld.xz;
  float r = length(d) + 1e-4;
  vec2 radDir = d / r;
  float ringEnv = exp(-r * 5.0) * uRipple * edgeMask;
  float dWave = cos(r * 68.0 - uTime * 21.0) * ringEnv * 0.22;
  vec2 grad = radDir * dWave;
  // Gentle ambient cross-swell (two non-aligned capillary trains).
  float a1 = wp.x * 29.0 + wp.z * 14.0 + uTime * 3.3;
  float a2 = wp.z * 33.0 - wp.x * 11.0 - uTime * 2.6;
  grad.x += (cos(a1) * 0.029 + cos(a2) * -0.016) * edgeMask * (0.45 + uRipple);
  grad.y += (cos(a1) * 0.014 + cos(a2) * 0.032) * edgeMask * (0.45 + uRipple);
  return normalize(N + vec3(grad.x, 0.0, grad.y) * (1.0 - uTurbidity * 0.6));
}

void main() {
  vec3 N0 = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float ndv0 = dot(N0, V);
  // Use face-forward normal consistently for closed water solid.
  vec3 Nf = ndv0 < 0.0 ? -N0 : N0;
  float edgeMask = clamp(1.0 - vEdge * 1.4, 0.0, 1.0);
  vec3 N = surfaceDetailNormal(Nf, vWorldPos, edgeMask);

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);

  // Cylindrical water body refraction in world space projected through camera.
  vec3 rdW = refract(-V, N, 1.0 / 1.333);
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
  float path = clamp(vDepth * 1.35 + 0.07, 0.06, 1.35);
  vec3 Pw = vWorldPos + rdW * (0.08 + path * 0.55) + (-V) * (0.22 + path * 0.5);
  vec2 uvR = mix(uv, worldToUv(Pw), clamp(uRefrK, 0.0, 1.5));
  vec2 off = uvR - uv;

  // Meniscus lensing right at glass contact line (stronger local curvature).
  off *= (1.0 + uMeniscus * vEdge * vEdge * 1.5);
  float offL = length(off);
  if (offL > 0.075) off *= 0.075 / offL;

  vec3 clearRefr = dispersedTex(uBackTex, uv, off);

  // Beer-Lambert absorption through optical path (red absorbed first -> pure clear aqua-blue water).
  vec3 absorb = uAbsorb * (1.0 - uTurbidity * 0.85);
  vec3 trans = exp(-absorb * path * 2.3);
  clearRefr *= trans;

  // Subtle forward-scattered daylight & in-water caustic shimmer (clean blue-cyan, restrained).
  vec2 cuv = vWorldPos.xz * 0.85 + vec2(uTime * 0.018, -uTime * 0.014) + vWorldPos.y * 0.15;
  float caust = texture2D(uCausticTex, cuv).b;
  vec3 clearCol = clearRefr + vec3(0.05, 0.16, 0.19) * path * 0.28
               + vec3(0.18, 0.46, 0.52) * caust * 0.065 * clamp(vDepth * 3.0, 0.0, 1.0) * (1.0 - uTurbidity);

  // Turbid raw-water path: cloudy multiple scattering + suspended sediment specks + microbubbles.
  vec3 col = clearCol;
  if (uTurbidity > 0.001) {
    vec2 buv = uv + off * 0.6;
    vec3 blur = vec3(0.0);
    float br = 0.006 + 0.014 * uTurbidity;
    blur += texture2D(uBackTex, clamp(buv + vec2(br, 0.0), 0.001, 0.999)).rgb;
    blur += texture2D(uBackTex, clamp(buv + vec2(-br, 0.0), 0.001, 0.999)).rgb;
    blur += texture2D(uBackTex, clamp(buv + vec2(0.0, br), 0.001, 0.999)).rgb;
    blur += texture2D(uBackTex, clamp(buv + vec2(0.0, -br), 0.001, 0.999)).rgb;
    blur += texture2D(uBackTex, clamp(buv + vec2(br * 0.7, br * 0.7), 0.001, 0.999)).rgb;
    blur += texture2D(uBackTex, clamp(buv + vec2(-br * 0.7, br * 0.7), 0.001, 0.999)).rgb;
    blur /= 6.0;
    float body = 1.0 - exp(-vDepth * 7.5);
    vec3 scatterTint = vec3(0.70, 0.68, 0.60);
    vec3 milky = mix(blur * vec3(0.82, 0.8, 0.72), scatterTint * 0.92, 0.55 + 0.35 * body);
    col = mix(clearCol, milky, clamp(uTurbidity * (0.35 + 0.65 * body), 0.0, 0.96));

    // Suspended fine particles in 3D cells (soft, organic sizes — no CSS blobs).
    vec3 p = vWorldPos * 42.0 + vec3(0.0, -uTime * 0.35, 0.0);
    vec3 cell = floor(p);
    vec3 f = fract(p) - 0.5;
    vec3 rnd = hash33(cell);
    vec3 center = (rnd - 0.5) * 0.55;
    float dist = length(f - center);
    float rad = 0.08 + rnd.x * 0.13;
    float present = step(0.62, rnd.z);
    float speck = smoothstep(rad, rad * 0.35, dist) * present;
    float lit = 0.45 + 0.55 * rnd.y;
    col = mix(col, mix(vec3(0.28, 0.27, 0.22), vec3(0.88, 0.86, 0.78), lit) * 0.85, speck * uTurbidity * 0.72);

    // Tiny trapped air microbubbles glinting.
    vec3 pb = vWorldPos * 75.0 + vec3(uTime * 0.2, -uTime * 1.4, 0.0);
    vec3 cb = floor(pb);
    vec3 fb = fract(pb) - 0.5;
    float bRnd = hash13(cb);
    float bub = smoothstep(0.16, 0.07, length(fb)) * step(0.88, bRnd);
    col += vec3(0.55, 0.58, 0.56) * bub * uTurbidity * 0.5;
  }

  // Fresnel reflection of the sunlit kitchen window & sky.
  vec3 R = reflect(-V, N);
  vec3 env = mix(envSample(R, 0.8), envSample(R, 3.0), 0.24);
  float reflF = clamp(fres * 1.2 * (1.0 - uTurbidity * 0.55), 0.0, 0.9);
  col = mix(col, env, reflF);

  // Meniscus contact-line brilliance + fine dark liquid-glass contact line just beneath it.
  float men = pow(clamp(vEdge, 0.0, 1.0), 3.2) * uMeniscus * (1.0 - uTurbidity * 0.7);
  float menBand = exp(-pow((vEdge - 0.93) / 0.05, 2.0)) * uMeniscus * (1.0 - uTurbidity);
  col *= 1.0 - menBand * 0.18;
  col += vec3(0.9, 0.98, 1.0) * men * (0.24 + 0.42 * ndv);

  // Crisp sunlight glint on surface ripples.
  float spec = pow(max(dot(R, uSunDir), 0.0), 360.0) * 3.4 * (1.0 - uTurbidity * 0.85);
  col += vec3(1.0, 0.97, 0.9) * spec;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeWaterMaterial(shared, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uRefrK: { value: opts.refrK ?? 1.0 },
      uAbsorb: { value: new THREE.Vector3(...(opts.absorb ?? [0.66, 0.06, 0.035])) },
      uRipple: { value: 0 },
      uImpactWorld: { value: new THREE.Vector3(0, 0, 0) },
      uMeniscus: { value: opts.meniscus ?? 1.0 },
    },
    vertexShader: WATER_VERT,
    fragmentShader: WATER_FRAG,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    toneMapped: true,
  })
  mat.userData.refractClass = 'water'
  return mat
}

/* ------------------------------------------------------------------ */
/* STREAMS & SPLASH CROWN: vertex-computed fluid geometry + normals     */
/* uMode 0: vertical necking jet (tap / dispense)                       */
/* uMode 1: ballistic lip sheet -> necking cylinder -> beaded droplets  */
/* uMode 2: scalloped splash crown sheet                                */
/* ------------------------------------------------------------------ */

const STREAM_VERT = /* glsl */ `
uniform float uTime;
uniform float uMode;
uniform vec3 uP0;      // world origin (nozzle or lip)
uniform float uLen;    // jet length (vertical) or scale
uniform float uR0;     // initial radius
uniform float uV0;     // initial vertical speed for necking
uniform vec3 uV0Vec;   // initial ballistic velocity vector (pour)
uniform float uFlightT; // ballistic flight time
uniform float uHead;   // leading edge progress 0..1
uniform float uTail;   // trailing edge progress 0..1
uniform float uStrength;
uniform float uSplash;

varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec4 vClip;

vec3 streamPos(float u, float phi) {
  float cp = cos(phi);
  float sp = sin(phi);

  if (uMode < 0.5) {
    // Vertical jet with Torricelli necking & capillary waves.
    float s = clamp(u, 0.0, 1.0) * uLen;
    float v = sqrt(uV0 * uV0 + 2.0 * 9.8 * max(s, 0.0));
    float neck = pow(uV0 / max(v, 0.05), 0.5);
    float wave = sin(s * 125.0 - uTime * 44.0 + 0.7 * sin(s * 51.0 - uTime * 19.0));
    float varicose = sin(s * 210.0 - uTime * 68.0 + cp * 2.0);
    float amp = (0.035 + 0.055 * u) * uStrength;
    float r = uR0 * neck * (0.22 + 0.78 * uStrength) * (1.0 + amp * wave + 0.02 * varicose);
    float sway = 0.0016 * u * u * uStrength;
    float cx = sway * sin(u * 8.0 - uTime * 11.0);
    float cz = sway * cos(u * 6.5 - uTime * 8.5);
    return vec3(uP0.x + cx + r * cp, uP0.y - s, uP0.z + cz + r * sp);
  }

  if (uMode < 1.5) {
    // Ballistic pour: elliptical lip sheet -> rounded necking stream -> Rayleigh beads.
    float t = max(u, 0.0) * uFlightT;
    vec3 grav = vec3(0.0, -9.8, 0.0);
    vec3 vel = uV0Vec + grav * t;
    float speed = max(length(vel), 0.15);
    vec3 T = vel / speed;
    vec3 B = normalize(vec3(-uV0Vec.z, 0.0, uV0Vec.x) + vec3(0.0001, 0.0, 0.0));
    vec3 N2 = normalize(cross(B, T));
    vec3 C = uP0 + uV0Vec * t + 0.5 * grav * t * t;

    float vInit = max(length(uV0Vec), 0.2);
    float scale = sqrt(vInit / speed);
    float a0 = 0.068;
    float b0 = 0.0115;
    float rEq = sqrt(a0 * b0);
    float roundMix = 1.0 - exp(-t / 0.05);
    float ra = mix(a0, rEq, roundMix) * scale;
    float rb = mix(b0, rEq, roundMix) * scale;

    // Rayleigh-Plateau varicose instability grows downstream.
    float phase = u * 62.0 - uTime * 29.0 + 1.6 * sin(u * 19.0 - uTime * 9.0);
    float pinchAmp = (0.05 + 0.42 * u * u) * smoothstep(0.0, 0.35, uStrength);
    float pinch = 1.0 + pinchAmp * sin(phase);

    // During shut-off / tail detachment, trailing section breaks into discrete droplets.
    float tailBreak = smoothstep(0.55, 0.95, uTail);
    float beadWave = pow(max(0.0, sin(u * 52.0 - uTime * 38.0)), 2.0);
    float beadMod = mix(1.0, 0.18 + 1.25 * beadWave, tailBreak * smoothstep(0.05, 0.45, u));

    float fullness = 0.25 + 0.75 * smoothstep(0.0, 0.7, uStrength);
    ra *= pinch * beadMod * fullness;
    rb *= mix(pinch, 1.0 / max(pinch, 0.35), 0.35) * beadMod * fullness;

    // Thin sheet narrows slightly in width faster than thickness to conserve volume feel.
    return C + B * (cp * ra) + N2 * (sp * rb);
  }

  // Splash crown: flared thin water sheet with corona points at rim.
  float ang = phi;
  float spikes = pow(0.5 + 0.5 * sin(ang * 13.0 + 0.7 * sin(uTime * 3.0)), 2.4);
  float rBase = 0.028;
  float flare = 0.088 * pow(u, 1.28);
  float r = rBase + flare * uSplash + 0.014 * spikes * u * u * uSplash;
  float h = (0.055 + 0.06 * spikes) * pow(u, 1.05) * uSplash;
  float ripple = 0.003 * sin(ang * 19.0 - uTime * 14.0) * u * uSplash;
  return vec3(uP0.x + cos(ang) * (r + ripple), uP0.y + h, uP0.z + sin(ang) * (r + ripple));
}

float streamDome(float uParam) {
  if (uMode >= 1.5) return 1.0;
  float s0 = clamp(uParam / 0.028, 0.0, 1.0);
  float s1 = clamp((1.0 - uParam) / 0.028, 0.0, 1.0);
  return sqrt(sin(s0 * 1.5707963) * sin(s1 * 1.5707963));
}

vec3 streamPtDome(float uu, float ph, float dome) {
  vec3 sp = streamPos(uu, ph);
  vec3 c = sp;
  if (uMode < 0.5) {
    c = vec3(uP0.x, uP0.y - uu * uLen, uP0.z);
  } else if (uMode < 1.5) {
    float t = uu * uFlightT;
    c = uP0 + uV0Vec * t + vec3(0.0, -4.9 * t * t, 0.0);
  }
  return c + (sp - c) * dome;
}

void main() {
  float uParam = position.y; // geometry y in [0, 1]
  float phi = atan(position.z, position.x);
  float u = mix(uTail, uHead, uParam);
  float dome = streamDome(uParam);

  vec3 p = streamPtDome(u, phi, dome);
  float uP = clamp(uParam + 0.004, 0.0, 1.0);
  vec3 pu = streamPtDome(mix(uTail, uHead, uP), phi, streamDome(uP));
  vec3 pp = streamPtDome(u, phi + 0.03, dome);
  vec3 nRaw = cross(pp - p, pu - p);

  // Orient normal outward from stream axis / crown interior.
  vec3 radialRef;
  if (uMode < 1.5) {
    radialRef = p - vec3(uP0.x, p.y, uP0.z);
    if (uMode > 0.5) {
      vec3 vel = uV0Vec + vec3(0.0, -9.8, 0.0) * (u * uFlightT);
      vec3 T = normalize(vel);
      radialRef = cross(cross(T, p - uP0), T);
      if (length(radialRef) < 1e-6) radialRef = vec3(cos(phi), 0.0, sin(phi));
    }
  } else {
    radialRef = vec3(cos(phi) * 0.6, 0.8, sin(phi) * 0.6);
  }
  vec3 n = length(nRaw) > 1e-8 ? normalize(nRaw) : normalize(radialRef);
  if (dot(n, radialRef) < 0.0) n = -n;

  vWorldPos = p;
  vWorldNormal = n;
  vUv = vec2(phi / (2.0 * 3.14159265), uParam);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vViewPos = mv.xyz;
  vClip = projectionMatrix * mv;
  gl_Position = projectionMatrix * mv;
}
`

const STREAM_FRAG = /* glsl */ `
${COMMON_GLSL}
uniform float uLensK;
uniform float uMode;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec2 vUv;
varying vec4 vClip;

void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);

  // Moving capillary waves traveling downward with gravity + fine surface tension ripple.
  float flowA = sin(vWorldPos.y * 150.0 + uTime * 46.0 + sin(vUv.x * 12.566) * 1.4);
  float flowB = sin(vWorldPos.y * 310.0 + uTime * 78.0 + vUv.x * 37.7) * 0.45;
  vec3 Nsh = normalize(N + 0.042 * (flowA + flowB) * vec3(1.0, 0.25, 0.8));

  // Narrow cylindrical water column acts as a real lens on background behind it (uSceneTex).
  vec3 rd = refract(-V, Nsh, 1.0 / 1.333);
  vec3 bend = rd - (-V);
  vec3 perpN = N + V * dot(N, V);
  float pnLen = length(perpN);
  if (pnLen > 1e-4) perpN /= pnLen;
  vec3 Pbg = vWorldPos + (-V) * 0.28 + bend * (0.7 + 2.1 * uLensK) - perpN * 0.035;
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
  vec2 uvL = worldToUv(Pbg);
  vec2 off = uvL - uv;
  float offLen = length(off);
  if (offLen > 0.065) off *= 0.065 / offLen;

  vec3 refrCol = dispersedTex(uSceneTex, uv, off) * vec3(0.90, 0.985, 1.0);

  // Crisp window reflections create signature bright ribbons on real water jets.
  vec3 R = reflect(-V, Nsh);
  vec3 envSharp = envSample(R, 0.35);
  vec3 envSoft = envSample(R, 2.2);
  vec3 reflCol = mix(envSharp, envSoft, 0.18);

  float reflMix = clamp(max(fres * 1.35, 0.045), 0.0, 0.85);
  vec3 col = mix(refrCol, reflCol, reflMix);

  // Cross-sectional water structure: dark refractive outer band, bright inner ribbon, brilliant edge hairline.
  float edgeBand = smoothstep(0.52, 0.15, ndv) * (1.0 - smoothstep(0.1, 0.02, ndv));
  col *= mix(vec3(1.0), vec3(0.32, 0.48, 0.54), edgeBand * 0.62);
  float ribbon = exp(-pow((ndv - 0.70) / 0.15, 2.0));
  col += vec3(0.82, 0.96, 1.0) * ribbon * 0.34;
  float hair = pow(1.0 - ndv, 11.0);
  col += vec3(1.05, 1.15, 1.2) * hair * 0.85;

  // Solar sparkle.
  float spec = pow(max(dot(R, uSunDir), 0.0), 180.0) * 3.6;
  col += vec3(1.0, 0.98, 0.93) * spec;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeStreamMaterial(shared, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uMode: { value: opts.mode ?? 0 },
      uP0: { value: new THREE.Vector3() },
      uLen: { value: 1 },
      uR0: { value: opts.r0 ?? 0.02 },
      uV0: { value: opts.v0 ?? 0.95 },
      uV0Vec: { value: new THREE.Vector3(1, -1, 0) },
      uFlightT: { value: 0.25 },
      uHead: { value: 1 },
      uTail: { value: 0 },
      uStrength: { value: 1 },
      uSplash: { value: 1 },
      uLensK: { value: opts.lensK ?? 0.5 },
    },
    vertexShader: STREAM_VERT,
    fragmentShader: STREAM_FRAG,
    side: opts.mode === 2 ? THREE.DoubleSide : THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    toneMapped: true,
  })
  mat.userData.refractClass = opts.mode === 2 ? 'droplet' : 'stream'
  return mat
}

/* ------------------------------------------------------------------ */
/* DROPLETS: instanced velocity-stretched spheres acting as tiny lenses */
/* ------------------------------------------------------------------ */

const DROP_VERT = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec3 vViewNormal;
varying vec4 vClip;
void main() {
  mat4 im = mat4(1.0);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
  vec4 wp = modelMatrix * im * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  mat3 m = mat3(modelMatrix) * mat3(im);
  vec3 n = normal / vec3(dot(m[0], m[0]) + 1e-8, dot(m[1], m[1]) + 1e-8, dot(m[2], m[2]) + 1e-8);
  n = m * n;
  vWorldNormal = normalize(n);
  vec4 mv = viewMatrix * wp;
  vViewPos = mv.xyz;
  vViewNormal = normalize((viewMatrix * vec4(vWorldNormal, 0.0)).xyz);
  vClip = projectionMatrix * mv;
  gl_Position = vClip;
}
`

const DROP_FRAG = /* glsl */ `
${COMMON_GLSL}
uniform float uLensK;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying vec3 vViewPos;
varying vec3 vViewNormal;
varying vec4 vClip;
void main() {
  vec3 N = normalize(vWorldNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  if (dot(N, V) < 0.0) N = -N;

  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = 0.025 + 0.975 * pow(1.0 - ndv, 5.0);

  // Convex droplet lens: bends rays strongly toward optical axis -> inverted miniature of background.
  vec3 rd = refract(-V, N, 1.0 / 1.333);
  vec3 Pbg = vWorldPos + (-V) * 0.2 + (rd - (-V)) * (0.55 + uLensK * 1.4);
  vec2 uv = vClip.xy / vClip.w * 0.5 + 0.5;
  vec2 off = worldToUv(Pbg) - uv;
  float offLen = length(off);
  if (offLen > 0.09) off *= 0.09 / offLen;

  vec3 refrCol = dispersedTex(uSceneTex, uv, off) * vec3(0.9, 0.99, 1.0);

  vec3 R = reflect(-V, N);
  vec3 env = envSample(R, 0.5);
  vec3 col = mix(refrCol, env, clamp(max(fres * 1.2, 0.05), 0.0, 0.9));

  float edgeBand = smoothstep(0.5, 0.14, ndv) * (1.0 - smoothstep(0.08, 0.02, ndv));
  col *= mix(vec3(1.0), vec3(0.36, 0.5, 0.56), edgeBand * 0.55);
  col += vec3(1.0, 1.1, 1.15) * pow(1.0 - ndv, 10.0) * 0.8;
  col += vec3(1.0, 0.98, 0.92) * pow(max(dot(R, uSunDir), 0.0), 180.0) * 3.2;

  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function makeDropletMaterial(shared, opts = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...shared,
      uLensK: { value: opts.lensK ?? 0.32 },
    },
    vertexShader: DROP_VERT,
    fragmentShader: DROP_FRAG,
    side: THREE.FrontSide,
    transparent: false,
    depthWrite: true,
    toneMapped: true,
  })
  mat.userData.refractClass = 'droplet'
  return mat
}

// Unit stream tube geometry: y in [0, 1], radial x = cos(phi), z = sin(phi).
export function makeStreamTubeGeometry(radialSegs = 28, heightSegs = 72, openBottom = true) {
  const positions = []
  const indices = []
  for (let iy = 0; iy <= heightSegs; iy++) {
    const v = iy / heightSegs
    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs
      const phi = u * Math.PI * 2
      positions.push(Math.cos(phi), v, Math.sin(phi))
    }
  }
  const row = radialSegs + 1
  for (let iy = 0; iy < heightSegs; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * row + ix
      const b = a + 1
      const c = a + row
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  void openBottom
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setIndex(indices)
  return g
}
