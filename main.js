// main.js — Standalone Mobile & Desktop Build for "Elif Aşkıma — Güneşim Ol" 360° Kokina & Plush Bears (three.js r187).
// Hardened for iOS Safari (Apple Metal), Android Chrome, WhatsApp/Instagram in-app browsers & Desktop.
import * as THREE from 'three';
import { motorKur, kip, Q } from './motor.js';
import { U, KEY_DIR, MOON_DIR, SUN_DIR, clamp, lerp, smooth, smoother } from './core.js';
import { createTextures } from './textures.js';
import { buildBears } from './bears.js';
import { buildBouquet } from './bouquet.js';
import { buildIceStage } from './ice_stage.js';
import { KokinaPost } from './post.js';
import { createKokinaAudio } from './audio.js';

const DEMO_CYCLE = 18.0;
const DEBUG = Q.has('debug');
const NOBLOOM = Q.has('nobloom');
const NOTEXT = Q.has('notext');
const SHOWUI = Q.has('showui');
const ORBIT_DEG = Q.has('orbit') ? parseFloat(Q.get('orbit')) || 0 : null;

// ---- Mobile Capability & Safe WebGL2 Post Detection ----
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && Math.min(innerWidth, innerHeight) < 920);
const maxPr = isMobile ? 1.35 : 1.5;

const renderer = new THREE.WebGLRenderer({
  antialias: kip.nopost || kip.masa || isMobile,
  powerPreference: 'high-performance',
});
const glCtx = renderer.getContext();
const hasHalfFloatRT = Boolean(
  glCtx.getExtension('EXT_color_buffer_half_float') || glCtx.getExtension('EXT_color_buffer_float')
);
const usePost = !kip.nopost && !kip.masa && hasHalfFloatRT;

renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = usePost ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = usePost ? 1.0 : 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
document.body.appendChild(renderer.domElement);

// ---- Scene & Dynamic Cold-Winter -> Golden-Sun Lighting Rig ----
const sahne = new THREE.Scene();
sahne.background = new THREE.Color(0x03050d);

const hemi = new THREE.HemisphereLight(0x7ca2dc, 0x161b2e, 0.72);
sahne.add(hemi);

const keyLight = new THREE.DirectionalLight(0xcbe2ff, 2.05);
keyLight.position.copy(KEY_DIR).multiplyScalar(3.6);
keyLight.castShadow = true;
const shadowRes = isMobile ? 512 : 1024;
keyLight.shadow.mapSize.set(shadowRes, shadowRes);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 8.0;
keyLight.shadow.camera.left = -1.0;
keyLight.shadow.camera.right = 1.0;
keyLight.shadow.camera.top = 1.6;
keyLight.shadow.camera.bottom = -0.2;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.014;
keyLight.shadow.intensity = 0.62;
sahne.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x9acbff, 1.55);
rimLight.position.copy(MOON_DIR).multiplyScalar(4.0);
sahne.add(rimLight);

const fillLight = new THREE.DirectionalLight(0x9db4dc, 0.55);
fillLight.position.set(-1.6, 0.4, 2.4);
sahne.add(fillLight);

const fairyPoint = new THREE.PointLight(0xffcf8a, 0.0, 3.6, 2.0);
fairyPoint.position.set(0.0, 1.18, 0.62);
sahne.add(fairyPoint);

const backFill = new THREE.DirectionalLight(0xffe1c2, 0.44);
backFill.position.set(0.8, 1.2, -2.8);
sahne.add(backFill);

const cHemiSkyCold = new THREE.Color(0x7ca2dc);
const cHemiSkyWarm = new THREE.Color(0xffe0ba);
const cHemiGndCold = new THREE.Color(0x161b2e);
const cHemiGndWarm = new THREE.Color(0x3a2018);
const cKeyCold = new THREE.Color(0xcbe2ff);
const cKeyWarm = new THREE.Color(0xffe4bc);
const cRimCold = new THREE.Color(0x8ec8ff);
const cRimWarm = new THREE.Color(0xffc992);
const cFillCold = new THREE.Color(0x9db4dc);
const cFillWarm = new THREE.Color(0xffcdb8);

const kamera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.08, 60);

const textures = createTextures();
const heroGroup = new THREE.Group();
heroGroup.name = 'KokinaHero';

const bears = buildBears(textures);
const bouquet = buildBouquet(textures, bears.bearPockets);
heroGroup.add(bouquet.group);
heroGroup.add(bears.group);
sahne.add(heroGroup);

const stage = buildIceStage(sahne, textures);

bears.update(1.0, 12.0, 1.0);
U.uGrow.value = 1.0;
U.uThaw.value = 1.0;

// Mobile samples: 0 avoids iOS Safari multisampled FBO driver bugs; desktop keeps MSAAx4!
const post = usePost ? new KokinaPost(renderer, sahne, kamera, { samples: isMobile ? 0 : 4 }) : null;
if (post) post.nobloom = NOBLOOM;

const dedEl = document.getElementById('dedication');
const sunWrapEl = document.getElementById('sunCtaWrap');
const sunBtnEl = document.getElementById('btnSun');
const hintEl = document.getElementById('orbitHint');
const hudEl = document.getElementById('hud');
const btnAudio = document.getElementById('btnAudio');
const btnReplay = document.getElementById('btnReplay');

const isCaptureMode = kip.demo || kip.t !== null || kip.masa;
if (!isCaptureMode) hudEl.classList.remove('hidden');

let audioCtrl = null;
let audioCtx = null;
let replayStartT = 0;
let lastRawT = 0;
let thawVal = 0.0;
let thawGoal = 0.0;
let hasDragged = false;

function startAudioSync() {
  if (audioCtrl) {
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    return false;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  audioCtrl = createKokinaAudio(audioCtx);
  window.__audioLevel = () => audioCtrl.measureLevel();
  if (btnAudio) btnAudio.textContent = '♫ Müzik Açık';
  return true;
}

// ---- UNLIMITED 360° Orbit + Pinch / Wheel Zoom ----
const orbit = {
  yaw: 0,
  yawTarget: 0,
  pitch: 0.14,
  pitchTarget: 0.14,
  dist: 3.4,
  distTarget: 3.4,
  velYaw: 0,
  pointers: new Map(),
  lastPinch: 0,
  dragging: false,
};

function getBaseDistance() {
  const aspect = innerWidth / Math.max(innerHeight, 1);
  if (aspect < 0.72) {
    const t = clamp((0.72 - aspect) / 0.26, 0, 1);
    return lerp(3.40, 4.02, t);
  }
  return lerp(3.52, 3.38, clamp((aspect - 0.72) / 1.06, 0, 1));
}
orbit.dist = getBaseDistance();
orbit.distTarget = orbit.dist;

addEventListener('resize', () => {
  if (!hasDragged) orbit.distTarget = getBaseDistance();
});

if (!isCaptureMode) {
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#hud, #sunCtaWrap')) return;
    el.setPointerCapture?.(e.pointerId);
    orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    orbit.dragging = orbit.pointers.size === 1;
    if (orbit.pointers.size === 2) {
      const pts = [...orbit.pointers.values()];
      orbit.lastPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
    orbit.velYaw = 0;
  });

  el.addEventListener('pointermove', (e) => {
    if (!orbit.pointers.has(e.pointerId)) return;
    const prev = orbit.pointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    orbit.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (orbit.pointers.size === 1) {
      const sens = 2.0 * Math.PI / Math.max(Math.min(innerWidth, innerHeight) * 1.15, 280);
      orbit.yawTarget -= dx * sens; // Unlimited 360°!
      orbit.velYaw = -dx * sens;
      orbit.pitchTarget = clamp(orbit.pitchTarget + dy * sens * 0.65, -0.18, 1.05);
      if (Math.abs(dx) + Math.abs(dy) > 3) hasDragged = true;
    } else if (orbit.pointers.size === 2) {
      const pts = [...orbit.pointers.values()];
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (orbit.lastPinch > 0) {
        const ratio = orbit.lastPinch / Math.max(d, 10);
        orbit.distTarget = clamp(orbit.distTarget * ratio, 1.25, 4.6);
      }
      orbit.lastPinch = d;
    }
  });

  const endPtr = (e) => {
    orbit.pointers.delete(e.pointerId);
    if (orbit.pointers.size < 2) orbit.lastPinch = 0;
    if (orbit.pointers.size === 0) orbit.dragging = false;
  };
  el.addEventListener('pointerup', endPtr);
  el.addEventListener('pointercancel', endPtr);

  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    orbit.distTarget = clamp(orbit.distTarget * (1 + Math.sign(e.deltaY) * 0.08), 1.25, 4.6);
  }, { passive: false });

  sunBtnEl.addEventListener('click', (e) => {
    e.stopPropagation();
    startAudioSync();
    thawGoal = thawGoal < 0.5 ? 1.0 : 0.0;
    if (audioCtrl) audioCtrl.triggerThaw(thawGoal > 0.5);
    updateSunButtonVisual();
  });

  btnAudio.addEventListener('click', (e) => {
    e.stopPropagation();
    const justStarted = startAudioSync();
    if (!justStarted && audioCtrl) {
      const m = audioCtrl.toggleMute();
      btnAudio.textContent = m ? '♪ Müzik' : '♫ Müzik Açık';
    } else if (justStarted && audioCtrl) {
      audioCtrl.triggerThaw(thawGoal > 0.5);
    }
  });

  btnReplay.addEventListener('click', (e) => {
    e.stopPropagation();
    replayStartT = lastRawT;
    thawGoal = 0.0;
    thawVal = 0.0;
    orbit.yawTarget = 0;
    orbit.pitchTarget = 0.14;
    orbit.distTarget = getBaseDistance();
    if (audioCtrl) audioCtrl.triggerThaw(false);
    updateSunButtonVisual();
  });

  addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') btnReplay.click();
    if (e.key === 'm' || e.key === 'M') btnAudio.click();
    if (e.key === ' ') { e.preventDefault(); sunBtnEl.click(); }
  });
}

function updateSunButtonVisual() {
  if (!sunBtnEl) return;
  if (thawGoal > 0.5) {
    sunBtnEl.classList.add('warm');
    sunBtnEl.textContent = '❄ Tekrar Dondur';
  } else {
    sunBtnEl.classList.remove('warm');
    sunBtnEl.textContent = '☀ Güneşim Ol';
  }
}

window.__kokinaState = () => ({ thawVal, thawGoal, yaw: orbit.yaw, grow: U.uGrow.value });

const LOOK_CENTER = new THREE.Vector3(0, 0.80, 0);
const tmpVec = new THREE.Vector3();
let prevTickT = performance.now() / 1000;

function applyLighting(thaw) {
  hemi.color.copy(cHemiSkyCold).lerp(cHemiSkyWarm, thaw);
  hemi.groundColor.copy(cHemiGndCold).lerp(cHemiGndWarm, thaw);
  hemi.intensity = lerp(0.68, 0.90, thaw);

  keyLight.color.copy(cKeyCold).lerp(cKeyWarm, thaw);
  keyLight.intensity = lerp(1.95, 2.38, thaw);
  tmpVec.copy(KEY_DIR).lerp(SUN_DIR, thaw).normalize().multiplyScalar(3.6);
  keyLight.position.copy(tmpVec);

  rimLight.color.copy(cRimCold).lerp(cRimWarm, thaw);
  rimLight.intensity = lerp(1.55, 0.80, thaw);

  fillLight.color.copy(cFillCold).lerp(cFillWarm, thaw);
  fillLight.intensity = lerp(0.56, 0.62, thaw);

  fairyPoint.intensity = lerp(0.0, 0.42, smooth(0.18, 0.95, thaw));
  backFill.intensity = lerp(0.40, 0.34, thaw);
}

const prob = DEBUG ? Object.assign(document.createElement('canvas'), { width: 64, height: 64 }) : null;
const pctx = prob ? prob.getContext('2d', { willReadFrequently: true }) : null;
let nextDebugT = 1.2;

function sonra(T) {
  if (DEBUG && performance.now() / 1000 >= nextDebugT) {
    pctx.drawImage(renderer.domElement, 0, 0, 64, 64);
    const px = pctx.getImageData(0, 0, 64, 64).data;
    const L = [];
    for (let i = 0; i < px.length; i += 4) {
      L.push((0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255);
    }
    L.sort((a, b) => a - b);
    const avg = L.reduce((a, b) => a + b, 0) / L.length;
    console.warn(`[durum] T=${T.toFixed(2)} thaw=${U.uThaw.value.toFixed(2)} ort=${avg.toFixed(3)} p1=${L[41].toFixed(3)} cagri=${renderer.info.render.calls}`);
    nextDebugT = performance.now() / 1000 + 2.0;
  }
  renderer.info.reset();
}

motorKur({
  renderer,
  sahne,
  kamera,
  post,
  kahraman: heroGroup,
  yakinHedef: bears.heroBearTarget,
  pikselTavan: maxPr,
  guncelle(rawT) {
    const nowWall = performance.now() / 1000;
    const dt = clamp(nowWall - prevTickT, 0.001, 0.05);
    prevTickT = nowWall;
    lastRawT = rawT;

    const T = isCaptureMode ? (kip.t !== null ? rawT : rawT % DEMO_CYCLE) : Math.max(0, rawT - replayStartT);
    const pr = Math.min(devicePixelRatio, maxPr);

    let crystalGrowT, growT, curYaw, curPitch, curDist, fade = 1.0;

    if (kip.masa) {
      crystalGrowT = 1.0;
      growT = 1.0;
      thawVal = T < 6.0 ? 0.0 : 1.0;
      stage.crystals.group.visible = false;
      curYaw = 0; curPitch = 0.14; curDist = 2.4;
    } else if (isCaptureMode) {
      crystalGrowT = clamp(T / 1.4, 0, 1);
      growT = smoother(0.55, 4.0, T);
      thawVal = smoother(6.0, 9.6, T);
      thawGoal = thawVal > 0.5 ? 1.0 : 0.0;
      stage.crystals.group.visible = true;

      const baseD = getBaseDistance();
      if (ORBIT_DEG !== null) {
        curYaw = THREE.MathUtils.degToRad(ORBIT_DEG);
        curPitch = 0.14;
        curDist = baseD;
      } else if (kip.demo) {
        const spin = smooth(9.2, 17.6, T) * Math.PI * 2.0;
        const earlySway = Math.sin(T * 0.45) * 0.12 * (1.0 - smooth(8.5, 10.0, T));
        curYaw = spin + earlySway;
        curPitch = lerp(0.10, 0.22, smooth(8.0, 14.0, T)) - 0.08 * smooth(14.0, 17.6, T);
        curDist = lerp(baseD * 1.02, baseD * 0.94, smooth(2.0, 8.0, T));
      } else {
        curYaw = Math.sin(T * 0.35) * 0.04;
        curPitch = 0.14;
        curDist = baseD;
      }
      fade = kip.demo ? Math.min(smooth(0.0, 0.55, T), 1.0 - smooth(DEMO_CYCLE - 0.65, DEMO_CYCLE, T)) : 1.0;
    } else {
      crystalGrowT = clamp(T / 1.4, 0, 1);
      growT = smoother(0.55, 3.85, T);
      const speed = thawGoal > thawVal ? dt / 3.2 : dt / 2.2;
      thawVal = clamp(thawVal + Math.sign(thawGoal - thawVal) * Math.min(Math.abs(thawGoal - thawVal), speed), 0, 1);

      if (!orbit.dragging) {
        orbit.yawTarget += orbit.velYaw * 0.90;
        orbit.velYaw *= 0.90;
        if (!hasDragged && Math.abs(orbit.velYaw) < 0.0002) {
          orbit.yawTarget += dt * (thawVal > 0.5 ? 0.16 : 0.07);
        }
      }
      orbit.yaw += (orbit.yawTarget - orbit.yaw) * 0.11;
      orbit.pitch += (orbit.pitchTarget - orbit.pitch) * 0.11;
      orbit.dist += (orbit.distTarget - orbit.dist) * 0.11;

      curYaw = orbit.yaw;
      curPitch = orbit.pitch;
      curDist = orbit.dist;
      fade = smooth(0.0, 0.65, T);
    }

    const easedThaw = thawVal * thawVal * (3.0 - 2.0 * thawVal);
    U.uTime.value = T;
    U.uGrow.value = growT;
    U.uThaw.value = easedThaw;
    U.uSunGlow.value = easedThaw;

    applyLighting(easedThaw);
    bears.update(growT, T, easedThaw);
    bouquet.update(T, pr);
    stage.update(crystalGrowT, easedThaw, pr);

    heroGroup.rotation.z = Math.sin(T * 0.48) * 0.008;

    if (!kip.masa) {
      const lookY = innerWidth / Math.max(innerHeight, 1) < 0.72 ? 0.80 : 0.78;
      LOOK_CENTER.set(0, lookY, 0);
      kamera.position.set(
        LOOK_CENTER.x + Math.sin(curYaw) * Math.cos(curPitch) * curDist,
        LOOK_CENTER.y + Math.sin(curPitch) * curDist,
        LOOK_CENTER.z + Math.cos(curYaw) * Math.cos(curPitch) * curDist
      );
      kamera.lookAt(LOOK_CENTER);
    }

    if (post) {
      post.setParams({
        T,
        thaw: easedThaw,
        fade,
        exposure: lerp(0.99, 1.03, easedThaw),
        bloomAdd: lerp(0.32, 0.34, easedThaw),
      });
    }

    if (dedEl) {
      if (kip.masa || NOTEXT) {
        dedEl.style.opacity = '0';
      } else {
        const rev = smooth(0.28, 0.92, easedThaw) * (kip.demo ? 1.0 - smooth(DEMO_CYCLE - 0.65, DEMO_CYCLE, T) : 1.0);
        dedEl.style.opacity = rev.toFixed(4);
        dedEl.style.transform = `translateY(${((1 - rev) * 14).toFixed(2)}px)`;
      }
    }

    if (sunWrapEl) {
      if ((isCaptureMode && !SHOWUI) || kip.masa) {
        sunWrapEl.style.opacity = '0';
        sunWrapEl.style.pointerEvents = 'none';
      } else {
        const ctaRev = SHOWUI ? 1.0 : smooth(3.15, 3.85, T);
        sunWrapEl.style.opacity = ctaRev.toFixed(4);
        sunWrapEl.style.pointerEvents = ctaRev > 0.2 ? 'auto' : 'none';
        sunWrapEl.style.transform = `translateX(-50%) translateY(${((1 - ctaRev) * 16).toFixed(2)}px)`;
        updateSunButtonVisual();
      }
    }

    if (hintEl) {
      const hintVis = (!isCaptureMode || SHOWUI) && !kip.masa && !hasDragged
        ? (SHOWUI ? 0.85 : smooth(3.4, 4.1, T) * (1.0 - smooth(12.0, 14.0, T)))
        : 0.0;
      hintEl.style.opacity = hintVis.toFixed(3);
    }
  },
  sonra,
});
