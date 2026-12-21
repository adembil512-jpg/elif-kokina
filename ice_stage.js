// ice_stage.js — v3 Winter Stage:
//   - 16 faceted hexagonal ice crystals that ERUPT with easeOutBack & 100% COMPLETELY MELT AWAY (visible = false!) on "Güneşim Ol"
//   - Soft radial snow floor (ALWAYS remains snowy, with gentle warm LED reflection glow!)
//   - 175 falling 6-branched crystalline snowflakes
//   - 5 soft volumetric golden sun rays emerging on thaw
//   - 70 rising warm melting-steam / water-sparkle mist motes during active thaw wave
//   - 110 rising golden warmth motes + deep obsidian 3D starfield sky
import * as THREE from 'three';
import { mulberry, lerp, clamp, smooth, easeOutBack, U } from './core.js';

function createHexCrystalGeo(radius = 0.08, height = 0.52) {
  const segs = 6;
  const tipH = height * 0.24;
  const bodyH = height - tipH;
  const pos = [];
  const uv = [];
  const idx = [];

  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x0 = Math.cos(a) * radius;
    const z0 = Math.sin(a) * radius;
    const x1 = Math.cos(a) * radius * 0.72;
    const z1 = Math.sin(a) * radius * 0.72;
    pos.push(x0, -0.02, z0);
    uv.push(i / segs, 0);
    pos.push(x1, bodyH, z1);
    uv.push(i / segs, 0.78);
  }
  const apexIdx = pos.length / 3;
  pos.push(0, height, 0);
  uv.push(0.5, 1.0);

  for (let i = 0; i < segs; i++) {
    const b0 = i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    idx.push(b0, t0, b1, b1, t0, t1);
    idx.push(t0, apexIdx, t1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** 1. Dramatic Fan Crown of 16 Faceted Ice Crystals — 100% melts & disappears completely on thaw! */
function buildIceCrystals() {
  const group = new THREE.Group();
  group.name = 'IceCrystals';

  const makeIceMat = () => new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: U.uTime,
      uLocalMelt: { value: 0.0 },
      uSunDir: U.uSunDir,
      uMoonDir: U.uMoonDir,
    },
    vertexShader: /* glsl */`
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uLocalMelt;
      uniform vec3 uSunDir, uMoonDir;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;

      void main() {
        // Progressive organic top-down melt dissolve -> 0 ice remains at uLocalMelt = 1.0!
        float n = 0.5 + 0.5 * sin(vWPos.x * 26.0 + vWPos.z * 21.0 + vUv.y * 9.0);
        float meltCut = 1.06 - uLocalMelt * 1.24 + (n - 0.5) * 0.14;
        if (vUv.y > meltCut) discard;

        // Bright golden-water meniscus rim along the actively melting top edge
        float melting = smoothstep(0.02, 0.14, uLocalMelt) * (1.0 - smoothstep(0.88, 0.99, uLocalMelt));
        float meltRim = smoothstep(meltCut - 0.13, meltCut, vUv.y) * melting;

        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        if (!gl_FrontFacing) N = -N;
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0), 2.4);
        float edgeSharp = pow(max(1.0 - ndv, 0.0), 5.0);

        float vein = smoothstep(0.68, 0.96, sin(vWPos.y * 28.0 + vWPos.x * 16.0) * 0.5 + 0.5);
        float tip = smoothstep(0.62, 1.0, vUv.y);
        float baseGlow = 1.0 - smoothstep(0.0, 0.32, vUv.y);

        vec3 Hcold = normalize(normalize(uMoonDir) + V);
        vec3 Hwarm = normalize(normalize(uSunDir) + V);
        float specCold = pow(max(dot(N, Hcold), 0.0), 42.0);
        float specWarm = pow(max(dot(N, Hwarm), 0.0), 52.0);

        vec3 coreCol = mix(vec3(0.22, 0.42, 0.68), vec3(0.45, 0.62, 0.78), uLocalMelt * 0.6);
        vec3 rimCol  = mix(vec3(0.84, 0.96, 1.18), vec3(1.22, 0.96, 0.62), uLocalMelt * 0.75);
        vec3 col = mix(coreCol, rimCol, clamp(fres * 0.85 + tip * 0.35 + baseGlow * 0.25, 0.0, 1.0));
        col += vec3(0.35, 0.55, 0.85) * vein * 0.28 * (1.0 - uLocalMelt * 0.5);
        col += vec3(0.92, 1.05, 1.35) * (edgeSharp * 0.65 + specCold * 0.88);
        col += vec3(1.55, 1.08, 0.52) * (specWarm * (0.20 + uLocalMelt * 1.1) + meltRim * 1.15);

        float fadeOut = 1.0 - smoothstep(0.76, 0.99, uLocalMelt);
        float alpha = clamp((0.32 + fres * 0.58 + edgeSharp * 0.24 + tip * 0.16 + meltRim * 0.35) * fadeOut, 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }`,
  });

  const crystalSpecs = [
    { a: 1.05, r: 0.25, rad: 0.072, h: 0.72, tilt: 0.52, m0: 0.16, m1: 0.86 },
    { a: 1.24, r: 0.28, rad: 0.062, h: 0.56, tilt: 0.70, m0: 0.10, m1: 0.78 },
    { a: 1.48, r: 0.22, rad: 0.056, h: 0.48, tilt: 0.86, m0: 0.05, m1: 0.70 },
    { a: 0.82, r: 0.20, rad: 0.054, h: 0.44, tilt: 0.46, m0: 0.20, m1: 0.88 },
    { a: 0.62, r: 0.19, rad: 0.042, h: 0.30, tilt: 0.68, m0: 0.08, m1: 0.66 },

    { a: -1.08, r: 0.24, rad: 0.074, h: 0.70, tilt: 0.50, m0: 0.18, m1: 0.88 },
    { a: -1.32, r: 0.27, rad: 0.060, h: 0.54, tilt: 0.72, m0: 0.12, m1: 0.80 },
    { a: -1.56, r: 0.21, rad: 0.052, h: 0.44, tilt: 0.88, m0: 0.06, m1: 0.72 },
    { a: -0.84, r: 0.19, rad: 0.052, h: 0.40, tilt: 0.48, m0: 0.22, m1: 0.90 },
    { a: -0.58, r: 0.18, rad: 0.040, h: 0.28, tilt: 0.64, m0: 0.09, m1: 0.68 },

    { a: 2.15, r: 0.24, rad: 0.066, h: 0.60, tilt: 0.44, m0: 0.24, m1: 0.92 },
    { a: 2.65, r: 0.23, rad: 0.070, h: 0.66, tilt: 0.36, m0: 0.26, m1: 0.94 },
    { a: 3.12, r: 0.22, rad: 0.062, h: 0.58, tilt: 0.34, m0: 0.22, m1: 0.90 },
    { a: -2.62, r: 0.24, rad: 0.068, h: 0.64, tilt: 0.38, m0: 0.28, m1: 0.94 },
    { a: -2.12, r: 0.23, rad: 0.058, h: 0.54, tilt: 0.46, m0: 0.19, m1: 0.87 },
    { a: 0.36, r: 0.22, rad: 0.032, h: 0.21, tilt: 0.76, m0: 0.04, m1: 0.62 },
  ];

  const shards = crystalSpecs.map((sp, i) => {
    const mat = makeIceMat();
    const mesh = new THREE.Mesh(createHexCrystalGeo(sp.rad, sp.h), mat);
    mesh.position.set(Math.sin(sp.a) * sp.r, 0, Math.cos(sp.a) * sp.r);
    const dir = new THREE.Vector3(Math.sin(sp.a), 0, Math.cos(sp.a)).normalize();
    const axis = new THREE.Vector3(-dir.z, 0, dir.x);
    mesh.quaternion.setFromAxisAngle(axis, -sp.tilt);
    mesh.rotateY(i * 0.7);
    mesh.userData = { m0: sp.m0, m1: sp.m1, delay: (i % 5) * 0.085, mat };
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  });

  function update(crystalGrowT, thawT) {
    let visibleCount = 0;
    shards.forEach((s) => {
      const gRaw = clamp((crystalGrowT - s.userData.delay) / 0.56, 0, 1);
      const g = gRaw <= 0 ? 0 : easeOutBack(gRaw);
      const localMelt = smooth(s.userData.m0, s.userData.m1, thawT);
      s.userData.mat.uniforms.uLocalMelt.value = localMelt;

      // Disappear completely once melted — ZERO ice left when "Güneşim Ol" completes!
      const isVis = gRaw > 0.01 && localMelt < 0.985;
      s.visible = isVis;
      if (isVis) visibleCount++;

      const shrinkY = lerp(1.0, 0.28, localMelt);
      const widenXZ = lerp(1.0, 1.12, localMelt * (1.0 - localMelt) * 2.0) * lerp(1.0, 0.45, smooth(0.65, 0.99, localMelt));
      s.scale.set(
        Math.max(0.01, lerp(0.55, 1.0, clamp(g, 0, 1.15)) * widenXZ),
        Math.max(0.01, g * shrinkY),
        Math.max(0.01, lerp(0.55, 1.0, clamp(g, 0, 1.15)) * widenXZ)
      );
    });
    return visibleCount;
  }

  return { group, update };
}

/** 2. Radial Soft Snow Ground (always remains soft snow even after ice crystals melt away!) */
function buildSnowFloor(textures) {
  const geo = new THREE.CircleGeometry(4.6, 80);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uLedGlow: U.uLedGlow,
      uDoom: U.uDoom,
      uBump: { value: textures.snowBump },
    },
    vertexShader: /* glsl */`
      varying vec3 vWPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThaw, uLedGlow, uDoom;
      uniform sampler2D uBump;
      varying vec3 vWPos;

      float sh(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }
      vec2 sh2(vec2 p) {
        return vec2(sh(p), sh(p + vec2(37.2, 17.5)));
      }
      float roundGlint(vec2 uv, float scale, float density, float tShift) {
        vec2 g = uv * scale;
        vec2 id = floor(g);
        vec2 f = fract(g) - 0.5;
        float r = sh(id + tShift);
        if (r < density) return 0.0;
        vec2 off = (sh2(id + 4.7) - 0.5) * 0.65;
        float d = length(f - off);
        float twinkle = 0.35 + 0.65 * pow(max(0.5 + 0.5 * sin(r * 83.0 + uTime * 1.4), 0.0), 3.0);
        return exp(-d * d * 42.0) * twinkle;
      }
      void main() {
        float dist = length(vWPos.xz);
        float pool = 1.0 - smoothstep(0.55, 2.35, dist);
        float tightPool = 1.0 - smoothstep(0.10, 1.32, dist);
        float b1 = texture2D(uBump, vWPos.xz * 0.58).r;
        float b2 = texture2D(uBump, vWPos.xz * 1.75 + vec2(0.3, 0.7)).r;
        float drift = 0.76 + 0.26 * b1 + 0.14 * (b2 - 0.5);

        float ao = mix(0.34, 1.0, smoothstep(0.08, 0.56, dist));

        vec3 V = normalize(cameraPosition - vWPos);
        float glint1 = roundGlint(vWPos.xz, 18.0, 0.80, V.x * 0.05);
        float glint2 = roundGlint(vWPos.xz + vec2(0.37, 0.71), 29.0, 0.84, V.z * 0.05);
        float glint = (glint1 + glint2 * 0.75);

        // Always clearly reads as pristine soft snow — cooler moonlight when frozen, sunlit warm snow + LED bounce when thawed!
        vec3 coldSnow = mix(vec3(0.04, 0.07, 0.15), vec3(0.44, 0.55, 0.74), tightPool * 0.88);
        vec3 warmSnow = mix(vec3(0.05, 0.05, 0.09), vec3(0.54, 0.49, 0.44), tightPool * 0.86);
        vec3 snowCol = mix(coldSnow, warmSnow, uThaw) * drift * ao;
        // Soft warm golden reflection cast onto snow when the bouquet fairy LEDs glow!
        snowCol += vec3(0.28, 0.18, 0.06) * tightPool * uLedGlow * drift * (1.0 - smoothstep(0.0, 0.18, uDoom));
        snowCol += mix(vec3(0.85, 0.98, 1.35), vec3(1.25, 1.08, 0.82), uThaw) * glint * tightPool * 0.92 * (1.0 - smoothstep(0.05, 0.45, uDoom));

        // Doctor Doom organic scorch mark & eerie emerald ground mist bounce
        if (uDoom > 0.005) {
          float scorchR = mix(0.20, 0.92, smoothstep(0.20, 0.90, uDoom));
          float warp = (b1 - 0.5) * 0.34 + (b2 - 0.5) * 0.16;
          float dWarp = dist + warp;
          float scorch = (1.0 - smoothstep(scorchR * 0.32, scorchR, dWarp)) * smoothstep(0.16, 0.44, uDoom);
          float mistGlow = (1.0 - smoothstep(0.22, 1.95, dist)) * smoothstep(0.02, 0.30, uDoom);
          snowCol = mix(snowCol, snowCol * vec3(0.32, 0.68, 0.40), smoothstep(0.0, 0.30, uDoom) * 0.72);
          snowCol = mix(snowCol, vec3(0.014, 0.018, 0.015), scorch * 0.94);
          // Soft organic irregular emerald ember haze at edge (no uniform painted ring!)
          float emberHaze = smoothstep(scorchR * 0.45, scorchR * 0.78, dWarp) * (1.0 - smoothstep(scorchR * 0.80, scorchR * 1.18, dWarp)) * smoothstep(0.28, 0.72, b2);
          float dPulse = 0.78 + 0.22 * sin(uTime * 2.8 + b1 * 7.0);
          snowCol += vec3(0.035, 0.185, 0.075) * mistGlow * drift * 0.95;
          snowCol += vec3(0.10, 0.58, 0.20) * emberHaze * smoothstep(0.28, 0.64, uDoom) * dPulse * 0.32;
        }

        gl_FragColor = vec4(snowCol, pool);
      }`,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.0;
  mesh.renderOrder = 0;
  return mesh;
}

/** 3. Six-Branched Crystalline Snowflakes (175 falling crystals) */
function buildSnowflakes() {
  const rand = mulberry(7717);
  const count = 175;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.65 + Math.pow(rand(), 0.72) * 2.45;
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = rand() * 3.4 - 0.1;
    pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i * 3] = 0.12 + rand() * 0.18;
    seed[i * 3 + 1] = rand() * Math.PI * 2;
    seed[i * 3 + 2] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uDoom: U.uDoom,
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uThaw, uDoom, uPr;
      varying float vTurn, vAlpha, vNear;
      void main() {
        vec3 p = position;
        float hSpan = 3.0;
        p.y = mod(p.y - uTime * aSeed.x + 30.0, hSpan) - 0.1;
        p.x += sin(uTime * 0.52 + aSeed.y) * 0.12;
        p.z += cos(uTime * 0.44 + aSeed.y * 1.3) * 0.10;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vTurn = uTime * (0.45 + aSeed.z * 0.75) + aSeed.y;
        vNear = aSeed.z;
        float edgeFade = smoothstep(-0.05, 0.35, p.y) * (1.0 - smoothstep(2.45, 2.95, p.y));
        vAlpha = edgeFade * mix(0.95, 0.36, uThaw) * (1.0 - smoothstep(0.05, 0.45, uDoom)) * (0.38 + 0.62 * vNear);
        float sz = mix(14.0, 44.0, vNear * vNear) * uPr;
        gl_PointSize = clamp(sz / max(-mv.z, 0.7), 3.5, 52.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vTurn, vAlpha, vNear;
      void main() {
        vec2 d = (gl_PointCoord - 0.5) * 2.0;
        float far = length(d);
        if (far > 1.0) discard;
        float ang = atan(d.y, d.x) + vTurn;
        float sector = 1.04719755;
        float part = abs(fract(ang / sector) - 0.5) * sector;
        float along = far * cos(part);
        float across = far * sin(part);
        float thin = mix(0.11, 0.055, vNear);
        float arm = exp(-(across / thin) * (across / thin)) * (1.0 - smoothstep(0.84, 0.99, along));
        float twig = abs(across - 0.68 * (along - 0.42)) * 0.85;
        float branch = exp(-(twig / (thin * 0.95)) * (twig / (thin * 0.95)))
                     * step(0.32, along) * (1.0 - smoothstep(0.75, 0.92, along)) * (1.0 - smoothstep(0.28, 0.45, across));
        float core = exp(-far * far * 14.0) * 0.75;
        float shape = clamp(arm + branch * 0.85 * step(0.38, vNear) + core, 0.0, 1.0);
        gl_FragColor = vec4(vec3(0.82, 0.92, 1.12) * shape * vAlpha, shape * vAlpha);
      }`,
  });

  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 3;
  return { points: pts, mat };
}

/** 4. Rising Melting Steam / Sparkle Mist during active thaw wave (0.04 < thaw < 0.96) */
function buildMeltMist() {
  const rand = mulberry(5821);
  const count = 72;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.16 + rand() * 0.42;
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = rand() * 1.15;
    pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i * 3] = 0.32 + rand() * 0.36;
    seed[i * 3 + 1] = rand() * Math.PI * 2;
    seed[i * 3 + 2] = 0.4 + rand() * 0.6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uThaw, uPr;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * aSeed.x, 1.85);
        p.x += sin(uTime * 0.8 + aSeed.y) * 0.14;
        p.z += cos(uTime * 0.7 + aSeed.y * 1.4) * 0.14;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // Visible during active melting wave, fades cleanly once thaw completes!
        float activeMelt = smoothstep(0.03, 0.22, uThaw) * (1.0 - smoothstep(0.76, 0.98, uThaw));
        float life = smoothstep(0.0, 0.35, p.y) * (1.0 - smoothstep(1.25, 1.85, p.y));
        vAlpha = activeMelt * life * 0.34 * aSeed.z;
        gl_PointSize = clamp(mix(48.0, 96.0, aSeed.z) * uPr / max(-mv.z, 0.7), 6.0, 92.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.005) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float puff = exp(-d * d * 3.4);
        vec3 col = vec3(1.05, 0.92, 0.76);
        gl_FragColor = vec4(col * puff * vAlpha, puff * vAlpha);
      }`,
  });

  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 3;
  return { points: pts, mat };
}

/** 5. Soft Volumetric Golden Sun Rays descending gently from upper-right when "Güneşim Ol" awakens */
function buildSunRays() {
  const grp = new THREE.Group();
  grp.name = 'SunRays';

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uDoom: U.uDoom,
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThaw, uDoom;
      varying vec2 vUv;
      void main() {
        // Ultra-soft Gaussian beam (ZERO hard quad edges!)
        float across = abs(vUv.x - 0.5) * 2.0;
        float widthFade = exp(-across * across * 6.5);
        float lenFade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        float shimmer = 0.85 + 0.15 * sin(uTime * 0.9 + vUv.x * 6.0);
        // Stronger during thaw wave, settles into warm delicate sunlit shaft, fades out completely in Doom!
        float intensity = mix(0.0, 0.16, smoothstep(0.05, 0.55, uThaw)) * mix(1.0, 0.52, smoothstep(0.75, 1.0, uThaw)) * (1.0 - smoothstep(0.0, 0.22, uDoom));
        float a = widthFade * lenFade * shimmer * intensity;
        gl_FragColor = vec4(vec3(1.18, 0.84, 0.42) * a, a);
      }`,
  });

  const configs = [
    { x: 0.45, y: 1.48, z: -0.55, w: 0.72, h: 3.2, rz: 0.42, ry: 0.18 },
    { x: 0.18, y: 1.56, z: -0.70, w: 0.54, h: 3.4, rz: 0.38, ry: -0.22 },
    { x: 0.68, y: 1.38, z: -0.35, w: 0.58, h: 3.0, rz: 0.46, ry: 0.65 },
  ];
  configs.forEach((c) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.h), mat);
    m.position.set(c.x, c.y, c.z);
    m.rotation.set(0, c.ry, c.rz);
    m.renderOrder = 1;
    grp.add(m);
  });

  return grp;
}

/** 6. Rising Golden Sun-Warmth Motes */
function buildWarmMotes() {
  const rand = mulberry(3319);
  const count = 110;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.25 + Math.pow(rand(), 0.7) * 1.45;
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = 0.2 + rand() * 1.9;
    pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i * 3] = 0.14 + rand() * 0.24;
    seed[i * 3 + 1] = rand() * Math.PI * 2;
    seed[i * 3 + 2] = 0.45 + rand() * 0.55;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uDoom: U.uDoom,
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uThaw, uDoom, uPr;
      varying float vBright;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * aSeed.x, 2.35) + 0.15;
        float sway = uTime * 0.7 + aSeed.y;
        p.x += sin(sway) * 0.10;
        p.z += cos(sway * 0.85) * 0.10;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float life = smoothstep(0.15, 0.55, p.y) * (1.0 - smoothstep(1.95, 2.50, p.y));
        float twinkle = 0.55 + 0.45 * sin(uTime * 2.8 + aSeed.y * 4.0);
        vBright = life * twinkle * uThaw * (1.0 - smoothstep(0.0, 0.24, uDoom)) * aSeed.z;
        gl_PointSize = clamp((16.0 + 16.0 * aSeed.z) * uPr / max(-mv.z, 0.6), 2.0, 32.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vBright;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 10.0);
        float halo = exp(-d * d * 2.6) * 0.42;
        vec3 col = mix(vec3(1.15, 0.72, 0.28), vec3(2.45, 1.95, 1.08), core);
        float a = (core + halo) * vBright;
        gl_FragColor = vec4(col * a, a);
      }`,
  });

  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 5;
  return { points: pts, mat };
}

/** 7. Deep Obsidian Night Sky Dome with isotropic 3D starfield & golden sun aura */
function buildSkyBackdrop() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uDoom: U.uDoom,
      uSunDir: U.uSunDir,
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThaw, uDoom;
      uniform vec3 uSunDir;
      varying vec3 vDir;
      float kh3(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 coldTop = vec3(0.001, 0.002, 0.007);
        vec3 coldBot = vec3(0.002, 0.004, 0.011);
        vec3 warmTop = vec3(0.001, 0.002, 0.006);
        vec3 warmBot = vec3(0.005, 0.003, 0.005);
        vec3 col = mix(mix(coldBot, coldTop, h), mix(warmBot, warmTop, h), uThaw);

        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sDot, 8.0) * 0.11 + pow(sDot, 42.0) * 0.28;
        col += vec3(1.02, 0.68, 0.30) * halo * uThaw * (1.0 - smoothstep(0.0, 0.30, uDoom));

        // Subtle Latveria emerald horizon glow in Doctor Doom mode (zenith stays obsidian black!)
        if (uDoom > 0.005) {
          float doomBand = 1.0 - smoothstep(0.30, 0.64, h);
          vec3 doomBot = vec3(0.002, 0.024, 0.009);
          vec3 doomTop = vec3(0.001, 0.002, 0.002);
          col = mix(col, mix(doomBot, doomTop, h), smoothstep(0.0, 0.32, uDoom));
          col += vec3(0.005, 0.036, 0.012) * doomBand * smoothstep(0.08, 0.45, uDoom);
        }

        vec3 sc = d * 115.0;
        vec3 id = floor(sc);
        vec3 gv = fract(sc) - 0.5;
        float rnd = kh3(id);
        if (rnd > 0.945 && d.y > -0.15) {
          float sz = length(gv - (vec3(kh3(id + 1.3), kh3(id + 2.7), kh3(id + 4.1)) - 0.5) * 0.6);
          float tw = 0.62 + 0.38 * sin(uTime * 1.4 + rnd * 91.0);
          float star = exp(-sz * sz * 150.0) * tw * smoothstep(-0.15, 0.25, d.y);
          vec3 sCol = mix(vec3(0.75, 0.88, 1.08), vec3(1.08, 0.94, 0.72), fract(rnd * 17.3));
          col += sCol * star * 0.92 * (1.0 - smoothstep(0.05, 0.50, uDoom) * 0.82);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 20), mat);
  mesh.renderOrder = -2;
  return mesh;
}

/** 8. Doctor Doom Thick Rolling Latveria Emerald Mist (150 huge soft volumetric FBM fog clouds!) */
function buildDoomMist() {
  const rand = mulberry(6613);
  const count = 86;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const lowLayer = i < 54;
    const a = rand() * Math.PI * 2;
    const r = lowLayer ? (0.14 + Math.pow(rand(), 0.72) * 1.55) : (0.16 + rand() * 0.95);
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = lowLayer ? (0.04 + rand() * 0.48) : (0.32 + rand() * 1.25);
    pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i * 4] = a;                       // orbit angle
    seed[i * 4 + 1] = r;                   // base radius
    seed[i * 4 + 2] = 0.35 + rand() * 0.65;// puff size / density
    seed[i * 4 + 3] = lowLayer ? 1.0 : 0.0;// ground vs rising swirl
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: U.uTime,
      uDoom: U.uDoom,
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime, uDoom, uPr;
      varying float vAlpha, vRot, vLow, vSeed;
      void main() {
        float ang = aSeed.x + uTime * mix(0.24, 0.14, aSeed.w) * (aSeed.z > 0.66 ? 1.0 : -0.75);
        float spread = mix(0.32, 1.18, smoothstep(0.0, 0.28, uDoom));
        float r = aSeed.y * spread + sin(uTime * 0.75 + aSeed.x * 3.0) * 0.12;
        vec3 p = position;
        p.x = sin(ang) * r;
        p.z = cos(ang) * r;
        if (aSeed.w > 0.5) {
          p.y = position.y + sin(uTime * 0.65 + aSeed.x * 2.1) * 0.08;
        } else {
          p.y = mod(position.y + uTime * (0.18 + aSeed.z * 0.14), 1.85) + 0.10;
        }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float riseIn = smoothstep(0.0, 0.20, uDoom);
        float settle = mix(1.0, aSeed.w > 0.5 ? 0.90 : 0.48, smoothstep(0.84, 1.0, uDoom));
        float yEnv = aSeed.w > 0.5 ? 1.0 : (smoothstep(0.08, 0.40, p.y) * (1.0 - smoothstep(1.30, 1.92, p.y)));
        vAlpha = riseIn * settle * yEnv * (aSeed.w > 0.5 ? 0.56 : 0.36) * (0.68 + 0.32 * aSeed.z);
        vRot = aSeed.x * 2.3 + uTime * (aSeed.z > 0.5 ? 0.24 : -0.22);
        vLow = aSeed.w;
        vSeed = aSeed.z;
        // Cinema-scale billowing fog sprites (no small floating green freckles!)
        float baseSz = aSeed.w > 0.5 ? mix(460.0, 760.0, aSeed.z) : mix(340.0, 600.0, aSeed.z);
        gl_PointSize = vAlpha < 0.004 ? 0.0 : clamp(baseSz * uPr / max(-mv.z, 0.85), 36.0, 300.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vAlpha, vRot, vLow, vSeed;
      float dmH(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float dmN(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(dmH(i), dmH(i + vec2(1.0, 0.0)), f.x),
                   mix(dmH(i + vec2(0.0, 1.0)), dmH(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        if (vAlpha < 0.004) discard;
        vec2 d = gl_PointCoord - 0.5;
        float far = length(d) * 2.0;
        if (far > 1.0) discard;
        float c = cos(vRot), s = sin(vRot);
        vec2 rd = vec2(d.x * c - d.y * s, d.x * s + d.y * c) * 2.05 + vec2(vSeed * 9.1, vLow * 4.7);
        float n = 0.58 * dmN(rd) + 0.28 * dmN(rd * 2.05 + vec2(5.2, 1.3)) + 0.14 * dmN(rd * 3.9);
        float edge = exp(-far * far * 2.4) * (1.0 - smoothstep(0.62, 1.0, far));
        float puff = edge * smoothstep(0.14, 0.82, n);
        vec3 deepJade = vec3(0.015, 0.105, 0.045);
        vec3 brightDoom = vec3(0.075, 0.440, 0.155);
        vec3 col = mix(deepJade, brightDoom, smoothstep(0.42, 0.88, n) * (0.58 + 0.42 * (1.0 - vLow)));
        float a = clamp(puff * vAlpha, 0.0, 0.62);
        gl_FragColor = vec4(col, a);
      }`,
  });

  const pts = new THREE.Points(geo, mat);
  pts.renderOrder = 3;
  return { points: pts, mat };
}

/** 9. Doctor Doom Billowing Turbulent Emerald Fire Wall (145 wide overlapping FBM-eroded flame plumes!) */
function buildDoomFlames() {
  const rand = mulberry(4111);
  const count = 56;
  const seed = new Float32Array(count * 4);
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seed[i * 4] = rand() * Math.PI * 2;       // azimuth around bouquet
    seed[i * 4 + 1] = 0.18 + rand() * 0.82;   // radial fraction inside profile
    seed[i * 4 + 2] = rand();                 // life offset
    seed[i * 4 + 3] = i < 20 ? 1.0 : 0.0;     // 20 lingering ash ghost flames at doom=1
    pos[i * 3] = 0; pos[i * 3 + 1] = 0; pos[i * 3 + 2] = 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: U.uTime,
      uDoom: U.uDoom,
      uBurnY: U.uBurnY,
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec4 aSeed;
      uniform float uTime, uDoom, uBurnY, uPr;
      varying float vLife, vAlpha, vIsAsh, vSeed;
      void main() {
        float isAsh = aSeed.w;
        float speed = isAsh > 0.5 ? 0.58 : (1.05 + aSeed.y * 0.55);
        float life = fract(aSeed.z + uTime * speed);
        float ang = aSeed.x + sin(uTime * 1.4 + aSeed.z * 9.0) * 0.14;

        // Hug the bouquet's actual silhouette radius tightly at uBurnY!
        float by = clamp(uBurnY, 0.0, 1.44);
        float relY = clamp((by - 1.04) / 0.42, -1.0, 1.0);
        float domeR = sqrt(max(0.06, 1.0 - relY * relY * 0.80)) * 0.36;
        float coneR = mix(0.085, 0.34, smoothstep(0.32, 0.88, by));
        float profR = by > 0.80 ? max(domeR, coneR) : coneR;
        if (by < 0.32) profR = mix(0.09, 0.22, by / 0.32);

        float mainR = profR * mix(0.22, 0.98, aSeed.y) * (1.0 - life * 0.25);
        float ashR = 0.05 + aSeed.y * 0.30;
        float r = isAsh > 0.5 ? mix(mainR, ashR, smoothstep(0.78, 0.94, uDoom)) : mainR;
        float baseY = isAsh > 0.5
          ? mix(by - 0.06, 0.04 + (1.0 - aSeed.y) * 0.10, smoothstep(0.78, 0.94, uDoom))
          : (by - 0.08);

        vec3 p = vec3(
          sin(ang) * r + sin(life * 4.5 + aSeed.x * 4.0) * 0.03,
          baseY + life * (isAsh > 0.5 ? 0.20 : (0.28 + 0.16 * aSeed.y)),
          cos(ang) * r + cos(life * 4.2 + aSeed.x * 3.5) * 0.03
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);

        float activeEnv = smoothstep(0.10, 0.20, uDoom) * (1.0 - smoothstep(0.84, 0.95, uDoom));
        float ashEnv = smoothstep(0.80, 0.95, uDoom);
        float env = isAsh > 0.5 ? max(activeEnv, ashEnv * 0.95) : activeEnv;
        float lifeFade = smoothstep(0.0, 0.18, life) * (1.0 - smoothstep(0.50, 1.0, life));
        vLife = life;
        vAlpha = env * lifeFade * (isAsh > 0.5 ? 0.82 : 0.68);
        vIsAsh = isAsh;
        vSeed = aSeed.z;
        // Large overlapping billows merge into a roaring wall of emerald fire!
        float sz = (isAsh > 0.5 ? mix(110.0, 195.0, aSeed.y) : mix(190.0, 320.0, aSeed.y)) * (1.0 - life * 0.22) * uPr;
        gl_PointSize = vAlpha < 0.008 ? 0.0 : clamp(sz / max(-mv.z, 0.70), 16.0, 165.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime;
      varying float vLife, vAlpha, vIsAsh, vSeed;
      float flH(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float flN(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(flH(i), flH(i + vec2(1.0, 0.0)), f.x),
                   mix(flH(i + vec2(0.0, 1.0)), flH(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        if (vAlpha < 0.008) discard;
        vec2 uv = gl_PointCoord;
        float y = 1.0 - uv.y; // 0 = bottom base, 1 = rising tip
        vec2 np = vec2(uv.x * 3.8 + vSeed * 7.3, y * 3.2 - uTime * 3.2);
        float turb = 0.60 * flN(np) + 0.40 * flN(np * 2.1 + vec2(3.1, 1.7));
        // Wide billowing base tapering organically upward with turbulent noise licks
        float x = (uv.x - 0.5) * 2.0 + (turb - 0.5) * (0.45 + y * 0.75);
        float width = mix(0.88, 0.24, clamp(y, 0.0, 1.0)) * (0.55 + 0.55 * sin(clamp(y, 0.0, 1.0) * 3.14159));
        float dx = abs(x) / max(width, 0.08);
        float shape = exp(-dx * dx * 1.95) * smoothstep(0.0, 0.24, y) * (1.0 - smoothstep(0.56, 1.0, y));
        float eroded = shape * smoothstep(0.18, 0.78, turb + (1.0 - y) * 0.28);
        float core = eroded * exp(-dx * dx * 5.2) * (1.0 - smoothstep(0.12, 0.62, y));

        // Saturated deep Latveria emerald outer -> vibrant green mid -> crisp lime core (NO white blowout!)
        vec3 outerGreen = vec3(0.03, 0.55, 0.16);
        vec3 midEmerald = vec3(0.12, 1.18, 0.36);
        vec3 hotCore    = vec3(0.68, 1.85, 0.78);
        vec3 col = mix(outerGreen, midEmerald, clamp(eroded * 1.2 - vLife * 0.35, 0.0, 1.0));
        col = mix(col, hotCore, clamp(core * (1.0 - vLife * 0.5) * (vIsAsh > 0.5 ? 0.55 : 0.85), 0.0, 1.0));

        float a = eroded * vAlpha;
        gl_FragColor = vec4(col * a, a);
      }`,
  });

  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return { points: pts, mat };
}

/** 10. Falling Dark Charcoal Ash Flakes + Rising Glowing Emerald Sparks */
function buildDoomAshAndEmbers() {
  const rand = mulberry(8821);
  // A: 95 dark charcoal falling ash flakes (NormalBlending)
  const ashCount = 95;
  const aPos = new Float32Array(ashCount * 3);
  const aSeed = new Float32Array(ashCount * 3);
  for (let i = 0; i < ashCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.06 + rand() * 0.64;
    aPos[i * 3] = Math.sin(a) * r;
    aPos[i * 3 + 1] = rand() * 1.4;
    aPos[i * 3 + 2] = Math.cos(a) * r;
    aSeed[i * 3] = 0.16 + rand() * 0.24; // fall speed
    aSeed[i * 3 + 1] = rand() * Math.PI * 2;
    aSeed[i * 3 + 2] = 0.4 + rand() * 0.6;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
  ashGeo.setAttribute('aSeed', new THREE.BufferAttribute(aSeed, 3));
  const ashMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: { uTime: U.uTime, uDoom: U.uDoom, uBurnY: U.uBurnY, uPr: { value: 1.0 } },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uDoom, uBurnY, uPr;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float topY = mix(max(0.45, uBurnY + 0.18), 1.35, smoothstep(0.75, 1.0, uDoom));
        p.y = mod(position.y - uTime * aSeed.x + 12.0, max(0.35, topY));
        p.x += sin(uTime * 1.3 + aSeed.y + p.y * 3.0) * 0.16;
        p.z += cos(uTime * 1.1 + aSeed.y * 1.4 + p.y * 2.5) * 0.16;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float env = smoothstep(0.14, 0.28, uDoom) * mix(1.0, 0.62, smoothstep(0.85, 1.0, uDoom));
        vAlpha = env * smoothstep(0.0, 0.12, p.y) * (1.0 - smoothstep(topY - 0.18, topY, p.y)) * 0.82;
        gl_PointSize = vAlpha < 0.01 ? 0.0 : clamp(mix(5.0, 14.0, aSeed.z) * uPr / max(-mv.z, 0.6), 2.0, 16.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      void main() {
        if (vAlpha < 0.01) discard;
        vec2 d = (gl_PointCoord - 0.5) * 2.0;
        float r = length(vec2(d.x, d.y * 1.6));
        if (r > 1.0) discard;
        float a = (1.0 - smoothstep(0.4, 1.0, r)) * vAlpha;
        gl_FragColor = vec4(vec3(0.03, 0.04, 0.035), a);
      }`,
  });
  const ashPts = new THREE.Points(ashGeo, ashMat);
  ashPts.frustumCulled = false;
  ashPts.renderOrder = 4;

  // B: 115 rising glowing emerald sparks (AdditiveBlending)
  const spCount = 115;
  const sPos = new Float32Array(spCount * 3);
  const sSeed = new Float32Array(spCount * 3);
  for (let i = 0; i < spCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.08 + rand() * 0.54;
    sPos[i * 3] = Math.sin(a) * r;
    sPos[i * 3 + 1] = rand() * 1.8;
    sPos[i * 3 + 2] = Math.cos(a) * r;
    sSeed[i * 3] = 0.35 + rand() * 0.55;
    sSeed[i * 3 + 1] = rand() * Math.PI * 2;
    sSeed[i * 3 + 2] = rand();
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  spGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 3));
  const spMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uDoom: U.uDoom, uBurnY: U.uBurnY, uPr: { value: 1.0 } },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uDoom, uBurnY, uPr;
      varying float vBright;
      void main() {
        float life = fract(aSeed.z + uTime * (0.28 + aSeed.x * 0.36));
        float startY = mix(max(0.05, uBurnY - 0.08), 0.08, smoothstep(0.76, 0.94, uDoom));
        vec3 p = vec3(
          position.x * (1.0 + life * 0.72) + sin(uTime * 2.4 + aSeed.y + life * 6.0) * 0.14,
          startY + life * 1.85,
          position.z * (1.0 + life * 0.72) + cos(uTime * 2.0 + aSeed.y * 1.3 + life * 5.0) * 0.14
        );
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float env = smoothstep(0.08, 0.20, uDoom) * mix(1.0, 0.68, smoothstep(0.85, 1.0, uDoom));
        float lifeFade = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.68, 1.0, life));
        float tw = 0.65 + 0.35 * sin(uTime * 11.0 + aSeed.y * 9.0);
        vBright = env * lifeFade * tw;
        gl_PointSize = vBright < 0.01 ? 0.0 : clamp(mix(5.0, 15.0, aSeed.x) * uPr / max(-mv.z, 0.55), 2.0, 18.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vBright;
      void main() {
        if (vBright < 0.01) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 9.0);
        float halo = exp(-d * d * 2.5) * 0.52;
        vec3 col = mix(vec3(0.22, 2.35, 0.68), vec3(1.55, 3.25, 1.48), core);
        float a = (core + halo) * vBright;
        gl_FragColor = vec4(col * a, a);
      }`,
  });
  const spPts = new THREE.Points(spGeo, spMat);
  spPts.frustumCulled = false;
  spPts.renderOrder = 5;

  const grp = new THREE.Group();
  grp.add(ashPts);
  grp.add(spPts);
  return { group: grp, ashMat, spMat };
}

/** 11. Sculpted 3D Low Smoldering Ash Pile (rounded crumbled mound + granular glowing emerald embers + 38 charred lumps!) */
function buildAshPile(textures) {
  const rings = 24, segs = 60;
  const pos = [], uvs = [], idx = [];
  const rand = mulberry(1999);
  for (let r = 0; r <= rings; r++) {
    const t = r / rings; // 0 = center, 1 = outer skirt
    const rad = t * 0.68;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const a = u * Math.PI * 2;
      // Wide, flattened rounded mound (NO sharp pointy tent peak!)
      const dome = Math.pow(Math.max(0.0, 1.0 - t * t), 2.15) * 0.145;
      const asym = 0.024 * Math.sin(a * 2.0 + 0.6) * t * (1.0 - t)
        + 0.016 * Math.cos(a * 4.0 - 0.8) * (1.0 - t * 0.7)
        + 0.010 * Math.sin(a * 7.0 + t * 9.0) * (1.0 - t * 0.6)
        + 0.007 * Math.cos(a * 11.0 - t * 14.0) * (1.0 - t * 0.5);
      const lump = Math.max(0.0, dome + asym * (1.0 - t * t));
      const rx = rad * (1.0 + 0.16 * Math.sin(a * 3.0 + 0.7) + 0.09 * Math.cos(a * 6.0 - 0.4));
      pos.push(Math.sin(a) * rx, lump, Math.cos(a) * rx);
      uvs.push(u, t);
    }
  }
  const stride = segs + 1;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const pileGeo = new THREE.BufferGeometry();
  pileGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pileGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  pileGeo.setIndex(idx);
  pileGeo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: U.uTime,
      uDoom: U.uDoom,
      uBump: { value: textures.snowBump },
    },
    vertexShader: /* glsl */`
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        vWNorm = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uDoom;
      uniform sampler2D uBump;
      varying vec3 vWPos, vWNorm;
      varying vec2 vUv;
      float apH(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float apN(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(apH(i), apH(i + vec2(1.0, 0.0)), f.x),
                   mix(apH(i + vec2(0.0, 1.0)), apH(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0), 2.4);

        // Coarse gritty burnt ash & charcoal grain
        float g1 = texture2D(uBump, vWPos.xz * 4.5).r;
        float g2 = apN(vWPos.xz * 24.0);
        float g3 = apN(vWPos.xz * 56.0 + vec2(3.1, 7.4));
        float ashTex = 0.45 * g1 + 0.30 * g2 + 0.25 * g3;

        float ndl = 0.28 + 0.72 * clamp(dot(N, normalize(vec3(0.35, 0.88, 0.40))), 0.0, 1.0);
        vec3 soot = mix(vec3(0.016, 0.019, 0.018), vec3(0.115, 0.128, 0.118), ashTex * ashTex) * ndl;
        soot += vec3(0.04, 0.24, 0.10) * fres * 0.55;

        // Granular irregular smoldering ember coals buried inside crevices (NO painted worms or O-rings!)
        float bed = apN(vWPos.xz * 14.0 + vec2(1.2, 4.7)) * apN(vWPos.xz * 27.0 + vec2(7.8, 2.3));
        float sparkCell = smoothstep(0.62, 0.90, apN(vWPos.xz * 38.0 + vec2(0.0, uTime * 0.08)));
        float innerMask = 1.0 - smoothstep(0.08, 0.74, vUv.y);
        float coals = smoothstep(0.28, 0.62, bed) * innerMask;
        float hotSpeck = pow(max(bed * sparkCell * 1.45, 0.0), 2.4) * innerMask;
        float breathe = 0.70 + 0.30 * sin(uTime * 2.2 + vWPos.x * 8.0 + vWPos.z * 6.5);
        vec3 ember = (vec3(0.10, 0.92, 0.30) * coals * 0.75 + vec3(0.65, 2.15, 0.82) * hotSpeck * 1.35) * breathe;

        float edgeAlpha = 1.0 - smoothstep(0.68, 1.0, vUv.y);
        float reveal = smoothstep(0.20, 0.38, uDoom);
        gl_FragColor = vec4(soot + ember, edgeAlpha * reveal);
      }`,
  });

  const grp = new THREE.Group();
  grp.name = 'DoomAshPile';
  const mound = new THREE.Mesh(pileGeo, mat);
  mound.renderOrder = 1;
  grp.add(mound);

  // 38 layered charred lumps & ember crumbs scattered across the mound and ash apron
  const chunkGeo = new THREE.DodecahedronGeometry(0.025, 0);
  const chunkMat = new THREE.MeshStandardMaterial({
    color: 0x0d100e, roughness: 0.97, metalness: 0.02,
    emissive: 0x062410, emissiveIntensity: 0.08,
  });
  const chunkCount = 38;
  const chunks = new THREE.InstancedMesh(chunkGeo, chunkMat, chunkCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < chunkCount; i++) {
    const a = rand() * Math.PI * 2;
    const isInner = i < 22;
    const r = isInner ? (0.04 + rand() * 0.24) : (0.24 + rand() * 0.30);
    const t = clamp(r / 0.68, 0, 1);
    const hBase = Math.pow(Math.max(0, 1 - t * t), 2.15) * 0.14;
    const s = isInner ? (0.48 + rand() * 0.78) : (0.35 + rand() * 0.58);
    dummy.position.set(Math.sin(a) * r, hBase + 0.002 * s, Math.cos(a) * r);
    dummy.scale.set(s * 1.30, s * 0.42, s * 1.08);
    dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    dummy.updateMatrix();
    chunks.setMatrixAt(i, dummy.matrix);
  }
  chunks.instanceMatrix.needsUpdate = true;
  grp.add(chunks);

  function update(doomT) {
    const vis = doomT > 0.20;
    grp.visible = vis;
    if (vis) {
      const grow = smooth(0.24, 0.90, doomT);
      grp.scale.set(lerp(0.55, 1.12, grow), lerp(0.06, 1.0, grow), lerp(0.55, 1.12, grow));
    }
    return vis;
  }

  return { group: grp, update };
}

export function buildIceStage(scene, textures) {
  const crystals = buildIceCrystals();
  scene.add(crystals.group);

  const floor = buildSnowFloor(textures);
  scene.add(floor);

  const snow = buildSnowflakes();
  scene.add(snow.points);

  const mist = buildMeltMist();
  scene.add(mist.points);

  const sunRays = buildSunRays();
  scene.add(sunRays);

  const motes = buildWarmMotes();
  scene.add(motes.points);

  const doomMist = buildDoomMist();
  scene.add(doomMist.points);

  const doomFlames = buildDoomFlames();
  scene.add(doomFlames.points);

  const doomAsh = buildDoomAshAndEmbers();
  scene.add(doomAsh.group);

  const ashPile = buildAshPile(textures);
  scene.add(ashPile.group);

  const sky = buildSkyBackdrop();
  scene.add(sky);

  function update(crystalGrowT, thawT, doomT, pixelRatio) {
    const visibleIceCount = crystals.update(crystalGrowT, thawT);
    const ashVisible = ashPile.update(doomT);
    const doomOn = doomT > 0.005;
    doomMist.points.visible = doomOn;
    doomFlames.points.visible = doomOn;
    doomAsh.group.visible = doomOn;
    sunRays.visible = thawT > 0.01 && doomT < 0.25;
    mist.points.visible = thawT > 0.02 && thawT < 0.98 && doomT < 0.15;
    motes.points.visible = thawT > 0.01 && doomT < 0.26;
    snow.points.visible = doomT < 0.48;
    snow.mat.uniforms.uPr.value = pixelRatio;
    mist.mat.uniforms.uPr.value = pixelRatio;
    motes.mat.uniforms.uPr.value = pixelRatio;
    doomMist.mat.uniforms.uPr.value = pixelRatio;
    doomFlames.mat.uniforms.uPr.value = pixelRatio;
    doomAsh.ashMat.uniforms.uPr.value = pixelRatio;
    doomAsh.spMat.uniforms.uPr.value = pixelRatio;
    return { visibleIceCount, ashVisible };
  }

  return { crystals, floor, snow, mist, sunRays, motes, doomMist, doomFlames, doomAsh, ashPile, sky, update };
}
