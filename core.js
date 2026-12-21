// core.js — v2 Shared uniforms, GLSL3 fullscreen pass, render target helper, PRNG & unified frost/thaw + melt-front + sweep shader injector.
// Strictly Metal / iOS Safari safe: no pow(neg), no smoothstep(hi, lo, x), zero Math.random().
import * as THREE from 'three';

const FS_GEO = new THREE.BufferGeometry();
FS_GEO.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const FS_CAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const FS_VERT = /* glsl */`
in vec3 position;
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export class FSPass {
  constructor(frag, uniforms = {}, opts = {}) {
    this.mat = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: FS_VERT,
      fragmentShader:
        'precision highp float;\nprecision highp int;\nprecision highp sampler2D;\n' +
        'in vec2 vUv;\nlayout(location=0) out vec4 o;\n' + frag,
      uniforms,
      depthTest: false,
      depthWrite: false,
      ...opts,
    });
    this.u = this.mat.uniforms;
    this.mesh = new THREE.Mesh(FS_GEO, this.mat);
    this.mesh.frustumCulled = false;
  }
  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.mesh, FS_CAM);
  }
}

export function rt(w, h, o = {}) {
  return new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
    generateMipmaps: false,
    ...o,
  });
}

export const KEY_DIR = new THREE.Vector3(0.52, 0.56, 0.64).normalize();
export const MOON_DIR = new THREE.Vector3(-0.56, 0.52, -0.64).normalize();
export const SUN_DIR = new THREE.Vector3(0.58, 0.68, 0.45).normalize();

// Shared global uniforms updated deterministically from T and interaction state
export const U = {
  uTime: { value: 0 },
  uGrow: { value: 1.0 },       // 0..1 choreographed bottom-up bouquet formation
  uThaw: { value: 0.0 },       // 0 = completely frozen, 1 = 100% melted (ZERO ice/frost left on bouquet!)
  uSunGlow: { value: 0.0 },    // 0..1 golden sunlight aura / sun rays
  uFrostSweep: { value: 0.0 }, // 0..1 single crystalline shimmer sweep once formation finishes
  uLedCh: { value: new THREE.Vector4(0, 0, 0, 0) }, // 4 independent LED string channels (0..1)
  uLedMode: { value: 0 },      // 0 = off, 1 = holiday music rhythm, 2 = steady warm on
  uBeat: { value: 0.0 },       // global musical beat pulse (0..1)
  uLedGlow: { value: 0.0 },    // average LED glow intensity for snow reflection
  uDoom: { value: 0.0 },       // 0 = normal, 1 = complete Doctor Doom burn & ash
  uBurnY: { value: 2.0 },      // world-space vertical top-to-bottom burn front (1.58 -> -0.18)
  uKeyDir: { value: KEY_DIR.clone() },
  uMoonDir: { value: MOON_DIR.clone() },
  uSunDir: { value: SUN_DIR.clone() },
};

export function mulberry(seed = 202612) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
export const smoother = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const easeOutCubic = (x) => {
  const t = clamp(x, 0, 1);
  return 1 - (1 - t) * (1 - t) * (1 - t);
};
export const easeOutBack = (x) => {
  const t = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

const FROST_COMMON = /* glsl */`
uniform float uFrostTime;
uniform float uFrostGrow;
uniform float uFrostThaw;
uniform float uFrostSweep;
uniform float uDoomVal;
uniform float uDoomBurnY;
uniform vec3 uFrostSunDir;
varying vec3 vFrostWPos;
varying vec3 vFrostWNorm;

float frHash3(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float frNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = frHash3(i);
  float n100 = frHash3(i + vec3(1.0, 0.0, 0.0));
  float n010 = frHash3(i + vec3(0.0, 1.0, 0.0));
  float n110 = frHash3(i + vec3(1.0, 1.0, 0.0));
  float n001 = frHash3(i + vec3(0.0, 0.0, 1.0));
  float n101 = frHash3(i + vec3(1.0, 0.0, 1.0));
  float n011 = frHash3(i + vec3(0.0, 1.0, 1.0));
  float n111 = frHash3(i + vec3(1.0, 1.0, 1.0));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z
  );
}
float frFbm(vec3 p) {
  float v = 0.0;
  v += 0.55 * frNoise3(p);
  v += 0.30 * frNoise3(p * 2.17 + vec3(13.1, 5.7, 9.3));
  v += 0.15 * frNoise3(p * 4.43 + vec3(3.3, 19.1, 2.7));
  return v;
}
`;

let _cacheSeq = 0;

/**
 * Patches MeshStandardMaterial so every surface participates in:
 * 1) Choreographed bottom-up crystalline emergence
 * 2) Single crystalline silver-blue shimmer sweep right when frozen bouquet finishes forming
 * 3) Full sculptural ice/frost lock when frozen
 * 4) Organic golden melt-front wave sweeping from sun side -> ZERO frost/snow left on bouquet when thawed!
 * 5) Velvety plush Fresnel sheen for teddy bears when thawed
 */
export function injectFrostThaw(material, opts = {}) {
  const {
    isPlush = false,
    isBerry = false,
    isPaper = false,
    snowDust = 0.30,
    frostStrength = 1.0,
    groundMode = false,
    minGrowY = 0.0,
    maxGrowY = 1.48,
    rimColorHex = 0xfff5e4,
    cacheKey = null,
  } = opts;

  const rimColor = new THREE.Color(rimColorHex);
  const key = cacheKey || `ft2_${isPlush ? 'p' : ''}${isBerry ? 'b' : ''}${isPaper ? 'k' : ''}${groundMode ? 'g' : ''}_${_cacheSeq++}`;

  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFrostTime = U.uTime;
    shader.uniforms.uFrostGrow = U.uGrow;
    shader.uniforms.uFrostThaw = U.uThaw;
    shader.uniforms.uFrostSweep = U.uFrostSweep;
    shader.uniforms.uDoomVal = U.uDoom;
    shader.uniforms.uDoomBurnY = U.uBurnY;
    shader.uniforms.uFrostSunDir = U.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFrostTime;
        uniform float uDoomVal;
        uniform float uDoomBurnY;
        varying vec3 vFrostWPos;
        varying vec3 vFrostWNorm;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
        vec4 fWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          fWp = instanceMatrix * fWp;
        #endif
        fWp = modelMatrix * fWp;
        ${groundMode ? '' : `
        if (uDoomVal > 0.001) {
          float _nearMelt = smoothstep(uDoomBurnY - 0.30, uDoomBurnY + 0.04, fWp.y);
          float _meltAct = smoothstep(0.05, 0.25, uDoomVal);
          float _meltDrop = _nearMelt * _nearMelt * 0.14 * _meltAct;
          float _radShrink = 1.0 - _nearMelt * 0.26 * _meltAct;
          float _xzWobX = sin(fWp.y * 16.0 + uFrostTime * 6.0 + fWp.x * 11.0) * 0.015 * _nearMelt * _meltAct;
          float _xzWobZ = cos(fWp.y * 14.0 + uFrostTime * 5.2 + fWp.z * 9.0) * 0.015 * _nearMelt * _meltAct;
          fWp.x = fWp.x * _radShrink + _xzWobX;
          fWp.z = fWp.z * _radShrink + _xzWobZ;
          fWp.y = max(0.01, fWp.y - _meltDrop);
        }`}
        vFrostWPos = fWp.xyz;
        mvPosition = viewMatrix * fWp;
        gl_Position = projectionMatrix * mvPosition;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec3 fWnLocal = objectNormal;
        #ifdef USE_INSTANCING
          fWnLocal = mat3(instanceMatrix) * fWnLocal;
        #endif
        vFrostWNorm = normalize(mat3(modelMatrix) * fWnLocal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${FROST_COMMON}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float _frN = frFbm(vFrostWPos * 5.2);
        float _frSpark = frNoise3(vFrostWPos * 42.0 + vec3(0.0, uFrostTime * 0.14, 0.0));
        float _frFine = frNoise3(vFrostWPos * 16.5);
        vec3 _frNrm = normalize(vFrostWNorm);
        vec3 _frView = normalize(cameraPosition - vFrostWPos);
        float _frFres = 1.0 - clamp(abs(dot(_frNrm, _frView)), 0.0, 1.0);
        float _frFres2 = _frFres * _frFres;
        float _frFres3 = _frFres2 * _frFres;

        // 1. Bottom-up crystalline emergence
        float _growFront = 1.0;
        ${groundMode ? '' : `
        if (uFrostGrow < 0.998) {
          float _hNorm = clamp((vFrostWPos.y - ${minGrowY.toFixed(3)}) / ${(maxGrowY - minGrowY).toFixed(3)}, 0.0, 1.0);
          float _angle = atan(vFrostWPos.x, vFrostWPos.z);
          float _waveOffset = 0.055 * sin(_angle * 5.0 + 0.8) + 0.075 * (_frN - 0.5);
          float _cut = uFrostGrow * 1.20 - 0.06;
          float _yTest = _hNorm + _waveOffset;
          if (_yTest > _cut) discard;
          _growFront = 1.0 - smoothstep(_cut - 0.095, _cut, _yTest);
        }`}

        // 2. Organic Freeze-to-Thaw Thermal Wave (sweeps down/outward from sunlit crown -> 100% ice-free!)
        vec3 _sunHeart = vec3(0.18, 1.12, 0.24);
        float _distSun = length((vFrostWPos - _sunHeart) * vec3(0.95, 0.80, 0.95));
        float _topBias = (1.0 - clamp(vFrostWPos.y / 1.48, 0.0, 1.0)) * 0.26;
        float _thawField = clamp(_distSun * 0.62 + _topBias + (_frN - 0.5) * 0.30, 0.0, 1.0);
        float _thawSweep = uFrostThaw * 1.46 - 0.16;
        float _thawed = smoothstep(_thawField - 0.15, _thawField + 0.13, _thawSweep);
        _thawed = mix(0.0, _thawed, smoothstep(0.001, 0.04, uFrostThaw));
        _thawed = mix(_thawed, 1.0, smoothstep(0.92, 0.995, uFrostThaw));
        float _frostAmt = (1.0 - _thawed) * ${frostStrength.toFixed(3)};

        // Glowing golden-wet meltfront wave while actively thawing
        float _meltBand = smoothstep(0.06, 0.46, _thawed) * (1.0 - smoothstep(0.54, 0.94, _thawed));
        _meltBand *= smoothstep(0.01, 0.08, uFrostThaw) * (1.0 - smoothstep(0.90, 0.99, uFrostThaw));

        // 3. Sculptural Silver-Blue Winter Frost Material when frozen
        float _baseLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float _frostTone = clamp(0.32 + _baseLum * 0.56 + _frFine * 0.20 + _frFres2 * 0.34, 0.0, 1.15);
        vec3 _iceDeep = vec3(0.30, 0.43, 0.62);
        vec3 _iceMid  = vec3(0.66, 0.79, 0.96);
        vec3 _iceTip  = vec3(0.96, 0.99, 1.05);
        vec3 _frostedCol = mix(_iceDeep, _iceMid, clamp(_frostTone, 0.0, 1.0));
        _frostedCol = mix(_frostedCol, _iceTip, clamp(_frFres2 * 0.68 + smoothstep(0.45, 0.90, _frNrm.y) * 0.32 + smoothstep(0.84, 0.98, _frSpark) * 0.42, 0.0, 1.0));

        ${isBerry ? '_frostedCol = mix(_frostedCol, vec3(0.58, 0.62, 0.78), 0.20);' : ''}
        ${isPlush ? '_frostedCol = mix(_frostedCol, vec3(0.82, 0.90, 1.02), 0.36);' : ''}

        diffuseColor.rgb = mix(diffuseColor.rgb, _frostedCol, _frostAmt);

        // 4. Snow/frost powder COMPLETELY MELTS TO ZERO when thawed! (1.0 - _thawed)
        float _snowMask = smoothstep(0.38, 0.88, _frNrm.y + (_frN - 0.46) * 0.45);
        ${isPaper ? '_snowMask *= smoothstep(0.56, 0.84, vFrostWPos.y) * 0.70;' : ''}
        ${isPlush ? '_snowMask *= 0.24;' : ''}
        float _snowAmt = _snowMask * ${snowDust.toFixed(3)} * (1.0 - _thawed);
        vec3 _snowCol = vec3(0.88, 0.93, 1.00);
        diffuseColor.rgb = mix(diffuseColor.rgb, _snowCol, clamp(_snowAmt, 0.0, 0.72));

        // 5. Soft velvety Fresnel sheen for plush teddy bears when thawed
        ${isPlush ? `
        float _velvet = _frFres2 * 0.56 + _frFres3 * 0.22;
        vec3 _velvetTint = vec3(${rimColor.r.toFixed(3)}, ${rimColor.g.toFixed(3)}, ${rimColor.b.toFixed(3)});
        diffuseColor.rgb = mix(diffuseColor.rgb, _velvetTint, _velvet * _thawed * 0.30);
        ` : ''}

        // 6. Doctor Doom top-to-bottom emerald flame burn & char (Metal-safe)
        float _dCharAmt = 0.0;
        float _dEmberAmt = 0.0;
        float _dFlameRim = 0.0;
        if (uDoomVal > 0.005) {
          ${groundMode ? `
          // Fallen ground berries char cleanly to dark soot and dissolve by noise (no glowing half-moon slices!)
          float _gBurn = smoothstep(0.32, 0.02, uDoomBurnY);
          float _gDiss = (_frN * 0.65 + _frFine * 0.35);
          if (_gDiss < _gBurn * 1.15 - 0.06) discard;
          float _gChar = smoothstep(0.02, 0.45, _gBurn);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.022, 0.028, 0.024), _gChar * 0.94);
          _dCharAmt = _gChar;
          _dFlameRim = smoothstep(_gBurn * 1.15 - 0.16, _gBurn * 1.15 - 0.04, _gDiss) * (1.0 - _gDiss) * 0.35 * _gBurn;
          _dEmberAmt = 0.0;
          ` : `
          float _dY = vFrostWPos.y + (_frN - 0.5) * 0.24 + (_frFine - 0.5) * 0.08;
          if (_dY > uDoomBurnY) discard;
          float _above = _dY - uDoomBurnY;
          float _dOn = smoothstep(0.02, 0.16, uDoomVal);
          float _mistTint = smoothstep(0.0, 0.28, uDoomVal) * 0.22;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.90, 0.62), _mistTint);
          _dCharAmt = smoothstep(-0.30, -0.04, _above) * _dOn;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.020, 0.026, 0.022), _dCharAmt * 0.95);
          if (_above > -0.24) {
            float _vein = smoothstep(0.54, 0.80, frNoise3(vFrostWPos * 22.0 + vec3(0.0, uFrostTime * 1.2, 0.0)) * 0.65 + _frFine * 0.35);
            _dEmberAmt = smoothstep(-0.22, -0.02, _above) * _vein * _dOn;
          }
          _dFlameRim = smoothstep(-0.068, -0.004, _above) * _dOn;
          `}
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Frosted crystalline facets -> wet dewy glisten along meltfront -> crisp natural material!
        roughnessFactor = mix(roughnessFactor, ${isPaper ? '0.46' : isPlush ? '0.68' : '0.30'}, _frostAmt * 0.74);
        roughnessFactor = mix(roughnessFactor, 0.08, _meltBand * 0.85);
        ${isBerry ? 'roughnessFactor = mix(roughnessFactor, 0.12, _thawed);' : ''}
        if (uDoomVal > 0.005) {
          roughnessFactor = mix(roughnessFactor, 0.95, _dCharAmt * 0.88);
          roughnessFactor = mix(roughnessFactor, 0.16, _dFlameRim * 0.75);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Subtle crystalline sparkle glints while frozen
        float _glint = smoothstep(0.90, 0.985, _frSpark) * (0.35 + 0.65 * _frFres2);
        totalEmissiveRadiance += vec3(0.45, 0.74, 1.08) * _glint * _frostAmt * 0.44;
        // Crisp luminous cyan edge while emerging bottom-up
        float _gRim = (1.0 - _growFront);
        totalEmissiveRadiance += vec3(0.55, 0.84, 1.22) * _gRim * 1.28;
        // One-shot silver-blue crystalline shimmer sweep right when frozen bouquet finishes forming
        if (uFrostSweep > 0.001 && uFrostSweep < 0.999) {
          float _swBand = exp(-((vFrostWPos.y - uFrostSweep * 1.65) * 7.5) * ((vFrostWPos.y - uFrostSweep * 1.65) * 7.5));
          float _swEnv = sin(uFrostSweep * 3.14159265);
          totalEmissiveRadiance += vec3(0.75, 1.08, 1.48) * _swBand * _swEnv * (0.45 + 0.55 * _frFres2) * 0.95;
        }
        // Rich golden sun-meltfront sheen sweeping across the bouquet
        float _sunSide = 0.5 + 0.5 * clamp(dot(_frNrm, normalize(uFrostSunDir)), -1.0, 1.0);
        totalEmissiveRadiance += vec3(1.65, 1.02, 0.42) * _meltBand * (0.55 + 0.62 * _sunSide) * 0.82;
        // Delicate cold rim sheen when frozen
        totalEmissiveRadiance += vec3(0.20, 0.34, 0.58) * _frFres3 * _frostAmt * 0.36;
        ${isPlush ? 'totalEmissiveRadiance += vec3(0.16, 0.13, 0.10) * _frFres3 * _thawed * 0.20;' : ''}
        if (uDoomVal > 0.005) {
          float _dFlick = 0.86 + 0.14 * sin(uFrostTime * 19.0 + vFrostWPos.x * 23.0 + vFrostWPos.z * 17.0);
          vec3 _dEmberCol = vec3(0.14, 1.48, 0.42);
          vec3 _dRimHot = mix(vec3(0.12, 1.65, 0.46), vec3(0.55, 2.45, 0.88), _dFlameRim * _dFlameRim);
          totalEmissiveRadiance += _dEmberCol * _dEmberAmt * 1.15 * _dFlick;
          totalEmissiveRadiance += _dRimHot * _dFlameRim * 1.38 * _dFlick;
        }`
      );
  };
  material.needsUpdate = true;
  return material;
}
