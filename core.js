// core.js — Shared uniforms, GLSL3 fullscreen pass, render target helper, PRNG & unified frost/thaw + growth shader injector.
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

// Primary coherent light directions (single source of truth)
export const KEY_DIR = new THREE.Vector3(0.52, 0.56, 0.64).normalize();
export const MOON_DIR = new THREE.Vector3(-0.56, 0.52, -0.64).normalize();
export const SUN_DIR = new THREE.Vector3(0.58, 0.68, 0.45).normalize();

// Shared global uniforms updated deterministically from T and thaw state
export const U = {
  uTime: { value: 0 },
  uGrow: { value: 1.0 },   // 0..1 bottom-up crystalline emergence
  uThaw: { value: 0.0 },   // 0 = completely frozen, 1 = completely thawed by "Güneşim Ol"
  uSunGlow: { value: 0.0 }, // 0..1 golden sunlight intensity burst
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

// Shared GLSL noise helpers injected into frost/thaw materials
const FROST_COMMON = /* glsl */`
uniform float uFrostTime;
uniform float uFrostGrow;
uniform float uFrostThaw;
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
 * Patches a MeshStandardMaterial or MeshPhysicalMaterial so every surface participates
 * in the reference video's bottom-up crystalline growth, sculptural frost/ice lock,
 * organic golden meltfront wave, lingering winter snow powder, and plush Fresnel rim.
 */
export function injectFrostThaw(material, opts = {}) {
  const {
    isPlush = false,
    isBerry = false,
    isPaper = false,
    snowDust = 0.32,      // how much delicate snow stays on top-facing surfaces after thaw
    frostStrength = 1.0,  // full sculptural silver-blue frost coverage when frozen
    groundMode = false,   // if true, don't clip vertically during bouquet growth
    minGrowY = 0.0,
    maxGrowY = 1.48,
    rimColorHex = 0xfff5e4,
    cacheKey = null,
  } = opts;

  const rimColor = new THREE.Color(rimColorHex);
  const key = cacheKey || `ft_${isPlush ? 'p' : ''}${isBerry ? 'b' : ''}${isPaper ? 'k' : ''}${groundMode ? 'g' : ''}_${snowDust.toFixed(2)}_${frostStrength.toFixed(2)}_${_cacheSeq++}`;

  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFrostTime = U.uTime;
    shader.uniforms.uFrostGrow = U.uGrow;
    shader.uniforms.uFrostThaw = U.uThaw;
    shader.uniforms.uFrostSunDir = U.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vFrostWPos;\nvarying vec3 vFrostWNorm;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 fWpLocal = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fWpLocal = instanceMatrix * fWpLocal;
        #endif
        vFrostWPos = (modelMatrix * fWpLocal).xyz;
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
        float _frSpark = frNoise3(vFrostWPos * 38.0 + vec3(0.0, uFrostTime * 0.15, 0.0));
        float _frFine = frNoise3(vFrostWPos * 16.5);
        vec3 _frNrm = normalize(vFrostWNorm);
        vec3 _frView = normalize(cameraPosition - vFrostWPos);
        float _frFres = 1.0 - clamp(abs(dot(_frNrm, _frView)), 0.0, 1.0);
        float _frFres2 = _frFres * _frFres;
        float _frFres3 = _frFres2 * _frFres;

        // 1. Bottom-up crystalline emergence (matches reference grow_02.jpg!)
        float _growFront = 1.0;
        ${groundMode ? '' : `
        if (uFrostGrow < 0.998) {
          float _hNorm = clamp((vFrostWPos.y - ${minGrowY.toFixed(3)}) / ${(maxGrowY - minGrowY).toFixed(3)}, 0.0, 1.0);
          float _angle = atan(vFrostWPos.x, vFrostWPos.z);
          float _waveOffset = 0.055 * sin(_angle * 5.0 + 0.8) + 0.075 * (_frN - 0.5);
          float _cut = uFrostGrow * 1.18 - 0.06;
          float _yTest = _hNorm + _waveOffset;
          if (_yTest > _cut) discard;
          _growFront = 1.0 - smoothstep(_cut - 0.085, _cut, _yTest);
        }`}

        // 2. Organic Freeze-to-Thaw Thermal Wave (sweeps outward & upward from bouquet heart!)
        vec3 _heart = vec3(0.02, 0.88, 0.14);
        float _distHeart = length((vFrostWPos - _heart) * vec3(1.0, 0.78, 1.0));
        float _thawField = clamp(_distHeart * 0.72 + (1.0 - clamp(vFrostWPos.y / 1.45, 0.0, 1.0)) * 0.24 + (_frN - 0.5) * 0.34, 0.0, 1.0);
        float _thawSweep = uFrostThaw * 1.42 - 0.16;
        float _thawed = smoothstep(_thawField - 0.16, _thawField + 0.14, _thawSweep);
        // Guarantee exact 0 at uFrostThaw=0 and exact 1 at uFrostThaw=1
        _thawed = mix(0.0, _thawed, smoothstep(0.001, 0.05, uFrostThaw));
        _thawed = mix(_thawed, 1.0, smoothstep(0.94, 0.999, uFrostThaw));
        float _frostAmt = (1.0 - _thawed) * ${frostStrength.toFixed(3)};

        // Glowing golden melt boundary ring while actively thawing
        float _meltBand = smoothstep(0.08, 0.48, _thawed) * (1.0 - smoothstep(0.52, 0.92, _thawed));
        _meltBand *= smoothstep(0.01, 0.08, uFrostThaw) * (1.0 - smoothstep(0.92, 0.99, uFrostThaw));

        // 3. Sculptural Silver-Blue Winter Frost Material (reference frame_003.jpg look!)
        float _baseLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        float _frostTone = clamp(0.32 + _baseLum * 0.56 + _frFine * 0.20 + _frFres2 * 0.34, 0.0, 1.15);
        vec3 _iceDeep = vec3(0.32, 0.44, 0.62);
        vec3 _iceMid  = vec3(0.66, 0.78, 0.94);
        vec3 _iceTip  = vec3(0.96, 0.99, 1.04);
        vec3 _frostedCol = mix(_iceDeep, _iceMid, clamp(_frostTone, 0.0, 1.0));
        _frostedCol = mix(_frostedCol, _iceTip, clamp(_frFres2 * 0.68 + smoothstep(0.45, 0.90, _frNrm.y) * 0.32 + smoothstep(0.84, 0.98, _frSpark) * 0.42, 0.0, 1.0));

        // Let very slight warm hint ghost through deepest red berries so form reads richly even when frozen
        ${isBerry ? '_frostedCol = mix(_frostedCol, vec3(0.58, 0.62, 0.78), 0.22);' : ''}
        ${isPlush ? '_frostedCol = mix(_frostedCol, vec3(0.82, 0.90, 1.02), 0.38);' : ''}

        diffuseColor.rgb = mix(diffuseColor.rgb, _frostedCol, _frostAmt);

        // 4. Delicate lingering winter snow dusting on upper-facing surfaces even after thaw (frame_005.jpg charm!)
        float _snowMask = smoothstep(0.38, 0.88, _frNrm.y + (_frN - 0.46) * 0.45);
        ${isPaper ? '_snowMask *= smoothstep(0.56, 0.84, vFrostWPos.y) * 0.72;' : ''}
        ${isPlush ? '_snowMask *= 0.26;' : ''}
        float _snowAmt = _snowMask * ${snowDust.toFixed(3)} * (1.0 - _thawed * 0.42);
        vec3 _snowCol = mix(vec3(0.84, 0.90, 0.98), vec3(1.0, 0.97, 0.93), _thawed * 0.45);
        diffuseColor.rgb = mix(diffuseColor.rgb, _snowCol, clamp(_snowAmt, 0.0, 0.72));

        // 5. Soft velvety Fresnel sheen for plush teddy bears when thawed
        ${isPlush ? `
        float _velvet = _frFres2 * 0.58 + _frFres3 * 0.22;
        vec3 _velvetTint = vec3(${rimColor.r.toFixed(3)}, ${rimColor.g.toFixed(3)}, ${rimColor.b.toFixed(3)});
        diffuseColor.rgb = mix(diffuseColor.rgb, _velvetTint, _velvet * _thawed * 0.32);
        ` : ''}`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Frosted surfaces get sparkling crystalline facets; melting boundary glistens wet like dew!
        roughnessFactor = mix(roughnessFactor, ${isPaper ? '0.46' : isPlush ? '0.68' : '0.32'}, _frostAmt * 0.72);
        roughnessFactor = mix(roughnessFactor, 0.14, _meltBand * 0.75);
        ${isBerry ? 'roughnessFactor = mix(roughnessFactor, 0.12, _thawed);' : ''}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Crystalline sparkle glints on frost & growth front
        float _glint = smoothstep(0.90, 0.985, _frSpark) * (0.35 + 0.65 * _frFres2);
        totalEmissiveRadiance += vec3(0.45, 0.72, 1.05) * _glint * _frostAmt * 0.42;
        // Subtle crisp icy rim glow while growing
        float _gRim = (1.0 - _growFront) * smoothstep(0.0, 0.99, 1.0 - uFrostGrow * 0.0);
        totalEmissiveRadiance += vec3(0.55, 0.82, 1.15) * _gRim * 1.15;
        // Golden warm sun-meltfront halo as "Güneşim Ol" sweeps across the bouquet!
        float _sunSide = 0.5 + 0.5 * clamp(dot(_frNrm, normalize(uFrostSunDir)), -1.0, 1.0);
        totalEmissiveRadiance += vec3(1.55, 0.98, 0.42) * _meltBand * (0.52 + 0.62 * _sunSide) * 0.78;
        // Gentle cold Fresnel edge sheen when frozen
        totalEmissiveRadiance += vec3(0.20, 0.34, 0.58) * _frFres3 * _frostAmt * 0.36;
        ${isPlush ? 'totalEmissiveRadiance += vec3(0.18, 0.14, 0.11) * _frFres3 * _thawed * 0.24;' : ''}`
      );
  };
  material.needsUpdate = true;
  return material;
}
