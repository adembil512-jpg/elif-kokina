// post.js — Mobile & Desktop hardened 60-FPS HDR film post chain (GLSL3 / Apple Metal safe).
// Cool winter sapphire-silver grade when frozen -> warm sunlit ruby-emerald-gold grade when thawed!
// Deep true midnight blacks (no milky linear lift!). Zero WebGL feedback warnings.
import * as THREE from 'three';
import { FSPass, rt } from './core.js';

const PREFILTER_FRAG = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTh; // threshold, knee
void main() {
  vec3 c = clamp(texture(tSrc, vUv).rgb, vec3(0.0), vec3(14.0));
  float l = max(c.r, max(c.g, c.b));
  float rq = clamp(l - uTh.x + uTh.y, 0.0, 2.0 * uTh.y);
  rq = (rq * rq) / max(4.0 * uTh.y, 1e-4);
  float w = max(rq, l - uTh.x) / max(l, 1e-4);
  o = vec4(c * w, 1.0);
}`;

const DOWN_FRAG = /* glsl */`
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform float uKaris;
vec3 S(vec2 d) { return texture(tSrc, vUv + d * uTexel).rgb; }
float kw(vec3 c) { return 1.0 / (1.0 + dot(c, vec3(0.2126, 0.7152, 0.0722))); }
void main() {
  vec3 a = S(vec2(-2, 2)), b = S(vec2(0, 2)), c = S(vec2(2, 2));
  vec3 d = S(vec2(-2, 0)), e = S(vec2(0, 0)), f = S(vec2(2, 0));
  vec3 g = S(vec2(-2, -2)), h = S(vec2(0, -2)), i = S(vec2(2, -2));
  vec3 j = S(vec2(-1, 1)), k = S(vec2(1, 1)), l = S(vec2(-1, -1)), m = S(vec2(1, -1));
  if (uKaris > 0.5) {
    vec3 g0 = (a+b+d+e)*0.25, g1 = (b+c+e+f)*0.25, g2 = (d+e+g+h)*0.25, g3 = (e+f+h+i)*0.25, g4 = (j+k+l+m)*0.25;
    float w0 = kw(g0), w1 = kw(g1), w2 = kw(g2), w3 = kw(g3), w4 = kw(g4);
    float ws = 0.125 * (w0 + w1 + w2 + w3) + 0.5 * w4;
    o = vec4(((g0*w0 + g1*w1 + g2*w2 + g3*w3) * 0.125 + g4*w4*0.5) / max(ws, 1e-4), 1.0);
  } else {
    o = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0);
  }
}`;

const UP_FRAG = /* glsl */`
uniform sampler2D tSrc, tAdd;
uniform vec2 uTexel;
uniform float uW;
void main() {
  vec2 t = uTexel;
  vec3 s = texture(tSrc, vUv).rgb * 4.0;
  s += (texture(tSrc, vUv + vec2(t.x, 0.0)).rgb + texture(tSrc, vUv - vec2(t.x, 0.0)).rgb
      + texture(tSrc, vUv + vec2(0.0, t.y)).rgb + texture(tSrc, vUv - vec2(0.0, t.y)).rgb) * 2.0;
  s += texture(tSrc, vUv + t).rgb + texture(tSrc, vUv - t).rgb
     + texture(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture(tSrc, vUv + vec2(-t.x, t.y)).rgb;
  o = vec4(mix(texture(tAdd, vUv).rgb, s / 16.0, uW), 1.0);
}`;

const FILM_FRAG = /* glsl */`
uniform sampler2D tSharp, tBloom;
uniform vec2 uRes;
uniform float uTime, uExposure, uBloomAdd, uGrain, uVignette, uFade, uThaw, uDoom;

float h1(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float gn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
vec3 hable(vec3 x) {
  return ((x * (0.15 * x + 0.05) + 0.004) / (x * (0.15 * x + 0.50) + 0.06)) - 0.0667;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p) * 0.50;

  vec3 col = clamp(texture(tSharp, vUv).rgb, vec3(0.0), vec3(14.0));
  vec3 bloom = texture(tBloom, vUv).rgb;
  col += bloom * uBloomAdd;

  // Dynamic photochemical halation: icy cyan -> warm golden amber -> Latveria emerald!
  float bl = max(bloom.r, max(bloom.g, bloom.b));
  vec3 halTint = mix(vec3(0.45, 0.78, 1.05), vec3(1.05, 0.56, 0.22), uThaw);
  halTint = mix(halTint, vec3(0.20, 1.18, 0.44), uDoom);
  col += halTint * max(bl - 0.68, 0.0) * mix(0.062, 0.088, uDoom);

  // Exposure + graceful highlight shoulder + Hable filmic curve
  col *= uExposure;
  float l0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(col, vec3(l0), smoothstep(2.6, 9.5, l0) * 0.22);
  col = max(hable(col * 1.92) / hable(vec3(11.2)), 0.0);

  // Subtle cold-to-warm-to-Doom film grade (keeping deep crisp night blacks!)
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  vec3 coldShadow = vec3(0.88, 0.94, 1.08);
  vec3 coldHi     = vec3(0.95, 1.00, 1.06);
  vec3 warmShadow = vec3(0.93, 0.95, 1.03);
  vec3 warmHi     = vec3(1.06, 1.00, 0.93);
  vec3 doomShadow = vec3(0.82, 0.98, 0.87);
  vec3 doomHi     = vec3(0.90, 1.10, 0.94);
  vec3 grade = mix(mix(coldShadow, coldHi, smoothstep(0.08, 0.68, l)),
                   mix(warmShadow, warmHi, smoothstep(0.08, 0.68, l)), uThaw);
  grade = mix(grade, mix(doomShadow, doomHi, smoothstep(0.08, 0.68, l)), uDoom);
  col *= grade;

  // Crisp deep obsidian film black toe
  col = max(col - vec3(0.0024), 0.0) * (1.0 / (1.0 - 0.0024));
  col = mix(col, col * col * (3.0 - 2.0 * col), 0.34);
  {
    float ls = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = max(mix(vec3(ls), col, mix(1.08, 1.18, uThaw)), 0.0);
  }

  // Portrait vignette
  col *= 1.0 - uVignette * smoothstep(0.24, 1.38, r2);

  // Linear -> sRGB display transform (Metal-safe positive base!)
  col = mix(col * 12.92, 1.055 * pow(max(col, vec3(1e-5)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));

  // Fine 24fps film grain (minimal in deep blacks so sky stays velvety clean)
  float f24 = floor(uTime * 24.0);
  vec2 gp = gl_FragCoord.xy * (1080.0 / max(uRes.y, 1.0)) / 1.5
          + vec2(h1(vec2(f24, 2.3)), h1(vec2(f24, 7.9))) * 977.0;
  float ga = gn(gp) + gn(gp * 1.93 + 17.0) * 0.60;
  float gVal = (ga - 0.80) * 1.15;
  float lDisp = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  float resp = mix(0.18, 1.0, 4.0 * lDisp * (1.0 - lDisp));
  col += vec3(gVal) * uGrain * resp;

  // Micro-dither against gradient banding
  col += (h1(gl_FragCoord.xy + 13.7) - 0.5) * 0.0024;
  col *= uFade;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export class KokinaPost {
  constructor(renderer, scene, camera, opts = {}) {
    this.r = renderer;
    this.scene = scene;
    this.camera = camera;
    this.samples = opts.samples ?? 4;

    this.prefilter = new FSPass(PREFILTER_FRAG, {
      tSrc: { value: null },
      uTh: { value: new THREE.Vector2(1.08, 0.38) },
    });
    this.down = new FSPass(DOWN_FRAG, {
      tSrc: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uKaris: { value: 0 },
    });
    this.up = new FSPass(UP_FRAG, {
      tSrc: { value: null },
      tAdd: { value: null },
      uTexel: { value: new THREE.Vector2() },
      uW: { value: 0.56 },
    });
    this.film = new FSPass(FILM_FRAG, {
      tSharp: { value: null },
      tBloom: { value: null },
      uRes: { value: new THREE.Vector2() },
      uTime: { value: 0 },
      uExposure: { value: 1.02 },
      uBloomAdd: { value: 0.44 },
      uGrain: { value: 0.015 },
      uVignette: { value: 0.28 },
      uFade: { value: 1.0 },
      uThaw: { value: 0.0 },
      uDoom: { value: 0.0 },
    });

    this.w = 1;
    this.h = 1;
    this.pr = 1;
    this.nobloom = false;
    this.targets = null;
    this.setSize(innerWidth, innerHeight);
  }

  setPixelRatio(pr) {
    this.pr = pr;
  }

  setSize(cssW, cssH) {
    const w = Math.max(2, Math.round(cssW * this.pr));
    const h = Math.max(2, Math.round(cssH * this.pr));
    if (this.targets && w === this.w && h === this.h) return;
    this.w = w;
    this.h = h;
    if (this.targets) this._disposeTargets();

    const msaa = rt(w, h, { samples: this.samples, depthBuffer: true });
    const hw = Math.max(2, w >> 1);
    const hh = Math.max(2, h >> 1);
    const bloomMips = [];
    let bw = hw, bh = hh;
    for (let i = 0; i < 5; i++) {
      bloomMips.push(rt(bw, bh));
      bw = Math.max(2, bw >> 1);
      bh = Math.max(2, bh >> 1);
    }
    const bloomUp = bloomMips.map((m) => rt(m.width, m.height));

    this.targets = { msaa, bloomMips, bloomUp };
    this.film.u.uRes.value.set(w, h);
  }

  _disposeTargets() {
    const t = this.targets;
    t.msaa.dispose();
    t.bloomMips.forEach((m) => m.dispose());
    t.bloomUp.forEach((m) => m.dispose());
  }

  setParams({ T = 0, thaw = 0, doom = 0, fade = 1.0, exposure = 1.02, bloomAdd = 0.44 } = {}) {
    this.film.u.uTime.value = T;
    this.film.u.uThaw.value = thaw;
    this.film.u.uDoom.value = doom;
    this.film.u.uFade.value = fade;
    this.film.u.uExposure.value = exposure;
    this.film.u.uBloomAdd.value = this.nobloom ? 0.0 : bloomAdd;
  }

  render() {
    const r = this.r;
    const t = this.targets;

    r.setRenderTarget(t.msaa);
    r.clear();
    r.render(this.scene, this.camera);

    if (!this.nobloom) {
      this.prefilter.u.tSrc.value = t.msaa.texture;
      this.prefilter.render(r, t.bloomMips[0]);

      for (let i = 1; i < t.bloomMips.length; i++) {
        const src = t.bloomMips[i - 1];
        this.down.u.tSrc.value = src.texture;
        this.down.u.uTexel.value.set(1 / src.width, 1 / src.height);
        this.down.u.uKaris.value = i === 1 ? 1.0 : 0.0;
        this.down.render(r, t.bloomMips[i]);
      }

      const last = t.bloomMips.length - 1;
      let prevTex = t.bloomMips[last].texture;
      for (let i = last - 1; i >= 0; i--) {
        const srcW = t.bloomMips[i + 1].width;
        const srcH = t.bloomMips[i + 1].height;
        this.up.u.tSrc.value = prevTex;
        this.up.u.tAdd.value = t.bloomMips[i].texture;
        this.up.u.uTexel.value.set(1 / srcW, 1 / srcH);
        this.up.u.uW.value = 0.56;
        this.up.render(r, t.bloomUp[i]);
        prevTex = t.bloomUp[i].texture;
      }
      this.film.u.tBloom.value = t.bloomUp[0].texture;
    } else {
      this.film.u.tBloom.value = t.bloomMips[0].texture;
    }

    this.film.u.tSharp.value = t.msaa.texture;
    this.film.render(r, null);

    // Clear texture bindings to avoid any WebGL feedback loop warnings
    this.up.u.tSrc.value = null;
    this.up.u.tAdd.value = null;
    this.prefilter.u.tSrc.value = null;
    this.down.u.tSrc.value = null;
    this.film.u.tSharp.value = null;
    this.film.u.tBloom.value = null;
  }
}
