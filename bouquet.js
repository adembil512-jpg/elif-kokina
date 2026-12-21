// bouquet.js — v2 Full 360° Winter Kokina Bouquet (rounded lush berry dome matching reference frame_005.jpg,
// taller bold kraft pleats, dense solid-core Fibonacci pinecones, feathery fanning spruce twigs, zero bear/orange clipping!).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { injectFrostThaw, mulberry, clamp, lerp, easeOutCubic, U } from './core.js';

const KNOT_Y = 0.34;
const DOME_CENTER = new THREE.Vector3(0, 1.04, 0);

/** Check whether a candidate point collides with any plush bear body or its forward viewing cone */
function insideBearPocket(pt, bearPockets, extraPad = 0.02, checkCone = true) {
  for (const p of bearPockets) {
    const d = pt.distanceTo(p.pos);
    if (d < p.radius + extraPad) return true;
    if (checkCone) {
      const toPt = pt.clone().sub(p.pos);
      const along = toPt.dot(p.fwd);
      if (along > 0.00 && along < 0.28) {
        const perp = toPt.addScaledVector(p.fwd, -along).length();
        if (perp < p.faceRadius + extraPad * 0.75) return true;
      }
    }
  }
  return false;
}

/** Check whether a foliage point sits right in front of a dried orange slice face */
function blocksFeature(pt, featurePockets, pad = 0.02) {
  for (const f of featurePockets) {
    if (pt.distanceTo(f.pos) < f.r + pad) return true;
    if (f.normal) {
      const toPt = pt.clone().sub(f.pos);
      const along = toPt.dot(f.normal);
      if (along > 0.0 && along < 0.16) {
        const perp = toPt.addScaledVector(f.normal, -along).length();
        if (perp < f.r + pad * 0.5) return true;
      }
    }
  }
  return false;
}

/** 1. Bundled dark-green cut florist stems (y = 0 -> 0.50) */
function buildStems(mat) {
  const rand = mulberry(1103);
  const geos = [];
  const count = 18;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const rRing = i < 6 ? 0.018 + rand() * 0.018 : 0.036 + rand() * 0.022;
    const spreadBot = rRing * 1.48;
    const spreadTop = rRing * 1.9;
    const hTop = 0.48 + rand() * 0.14;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * spreadBot, 0.0, Math.sin(a) * spreadBot),
      new THREE.Vector3(Math.cos(a + 0.08) * (rRing * 0.92), KNOT_Y, Math.sin(a + 0.08) * (rRing * 0.92)),
      new THREE.Vector3(Math.cos(a + 0.14) * spreadTop, hTop, Math.sin(a + 0.14) * spreadTop),
    ]);
    geos.push(new THREE.TubeGeometry(curve, 10, 0.0085 + rand() * 0.0035, 7, false));
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 2. Sculpted Burgundy Silk Satin Waist Wrap + Rich Double-Loop Bow + Flowing Tails */
function buildRibbon(mat) {
  const group = new THREE.Group();
  const geos = [];

  const bandSegs = 64, bandRows = 12;
  const bandPos = [], bandUv = [], bandIdx = [];
  for (let r = 0; r <= bandRows; r++) {
    const v = r / bandRows;
    const y = KNOT_Y + (v - 0.5) * 0.090;
    const flare = 1.0 + Math.pow(Math.abs(v - 0.5) * 2.0, 2.0) * 0.14;
    for (let s = 0; s <= bandSegs; s++) {
      const u = s / bandSegs;
      const a = u * Math.PI * 2;
      const pleat = Math.sin(v * Math.PI * 3.0 + Math.sin(a * 4.0) * 0.4) * 0.0035;
      const rad = 0.072 * flare + pleat;
      bandPos.push(Math.sin(a) * rad, y, Math.cos(a) * rad);
      bandUv.push(u * 2.5, v);
    }
  }
  const stride = bandSegs + 1;
  for (let r = 0; r < bandRows; r++) {
    for (let s = 0; s < bandSegs; s++) {
      const a = r * stride + s, b = a + 1, c = a + stride, d = c + 1;
      bandIdx.push(a, c, b, b, c, d);
    }
  }
  const bandGeo = new THREE.BufferGeometry();
  bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bandPos, 3));
  bandGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bandUv, 2));
  bandGeo.setIndex(bandIdx);
  bandGeo.computeVertexNormals();
  geos.push(bandGeo);

  function makeFlatRibbon(curve, widthFn, segs = 28, cross = 6, twistFn = null) {
    const pos = [], uv = [], idx = [];
    const frames = curve.computeFrenetFrames(segs, false);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const pt = curve.getPointAt(t);
      const tan = frames.tangents[i];
      const side = new THREE.Vector3().crossVectors(tan, new THREE.Vector3(0, 0, 1));
      if (side.lengthSq() < 0.01) side.crossVectors(tan, up);
      side.normalize();
      const norm = new THREE.Vector3().crossVectors(side, tan).normalize();
      if (twistFn) {
        const ang = twistFn(t);
        const cs = Math.cos(ang), sn = Math.sin(ang);
        const s2 = side.clone().multiplyScalar(cs).addScaledVector(norm, sn);
        const n2 = norm.clone().multiplyScalar(cs).addScaledVector(side, -sn);
        side.copy(s2);
        norm.copy(n2);
      }
      const w = widthFn(t);
      for (let j = 0; j <= cross; j++) {
        const u = j / cross - 0.5;
        const puff = Math.cos(u * Math.PI) * 0.0055;
        const p = pt.clone().addScaledVector(side, u * w).addScaledVector(norm, puff);
        pos.push(p.x, p.y, p.z);
        uv.push(t * 1.4, u + 0.5);
      }
    }
    const cStride = cross + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < cross; j++) {
        const a = i * cStride + j, b = a + 1, c = a + cStride, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const bz = 0.090;
  const knot = new THREE.SphereGeometry(0.034, 18, 14);
  knot.scale(0.96, 1.08, 0.74);
  knot.translate(0, KNOT_Y, bz + 0.008);
  geos.push(knot);

  for (const s of [-1, 1]) {
    const outerLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, KNOT_Y, bz),
      new THREE.Vector3(s * 0.080, KNOT_Y + 0.052, bz + 0.044),
      new THREE.Vector3(s * 0.175, KNOT_Y + 0.038, bz + 0.018),
      new THREE.Vector3(s * 0.152, KNOT_Y - 0.026, bz + 0.008),
      new THREE.Vector3(s * 0.058, KNOT_Y - 0.012, bz + 0.030),
      new THREE.Vector3(0, KNOT_Y, bz),
    ], false);
    geos.push(makeFlatRibbon(outerLoop, (t) => 0.030 + Math.sin(t * Math.PI) * 0.048, 30, 6, (t) => s * 0.18 * Math.sin(t * Math.PI)));

    const innerLoop = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, KNOT_Y - 0.006, bz + 0.004),
      new THREE.Vector3(s * 0.068, KNOT_Y - 0.034, bz + 0.054),
      new THREE.Vector3(s * 0.140, KNOT_Y - 0.062, bz + 0.034),
      new THREE.Vector3(s * 0.100, KNOT_Y - 0.086, bz + 0.010),
      new THREE.Vector3(s * 0.032, KNOT_Y - 0.032, bz + 0.018),
      new THREE.Vector3(0, KNOT_Y - 0.006, bz + 0.004),
    ], false);
    geos.push(makeFlatRibbon(innerLoop, (t) => 0.026 + Math.sin(t * Math.PI) * 0.036, 24, 5, (t) => -s * 0.24 * Math.sin(t * Math.PI)));

    const tailPts = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.018, KNOT_Y - 0.014, bz + 0.010),
      new THREE.Vector3(s * 0.052, KNOT_Y - 0.098, bz + 0.048),
      new THREE.Vector3(s * 0.094, KNOT_Y - 0.190, bz + 0.040),
      new THREE.Vector3(s * 0.124, KNOT_Y - 0.272, bz + 0.058),
    ]);
    geos.push(makeFlatRibbon(tailPts, (t) => lerp(0.038, 0.050, t), 22, 5, (t) => s * (0.28 + t * 0.45)));
  }

  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  geos.forEach((g) => { if (g.index) g.dispose(); });
  const merged = mergeGeometries(nonIndexed, false);
  nonIndexed.forEach((g) => g.dispose());

  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

/** 3. Bolder 22-Fold Accordion-Pleated Kraft Paper Cone (matches reference frame_005.jpg proportions!) */
function buildKraftCone(mat) {
  const rows = 36;
  const cols = 196;
  const folds = 22;
  const r0 = 0.070;
  const r1 = 0.388; // bolder flared florist fan!
  const pleatAmp = 0.036;

  const pos = [];
  const uv = [];
  const col = [];
  const idx = [];

  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols;
      const a = u * Math.PI * 2;
      const bend = folds * u + 0.12 * Math.sin(3 * a + 0.6);
      const frac = bend - Math.floor(bend);
      const pleat = 2.0 * Math.abs(frac - 0.5);

      const frontFactor = 0.5 + 0.5 * Math.cos(a);
      const cornerWave = 0.068 * Math.sin(a * 2.0 - 1.57) + 0.044 * Math.cos(a * 4.0) + 0.018 * Math.sin(a * 7.0 + 0.4);
      const hCone = lerp(0.585, 0.435, Math.pow(frontFactor, 1.55)) + cornerWave;

      const flare = 1.0 + Math.pow(t, 2.2) * 0.13 * (1.0 - frontFactor * 0.32);
      const radius = (r0 + (r1 - r0) * Math.pow(t, 0.80) + pleatAmp * (pleat - 0.5) * (0.22 + t * 0.94)) * flare;
      const y = KNOT_Y - 0.01 + hCone * t;

      pos.push(Math.sin(a) * radius, y, Math.cos(a) * radius);
      uv.push(u * 3.0, t);

      const creaseDark = 1.0 - 0.40 * Math.exp(-Math.pow(pleat / 0.14, 2.0));
      const shade = clamp((0.50 + 0.44 * pleat + 0.15 * t) * creaseDark, 0.24, 1.12);
      const edgeSnow = Math.max(0, (t - 0.93) / 0.07) * 0.38;
      col.push(
        clamp(shade + edgeSnow, 0, 1),
        clamp(shade * 0.96 + edgeSnow, 0, 1),
        clamp(shade * 0.88 + edgeSnow * 1.12, 0, 1)
      );
    }
  }

  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 4. Crinkled Pearl-White Tissue Paper Inner Liner peeking behind the kraft V-neck */
function buildTissueLiner(mat) {
  const geos = [];
  const sheets = 6;
  for (let s = 0; s < sheets; s++) {
    const aCenter = (s / sheets) * Math.PI * 2 + 0.42;
    const span = 1.25;
    const rows = 14, cols = 20;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      for (let j = 0; j <= cols; j++) {
        const u = j / cols;
        const a = aCenter + (u - 0.5) * span;
        const crinkle = Math.sin(a * 17.0 + s * 2.1 + t * 5.0) * 0.015 + Math.cos(t * 11.0 + u * 9.0 + s) * 0.012;
        const baseR = lerp(0.125, 0.348, Math.pow(t, 0.85)) + crinkle;
        const frontLow = (0.5 + 0.5 * Math.cos(a)) * 0.088;
        const topWave = Math.sin(u * Math.PI) * 0.078 + Math.sin(u * Math.PI * 5.0 + s) * 0.018;
        const y = KNOT_Y + 0.16 + t * (0.49 - frontLow) + t * topWave;
        pos.push(Math.sin(a) * baseR, y, Math.cos(a) * baseR);
        uv.push(u, t);
      }
    }
    const stride = cols + 1;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    geos.push(g.toNonIndexed());
    g.dispose();
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** 5. Curved Ruscus / Kokina botanical leaf blade (shorter, fuller, rounder silhouette!) */
function createRuscusLeafGeo() {
  const rows = 7, cols = 4;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    const width = Math.sin(Math.pow(t, 0.70) * Math.PI) * 0.028 * (1.0 - 0.12 * t);
    const len = t * 0.098;
    const arch = Math.sin(t * Math.PI) * 0.016 - t * t * 0.020;
    for (let j = 0; j <= cols; j++) {
      const u = j / cols - 0.5;
      const cup = Math.abs(u) * 0.008;
      pos.push(u * width * 2.0, len, arch + cup);
      uv.push(u + 0.5, t);
    }
  }
  const stride = cols + 1;
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const a = i * stride + j, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 6. Feathery 5-Leaflet Evergreen Spruce/Fir Sprig (replaces spiky black cones!) */
function createSpruceSprigGeo() {
  const geos = [];
  const makeBlade = (len, w, pitch, roll, yOff) => {
    const g = new THREE.ConeGeometry(w, len, 4, 1);
    g.translate(0, len * 0.5, 0);
    g.scale(1.0, 1.0, 0.35);
    g.rotateZ(roll);
    g.rotateX(pitch);
    g.translate(0, yOff, 0);
    return g.toNonIndexed();
  };
  // Center leader + 2 pairs of angled side needles = charming airy winter sprig!
  geos.push(makeBlade(0.088, 0.009, 0.06, 0.0, 0.0));
  geos.push(makeBlade(0.062, 0.0075, 0.14, 0.62, 0.022));
  geos.push(makeBlade(0.062, 0.0075, 0.14, -0.62, 0.022));
  geos.push(makeBlade(0.048, 0.0065, 0.22, 0.72, 0.045));
  geos.push(makeBlade(0.048, 0.0065, 0.22, -0.72, 0.045));
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

/** 7. Sculpted Dried Orange Slice disc */
function buildOrangeSlice(matFace, matRind, radius = 0.068, thickness = 0.012) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, thickness, 32, 1),
    [matRind, matFace, matFace]
  );
  body.rotation.x = Math.PI * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  return group;
}

/** 8. Solid-Core Fibonacci Pine Cone (46 overlapping curved wooden scales + dark chestnut core!) */
function buildPineCone(scaleMat, coreMat, radius = 0.056, height = 0.116) {
  const grp = new THREE.Group();
  // Dense dark woody inner core eliminates hollow gaps between scales
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.66, 12, 10), coreMat);
  core.scale.set(0.95, (height * 0.44) / (radius * 0.66), 0.95);
  core.position.y = height * 0.03;
  grp.add(core);

  const scaleGeo = new THREE.SphereGeometry(1, 7, 5);
  scaleGeo.scale(0.025, 0.030, 0.0085);
  const p = scaleGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setZ(i, z + (y + 0.02) * 0.28 + (x * x) * 16.0);
  }
  scaleGeo.computeVertexNormals();

  const count = 46;
  const mesh = new THREE.InstancedMesh(scaleGeo, scaleMat, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const golden = 2.3999632297;

  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const angle = i * golden;
    const prof = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.90 + 0.20 * (1.0 - t);
    const r = radius * prof * 0.72;
    const y = (t - 0.45) * height;
    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.lookAt(Math.cos(angle) * (r + 0.25), y + lerp(0.04, 0.16, t), Math.sin(angle) * (r + 0.25));
    const s = lerp(1.06, 0.56, t);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  grp.add(mesh);
  return grp;
}

/** 9. Real 3D Copper Fairy-Light Wire + 56 Miniature Glass Teardrop LED Bulbs + 56 Synchronized HDR Halo Points (4 Channels!) */
function buildFairyLightString(bearPockets) {
  const grp = new THREE.Group();
  grp.name = 'FairyLightString';
  const rand = mulberry(9431);

  // Build an organic 360° helical garland wire weaving snugly around the kokina bouquet crown!
  const wirePts = [];
  const totalBulbSlots = 56;
  const turns = 3.25;
  const pathSamples = 140;
  for (let i = 0; i <= pathSamples; i++) {
    const t = i / pathSamples;
    const angle = t * Math.PI * 2.0 * turns + 0.35;
    const y = lerp(0.84, 1.38, t) + Math.sin(angle * 2.0) * 0.028;
    // Dome profile radius matching bouquet outer berry surface
    const relY = clamp((y - DOME_CENTER.y) / 0.39, -0.85, 0.96);
    let r = Math.sqrt(Math.max(0.08, 1.0 - relY * relY * 0.80)) * 0.378 + Math.sin(t * 27.0) * 0.012;
    const pt = new THREE.Vector3(Math.sin(angle) * r, y, Math.cos(angle) * r);

    // Tuck the wire cleanly *behind* plush bear bodies/shoulders so it NEVER crosses any face, eye, forehead, or bow!
    let tuckedBehindBear = false;
    for (const bp of bearPockets) {
      const d = pt.distanceTo(bp.pos);
      if (d < 0.215) {
        tuckedBehindBear = true;
        break;
      }
      const toPt = pt.clone().sub(bp.pos);
      const along = toPt.dot(bp.fwd);
      if (along > -0.05 && along < 0.22 && toPt.length() < 0.235) {
        tuckedBehindBear = true;
        break;
      }
    }
    if (tuckedBehindBear) {
      pt.x *= 0.62;
      pt.z *= 0.62;
    }
    wirePts.push(pt);
  }
  const wireCurve = new THREE.CatmullRomCurve3(wirePts);

  // Ultra-delicate foliage-toned micro wire that freezes seamlessly with the bouquet!
  const wireGeo = new THREE.TubeGeometry(wireCurve, 180, 0.0014, 5, false);
  const wireMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x263222,
    metalness: 0.55,
    roughness: 0.50,
  }), { snowDust: 0.14, frostStrength: 0.96, cacheKey: 'bk_wire_v2' });
  const wireMesh = new THREE.Mesh(wireGeo, wireMat);
  grp.add(wireMesh);

  // 56 wire-mounted bulbs + 26 curated front-crown berry-tucked LED bulbs (zero bear face overlap, matches back sparkle!)
  const extraBulbSpots = [
    [-0.02, 1.34, 0.18], [0.09, 1.30, 0.20], [-0.14, 1.30, 0.17], [0.22, 1.24, 0.16],
    [-0.24, 1.22, 0.12], [0.04, 1.21, 0.29], [-0.04, 1.13, 0.34], [0.03, 1.03, 0.36],
    [0.14, 1.14, 0.29], [-0.19, 0.96, 0.28], [0.28, 1.07, 0.21], [-0.07, 0.86, 0.34],
    [0.11, 0.84, 0.36], [-0.28, 1.10, 0.22], [0.29, 0.92, 0.24], [0.01, 1.39, 0.07],
    [-0.12, 1.36, 0.08], [0.14, 1.34, 0.06], [0.07, 1.09, 0.34], [-0.03, 1.26, 0.25],
    [0.24, 1.16, 0.22], [-0.20, 0.84, 0.29], [0.33, 1.01, 0.13], [-0.30, 1.18, 0.08],
    [0.02, 0.95, 0.36], [-0.14, 0.91, 0.32],
  ];
  const totalSlots = totalBulbSlots + extraBulbSpots.length;
  const bulbGeo = new THREE.SphereGeometry(0.0086, 10, 8);
  bulbGeo.scale(0.84, 1.30, 0.84);
  const chanArr = new Float32Array(totalSlots);
  const seedArr = new Float32Array(totalSlots);
  const haloPos = new Float32Array(totalSlots * 3);

  const dummy = new THREE.Object3D();
  const bulbMatrices = [];
  for (let i = 0; i < totalBulbSlots; i++) {
    const t = (i + 0.5) / totalBulbSlots;
    const p = wireCurve.getPointAt(t);
    const tangent = wireCurve.getTangentAt(t);
    const outward = p.clone().sub(DOME_CENTER).normalize();
    const bPos = p.clone().addScaledVector(outward, 0.012);
    bPos.y -= 0.004;

    const hidden = bearPockets.some((bp) => bPos.distanceTo(bp.pos) < 0.155);
    chanArr[i] = i % 4;
    seedArr[i] = rand();

    haloPos[i * 3] = bPos.x;
    haloPos[i * 3 + 1] = bPos.y;
    haloPos[i * 3 + 2] = bPos.z;

    dummy.position.copy(bPos);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outward.clone().addScaledVector(tangent, 0.25).normalize());
    dummy.scale.setScalar(hidden ? 0.001 : (0.86 + rand() * 0.26));
    dummy.updateMatrix();
    bulbMatrices.push(dummy.matrix.clone());
  }

  extraBulbSpots.forEach(([ex, ey, ez], k) => {
    const idx = totalBulbSlots + k;
    const bPos = new THREE.Vector3(ex, ey, ez);
    const blocked = insideBearPocket(bPos, bearPockets, 0.005, true);
    const outward = bPos.clone().sub(DOME_CENTER).normalize();
    chanArr[idx] = k % 4;
    seedArr[idx] = rand();

    haloPos[idx * 3] = bPos.x;
    haloPos[idx * 3 + 1] = bPos.y;
    haloPos[idx * 3 + 2] = bPos.z;

    dummy.position.copy(bPos);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), outward);
    dummy.scale.setScalar(blocked ? 0.001 : (0.90 + rand() * 0.24));
    dummy.updateMatrix();
    bulbMatrices.push(dummy.matrix.clone());
  });

  bulbGeo.setAttribute('aChan', new THREE.InstancedBufferAttribute(chanArr, 1));
  bulbGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seedArr, 1));

  // Metal-safe 3D glass bulb shader: frosted silver when frozen, near-invisible glossy bead when OFF, warm twinkling filament when ON!
  const bulbMat = new THREE.ShaderMaterial({
    uniforms: {
      uLedCh: U.uLedCh,
      uLedMode: U.uLedMode,
      uTime: U.uTime,
      uGrow: U.uGrow,
      uThaw: U.uThaw,
      uDoom: U.uDoom,
      uBurnY: U.uBurnY,
    },
    vertexShader: /* glsl */`
      attribute float aChan;
      attribute float aSeed;
      uniform float uGrow;
      varying float vCh;
      varying float vSeed;
      varying float vWY;
      varying vec3 vNormalV;
      varying vec3 vViewV;
      varying float vVis;
      void main() {
        vCh = aChan;
        vSeed = aSeed;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWY = wp.y;
        float hNorm = clamp(wp.y / 1.48, 0.0, 1.0);
        vVis = smoothstep(hNorm - 0.06, hNorm + 0.06, uGrow * 1.15);
        vec4 mv = viewMatrix * wp;
        vViewV = normalize(-mv.xyz);
        vNormalV = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform vec4 uLedCh;
      uniform float uLedMode, uTime, uThaw, uDoom, uBurnY;
      varying float vCh, vSeed, vWY, vVis;
      varying vec3 vNormalV, vViewV;
      void main() {
        if (vVis < 0.05) discard;
        if (uDoom > 0.01 && vWY > uBurnY + 0.01) discard;
        float lvl = uLedCh.x;
        if (vCh > 0.5 && vCh < 1.5) lvl = uLedCh.y;
        else if (vCh > 1.5 && vCh < 2.5) lvl = uLedCh.z;
        else if (vCh > 2.5) lvl = uLedCh.w;

        float ndv = clamp(abs(dot(normalize(vNormalV), normalize(vViewV))), 0.0, 1.0);
        float fres = pow(max(1.0 - ndv, 0.0), 3.0);
        vec3 frozenGlass = vec3(0.42, 0.56, 0.78) + vec3(0.45, 0.62, 0.88) * fres;
        vec3 warmGlassOff = vec3(0.05, 0.06, 0.04) + vec3(0.16, 0.14, 0.11) * fres;
        vec3 glassOff = mix(frozenGlass, warmGlassOff, uThaw);

        // Warm champagne gold (ch 0,2) & cozy amber gold (ch 1,3) for lively festive shimmer
        vec3 warmA = vec3(3.15, 2.08, 0.76);
        vec3 warmB = vec3(3.25, 2.48, 1.24);
        vec3 litCol = mix(warmA, warmB, (vCh < 0.5 || (vCh > 1.5 && vCh < 2.5)) ? 0.78 : 0.18);
        float breath = 0.94 + 0.06 * sin(uTime * 2.2 + vSeed * 18.0);
        vec3 col = mix(glassOff, litCol * breath * (0.68 + 0.62 * ndv), clamp(lvl, 0.0, 1.0));
        if (uDoom > 0.01) {
          float rim = smoothstep(uBurnY - 0.10, uBurnY + 0.01, vWY);
          col = mix(col, vec3(0.45, 2.85, 0.95), rim);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  const bulbMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, totalSlots);
  bulbMatrices.forEach((m, i) => bulbMesh.setMatrixAt(i, m));
  bulbMesh.instanceMatrix.needsUpdate = true;
  grp.add(bulbMesh);

  // 56 Synchronized Additive HDR Bokeh Halos directly over each bulb!
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3));
  haloGeo.setAttribute('aChan', new THREE.BufferAttribute(chanArr, 1));
  haloGeo.setAttribute('aSeed', new THREE.BufferAttribute(seedArr, 1));

  const haloMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uLedCh: U.uLedCh,
      uTime: U.uTime,
      uPr: { value: 1.0 },
      uGrow: U.uGrow,
      uDoom: U.uDoom,
      uBurnY: U.uBurnY,
    },
    vertexShader: /* glsl */`
      attribute float aChan;
      attribute float aSeed;
      uniform vec4 uLedCh;
      uniform float uTime, uPr, uGrow, uDoom, uBurnY;
      varying float vBright;
      varying float vSeed;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec4 mv = viewMatrix * wp;
        float lvl = uLedCh.x;
        if (aChan > 0.5 && aChan < 1.5) lvl = uLedCh.y;
        else if (aChan > 1.5 && aChan < 2.5) lvl = uLedCh.z;
        else if (aChan > 2.5) lvl = uLedCh.w;

        float hNorm = clamp(position.y / 1.48, 0.0, 1.0);
        float gVis = smoothstep(hNorm - 0.05, hNorm + 0.05, uGrow * 1.15);
        float doomMask = uDoom > 0.01 ? (1.0 - smoothstep(uBurnY - 0.04, uBurnY + 0.02, wp.y)) * (1.0 - smoothstep(0.0, 0.16, uDoom)) : 1.0;
        float twinkle = 0.92 + 0.08 * sin(uTime * 2.8 + aSeed * 15.0);
        vBright = lvl * gVis * doomMask * twinkle;
        vSeed = aSeed;
        float sz = mix(4.0, 42.0, clamp(vBright, 0.0, 1.0)) * uPr;
        gl_PointSize = clamp(sz / max(-mv.z, 0.5), 0.0, 56.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vBright, vSeed;
      void main() {
        if (vBright < 0.02) discard;
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = exp(-d * d * 10.5);
        float halo = exp(-d * d * 2.4) * 0.58;
        vec3 col = mix(vec3(2.95, 1.82, 0.54), vec3(3.30, 2.38, 1.08), vSeed);
        float a = (core + halo) * vBright;
        gl_FragColor = vec4(col * a, a);
      }`,
  });

  const halos = new THREE.Points(haloGeo, haloMat);
  halos.renderOrder = 4;
  grp.add(halos);

  return { group: grp, wireMesh, haloMat };
}

export function buildBouquet(textures, bearPockets = []) {
  const group = new THREE.Group();
  group.name = 'KokinaBouquet';

  // ---- Shared Frost/Thaw-Enabled PBR Materials ----
  const stemMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x1b3a22, roughness: 0.78, metalness: 0.0,
  }), { snowDust: 0.12, frostStrength: 0.96, cacheKey: 'bk_stem_v2' });

  const ribbonMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    map: textures.ribbonColor, bumpMap: textures.ribbonBump, bumpScale: 0.008,
    roughness: 0.32, metalness: 0.12, side: THREE.DoubleSide,
  }), { snowDust: 0.14, frostStrength: 0.95, cacheKey: 'bk_ribbon_v2' });

  const kraftMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    map: textures.kraftColor, bumpMap: textures.kraftBump, bumpScale: 0.012,
    vertexColors: true, roughness: 0.84, metalness: 0.02, side: THREE.DoubleSide,
  }), { isPaper: true, snowDust: 0.24, frostStrength: 0.96, cacheKey: 'bk_kraft_v2' });

  const tissueMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0xe6eaf0, bumpMap: textures.tissueBump, bumpScale: 0.018,
    roughness: 0.72, metalness: 0.02, side: THREE.DoubleSide,
  }), { isPaper: true, snowDust: 0.38, frostStrength: 0.94, cacheKey: 'bk_tissue_v2' });

  const coreMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x0e2818, bumpMap: textures.leafBump, bumpScale: 0.012, roughness: 0.88,
  }), { snowDust: 0.18, frostStrength: 0.98, cacheKey: 'bk_core_v2' });

  const leafMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    map: textures.leafColor, bumpMap: textures.leafBump, bumpScale: 0.008,
    roughness: 0.42, metalness: 0.04, side: THREE.DoubleSide,
  }), { snowDust: 0.38, frostStrength: 0.96, cacheKey: 'bk_leaf_v2' });

  const needleMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x1c4a2e, roughness: 0.60, metalness: 0.02,
  }), { snowDust: 0.46, frostStrength: 0.96, cacheKey: 'bk_needle_v2' });

  const berryMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0xbc0d21, roughness: 0.14, metalness: 0.06,
  }), { isBerry: true, snowDust: 0.44, frostStrength: 0.95, cacheKey: 'bk_berry_v2' });

  const fallenBerryMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0xbe1024, roughness: 0.14, metalness: 0.05,
  }), { isBerry: true, snowDust: 0.32, frostStrength: 0.94, groundMode: true, cacheKey: 'bk_fallen_berry_v2' });

  const orangeFaceMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    map: textures.orangeColor, bumpMap: textures.orangeBump, bumpScale: 0.016,
    roughness: 0.40, metalness: 0.02,
  }), { snowDust: 0.18, frostStrength: 0.95, cacheKey: 'bk_orange_face_v2' });

  const orangeRindMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x8f430b, roughness: 0.66, metalness: 0.02,
  }), { snowDust: 0.24, frostStrength: 0.95, cacheKey: 'bk_orange_rind_v2' });

  const pineMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    map: textures.pineScaleColor, bumpMap: textures.pineScaleBump, bumpScale: 0.012,
    roughness: 0.78, metalness: 0.02,
  }), { snowDust: 0.50, frostStrength: 0.96, cacheKey: 'bk_pine_v2' });

  const pineCoreMat = injectFrostThaw(new THREE.MeshStandardMaterial({
    color: 0x26140c, roughness: 0.94,
  }), { snowDust: 0.05, frostStrength: 0.96, cacheKey: 'bk_pine_core_v2' });

  // ---- Structural Layers (stored for choreographed fan-open emergence!) ----
  const stemsMesh = buildStems(stemMat);
  const ribbonObj = buildRibbon(ribbonMat);
  const kraftMesh = buildKraftCone(kraftMat);
  const tissueMesh = buildTissueLiner(tissueMat);
  group.add(stemsMesh);
  group.add(ribbonObj);
  group.add(kraftMesh);
  group.add(tissueMesh);

  // Deep shadowed inner core (strictly smaller than foliage/berries so no smooth sphere ever shows!)
  const innerCore = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 18), coreMat);
  innerCore.scale.set(1.04, 1.05, 0.98);
  innerCore.position.set(0, 0.99, 0);
  innerCore.receiveShadow = true;
  group.add(innerCore);

  // ---- 5 Caramelized Dried Orange Slices (clean sightlines, clear of all 4 plush bears!) ----
  const orangeSpecs = [
    { pos: [-0.255, 0.875, 0.245], rot: [0.18, -0.68, 0.14], r: 0.068 },  // Left-front lower
    { pos: [0.025, 0.895, 0.358], rot: [0.22, 0.08, -0.08], r: 0.068 },   // Center-front hero
    { pos: [0.175, 1.255, 0.195], rot: [-0.26, 0.48, 0.16], r: 0.066 },   // Upper-right crown
    { pos: [-0.165, 1.135, -0.285], rot: [0.20, 2.52, 0.10], r: 0.066 },  // Back-left 360°
    { pos: [0.245, 0.955, -0.215], rot: [0.12, -2.35, -0.12], r: 0.066 }, // Back-right 360°
  ];
  const featurePockets = [];
  orangeSpecs.forEach((o) => {
    const slice = buildOrangeSlice(orangeFaceMat, orangeRindMat, o.r, 0.012);
    slice.position.set(o.pos[0], o.pos[1], o.pos[2]);
    slice.rotation.set(o.rot[0], o.rot[1], o.rot[2]);
    group.add(slice);
    const nrm = new THREE.Vector3(0, 0, 1).applyEuler(new THREE.Euler(o.rot[0], o.rot[1], o.rot[2])).normalize();
    featurePockets.push({ pos: slice.position.clone(), r: o.r + 0.016, normal: nrm });
  });

  // ---- 5 Dense Solid-Core Fibonacci Pine Cones ----
  const coneSpecs = [
    { pos: [-0.105, 0.945, 0.315], rot: [1.05, -0.35, 0.15], r: 0.056, h: 0.114 },
    { pos: [0.305, 1.075, 0.125], rot: [0.88, 1.15, -0.18], r: 0.054, h: 0.110 },
    { pos: [-0.015, 1.295, 0.110], rot: [0.42, 0.25, 0.12], r: 0.054, h: 0.106 },
    { pos: [-0.220, 0.955, -0.230], rot: [1.08, -2.25, 0.15], r: 0.056, h: 0.114 },
    { pos: [0.190, 1.210, -0.215], rot: [0.75, 2.38, -0.12], r: 0.054, h: 0.110 },
  ];
  coneSpecs.forEach((c) => {
    const cone = buildPineCone(pineMat, pineCoreMat, c.r, c.h);
    cone.position.set(c.pos[0], c.pos[1], c.pos[2]);
    cone.rotation.set(c.rot[0], c.rot[1], c.rot[2]);
    group.add(cone);
    featurePockets.push({ pos: cone.position.clone(), r: c.r + 0.018, normal: null });
  });

  // ---- Kokina (Ruscus) Leaves (InstancedMesh, 430 dense lush overlapping blades!) ----
  const rand = mulberry(4409);
  const dummy = new THREE.Object3D();
  const leafGeo = createRuscusLeafGeo();
  const leafCount = 430;
  const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  leafMesh.castShadow = true;
  leafMesh.receiveShadow = true;
  let li = 0, guard = 0;
  while (li < leafCount && guard < 6000) {
    guard++;
    const a = rand() * Math.PI * 2;
    const isInner = li >= 240;
    const isHalo = li < 72;
    const elev = isHalo ? lerp(0.05, 1.32, rand()) : lerp(-0.22, 1.50, rand());
    const r = isInner ? lerp(0.18, 0.27, rand()) : isHalo ? lerp(0.32, 0.37, rand()) : lerp(0.24, 0.33, rand());
    const pt = new THREE.Vector3(
      Math.cos(elev) * Math.sin(a) * r,
      DOME_CENTER.y + Math.sin(elev) * r * 1.04,
      Math.cos(elev) * Math.cos(a) * r
    );
    if (pt.y < 0.74 || pt.y > 1.40) continue;
    // Allow inner cushion leaves close behind bears while keeping faces completely clear!
    if (insideBearPocket(pt, bearPockets, isInner ? -0.025 : 0.008, !isInner)) continue;
    const out = pt.clone().sub(DOME_CENTER).normalize();
    const tip = pt.clone().addScaledVector(out, 0.085);
    if (blocksFeature(pt, featurePockets, 0.018) || blocksFeature(tip, featurePockets, 0.020)) continue;

    dummy.position.copy(pt);
    out.y += isHalo ? 0.14 : 0.08;
    out.x += (rand() - 0.5) * 0.38;
    out.z += (rand() - 0.5) * 0.38;
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), out.normalize());
    dummy.rotateY((rand() - 0.5) * 1.8);
    const s = isHalo ? lerp(0.95, 1.35, rand()) : isInner ? lerp(0.95, 1.25, rand()) : lerp(0.78, 1.16, rand());
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leafMesh.setMatrixAt(li, dummy.matrix);
    li++;
  }
  leafMesh.count = li;
  leafMesh.instanceMatrix.needsUpdate = true;
  group.add(leafMesh);

  // ---- Feathery Branching Evergreen Spruce Sprigs (InstancedMesh, 250 airy fans!) ----
  const sprigGeo = createSpruceSprigGeo();
  const sprigCount = 250;
  const sprigMesh = new THREE.InstancedMesh(sprigGeo, needleMat, sprigCount);
  sprigMesh.castShadow = false;
  sprigMesh.receiveShadow = true;
  let ni = 0; guard = 0;
  while (ni < sprigCount && guard < 4500) {
    guard++;
    const a = rand() * Math.PI * 2;
    const elev = lerp(-0.10, 1.48, rand());
    const r = lerp(0.24, 0.375, rand());
    const pt = new THREE.Vector3(
      Math.cos(elev) * Math.sin(a) * r,
      DOME_CENTER.y + Math.sin(elev) * r * 1.04,
      Math.cos(elev) * Math.cos(a) * r
    );
    if (pt.y < 0.76) continue;
    if (insideBearPocket(pt, bearPockets, 0.012, true)) continue;
    const dir = pt.clone().sub(DOME_CENTER).normalize();
    dir.x += (rand() - 0.5) * 0.45;
    dir.y += 0.12 + rand() * 0.25;
    dir.z += (rand() - 0.5) * 0.45;
    dir.normalize();
    const tip = pt.clone().addScaledVector(dir, 0.085);
    if (blocksFeature(pt, featurePockets, 0.022) || blocksFeature(tip, featurePockets, 0.026)) continue;

    dummy.position.copy(pt);
    dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    dummy.rotateY(rand() * Math.PI * 2);
    const s = lerp(0.95, 1.42, rand());
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    sprigMesh.setMatrixAt(ni, dummy.matrix);
    ni++;
  }
  sprigMesh.count = ni;
  sprigMesh.instanceMatrix.needsUpdate = true;
  group.add(sprigMesh);

  // ---- Lush Ruby-Red Kokina Berry Clusters ALL THE WAY across the rounded dome (48 clusters!) ----
  const berryGeo = new THREE.SphereGeometry(0.0255, 14, 11);
  const seeds = [
    // Front center, bridge between bears & lower edge
    [0.01, 1.07, 0.35], [-0.07, 1.05, 0.34], [0.06, 1.19, 0.31], [0.24, 1.13, 0.24],
    [-0.22, 1.18, 0.18], [0.10, 0.86, 0.36], [-0.15, 0.84, 0.32], [0.29, 0.88, 0.20],
    [-0.27, 0.96, 0.22], [0.27, 0.97, 0.28], [-0.02, 1.16, 0.33], [0.12, 1.11, 0.33],
    [0.00, 1.24, 0.26], [-0.04, 1.00, 0.34], [0.03, 0.98, 0.32], [0.02, 1.12, 0.35],
    [-0.08, 1.28, 0.22], [0.10, 1.26, 0.23],
    // Rich UPPER CROWN clusters
    [0.08, 1.33, 0.18], [-0.10, 1.33, 0.15], [0.01, 1.38, 0.05], [-0.18, 1.30, 0.07],
    [0.19, 1.30, 0.03], [0.06, 1.39, -0.05], [-0.09, 1.37, -0.08], [0.01, 1.41, 0.00],
    [0.14, 1.35, -0.13], [-0.16, 1.32, -0.14], [0.26, 1.25, -0.04], [-0.26, 1.25, -0.02],
    // Sides
    [0.33, 0.97, 0.05], [-0.32, 1.17, 0.01], [0.34, 1.15, -0.06], [-0.32, 1.03, -0.12],
    [0.33, 1.05, 0.18], [-0.26, 0.97, -0.04],
    // Back 360° full lush coverage
    [-0.06, 1.26, -0.26], [0.16, 1.12, -0.31], [-0.16, 1.05, -0.32], [0.01, 0.89, -0.33],
    [0.26, 0.88, -0.24], [-0.25, 0.88, -0.22], [0.23, 1.24, -0.14], [-0.23, 1.25, -0.12],
    [0.04, 0.96, -0.32], [-0.09, 1.17, -0.30], [0.18, 0.99, -0.29], [0.02, 1.29, -0.21],
  ];

  const clusterCenters = [];
  seeds.forEach((s) => {
    const v = new THREE.Vector3(s[0], s[1], s[2]);
    if (!insideBearPocket(v, bearPockets, -0.004, true)) {
      clusterCenters.push(v);
    }
  });

  const maxBerries = clusterCenters.length * 9;
  const berryMesh = new THREE.InstancedMesh(berryGeo, berryMat, maxBerries);
  berryMesh.castShadow = true;
  berryMesh.receiveShadow = true;
  const berryColorTmp = new THREE.Color();
  let bi = 0;

  clusterCenters.forEach((cc) => {
    const perCluster = 7 + Math.floor(rand() * 3);
    for (let k = 0; k < perCluster; k++) {
      const a = (k / perCluster) * Math.PI * 2 + rand() * 0.5;
      const phi = (rand() - 0.35) * 1.4;
      const rr = 0.022 + rand() * 0.032;
      const pt = new THREE.Vector3(
        cc.x + Math.cos(phi) * Math.cos(a) * rr,
        cc.y + Math.sin(phi) * rr,
        cc.z + Math.cos(phi) * Math.sin(a) * rr
      );
      if (insideBearPocket(pt, bearPockets, -0.006, false)) continue;
      if (featurePockets.some((f) => pt.distanceTo(f.pos) < f.r * 0.78)) continue;
      dummy.position.copy(pt);
      const sc = lerp(0.76, 1.18, rand());
      dummy.scale.set(sc, sc * 0.95, sc);
      dummy.rotation.set(rand() * 3, rand() * 3, 0);
      dummy.updateMatrix();
      berryMesh.setMatrixAt(bi, dummy.matrix);
      berryColorTmp.setHSL(0.985 + (rand() - 0.5) * 0.02, 0.90 + rand() * 0.08, 0.36 + rand() * 0.14);
      berryMesh.setColorAt(bi, berryColorTmp);
      bi++;
    }
  });
  berryMesh.count = bi;
  berryMesh.instanceMatrix.needsUpdate = true;
  if (berryMesh.instanceColor) berryMesh.instanceColor.needsUpdate = true;
  group.add(berryMesh);

  // ---- 14 Organic Fallen Red Kokina Berries on the Snowy Ground ----
  const fallenMesh = new THREE.InstancedMesh(berryGeo, fallenBerryMat, 14);
  fallenMesh.castShadow = true;
  fallenMesh.receiveShadow = true;
  const fallenCoords = [
    [-0.42, 0.52], [-0.24, 0.58], [-0.09, 0.50], [0.06, 0.56], [0.22, 0.53],
    [0.39, 0.48], [0.51, 0.34], [-0.50, 0.25], [0.53, 0.08], [-0.46, -0.32],
    [0.32, -0.45], [-0.18, -0.52], [0.14, -0.49], [0.46, -0.22],
  ];
  fallenCoords.forEach(([fx, fz], i) => {
    const sc = lerp(0.90, 1.24, rand());
    dummy.position.set(fx, 0.022 * sc, fz);
    dummy.scale.set(sc, sc * 0.92, sc);
    dummy.rotation.set(rand() * 3, rand() * 3, 0);
    dummy.updateMatrix();
    fallenMesh.setMatrixAt(i, dummy.matrix);
  });
  fallenMesh.instanceMatrix.needsUpdate = true;
  group.add(fallenMesh);

  // ---- Real 3D Fairy Light String (copper wire + 56 glass teardrop bulbs + 56 HDR halos, 4 channels!) ----
  const fairy = buildFairyLightString(bearPockets);
  group.add(fairy.group);

  function update(T, pixelRatio, growT = 1.0) {
    fairy.haloMat.uniforms.uPr.value = pixelRatio;

    // Choreographed florist fan-opening animation during initial formation (growT: 0 -> 1)
    const paperOpen = easeOutCubic(clamp((growT - 0.14) / 0.56, 0, 1));
    const fanXZ = lerp(0.76, 1.0, paperOpen);
    kraftMesh.scale.set(fanXZ, 1.0, fanXZ);
    tissueMesh.scale.set(lerp(0.80, 1.0, paperOpen), 1.0, lerp(0.80, 1.0, paperOpen));

    const bowPop = easeOutCubic(clamp((growT - 0.10) / 0.34, 0, 1));
    ribbonObj.scale.setScalar(lerp(0.72, 1.0, bowPop));
  }

  return { group, fallenMesh, update };
}
