// Procedural Web Audio API Sound Engine (Mobile-friendly, zero external MP3s)
window.BackroomsAudio = (function () {
  let ctx = null;
  let masterGain = null;
  let humOsc = null;
  let humGain = null;
  let muted = false;
  let initialized = false;

  let nextPigBeat = 0;
  let pigStep = 0;
  let nextDogNote = 0;
  let dogStep = 0;
  let nextWarSound = 0;
  let nextChaserPulse = 0;
  let nextStepTime = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.65;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!initialized && ctx) {
      initialized = true;
      startAmbientHum();
    }
    return ctx;
  }

  function startAmbientHum() {
    if (!ctx || humOsc) return;
    humOsc = ctx.createOscillator();
    humGain = ctx.createGain();
    humOsc.type = 'sawtooth';
    humOsc.frequency.value = 60;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    humGain.gain.value = 0.035;
    humOsc.connect(filter);
    filter.connect(humGain);
    humGain.connect(masterGain);
    humOsc.start();
  }

  function setMuted(m) {
    muted = m;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, ctx.currentTime, 0.04);
    }
  }

  function isMuted() {
    return muted;
  }

  function setLightLevel(level) {
    if (!humGain || !ctx) return;
    // Hum drops off when lights go dark
    humGain.gain.setTargetAtTime(0.035 * Math.max(0.05, level), ctx.currentTime, 0.05);
  }

  function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null) {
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

  function noiseBurst(dur, vol = 0.2, cutoff = 900) {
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
      tone(140, 0.22, 'sawtooth', 0.16, 42);
      noiseBurst(0.14, 0.15, 2200);
    } else {
      tone(58, 0.18, 'square', 0.12, 120);
      noiseBurst(0.08, 0.1, 3000);
    }
  }

  function playStep(isCrouch, isSprint) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const interval = isCrouch ? 0.52 : (isSprint ? 0.25 : 0.38);
    if (now < nextStepTime) return;
    nextStepTime = now + interval;
    noiseBurst(0.055, isCrouch ? 0.04 : 0.08, isCrouch ? 450 : 800);
  }

  function playCaught() {
    if (muted || !ensure()) return;
    // Vine-boom + absurd horror-comedy screech
    tone(110, 0.65, 'sawtooth', 0.45, 36);
    tone(520, 0.45, 'square', 0.22, 880);
    noiseBurst(0.45, 0.4, 1800);
  }

  function playHideToggle(isHiding) {
    if (isHiding) {
      tone(320, 0.12, 'triangle', 0.14, 170);
    } else {
      tone(190, 0.12, 'triangle', 0.14, 340);
    }
  }

  function playEmote(kind) {
    if (muted || !ensure()) return;
    if (kind === 'run') {
      tone(440, 0.11, 'square', 0.2, 660);
      setTimeout(() => tone(660, 0.15, 'square', 0.22, 920), 100);
    } else if (kind === 'table') {
      tone(280, 0.1, 'triangle', 0.22, 420);
      setTimeout(() => tone(420, 0.12, 'triangle', 0.22, 560), 90);
    } else if (kind === 'bruh') {
      tone(145, 0.42, 'sawtooth', 0.3, 62);
    } else if (kind === 'boom') {
      tone(130, 0.55, 'sine', 0.45, 32);
      noiseBurst(0.38, 0.35, 900);
    }
  }

  function updateProximity(nearestChaserDist, nearestPigDist, nearestDogDist, inWarBiome, isHidden) {
    if (muted || !ctx) return;
    const now = ctx.currentTime;

    // Chaser proximity bass/siren pulse
    if (nearestChaserDist < 22) {
      const closeness = 1 - nearestChaserDist / 22;
      const interval = Math.max(0.14, 0.55 - closeness * 0.42);
      if (now >= nextChaserPulse) {
        nextChaserPulse = now + interval;
        const vol = (0.06 + closeness * 0.22) * (isHidden ? 0.45 : 1);
        const f = 140 + closeness * 240;
        tone(f, 0.13, 'sawtooth', vol, f * 0.68);
      }
    }

    // Dancing pig funky disco bass
    if (nearestPigDist < 16) {
      const c = 1 - nearestPigDist / 16;
      if (now >= nextPigBeat) {
        nextPigBeat = now + 0.22;
        const notes = [110, 110, 146.8, 130.8, 164.8, 110, 196, 146.8];
        const freq = notes[pigStep % notes.length];
        pigStep++;
        tone(freq, 0.14, 'square', 0.05 + c * 0.12, freq * 1.12);
      }
    }

    // Singing dog hilarious opera/arabesk melody
    if (nearestDogDist < 16) {
      const c = 1 - nearestDogDist / 16;
      if (now >= nextDogNote) {
        nextDogNote = now + 0.28;
        const melody = [392, 440, 494, 587, 523, 440, 349, 392];
        const f = melody[dogStep % melody.length];
        dogStep++;
        // Barky vibrato-like slide
        tone(f, 0.22, 'triangle', 0.05 + c * 0.14, f * (dogStep % 2 === 0 ? 1.18 : 0.85));
      }
    }

    // America War Zone random chopper / explosion vibes
    if (inWarBiome && now >= nextWarSound) {
      nextWarSound = now + 0.55 + Math.random() * 0.8;
      if (Math.random() < 0.4) {
        tone(95, 0.35, 'sine', 0.14, 34);
        noiseBurst(0.28, 0.14, 650);
      } else {
        // Eagle-like screech or chopper thump
        tone(1250, 0.24, 'sawtooth', 0.06, 780);
      }
    }
  }

  return {
    ensure,
    setMuted,
    isMuted,
    setLightLevel,
    playLightFlicker,
    playStep,
    playCaught,
    playHideToggle,
    playEmote,
    updateProximity
  };
})();
