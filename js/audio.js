// Granny Horror + Comedy Web Audio Engine
class GrannyAudio {
  constructor() {
    this.ctx = null;
    this.buffers = new Map();
    this.soundNames = [];
    this.musicVol = 0.55;
    this.sfxVol = 0.8;
    this.humorEnabled = true;
    this.menuMusicTimer = null;
    this.lastHeartbeat = 0;
    this.lastStep = 0;
    this.lastGrannyStep = 0;
    this.lastStinger = 0;
    this.distortion = this._makeCurve(22);
  }

  init() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setVolumes(music, sfx, humor) {
    this.musicVol = music;
    this.sfxVol = sfx;
    this.humorEnabled = humor;
  }

  async preload() {
    try {
      const res = await fetch("./data/sounds.json");
      const data = await res.json();
      this.soundNames = data.sounds || [];
      this.init();
      await Promise.all(this.soundNames.map(async (name) => {
        try {
          const r = await fetch("./assets/sounds/" + encodeURIComponent(name));
          const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
          this.buffers.set(name, buf);
        } catch (_) {}
      }));
    } catch (_) {}
  }

  _makeCurve(amount) {
    const n = 256, curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  // Creepy Granny music-box theme loop for Main Menu
  startMenuMusic() {
    this.stopMenuMusic();
    const notes = [329.63, 392.0, 493.88, 440.0, 392.0, 329.63, 293.66, 246.94];
    let idx = 0;
    this.menuMusicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || this.musicVol <= 0.01) return;
      const f = notes[idx % notes.length];
      idx++;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f * (idx % 7 === 0 ? 0.97 : 1.0), t); // slight detune for horror!
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12 * this.musicVol, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.15);
    }, 680);
  }

  stopMenuMusic() {
    if (this.menuMusicTimer) {
      clearInterval(this.menuMusicTimer);
      this.menuMusicTimer = null;
    }
  }

  playHeartbeat(intensity) {
    if (!this.ctx || this.sfxVol <= 0.01) return;
    const now = performance.now();
    const gap = Math.max(260, 960 - intensity * 680);
    if (now - this.lastHeartbeat < gap) return;
    this.lastHeartbeat = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(58, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.16);
    g.gain.setValueAtTime(0.45 * intensity * this.sfxVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playGrannyFootstep(dist, pan = 0) {
    if (!this.ctx || this.sfxVol <= 0.01 || dist > 22) return;
    const now = performance.now();
    if (now - this.lastGrannyStep < 420) return;
    this.lastGrannyStep = now;
    const vol = Math.max(0.01, (1 - dist / 22) * 0.35 * this.sfxVol);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.11);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(g);
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      g.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      g.connect(this.ctx.destination);
    }
    osc.start(t);
    osc.stop(t + 0.14);
  }

  playSpotStinger() {
    if (!this.ctx || this.sfxVol <= 0.01) return;
    const now = performance.now();
    if (now - this.lastStinger < 5000) return;
    this.lastStinger = now;
    const t = this.ctx.currentTime;
    [554, 587, 830].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 1.06, t + 0.45);
      g.gain.setValueAtTime(0.09 * this.sfxVol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  playFootstep(sprinting) {
    if (!this.ctx || this.sfxVol <= 0.01) return;
    const now = performance.now();
    if (now - this.lastStep < (sprinting ? 290 : 470)) return;
    this.lastStep = now;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(82, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.07);
    g.gain.setValueAtTime((sprinting ? 0.12 : 0.06) * this.sfxVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  playTrapSnap() {
    this.init();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.14);
    g.gain.setValueAtTime(0.4 * this.sfxVol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  playPanBonk() {
    this.init();
    const t = this.ctx.currentTime;
    [320, 645, 980].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.45);
      g.gain.setValueAtTime(0.28 * this.sfxVol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playLockOpen() {
    this.init();
    const t = this.ctx.currentTime;
    [440, 554, 659].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t + idx * 0.07);
      g.gain.setValueAtTime(0.2 * this.sfxVol, t + idx * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.25);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t + idx * 0.07);
      osc.stop(t + idx * 0.07 + 0.27);
    });
  }

  playHumorNoise() {
    this.init();
    // Play OYUNYAP MP3 bass-boosted 50% of the time, or funny cartoon horn/vine boom!
    const firstBuf = this.buffers.values().next().value;
    if (firstBuf && Math.random() < 0.55) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = firstBuf;
      const shelf = ctx.createBiquadFilter();
      shelf.type = "lowshelf";
      shelf.frequency.value = 140;
      shelf.gain.value = 16;
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.distortion;
      const gain = ctx.createGain();
      gain.gain.value = 0.55 * this.sfxVol;
      src.connect(shelf);
      shelf.connect(shaper);
      shaper.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      if (firstBuf.duration > 3.2) src.stop(ctx.currentTime + 3.2);
      return;
    }
    const t = this.ctx.currentTime;
    [233, 293, 349].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.linearRampToValueAtTime(f * 0.85, t + 0.45);
      g.gain.setValueAtTime(0.18 * this.sfxVol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playJumpscare() {
    this.init();
    const t = this.ctx.currentTime;
    [140, 215, 340, 510, 740].forEach((f) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f * 1.4, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.95);
      g.gain.setValueAtTime(0.26 * this.sfxVol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.0);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.05);
    });
  }
}

window.grannyAudio = new GrannyAudio();
