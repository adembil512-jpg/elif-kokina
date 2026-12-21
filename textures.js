// textures.js — 100% procedural high-resolution Canvas2D PBR textures (no external images!).
// Color maps use SRGBColorSpace; bump/roughness maps remain NoColorSpace (linear).
import * as THREE from 'three';
import { mulberry } from './core.js';

function finishTex(canvas, isColor = true, repeat = [1, 1], clampEdge = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clampEdge ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// 1. Corrugated warm kraft florist paper (color + bump)
function createKraftTextures() {
  const S = 512;
  const rand = mulberry(1041);
  const [cc, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#c0935c');
  grad.addColorStop(0.55, '#a87b47');
  grad.addColorStop(1, '#7a562f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  // Subtle vertical paper fibers & laid kraft lines
  for (let i = 0; i < S; i += 4) {
    const shade = Math.floor(116 + Math.sin(i * 0.4) * 14 + (rand() - 0.5) * 18);
    ctx.fillStyle = `rgba(${shade > 120 ? 255 : 40}, ${shade > 120 ? 225 : 22}, ${shade > 120 ? 175 : 8}, ${0.03 + rand() * 0.04})`;
    ctx.fillRect(i, 0, 2, S);
    bctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bctx.fillRect(i, 0, 2, S);
  }
  // Organic pulp speckles and fine hair fibers
  for (let i = 0; i < 4200; i++) {
    const x = rand() * S, y = rand() * S, len = 2 + rand() * 14;
    const ang = (rand() - 0.5) * 0.4 + Math.PI * 0.5;
    const dark = rand() > 0.45;
    ctx.strokeStyle = dark ? `rgba(68,42,18,${0.08 + rand() * 0.14})` : `rgba(232,198,146,${0.06 + rand() * 0.10})`;
    ctx.lineWidth = 0.6 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    bctx.strokeStyle = dark ? 'rgba(92,92,92,0.22)' : 'rgba(168,168,168,0.22)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bctx.stroke();
  }
  return {
    kraftColor: finishTex(cc, true, [2, 1]),
    kraftBump: finishTex(bc, false, [2, 1]),
  };
}

// 2. Crinkled pearl-white tissue paper liner bump
function createTissueBump() {
  const S = 512;
  const rand = mulberry(2083);
  const [bc, bctx] = makeCanvas(S, S);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) {
    const x = rand() * S, y = rand() * S, r = 18 + rand() * 68;
    const g = bctx.createRadialGradient(x, y, 2, x, y, r);
    const hi = rand() > 0.48 ? 225 : 42;
    g.addColorStop(0, `rgba(${hi},${hi},${hi},0.16)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.fillStyle = g;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();
  }
  for (let i = 0; i < 70; i++) {
    bctx.strokeStyle = rand() > 0.5 ? 'rgba(235,235,235,0.26)' : 'rgba(40,40,40,0.24)';
    bctx.lineWidth = 1 + rand() * 2;
    bctx.beginPath();
    const x0 = rand() * S, y0 = rand() * S;
    bctx.moveTo(x0, y0);
    bctx.quadraticCurveTo(x0 + (rand() - 0.5) * 140, y0 + (rand() - 0.5) * 140, x0 + (rand() - 0.5) * 200, y0 + (rand() - 0.5) * 200);
    bctx.stroke();
  }
  return finishTex(bc, false, [1, 1]);
}

// 3. Deep crimson-burgundy silk satin ribbon
function createRibbonTextures() {
  const S = 256;
  const rand = mulberry(3097);
  const [cc, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, '#6e0d20');
  grad.addColorStop(0.14, '#a61c36');
  grad.addColorStop(0.5, '#c22440');
  grad.addColorStop(0.86, '#9c1832');
  grad.addColorStop(1, '#5d0919');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  // Fine horizontal satin weft threads + stitched edges
  for (let y = 0; y < S; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,190,200,0.04)' : 'rgba(25,0,8,0.05)';
    ctx.fillRect(0, y, S, 1);
    const v = 122 + Math.floor(Math.sin(y * 1.1) * 12 + (rand() - 0.5) * 10);
    bctx.fillStyle = `rgb(${v},${v},${v})`;
    bctx.fillRect(0, y, S, 1);
  }
  // Subtle woven selvedge border ridges
  ctx.fillStyle = 'rgba(255,215,215,0.12)';
  ctx.fillRect(0, 8, S, 3);
  ctx.fillRect(0, S - 11, S, 3);
  bctx.fillStyle = '#cfcfcf';
  bctx.fillRect(0, 6, S, 7);
  bctx.fillRect(0, S - 13, S, 7);

  return {
    ribbonColor: finishTex(cc, true, [1, 1]),
    ribbonBump: finishTex(bc, false, [1, 1]),
  };
}

// 4. Dried Orange Slice (512x512 — matches reference frame_005.jpg caramelized amber citrus!)
function createOrangeSliceTextures() {
  const S = 512;
  const cx = S / 2, cy = S / 2;
  const rand = mulberry(4129);
  const [cc, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  // Warm amber base + caramelized outer rind
  const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 250);
  bg.addColorStop(0, '#f4d28b');
  bg.addColorStop(0.10, '#e39a28');
  bg.addColorStop(0.76, '#cc6e10');
  bg.addColorStop(0.84, '#f0d8a8');
  bg.addColorStop(0.91, '#cb7214');
  bg.addColorStop(1, '#7a3406');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, S, S);

  // Outer rind bump ring
  bctx.strokeStyle = '#ececec';
  bctx.lineWidth = 26;
  bctx.beginPath();
  bctx.arc(cx, cy, 224, 0, Math.PI * 2);
  bctx.stroke();

  // 10 realistic radial citrus segments with glistening amber pulp vesicles
  const segs = 10;
  for (let s = 0; s < segs; s++) {
    const a0 = (s / segs) * Math.PI * 2 + 0.045;
    const a1 = ((s + 1) / segs) * Math.PI * 2 - 0.045;
    const rIn = 34;
    const rOut = 200;

    // Rich translucent amber wedge interior
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0) * rIn, cy + Math.sin(a0) * rIn);
    ctx.arc(cx, cy, rOut, a0, a1);
    ctx.arc(cx, cy, rIn, a1, a0, true);
    ctx.closePath();
    const wGrad = ctx.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
    wGrad.addColorStop(0, '#e38f1c');
    wGrad.addColorStop(0.55, '#d66e0a');
    wGrad.addColorStop(0.88, '#c25706');
    wGrad.addColorStop(1, '#9c3e05');
    ctx.fillStyle = wGrad;
    ctx.fill();
    ctx.clip();

    // Fine radial pulp vesicles inside each segment
    for (let k = 0; k < 46; k++) {
      const a = a0 + rand() * (a1 - a0);
      const r0 = rIn + rand() * (rOut - rIn - 24);
      const len = 12 + rand() * 34;
      ctx.strokeStyle = rand() > 0.35
        ? `rgba(255, 198, 72, ${0.24 + rand() * 0.28})`
        : `rgba(110, 38, 0, ${0.22 + rand() * 0.24})`;
      ctx.lineWidth = 2.0 + rand() * 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a + (rand() - 0.5) * 0.04) * (r0 + len), cy + Math.sin(a + (rand() - 0.5) * 0.04) * (r0 + len));
      ctx.stroke();

      bctx.strokeStyle = rand() > 0.5 ? 'rgba(180,180,180,0.45)' : 'rgba(65,65,65,0.45)';
      bctx.lineWidth = 2.5;
      bctx.beginPath();
      bctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      bctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len));
      bctx.stroke();
    }
    ctx.restore();

    // Creamy-white pith divider spoke
    ctx.strokeStyle = 'rgba(246, 224, 174, 0.88)';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a0 - 0.045) * 16, cy + Math.sin(a0 - 0.045) * 16);
    ctx.lineTo(cx + Math.cos(a0 - 0.045) * 212, cy + Math.sin(a0 - 0.045) * 212);
    ctx.stroke();

    bctx.strokeStyle = '#efefef';
    bctx.lineWidth = 8;
    bctx.beginPath();
    bctx.moveTo(cx + Math.cos(a0 - 0.045) * 14, cy + Math.sin(a0 - 0.045) * 14);
    bctx.lineTo(cx + Math.cos(a0 - 0.045) * 214, cy + Math.sin(a0 - 0.045) * 214);
    bctx.stroke();
  }

  // White star pith center + caramelized outer skin ring
  const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
  cg.addColorStop(0, '#f5e2ba');
  cg.addColorStop(0.65, '#ebd09a');
  cg.addColorStop(1, 'rgba(235,208,154,0)');
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#e7c68b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#8d3f07';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(cx, cy, 232, 0, Math.PI * 2);
  ctx.stroke();

  // Rind dimple flecks
  for (let i = 0; i < 120; i++) {
    const a = rand() * Math.PI * 2;
    const r = 222 + (rand() - 0.5) * 14;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(65,24,0,0.45)' : 'rgba(235,148,40,0.35)';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.5 + rand() * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    orangeColor: finishTex(cc, true, [1, 1], true),
    orangeBump: finishTex(bc, false, [1, 1], true),
  };
}

// 5. Soft plush fleece / teddy bear fur micro bump & roughness
function createPlushTextures() {
  const S = 256;
  const rand = mulberry(5171);
  const [bc, bctx] = makeCanvas(S, S);
  const [rc, rctx] = makeCanvas(S, S);

  bctx.fillStyle = '#7e7e7e';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, S, S);

  // Tiny soft curly fleece tufts for unmistakable stuffed-animal plushness
  for (let i = 0; i < 3400; i++) {
    const x = rand() * S, y = rand() * S, r = 1.6 + rand() * 4.4;
    const bright = Math.floor(105 + rand() * 115);
    bctx.fillStyle = `rgba(${bright},${bright},${bright},0.30)`;
    bctx.beginPath();
    bctx.arc(x, y, r, 0, Math.PI * 2);
    bctx.fill();

    // Short directional soft fuzz strokes
    const ang = rand() * Math.PI * 2;
    bctx.strokeStyle = `rgba(${Math.min(255, bright + 35)},${Math.min(255, bright + 35)},${Math.min(255, bright + 35)},0.24)`;
    bctx.lineWidth = 1.1;
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.lineTo(x + Math.cos(ang) * r * 1.4, y + Math.sin(ang) * r * 1.4);
    bctx.stroke();

    const rv = Math.floor(185 + rand() * 58);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rctx.beginPath();
    rctx.arc(x, y, r * 1.2, 0, Math.PI * 2);
    rctx.fill();
  }

  return {
    plushBump: finishTex(bc, false, [2.5, 2.5]),
    plushRough: finishTex(rc, false, [2.5, 2.5]),
  };
}

// 6. Dark emerald Kokina (Ruscus) leaf texture
function createLeafTextures() {
  const S = 256;
  const [cc, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const g = ctx.createLinearGradient(0, S, 0, 0);
  g.addColorStop(0, '#0f2f1e');
  g.addColorStop(0.5, '#19492c');
  g.addColorStop(1, '#27613a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  // Subtle parallel botanical veins + central midrib
  for (let i = -8; i <= 8; i++) {
    const x = S / 2 + i * 14;
    ctx.strokeStyle = i === 0 ? 'rgba(98,158,104,0.45)' : 'rgba(65,122,72,0.18)';
    ctx.lineWidth = i === 0 ? 4.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(S / 2, S);
    ctx.quadraticCurveTo(x, S * 0.5, S / 2 + i * 3, 0);
    ctx.stroke();

    bctx.strokeStyle = i === 0 ? 'rgba(220,220,220,0.6)' : 'rgba(155,155,155,0.28)';
    bctx.lineWidth = i === 0 ? 5 : 1.5;
    bctx.beginPath();
    bctx.moveTo(S / 2, S);
    bctx.quadraticCurveTo(x, S * 0.5, S / 2 + i * 3, 0);
    bctx.stroke();
  }
  return {
    leafColor: finishTex(cc, true, [1, 1], true),
    leafBump: finishTex(bc, false, [1, 1], true),
  };
}

// 7. Chestnut-wood pinecone scale texture
function createPineScaleTextures() {
  const S = 128;
  const rand = mulberry(6203);
  const [cc, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);

  const g = ctx.createLinearGradient(0, S, 0, 0);
  g.addColorStop(0, '#2a160c');
  g.addColorStop(0.65, '#593622');
  g.addColorStop(0.90, '#7c553b');
  g.addColorStop(1, '#c5b8ad'); // lightly frosted woody tip
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const x = rand() * S;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(30,14,6,0.25)' : 'rgba(185,150,120,0.18)';
    ctx.lineWidth = 1 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, S);
    ctx.lineTo(S * 0.5 + (x - S * 0.5) * 0.72, 0);
    ctx.stroke();
    bctx.strokeStyle = rand() > 0.5 ? 'rgba(195,195,195,0.35)' : 'rgba(55,55,55,0.35)';
    bctx.beginPath();
    bctx.moveTo(x, S);
    bctx.lineTo(S * 0.5 + (x - S * 0.5) * 0.72, 0);
    bctx.stroke();
  }
  return {
    pineScaleColor: finishTex(cc, true, [1, 1], true),
    pineScaleBump: finishTex(bc, false, [1, 1], true),
  };
}

// 8. Soft crystalline winter snow ground bump
function createSnowBump() {
  const S = 512;
  const rand = mulberry(7247);
  const [bc, bctx] = makeCanvas(S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  // Soft wind-blown drifts
  for (let i = 0; i < 90; i++) {
    const x = rand() * S, y = rand() * S;
    const rx = 26 + rand() * 80, ry = 10 + rand() * 28;
    const v = rand() > 0.5 ? 215 : 55;
    const g = bctx.createRadialGradient(x, y, 1, x, y, rx);
    g.addColorStop(0, `rgba(${v},${v},${v},0.16)`);
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bctx.save();
    bctx.translate(x, y);
    bctx.scale(1, ry / rx);
    bctx.fillStyle = g;
    bctx.beginPath();
    bctx.arc(0, 0, rx, 0, Math.PI * 2);
    bctx.fill();
    bctx.restore();
  }
  // Fine ice sparkles
  for (let i = 0; i < 3600; i++) {
    const x = rand() * S, y = rand() * S;
    const v = rand() > 0.5 ? 240 : 40;
    bctx.fillStyle = `rgba(${v},${v},${v},${0.16 + rand() * 0.25})`;
    bctx.fillRect(x, y, 1.5, 1.5);
  }
  return finishTex(bc, false, [3, 3]);
}

export function createTextures() {
  return {
    ...createKraftTextures(),
    tissueBump: createTissueBump(),
    ...createRibbonTextures(),
    ...createOrangeSliceTextures(),
    ...createPlushTextures(),
    ...createLeafTextures(),
    ...createPineScaleTextures(),
    snowBump: createSnowBump(),
  };
}
