// Audio Engine: Continuous Looping Uploaded Song + Procedural Horror-Comedy SFX
window.BackroomsAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let bgAudio = null;
  let muted = false;
  let musicStarted = false;

  let nextPigBeat = 0;
  let pigStep = 0;
  let nextDogNote = 0;
  let dogStep = 0;
  let nextWarSound = 0;
  let nextChaserPulse = 0;
  let nextStepTime = 0;

  function initBgMusic() {
    if (bgAudio) return;
    bgAudio = new Audio('assets/audio/bg-music.mp3');
    bgAudio.loop = true;
    bgAudio.preload = 'auto';
    bgAudio.volume = muted ? 0 : 0.45;
  }

  function startMusic() {
    initBgMusic();
    if (!bgAudio) return;
    bgAudio.volume = muted ? 0 : 0.45;
    const p = bgAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { musicStarted = true; }).catch(() => {});
    } else {
      musicStarted = true;
    }
  }

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.6;
        masterGain.connect(ctx.destination);
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!musicStarted) {
      startMusic();
    }
    return ctx;
  }

  function setMuted(m) {
    muted = m;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.04);
    }
    if (bgAudio) {
      bgAudio.volume = muted ? 0 : 0.45;
    }
  }

  function isMuted() {
    return muted;
  }

  function setLightLevel(level) {
    if (!bgAudio || muted) return;
    // Slight dramatic dip during total blackout
    bgAudio.volume = level < 0.3 ? 0.25 : 0.45;
  }

  function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null) {
    if (muted || !ensure()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noiseBurst(dur, vol = 0.16, cutoff = 900) {
    if (muted || !ensure()) return;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.value = vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(masterGain);
    src.start();
  }

  function playLightFlicker(isOff) {
    if (isOff) {
      tone(140, 0.22, 'sawtooth', 0.15, 42);
      noiseBurst(0.14, 0.14, 2200);
    } else {
      tone(65, 0.16, 'square', 0.1, 130);
    }
  }

  function playStep(isCrouch, isSprint) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const interval = isCrouch ? 0.52 : (isSprint ? 0.24 : 0.38);
    if (now < nextStepTime) return;
    nextStepTime = now + interval;
    noiseBurst(0.05, isCrouch ? 0.03 : 0.07, isCrouch ? 450 : 800);
  }

  function playPickup(kind) {
    if (muted || !ensure()) return;
    if (kind === 'speed') {
      tone(350, 0.12, 'triangle', 0.2, 700);
      setTimeout(() => tone(550, 0.18, 'triangle', 0.2, 1050), 90);
    } else {
      tone(520, 0.1, 'sine', 0.2, 780);
      setTimeout(() => tone(780, 0.18, 'sine', 0.22, 1040), 80);
    }
  }

  function playCaught() {
    if (muted || !ensure()) return;
    tone(110, 0.65, 'sawtooth', 0.42, 36);
    tone(520, 0.42, 'square', 0.2, 880);
    noiseBurst(0.42, 0.36, 1800);
  }

  function playHideToggle(isHiding) {
    if (isHiding) tone(300, 0.1, 'triangle', 0.12, 170);
    else tone(180, 0.1, 'triangle', 0.12, 320);
  }

  function playEmote(kind) {
    if (muted || !ensure()) return;
    if (kind === 'run') {
      tone(440, 0.1, 'square', 0.18, 660);
      setTimeout(() => tone(660, 0.14, 'square', 0.2, 920), 90);
    } else if (kind === 'table') {
      tone(280, 0.1, 'triangle', 0.18, 420);
    } else if (kind === 'bruh') {
      tone(145, 0.4, 'sawtooth', 0.28, 62);
    } else if (kind === 'boom') {
      tone(130, 0.5, 'sine', 0.4, 32);
      noiseBurst(0.35, 0.32, 900);
    }
  }

  function updateProximity(nearestChaserDist, nearestPigDist, nearestDogDist, inWarBiome, isHidden) {
    if (muted || !ctx) return;
    const now = ctx.currentTime;

    if (nearestChaserDist < 20) {
      const closeness = 1 - nearestChaserDist / 20;
      const interval = Math.max(0.16, 0.6 - closeness * 0.42);
      if (now >= nextChaserPulse) {
        nextChaserPulse = now + interval;
        const vol = (0.04 + closeness * 0.16) * (isHidden ? 0.35 : 1);
        tone(95 + closeness * 110, 0.12, 'triangle', vol, 65);
      }
    }

    if (nearestPigDist < 15) {
      const c = 1 - nearestPigDist / 15;
      if (now >= nextPigBeat) {
        nextPigBeat = now + 0.24;
        const notes = [110, 146.8, 130.8, 164.8, 196, 146.8];
        const f = notes[pigStep++ % notes.length];
        tone(f, 0.14, 'square', 0.04 + c * 0.1, f * 1.1);
      }
    }

    if (nearestDogDist < 15) {
      const c = 1 - nearestDogDist / 15;
      if (now >= nextDogNote) {
        nextDogNote = now + 0.28;
        const melody = [392, 440, 494, 587, 523, 440];
        const f = melody[dogStep++ % melody.length];
        tone(f, 0.2, 'triangle', 0.04 + c * 0.1, f * (dogStep % 2 === 0 ? 1.15 : 0.88));
      }
    }

    if (inWarBiome && now >= nextWarSound) {
      nextWarSound = now + 0.9 + Math.random() * 1.1;
      if (Math.random() < 0.45) {
        tone(90, 0.35, 'sine', 0.11, 34);
        noiseBurst(0.25, 0.1, 650);
      } else {
        tone(1180, 0.22, 'sawtooth', 0.045, 760);
      }
    }
  }

  return {
    ensure,
    startMusic,
    setMuted,
    isMuted,
    setLightLevel,
    playLightFlicker,
    playStep,
    playPickup,
    playCaught,
    playHideToggle,
    playEmote,
    updateProximity
  };
})();
