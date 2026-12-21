// audio.js — 100% procedural Web Audio with Winter Music-Box (frozen) -> Golden Harp Glissando Thaw -> Romantic Felt-Piano & Pad.
// Synchronous unlock for Android Chrome, Desktop Chrome & iOS Safari.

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
      data[i] = lp * env * 0.62;
    }
  }
  return buf;
}

export function createKokinaAudio(ctx) {
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.84, ctx.currentTime);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.knee.value = 16;
  comp.ratio.value = 3.0;
  comp.attack.value = 0.01;
  comp.release.value = 0.22;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const probeBuf = new Float32Array(analyser.fftSize);

  const dry = ctx.createGain();
  dry.gain.value = 0.78;
  const wet = ctx.createGain();
  wet.gain.value = 0.44;

  const reverb = ctx.createConvolver();
  reverb.buffer = makeReverbImpulse(ctx, 2.8, 2.3);

  dry.connect(comp);
  reverb.connect(wet);
  wet.connect(comp);
  comp.connect(master);
  master.connect(analyser);
  analyser.connect(ctx.destination);

  let warmMode = false;
  let muted = false;

  // ---- Soft Dynamic String Pad (shifts from icy shimmer to warm golden D-major bed!) ----
  const padGain = ctx.createGain();
  padGain.gain.setValueAtTime(0.0001, ctx.currentTime);
  padGain.gain.linearRampToValueAtTime(0.11, ctx.currentTime + 2.0);
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.setValueAtTime(480, ctx.currentTime);
  padFilter.Q.value = 0.6;
  padFilter.connect(padGain);
  padGain.connect(dry);
  padGain.connect(reverb);

  const padFreqs = [146.83, 220.0, 293.66, 369.99]; // D3, A3, D4, F#4
  padFreqs.forEach((f, i) => {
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

  function playNote(freq, time, dur = 2.6, vel = 0.26, style = 'celesta') {
    const g = ctx.createGain();
    const atk = style === 'melody' ? 0.012 : style === 'celesta' ? 0.006 : 0.022;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vel, time + atk);
    g.gain.exponentialRampToValueAtTime(vel * 0.30, time + dur * 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const cut = style === 'celesta' ? Math.min(freq * 6.5, 6200) : style === 'bass' ? 880 : Math.min(freq * 5.0, 3900);
    lp.frequency.setValueAtTime(cut, time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 420), time + dur * 0.85);

    const o1 = ctx.createOscillator();
    o1.type = style === 'melody' ? 'triangle' : 'sine';
    o1.frequency.setValueAtTime(freq, time);

    const o2 = ctx.createOscillator();
    o2.type = style === 'celesta' ? 'sine' : 'triangle';
    o2.frequency.setValueAtTime(style === 'celesta' ? freq * 3.0 : freq * 2.0, time);
    const g2 = ctx.createGain();
    g2.gain.value = style === 'celesta' ? 0.16 : style === 'melody' ? 0.28 : 0.22;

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

  // Magical ascending sun-thaw sparkle glissando
  function triggerThaw(isWarm) {
    warmMode = isWarm;
    const now = ctx.currentTime;
    if (isWarm) {
      padFilter.frequency.cancelScheduledValues(now);
      padFilter.frequency.setTargetAtTime(780, now, 0.9);
      padGain.gain.cancelScheduledValues(now);
      padGain.gain.setTargetAtTime(0.17, now, 0.8);
      // Shimmering Dmaj9 harp sweep
      const gliss = [293.66, 369.99, 440.0, 554.37, 587.33, 659.25, 739.99, 880.0, 1108.73, 1174.66, 1318.51];
      gliss.forEach((f, idx) => playNote(f, now + idx * 0.095, 2.8, 0.18 + idx * 0.008, 'harp'));
    } else {
      padFilter.frequency.cancelScheduledValues(now);
      padFilter.frequency.setTargetAtTime(420, now, 0.8);
      padGain.gain.cancelScheduledValues(now);
      padGain.gain.setTargetAtTime(0.10, now, 0.8);
      // Gentle crystalline descending ice chime
      const iceDown = [1174.66, 1046.5, 880.0, 739.99, 587.33];
      iceDown.forEach((f, idx) => playNote(f, now + idx * 0.11, 2.2, 0.13, 'celesta'));
    }
  }

  // Loop scheduler (gentle crystalline winter box when frozen; lush romantic D-major piano/arp when thawed)
  const WARM_PROG = [
    { bass: 146.83, arp: [293.66, 369.99, 440.0, 587.33], mel: [739.99, 659.25] }, // Dmaj
    { bass: 123.47, arp: [246.94, 293.66, 369.99, 493.88], mel: [587.33, 739.99] }, // Bm7
    { bass: 98.00,  arp: [196.00, 293.66, 392.00, 493.88], mel: [659.25, 587.33] }, // Gmaj7
    { bass: 110.00, arp: [220.00, 277.18, 329.63, 440.00], mel: [554.37, 440.00] }, // A
  ];
  const FROST_PROG = [
    [587.33, 880.0, 1046.5, 1174.66],
    [523.25, 783.99, 987.77, 1174.66],
    [493.88, 739.99, 880.0, 1046.5],
    [440.0, 659.25, 880.0, 987.77],
  ];

  let bar = 0;
  let nextBar = ctx.currentTime + 0.08;
  function schedule() {
    if (ctx.state === 'closed') return;
    while (nextBar < ctx.currentTime + 0.65) {
      if (warmMode) {
        const ch = WARM_PROG[bar % WARM_PROG.length];
        playNote(ch.bass, nextBar, 3.6, 0.24, 'bass');
        ch.arp.forEach((f, i) => playNote(f, nextBar + i * 0.42, 2.4, 0.16, 'harp'));
        playNote(ch.mel[0], nextBar + 0.18, 2.8, 0.24, 'melody');
        playNote(ch.mel[1], nextBar + 1.95, 2.4, 0.22, 'melody');
        nextBar += 3.6;
      } else {
        const arp = FROST_PROG[bar % FROST_PROG.length];
        arp.forEach((f, i) => playNote(f, nextBar + i * 0.55, 2.4, 0.10, 'celesta'));
        nextBar += 3.0;
      }
      bar++;
    }
  }
  const timer = setInterval(schedule, 220);
  schedule();

  return {
    triggerThaw,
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
        warmMode,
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
