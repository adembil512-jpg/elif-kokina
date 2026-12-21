// ice_stage.js — Winter Stage: 16 hexagonal crystal ice shards, radial frosted snow ground fading to pure midnight black,
// 6-branched crystalline falling snowflakes (echoes ref video lines 899-922!), golden warmth motes, starfield & sun halo.
import * as THREE from 'three';
import { mulberry, lerp, clamp, smooth, U } from './core.js';

/** Sharp hexagonal tapered ice prism geometry anchored at y=0 */
function createHexCrystalGeo(radius = 0.08, height = 0.52) {
  const segs = 6;
  const tipH = height * 0.24;
  const bodyH = height - tipH;
  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];

  // Ring 0 (base), Ring 1 (shoulder), Apex (sharp point)
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x0 = Math.cos(a) * radius;
    const z0 = Math.sin(a) * radius;
    const x1 = Math.cos(a) * radius * 0.72;
    const z1 = Math.sin(a) * radius * 0.72;
    pos.push(x0, -0.02, z0);
    uv.push(i / segs, 0);
    col.push(0.45, 0.65, 0.90);

    pos.push(x1, bodyH, z1);
    uv.push(i / segs, 0.78);
    col.push(0.75, 0.90, 1.0);
  }
  const apexIdx = pos.length / 3;
  pos.push(0, height, 0);
  uv.push(0.5, 1.0);
  col.push(1.0, 1.0, 1.0);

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
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const flat = geo.toNonIndexed();
  geo.dispose();
  flat.computeVertexNormals();
  return flat;
}

/** 1. Dramatic Fan Crown of 16 Faceted Translucent Ice Crystals around the bouquet base */
function buildIceCrystals() {
  const group = new THREE.Group();
  group.name = 'IceCrystals';

  const iceMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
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
      uniform float uTime, uThaw;
      uniform vec3 uSunDir, uMoonDir;
      varying vec3 vWPos;
      varying vec3 vWNorm;
      varying vec2 vUv;

      float ih(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 N = normalize(vWNorm);
        vec3 V = normalize(cameraPosition - vWPos);
        if (!gl_FrontFacing) N = -N;
        float ndv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0), 2.4);
        float edgeSharp = pow(max(1.0 - ndv, 0.0), 5.0);

        // Internal crystalline fracture veins & sparkling facets
        float vein = smoothstep(0.68, 0.96, sin(vWPos.y * 28.0 + vWPos.x * 16.0) * 0.5 + 0.5);
        float tip = smoothstep(0.62, 1.0, vUv.y);
        float baseGlow = 1.0 - smoothstep(0.0, 0.32, vUv.y);

        // Specular glints from cold moon and warm sun
        vec3 Hcold = normalize(normalize(uMoonDir) + V);
        vec3 Hwarm = normalize(normalize(uSunDir) + V);
        float specCold = pow(max(dot(N, Hcold), 0.0), 42.0);
        float specWarm = pow(max(dot(N, Hwarm), 0.0), 54.0);

        vec3 coreCol = mix(vec3(0.22, 0.42, 0.68), vec3(0.42, 0.58, 0.72), uThaw * 0.55);
        vec3 rimCol  = mix(vec3(0.84, 0.96, 1.18), vec3(1.18, 0.94, 0.68), uThaw * 0.62);
        vec3 col = mix(coreCol, rimCol, clamp(fres * 0.85 + tip * 0.35 + baseGlow * 0.25, 0.0, 1.0));
        col += vec3(0.35, 0.55, 0.85) * vein * 0.28 * (1.0 - uThaw * 0.4);
        col += vec3(0.92, 1.05, 1.35) * (edgeSharp * 0.65 + specCold * 0.90);
        col += vec3(1.45, 1.02, 0.52) * specWarm * (0.25 + uThaw * 1.15);

        float alpha = clamp(mix(0.32, 0.22, uThaw) + fres * 0.58 + edgeSharp * 0.24 + tip * 0.16, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }`,
  });

  // Curated fan wings left, right & back — keeping front (+Z) gracefully open so the red bow shines!
  const crystalSpecs = [
    // Right dramatic wing
    { a: 1.05, r: 0.25, rad: 0.072, h: 0.72, tilt: 0.52 },
    { a: 1.24, r: 0.28, rad: 0.062, h: 0.56, tilt: 0.70 },
    { a: 1.48, r: 0.22, rad: 0.056, h: 0.48, tilt: 0.86 },
    { a: 0.82, r: 0.20, rad: 0.054, h: 0.44, tilt: 0.46 },
    { a: 0.62, r: 0.19, rad: 0.042, h: 0.30, tilt: 0.68 },
    // Left dramatic wing
    { a: -1.08, r: 0.24, rad: 0.074, h: 0.70, tilt: 0.50 },
    { a: -1.32, r: 0.27, rad: 0.060, h: 0.54, tilt: 0.72 },
    { a: -1.56, r: 0.21, rad: 0.052, h: 0.44, tilt: 0.88 },
    { a: -0.84, r: 0.19, rad: 0.052, h: 0.40, tilt: 0.48 },
    { a: -0.58, r: 0.18, rad: 0.040, h: 0.28, tilt: 0.64 },
    // Back protective crystal crown (looks magical on 360° orbit!)
    { a: 2.15, r: 0.24, rad: 0.066, h: 0.60, tilt: 0.44 },
    { a: 2.65, r: 0.23, rad: 0.070, h: 0.66, tilt: 0.36 },
    { a: 3.12, r: 0.22, rad: 0.062, h: 0.58, tilt: 0.34 },
    { a: -2.62, r: 0.24, rad: 0.068, h: 0.64, tilt: 0.38 },
    { a: -2.12, r: 0.23, rad: 0.058, h: 0.54, tilt: 0.46 },
    // Tiny front accent crystal shards framing the stems low on left/right
    { a: 0.36, r: 0.22, rad: 0.032, h: 0.21, tilt: 0.76 },
  ];

  const shards = crystalSpecs.map((sp, i) => {
    const mesh = new THREE.Mesh(createHexCrystalGeo(sp.rad, sp.h), iceMat);
    mesh.position.set(Math.sin(sp.a) * sp.r, 0, Math.cos(sp.a) * sp.r);
    // Tilt outward radially
    const dir = new THREE.Vector3(Math.sin(sp.a), 0, Math.cos(sp.a)).normalize();
    const axis = new THREE.Vector3(-dir.z, 0, dir.x);
    mesh.quaternion.setFromAxisAngle(axis, -sp.tilt);
    mesh.rotateY(i * 0.7);
    mesh.userData = { baseScaleY: 1.0, phase: i * 0.14, h: sp.h };
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  });

  function update(crystalGrowT, thawT) {
    // Crystals erupt quickly (0 -> 1.4s), then gently soften/melt ~16% when thawed while keeping iconic silhouette
    const meltScale = lerp(1.0, 0.80, thawT);
    shards.forEach((s, i) => {
      const delay = (i % 5) * 0.08;
      const g = smooth(delay, delay + 0.55, crystalGrowT);
      s.visible = g > 0.01;
      s.scale.set(lerp(0.6, 1.0, g) * lerp(1.0, 1.06, thawT), Math.max(0.01, g * meltScale), lerp(0.6, 1.0, g));
    });
  }

  return { group, update };
}

/** 2. Radial Snow/Ice Stage Floor fading transparently & invisibly into midnight sky (zero square glints, zero horizon seam!) */
function buildSnowFloor(textures) {
  const geo = new THREE.CircleGeometry(4.6, 80);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uBump: { value: textures.snowBump },
      uSunDir: U.uSunDir,
    },
    vertexShader: /* glsl */`
      varying vec3 vWPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThaw;
      uniform sampler2D uBump;
      uniform vec3 uSunDir;
      varying vec3 vWPos;
      varying vec2 vUv;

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
        // Smooth radial alpha dissolve so snow fades invisibly into the starry void!
        float pool = 1.0 - smoothstep(0.55, 2.35, dist);
        float tightPool = 1.0 - smoothstep(0.10, 1.28, dist);
        float b1 = texture2D(uBump, vWPos.xz * 0.58).r;
        float b2 = texture2D(uBump, vWPos.xz * 1.75 + vec2(0.3, 0.7)).r;
        float drift = 0.74 + 0.28 * b1 + 0.14 * (b2 - 0.5);

        // Soft circular contact AO under stems
        float ao = mix(0.34, 1.0, smoothstep(0.08, 0.56, dist));

        // Delicate ROUND crystalline snow micro-sparkles (ZERO blocky squares!)
        vec3 V = normalize(cameraPosition - vWPos);
        float glint1 = roundGlint(vWPos.xz, 18.0, 0.80, V.x * 0.05);
        float glint2 = roundGlint(vWPos.xz + vec2(0.37, 0.71), 29.0, 0.84, V.z * 0.05);
        float glint = (glint1 + glint2 * 0.75);

        vec3 coldBase = mix(vec3(0.04, 0.07, 0.15), vec3(0.42, 0.54, 0.72), tightPool * 0.88);
        vec3 warmBase = mix(vec3(0.05, 0.05, 0.09), vec3(0.50, 0.40, 0.32), tightPool * 0.84);
        vec3 snowCol = mix(coldBase, warmBase, uThaw) * drift * ao;
        snowCol += mix(vec3(0.85, 0.98, 1.35), vec3(1.35, 1.02, 0.65), uThaw) * glint * tightPool * 0.92;

        gl_FragColor = vec4(snowCol, pool);
      }`,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.0;
  mesh.receiveShadow = true;
  mesh.renderOrder = 0;
  return mesh;
}

/** 3. Six-Branched Crystalline Snowflakes (175 lush falling winter crystals!) */
function buildSnowflakes() {
  const rand = mulberry(7717);
  const count = 175;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3); // x: speed, y: phase, z: size/near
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
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uThaw, uPr;
      varying float vTurn;
      varying float vAlpha;
      varying float vNear;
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
        vAlpha = edgeFade * mix(0.95, 0.34, uThaw) * (0.38 + 0.62 * vNear);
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
        // 6-fold crystal snowflake symmetry
        float ang = atan(d.y, d.x) + vTurn;
        float sector = 1.04719755; // PI / 3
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

/** 4. Rising Golden Sun-Warmth Motes (ignite dramatically when "Güneşim Ol" is pressed!) */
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
      uPr: { value: 1.0 },
    },
    vertexShader: /* glsl */`
      attribute vec3 aSeed;
      uniform float uTime, uThaw, uPr;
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
        vBright = life * twinkle * uThaw * aSeed.z;
        gl_PointSize = clamp((18.0 + 18.0 * aSeed.z) * uPr / max(-mv.z, 0.6), 2.0, 36.0);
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

/** 5. Deep Midnight Sky Dome with isotropic 3D starfield & dynamic warm sun-glow aura behind bouquet */
function buildSkyBackdrop() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: U.uTime,
      uThaw: U.uThaw,
      uSunDir: U.uSunDir,
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uThaw;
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
        // Deep obsidian winter night -> subtle midnight velvet glow when sun wakes!
        vec3 coldTop = vec3(0.001, 0.002, 0.007);
        vec3 coldBot = vec3(0.002, 0.004, 0.011);
        vec3 warmTop = vec3(0.001, 0.002, 0.006);
        vec3 warmBot = vec3(0.005, 0.003, 0.005);
        vec3 col = mix(mix(coldBot, coldTop, h), mix(warmBot, warmTop, h), uThaw);

        // Soft glowing golden sun halo emerging high right when "Güneşim Ol" is pressed
        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float halo = pow(sDot, 8.0) * 0.11 + pow(sDot, 42.0) * 0.28;
        col += vec3(1.02, 0.68, 0.30) * halo * uThaw;

        // Crisp isotropic 3D starfield (zero polar stretching!)
        vec3 sc = d * 115.0;
        vec3 id = floor(sc);
        vec3 gv = fract(sc) - 0.5;
        float rnd = kh3(id);
        if (rnd > 0.945 && d.y > -0.15) {
          float sz = length(gv - (vec3(kh3(id + 1.3), kh3(id + 2.7), kh3(id + 4.1)) - 0.5) * 0.6);
          float tw = 0.62 + 0.38 * sin(uTime * 1.4 + rnd * 91.0);
          float star = exp(-sz * sz * 150.0) * tw * smoothstep(-0.15, 0.25, d.y);
          vec3 sCol = mix(vec3(0.75, 0.88, 1.08), vec3(1.08, 0.94, 0.72), fract(rnd * 17.3));
          col += sCol * star * 0.92;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(28, 32, 20), mat);
  mesh.renderOrder = -2;
  return mesh;
}

export function buildIceStage(scene, textures) {
  const crystals = buildIceCrystals();
  scene.add(crystals.group);

  const floor = buildSnowFloor(textures);
  scene.add(floor);

  const snow = buildSnowflakes();
  scene.add(snow.points);

  const motes = buildWarmMotes();
  scene.add(motes.points);

  const sky = buildSkyBackdrop();
  scene.add(sky);

  function update(crystalGrowT, thawT, pixelRatio) {
    crystals.update(crystalGrowT, thawT);
    snow.mat.uniforms.uPr.value = pixelRatio;
    motes.mat.uniforms.uPr.value = pixelRatio;
  }

  return { crystals, floor, snow, motes, sky, update };
}
