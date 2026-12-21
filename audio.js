// audio.js — v3 Procedural Web Audio with 3 distinct modes:
//   'frost'   : icy winter music-box celesta
//   'warm'    : calm romantic D-major felt piano & harp
//   'holiday' : joyful 120 BPM Christmas/New-Year melody (Jingle Bells motif + sleigh bells + glockenspiel + warm bass/arp!)
// Exposes getBeatState() so the 3D fairy LED lights dance strictly in sync with the live Christmas music rhythm!

function makeReverbImpulse(ctx, seconds = 2.6, decay = 2.4) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  let seed = 8831;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      lp = lp * 0.66 + rand() * 0.34;
      data[i] = lp * env * 0.60;
    }
  }
  return buf;
}

// Short crisp high-passed noise burst simulating real sleigh-bells jingle!
function makeBellBuffer(ctx) {
  const len = Math.floor(ctx.sampleRate * 0.14);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let s = 3371;
  for (let i = 0; i < len; i++) {
    s = (s * 16807) % 2147483647;
    const n = (s / 2147483647) * 2 - 1;
    const t = i / len;
    const env = Math.pow(1 - t, 2.2) * (0.65 + 0.35 * Math.sin(t * 28.0));
    data[i] = n * env;
  }
  return buf;
}

// Note frequency helper
const NOTE = {
  G3: 196.00, A3: 220.00, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, A4: 440.00, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00, B5: 987.77,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61,
};

// Classic joyful 32-step (16 beats @ 120 BPM = 8 seconds loop) Jingle Bells chorus + sleigh bells rhythm
const HOLIDAY_STEPS = [
  // Measure 1: Jin-gle bells!
  { m: NOTE.E5, d: 0.35, b: NOTE.C3, c: [NOTE.E4, NOTE.G4], ch: 0, bell: 1.0 },
  null,
  { m: NOTE.E5, d: 0.35, ch: 1, bell: 0.55 },
  null,
  { m: NOTE.E5, d: 0.65, b: NOTE.G3, c: [NOTE.C4, NOTE.E4], ch: 2, bell: 1.0 },
  null, null, null,
  // Measure 2: Jin-gle bells!
  { m: NOTE.E5, d: 0.35, b: NOTE.C3, c: [NOTE.E4, NOTE.G4], ch: 3, bell: 1.0 },
  null,
  { m: NOTE.E5, d: 0.35, ch: 0, bell: 0.55 },
  null,
  { m: NOTE.E5, d: 0.65, b: NOTE.G3, c: [NOTE.C4, NOTE.E4], ch: 1, bell: 1.0 },
  null, null, null,
  // Measure 3: Jin-gle all the way!
  { m: NOTE.E5, d: 0.35, b: NOTE.C3, c: [NOTE.E4, NOTE.G4], ch: 2, bell: 1.0 },
  null,
  { m: NOTE.G5, d: 0.35, ch: 3, bell: 0.65 },
  null,
  { m: NOTE.C5, d: 0.45, b: NOTE.G3, c: [NOTE.D4, NOTE.G4], ch: 0, bell: 1.0 },
  null,
  { m: NOTE.D5, d: 0.28, ch: 1, bell: 0.55 },
  null,
  // Measure 4: Way!
  { m: NOTE.E5, d: 1.15, b: NOTE.C3, c: [NOTE.E4, NOTE.G4, NOTE.C5], ch: 2, bell: 1.0 },
  null,
  { ch: 3, bell: 0.45 },
  null,
  { ch: 0, bell: 0.75 },
  null, null, null,
  // Measure 5: Oh what fun it is to ride
  { m: NOTE.F5, d: 0.35, b: NOTE.F3, c: [NOTE.F4, NOTE.A4], ch: 1, bell: 1.0 },
  null,
  { m: NOTE.F5, d: 0.35, ch: 2, bell: 0.55 },
  null,
  { m: NOTE.F5, d: 0.42, b: NOTE.C3, c: [NOTE.F4, NOTE.A4], ch: 3, bell: 1.0 },
  null,
  { m: NOTE.F5, d: 0.28, ch: 0, bell: 0.55 },
  null,
  // Measure 6: In a one-horse o-pen
  { m: NOTE.F5, d: 0.35, b: NOTE.C3, c: [NOTE.E4, NOTE.G4], ch: 1, bell: 1.0 },
  null,
  { m: NOTE.E5, d: 0.35, ch: 2, bell: 0.55 },
  null,
  { m: NOTE.E5, d: 0.30, b: NOTE.G3, c: [NOTE.C4, NOTE.E4], ch: 3, bell: 1.0 },
  null,
  { m: NOTE.E5, d: 0.22, ch: 0, bell: 0.45 },
  { m: NOTE.E5, d: 0.22, ch: 1, bell: 0.45 },
  // Measure 7: Sleigh! (E D D E D — G)
  { m: NOTE.E5, d: 0.35, b: NOTE.D3, c: [NOTE.Fs4, NOTE.A4], ch: 2, bell: 1.0 },
  null,
  { m: NOTE.D5, d: 0.35, ch: 3, bell: 0.55 },
  null,
  { m: NOTE.D5, d: 0.35, b: NOTE.G3, c: [NOTE.B3, NOTE.D4], ch: 0, bell: 1.0 },
  null,
  { m: NOTE.E5, d: 0.35, ch: 1, bell: 0.60 },
  null,
  { m: NOTE.D5, d: 0.65, b: NOTE.G3, c: [NOTE.B3, NOTE.G4], ch: 2, bell: 1.0 },
  null, null, null,
  { m: NOTE.G5, d: 0.72, b: NOTE.G3, c: [NOTE.D4, NOTE.B4], ch: 3, bell: 1.0 },
  null, null, null,
];

export function createKokinaAudio(ctx) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.84, ctx.currentTime);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -11;
  comp.knee.value = 16;
  comp.ratio.value = 3.2;
  comp.attack.value = 0.008;
  comp.release.value = 0.20;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const probeBuf = new Float32Array(analyser.fftSize);

  const dry = ctx.createGain();
  dry.gain.value = 0.80;
  const wet = ctx.createGain();
  wet.gain.value = 0.38;

  const reverb = ctx.createConvolver();
  reverb.buffer = makeReverbImpulse(ctx, 2.4, 2.3);
  const bellBuf = makeBellBuffer(ctx);

  // Reusable noise buffer for Doctor Doom mystical flame whoosh & crackling ash rumble
  const noiseLen = Math.floor(ctx.sampleRate * 2.0);
  const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
  {
    const d = noiseBuf.getChannelData(0);
    let s = 9187;
    for (let i = 0; i < noiseLen; i++) {
      s = (s * 16807) % 2147483647;
      d[i] = (s / 2147483647) * 2 - 1;
    }
  }

  dry.connect(comp);
  reverb.connect(wet);
  wet.connect(comp);
  comp.connect(master);
  master.connect(analyser);
  analyser.connect(ctx.destination);

  let mode = 'frost'; // 'frost' | 'warm' | 'holiday'
  let muted = false;

  // Scheduled visual beat events so LED lights match exact audio clock!
  const beatLog = []; // { time, ch, str, bell }
  let holidayStart = ctx.currentTime;

  const padGain = ctx.createGain();
  padGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  padGain.gain.linearRampToValueAtTime(0.10, ctx.currentTime + 1.8);
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.setValueAtTime(460, ctx.currentTime);
  padFilter.connect(padGain);
  padGain.connect(dry);
  padGain.connect(reverb);

  [146.83, 220.0, 293.66, 369.99].forEach((f, i) => {
    const o = ctx.createOscillator();
    o.type = i % 2 === 0 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 4.5;
    const g = ctx.createGain();
    g.gain.value = i < 2 ? 0.28 : 0.18;
    o.connect(g);
    g.connect(padFilter);
    o.start();
  });

  function playNote(freq, time, dur = 2.4, vel = 0.22, style = 'celesta') {
    const g = ctx.createGain();
    const atk = style === 'glock' ? 0.004 : style === 'celesta' ? 0.006 : style === 'melody' ? 0.012 : 0.020;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + atk);
    g.gain.exponentialRampToValueAtTime(vel * 0.28, time + dur * 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const cut = style === 'glock' ? Math.min(freq * 8.0, 8200)
      : style === 'celesta' ? Math.min(freq * 6.0, 6200)
        : style === 'bass' ? 840
          : Math.min(freq * 4.8, 3800);
    lp.frequency.setValueAtTime(cut, time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 420), time + dur * 0.85);

    const o1 = ctx.createOscillator();
    o1.type = style === 'melody' ? 'triangle' : 'sine';
    o1.frequency.setValueAtTime(freq, time);

    const o2 = ctx.createOscillator();
    o2.type = style === 'glock' || style === 'celesta' ? 'sine' : 'triangle';
    o2.frequency.setValueAtTime(style === 'glock' ? freq * 2.756 : style === 'celesta' ? freq * 3.0 : freq * 2.0, time);
    const g2 = ctx.createGain();
    g2.gain.value = style === 'glock' ? 0.20 : style === 'celesta' ? 0.15 : style === 'melody' ? 0.26 : 0.20;

    o1.connect(lp);
    o2.connect(g2);
    g2.connect(lp);
    lp.connect(g);
    g.connect(dry);
    g.connect(reverb);

    o1.start(time);
    o2.start(time);
    o1.stop(time + dur + 0.05);
    o2.stop(time + dur + 0.05);
  }

  function playSleighBell(time, vel = 0.08) {
    const src = ctx.createBufferSource();
    src.buffer = bellBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(6400, time);
    hp.Q.setValueAtTime(1.4, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.13);
    src.connect(hp);
    hp.connect(g);
    g.connect(dry);
    g.connect(reverb);
    src.start(time);
  }

  const WARM_PROG = [
    { bass: 146.83, arp: [293.66, 369.99, 440.0, 587.33], mel: [739.99, 659.25] },
    { bass: 123.47, arp: [246.94, 293.66, 369.99, 493.88], mel: [587.33, 739.99] },
    { bass: 98.00,  arp: [196.00, 293.66, 392.00, 493.88], mel: [659.25, 587.33] },
    { bass: 110.00, arp: [220.00, 277.18, 329.63, 440.00], mel: [554.37, 440.00] },
  ];
  const FROST_PROG = [
    [587.33, 880.0, 1046.5, 1174.66],
    [523.25, 783.99, 987.77, 1174.66],
    [493.88, 739.99, 880.0, 1046.5],
    [440.0, 659.25, 880.0, 987.77],
  ];

  let stepIdx = 0;
  let barIdx = 0;
  let nextTime = ctx.currentTime + 0.06;

  function playDoomWhoosh(time, dur = 4.2, vel = 0.22) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(160, time);
    bp.frequency.exponentialRampToValueAtTime(980, time + 1.15);
    bp.frequency.exponentialRampToValueAtTime(240, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + 0.35);
    g.gain.exponentialRampToValueAtTime(vel * 0.45, time + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(dry);
    g.connect(reverb);
    src.start(time);
    src.stop(time + dur + 0.05);
  }

  function playDoomCrackle(time, vel = 0.09) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1200 + (time * 313 % 1800), time);
    bp.Q.value = 2.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
    src.connect(bp);
    bp.connect(g);
    g.connect(dry);
    g.connect(reverb);
    src.start(time, (time * 0.37) % 1.4, 0.11);
  }

  function playDoomChord(time, dur = 4.6, vel = 0.14) {
    // Ominous Latveria brassy minor-flat-2 drone: D1, A1, Eb2
    [73.42, 110.00, 155.56].forEach((f, idx) => {
      const o = ctx.createOscillator();
      o.type = idx === 0 ? 'sawtooth' : 'triangle';
      o.frequency.setValueAtTime(f, time);
      o.detune.value = (idx - 1) * 6.0;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(idx === 0 ? 340 : 520, time);
      lp.frequency.exponentialRampToValueAtTime(140, time + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel * (idx === 0 ? 0.9 : 0.62), time + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      o.connect(lp);
      lp.connect(g);
      g.connect(dry);
      g.connect(reverb);
      o.start(time);
      o.stop(time + dur + 0.08);
    });
  }

  function setMode(nextMode) {
    if (mode === nextMode) return;
    mode = nextMode;
    const now = ctx.currentTime;
    nextTime = now + 0.05;
    beatLog.length = 0;

    if (mode === 'doom') {
      padFilter.frequency.setTargetAtTime(190, now, 0.4);
      padGain.gain.setTargetAtTime(0.06, now, 0.4);
    } else if (mode === 'holiday') {
      stepIdx = 0;
      holidayStart = now + 0.05;
      padFilter.frequency.setTargetAtTime(640, now, 0.5);
      padGain.gain.setTargetAtTime(0.08, now, 0.4);
    } else if (mode === 'warm') {
      barIdx = 0;
      padFilter.frequency.setTargetAtTime(760, now, 0.7);
      padGain.gain.setTargetAtTime(0.15, now, 0.6);
    } else {
      barIdx = 0;
      padFilter.frequency.setTargetAtTime(420, now, 0.7);
      padGain.gain.setTargetAtTime(0.09, now, 0.6);
    }
  }

  function triggerDoom() {
    const now = ctx.currentTime;
    setMode('doom');
    playDoomChord(now, 5.4, 0.16);
    playDoomWhoosh(now, 4.6, 0.20);
    for (let k = 0; k < 12; k++) {
      playDoomCrackle(now + 0.35 + k * 0.28 + (k % 3) * 0.07, 0.06 + (k % 4) * 0.015);
    }
  }

  function triggerThaw(isWarm) {
    const now = ctx.currentTime;
    if (isWarm) {
      setMode('warm');
      const gliss = [293.66, 369.99, 440.0, 554.37, 587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66, 1318.51];
      gliss.forEach((f, idx) => playNote(f, now + idx * 0.095, 2.6, 0.17 + idx * 0.006, 'harp'));
    } else {
      setMode('frost');
      const iceDown = [1174.66, 1046.5, 880.0, 739.99, 587.33];
      iceDown.forEach((f, idx) => playNote(f, now + idx * 0.11, 2.1, 0.12, 'celesta'));
    }
  }

  function schedule() {
    if (ctx.state === 'closed') return;
    while (nextTime < ctx.currentTime + 0.48) {
      if (mode === 'doom') {
        playDoomChord(nextTime, 4.4, 0.10);
        playDoomCrackle(nextTime + 0.7, 0.05);
        playDoomCrackle(nextTime + 1.9, 0.045);
        playDoomCrackle(nextTime + 3.0, 0.04);
        nextTime += 4.2;
      } else if (mode === 'holiday') {
        const s = HOLIDAY_STEPS[stepIdx % HOLIDAY_STEPS.length];
        if (s) {
          if (s.m) playNote(s.m, nextTime, Math.max(0.28, s.d * 1.1), 0.24, 'glock');
          if (s.b) playNote(s.b, nextTime, 0.85, 0.20, 'bass');
          if (s.c) s.c.forEach((cf, ci) => playNote(cf, nextTime + ci * 0.022, 0.65, 0.10, 'harp'));
          if (s.bell) playSleighBell(nextTime, 0.065 * s.bell);
          beatLog.push({
            time: nextTime,
            ch: s.ch ?? 0,
            str: s.m ? 1.0 : 0.65,
            bell: s.bell ?? 0.5,
          });
        }
        stepIdx++;
        nextTime += 0.25; // Crisp joyful 120 BPM (eighth-note resolution = 0.25s)
      } else if (mode === 'warm') {
        const ch = WARM_PROG[barIdx % WARM_PROG.length];
        playNote(ch.bass, nextTime, 3.6, 0.22, 'bass');
        ch.arp.forEach((f, i) => playNote(f, nextTime + i * 0.42, 2.4, 0.14, 'harp'));
        playNote(ch.mel[0], nextTime + 0.18, 2.8, 0.22, 'melody');
        playNote(ch.mel[1], nextTime + 1.95, 2.4, 0.20, 'melody');
        barIdx++;
        nextTime += 3.6;
      } else {
        const arp = FROST_PROG[barIdx % FROST_PROG.length];
        arp.forEach((f, i) => playNote(f, nextTime + i * 0.55, 2.4, 0.10, 'celesta'));
        barIdx++;
        nextTime += 3.0;
      }
    }
    // Prune old visual beat events
    while (beatLog.length > 36 && beatLog[0].time < ctx.currentTime - 1.2) beatLog.shift();
  }

  const timer = setInterval(schedule, 90);
  schedule();

  // Returns smooth real-time LED channel levels (0..1) tightly locked to scheduled notes & sleigh bells!
  function getBeatState() {
    if (mode !== 'holiday') return { beatPulse: 0, channels: [0, 0, 0, 0] };
    const now = ctx.currentTime;
    const channels = [0, 0, 0, 0];
    let beatPulse = 0;
    for (let i = 0; i < beatLog.length; i++) {
      const ev = beatLog[i];
      const age = now - ev.time;
      if (age >= -0.02 && age < 0.72) {
        const env = age < 0 ? 1.0 + age / 0.02 : Math.exp(-age * 4.8);
        const val = env * ev.str;
        // Primary channel pops bright, adjacent channel softly follows for velvety fairy-light waves!
        channels[ev.ch] = Math.max(channels[ev.ch], val);
        channels[(ev.ch + 2) % 4] = Math.max(channels[(ev.ch + 2) % 4], val * 0.34);
        beatPulse = Math.max(beatPulse, env * ev.bell);
      }
    }
    // Fallback smooth heartbeat between sparse rests so bouquet stays warmly alive
    const phase = (now - holidayStart) * 2.0 * Math.PI;
    const base = 0.08 + 0.06 * Math.sin(phase);
    return {
      beatPulse: Math.min(1, beatPulse),
      channels: channels.map((c) => Math.min(1, Math.max(c, base))),
    };
  }

  return {
    setMode,
    getMode: () => mode,
    triggerThaw,
    triggerDoom,
    getBeatState,
    toggleMute() {
      muted = !muted;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(muted ? 0.0 : 0.84, ctx.currentTime, 0.08);
      return muted;
    },
    isMuted() { return muted; },
    measureLevel() {
      analyser.getFloatTimeDomainData(probeBuf);
      let sum = 0, peak = 0;
      for (let i = 0; i < probeBuf.length; i++) {
        const v = Math.abs(probeBuf[i]);
        sum += v * v;
        if (v > peak) peak = v;
      }
      const rms = Math.sqrt(sum / probeBuf.length);
      return {
        state: ctx.state,
        muted,
        mode,
        rmsDb: rms > 1e-6 ? Number((20 * Math.log10(rms)).toFixed(1)) : -120,
        peakDb: peak > 1e-6 ? Number((20 * Math.log10(peak)).toFixed(1)) : -120,
      };
    },
    dispose() {
      clearInterval(timer);
      ctx.close?.();
    },
  };
}
