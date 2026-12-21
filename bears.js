// bears.js — v3 4 sculpted white plush mini teddy bears with elastic easeOutBack emergence & gentle holiday-music head bob!
// Full 360° placement with dedicated clean pockets (zero clipping with berries, oranges, pinecones, or leaves).
import * as THREE from 'three';
import { injectFrostThaw, clamp, lerp, smooth, easeOutBack, U } from './core.js';

function sculptedBlob(rx, ry, rz, cheekWiden = 0, wSeg = 22, hSeg = 16) {
  const g = new THREE.SphereGeometry(1, wSeg, hSeg);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bulge = 1.0 + cheekWiden * Math.max(0, -y) * (1.0 - Math.min(1, y * y));
    pos.setXYZ(i, x * rx * bulge, y * ry, z * rz * bulge);
  }
  g.computeVertexNormals();
  return g;
}

function createEarGeo(r = 0.025, thick = 0.011) {
  const g = new THREE.SphereGeometry(r, 16, 12);
  g.scale(1.0, 0.96, thick / r);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d2 = (x * x + y * y) / (r * r);
    if (z > 0 && d2 < 0.72) {
      pos.setZ(i, z - (0.72 - d2) * thick * 0.65);
    }
  }
  g.computeVertexNormals();
  return g;
}

function makeLimb(pts, radius, material, parent, castShadow = true) {
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius, 12, false), material);
  tube.castShadow = castShadow;
  tube.receiveShadow = true;
  parent.add(tube);

  const endCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.06, 12, 10), material);
  endCap.position.copy(pts[pts.length - 1]);
  endCap.castShadow = castShadow;
  endCap.receiveShadow = true;
  parent.add(endCap);

  const startCap = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.98, 10, 8), material);
  startCap.position.copy(pts[0]);
  parent.add(startCap);
  return endCap;
}

function buildSingleBear(mats, seedOffset = 0, scale = 1.0) {
  const bear = new THREE.Group();
  bear.scale.setScalar(scale);

  const body = new THREE.Mesh(sculptedBlob(0.056, 0.068, 0.050, 0.24, 24, 18), mats.fur);
  body.position.set(0, -0.024, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  bear.add(body);

  const belly = new THREE.Mesh(sculptedBlob(0.036, 0.043, 0.015, 0.14, 16, 12), mats.muzzle);
  belly.position.set(0, -0.026, 0.041);
  belly.rotation.x = -0.10;
  bear.add(belly);

  const tail = new THREE.Mesh(new THREE.SphereGeometry(0.020, 12, 10), mats.fur);
  tail.position.set(0, -0.060, -0.049);
  tail.castShadow = true;
  bear.add(tail);

  const head = new THREE.Group();
  head.position.set(0, 0.062, 0.008);
  head.rotation.z = (seedOffset % 2 === 0 ? 1 : -1) * 0.075;
  head.rotation.x = 0.05;
  head.userData.baseRotZ = head.rotation.z;
  bear.userData.head = head;
  bear.add(head);

  const cranium = new THREE.Mesh(sculptedBlob(0.060, 0.052, 0.054, 0.22, 26, 20), mats.fur);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  head.add(cranium);

  const muzzle = new THREE.Mesh(sculptedBlob(0.028, 0.021, 0.024, 0.10, 20, 14), mats.muzzle);
  muzzle.position.set(0, -0.013, 0.044);
  muzzle.castShadow = true;
  head.add(muzzle);

  for (const s of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 10), mats.blush);
    blush.scale.set(1.12, 0.68, 0.28);
    blush.position.set(s * 0.036, -0.009, 0.044);
    blush.rotation.y = s * 0.56;
    head.add(blush);
  }

  const earGeo = createEarGeo(0.024, 0.011);
  const innerEarGeo = new THREE.SphereGeometry(0.014, 14, 10);
  innerEarGeo.scale(1.0, 0.94, 0.34);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, mats.fur);
    ear.position.set(s * 0.045, 0.042, -0.004);
    ear.rotation.z = -s * 0.42;
    ear.rotation.y = s * 0.22;
    ear.castShadow = true;
    head.add(ear);

    const inner = new THREE.Mesh(innerEarGeo, mats.earInner);
    inner.position.set(s * 0.044, 0.041, 0.005);
    inner.rotation.z = -s * 0.42;
    inner.rotation.y = s * 0.22;
    head.add(inner);
  }

  const eyeGeo = new THREE.SphereGeometry(0.0086, 14, 12);
  const sparkGeo = new THREE.SphereGeometry(0.0026, 8, 8);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, mats.eye);
    eye.position.set(s * 0.0215, 0.008, 0.049);
    head.add(eye);

    const spark = new THREE.Mesh(sparkGeo, mats.eyeSpark);
    spark.position.set(s * 0.0215 + 0.0028, 0.011, 0.0565);
    head.add(spark);
  }

  const nose = new THREE.Mesh(sculptedBlob(0.0108, 0.0076, 0.0076, 0.0, 14, 10), mats.nose);
  nose.position.set(0, -0.004, 0.067);
  head.add(nose);

  const stitchPtsL = [
    new THREE.Vector3(0, -0.010, 0.067),
    new THREE.Vector3(0, -0.0185, 0.067),
    new THREE.Vector3(-0.0095, -0.0225, 0.063),
    new THREE.Vector3(-0.0165, -0.018, 0.057),
  ];
  const stitchPtsR = [
    new THREE.Vector3(0, -0.0185, 0.067),
    new THREE.Vector3(0.0095, -0.0225, 0.063),
    new THREE.Vector3(0.0165, -0.018, 0.057),
  ];
  head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stitchPtsL), 10, 0.0021, 6, false), mats.nose));
  head.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stitchPtsR), 8, 0.0021, 6, false), mats.nose));

  const waveLift = seedOffset === 1 ? 0.024 : seedOffset === 2 ? 0.014 : 0.0;
  for (const s of [-1, 1]) {
    const raise = s === 1 ? waveLift : 0;
    const armPts = [
      new THREE.Vector3(s * 0.044, 0.012, 0.006),
      new THREE.Vector3(s * 0.072, -0.006 + raise * 0.6, 0.024),
      new THREE.Vector3(s * 0.066, -0.022 + raise, 0.052),
    ];
    makeLimb(armPts, 0.020, mats.fur, bear);
  }

  const padGeo = new THREE.SphereGeometry(0.014, 12, 10);
  padGeo.scale(0.95, 1.18, 0.34);
  for (const s of [-1, 1]) {
    const legPts = [
      new THREE.Vector3(s * 0.032, -0.066, 0.012),
      new THREE.Vector3(s * 0.044, -0.076, 0.038),
      new THREE.Vector3(s * 0.046, -0.074, 0.058),
    ];
    const foot = makeLimb(legPts, 0.023, mats.fur, bear);
    const pad = new THREE.Mesh(padGeo, mats.earInner);
    pad.position.set(foot.position.x, foot.position.y - 0.001, foot.position.z + 0.021);
    pad.rotation.z = -s * 0.16;
    bear.add(pad);
  }

  const bow = new THREE.Group();
  bow.position.set(0, 0.014, 0.047);
  bow.rotation.x = -0.18;
  const bowKnot = new THREE.Mesh(new THREE.SphereGeometry(0.010, 12, 10), mats.ribbon);
  bowKnot.scale.set(1.0, 0.85, 0.72);
  bow.add(bowKnot);

  for (const s of [-1, 1]) {
    const loopPts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(s * 0.019, 0.011, 0.006),
      new THREE.Vector3(s * 0.027, 0.001, 0.002),
      new THREE.Vector3(s * 0.017, -0.009, -0.001),
      new THREE.Vector3(0, 0, 0),
    ];
    bow.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loopPts, true), 16, 0.0056, 8, true), mats.ribbon));

    const tailPts = [
      new THREE.Vector3(s * 0.004, -0.004, 0.002),
      new THREE.Vector3(s * 0.011, -0.022, 0.007),
      new THREE.Vector3(s * 0.016, -0.038, 0.006),
    ];
    bow.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tailPts), 8, 0.0038, 6, false), mats.ribbon));
  }
  bear.add(bow);

  return bear;
}

export function buildBears(textures) {
  const group = new THREE.Group();
  group.name = 'PlushBears';

  const mats = {
    fur: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0xf8f2e8, roughness: 0.90, metalness: 0.0,
      bumpMap: textures.plushBump, bumpScale: 0.011, roughnessMap: textures.plushRough,
    }), { isPlush: true, snowDust: 0.16, frostStrength: 0.94, rimColorHex: 0xfff3de, cacheKey: 'bear_fur_v3' }),

    muzzle: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0xf0dec6, roughness: 0.92, metalness: 0.0,
      bumpMap: textures.plushBump, bumpScale: 0.007,
    }), { isPlush: true, snowDust: 0.12, frostStrength: 0.90, rimColorHex: 0xfff1dc, cacheKey: 'bear_muzzle_v3' }),

    earInner: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0xe3b9ab, roughness: 0.92, metalness: 0.0,
      bumpMap: textures.plushBump, bumpScale: 0.005,
    }), { isPlush: true, snowDust: 0.06, frostStrength: 0.90, cacheKey: 'bear_ear_v3' }),

    blush: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0xebabb2, roughness: 0.95, metalness: 0.0,
    }), { isPlush: true, snowDust: 0.0, frostStrength: 0.88, cacheKey: 'bear_blush_v3' }),

    eye: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0x09090d, roughness: 0.06, metalness: 0.14,
    }), { snowDust: 0.0, frostStrength: 0.50, cacheKey: 'bear_eye_v3' }),

    eyeSpark: new THREE.ShaderMaterial({
      uniforms: { uDoom: U.uDoom, uBurnY: U.uBurnY },
      vertexShader: /* glsl */`
        varying float vWY;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWY = wp.y;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        uniform float uDoom, uBurnY;
        varying float vWY;
        void main() {
          if (uDoom > 0.01 && vWY > uBurnY - 0.02) discard;
          float ember = uDoom > 0.01 ? smoothstep(uBurnY - 0.14, uBurnY - 0.02, vWY) : 0.0;
          vec3 col = mix(vec3(1.0), vec3(0.35, 1.65, 0.72), ember);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),

    nose: injectFrostThaw(new THREE.MeshStandardMaterial({
      color: 0x241411, roughness: 0.34, metalness: 0.05,
    }), { snowDust: 0.04, frostStrength: 0.72, cacheKey: 'bear_nose_v3' }),

    ribbon: injectFrostThaw(new THREE.MeshStandardMaterial({
      map: textures.ribbonColor, bumpMap: textures.ribbonBump, bumpScale: 0.005,
      roughness: 0.34, metalness: 0.08, color: 0xd0223c,
    }), { snowDust: 0.08, frostStrength: 0.94, cacheKey: 'bear_ribbon_v3' }),
  };

  const specs = [
    { pos: new THREE.Vector3(0.165, 0.985, 0.255), rot: [0.08, 0.40, -0.08], scale: 1.09 },
    { pos: new THREE.Vector3(-0.140, 1.155, 0.220), rot: [0.10, -0.32, 0.09], scale: 1.03 },
    { pos: new THREE.Vector3(-0.295, 1.015, 0.055), rot: [0.06, -1.32, 0.07], scale: 0.98 },
    { pos: new THREE.Vector3(0.055, 1.075, -0.265), rot: [0.06, 2.86, -0.08], scale: 1.04 },
  ];

  const bearNodes = [];
  const bearPockets = [];

  specs.forEach((sp, i) => {
    const node = buildSingleBear(mats, i, sp.scale);
    node.position.copy(sp.pos);
    node.rotation.set(sp.rot[0], sp.rot[1], sp.rot[2]);
    node.userData.basePos = sp.pos.clone();
    node.userData.baseRot = new THREE.Euler(sp.rot[0], sp.rot[1], sp.rot[2]);
    node.userData.baseScale = sp.scale;
    node.userData.phase = i * 1.57;
    group.add(node);
    bearNodes.push(node);

    const fwd = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(sp.rot[0], sp.rot[1], sp.rot[2])).normalize();
    bearPockets.push({
      pos: sp.pos.clone(),
      fwd,
      radius: 0.128 * sp.scale,
      faceRadius: 0.122 * sp.scale,
    });
  });

  const heroBearTarget = new THREE.Object3D();
  heroBearTarget.position.set(0.02, 1.05, 0.22);
  group.add(heroBearTarget);

  function update(growT, T, thawT, beatPulse = 0) {
    const swayAmt = lerp(0.004, 0.018, thawT);
    const bobAmt = smooth(0.75, 1.0, thawT) * beatPulse;
    bearNodes.forEach((b, i) => {
      // Spiral staggered elastic settle (easeOutBack) as bouquet forms!
      const hStart = 0.42 + i * 0.095;
      const localRaw = clamp((growT - hStart) / 0.34, 0, 1);
      const localPop = localRaw <= 0 ? 0 : easeOutBack(localRaw);
      const s = b.userData.baseScale * Math.max(0.001, localPop);
      b.scale.setScalar(s);
      b.visible = localRaw > 0.005;

      const p = b.userData.phase;
      // Gentle turn-in settle on entrance
      b.rotation.y = b.userData.baseRot.y + (1.0 - localRaw) * (i % 2 === 0 ? -0.35 : 0.35);
      // Warm cozy sway + adorable subtle head-bob synced to holiday music rhythm!
      const alt = i % 2 === 0 ? 1 : -1;
      b.rotation.z = b.userData.baseRot.z + Math.sin(T * 1.05 + p) * swayAmt + alt * bobAmt * 0.042;
      b.rotation.x = b.userData.baseRot.x + Math.sin(T * 0.78 + p + 0.8) * swayAmt * 0.45;
      b.position.y = b.userData.basePos.y + Math.sin(T * 0.92 + p) * 0.002 * thawT + bobAmt * 0.0045;

      if (b.userData.head) {
        b.userData.head.rotation.z = b.userData.head.userData.baseRotZ + alt * bobAmt * 0.065;
      }
    });
  }

  return { group, bearPockets, heroBearTarget, update };
}
