/**
 * Fully procedural audio engine (Web Audio API).
 *
 * The repository does not ship any audio files (only 3D models), so every
 * sound in the game is synthesised at runtime: filtered noise for wind, hum and
 * footsteps; detuned oscillators for drones and growls; swept filters for
 * creaks and jumpscares. This keeps the download small and sidesteps licensing.
 *
 * Spatialisation uses PannerNode (HRTF) and the listener is updated from the
 * player transform, so distant sounds genuinely come from where they happen.
 * Nothing plays before a user gesture (browser autoplay policy).
 */
type Vec = { x: number; y: number; z: number };
export type Surface = 'tile' | 'concrete' | 'metal' | 'wood' | 'dirt' | 'water';

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  musicBus!: GainNode;
  sfxBus!: GainNode;
  ambienceBus!: GainNode;
  private noise!: AudioBuffer;
  private started = false;
  private ambienceNodes: { stop: () => void }[] = [];
  private droneNodes: { stop: () => void }[] = [];
  private ambienceTimer: number | null = null;
  private heartTimer: number | null = null;
  private currentAmbience = '';
  private lastStep = 0;
  private volumes = { master: 0.85, music: 0.55, sfx: 0.9 };

  async init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') await this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx: typeof AudioContext = (window.AudioContext || (window as any).webkitAudioContext);
    if (!Ctx) return;
    this.ctx = new Ctx();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volumes.master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 22;
    comp.ratio.value = 5;
    this.master.connect(comp).connect(ctx.destination);

    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.ambienceBus = ctx.createGain();
    this.musicBus.gain.value = this.volumes.music * 0.7;
    this.sfxBus.gain.value = this.volumes.sfx;
    this.ambienceBus.gain.value = this.volumes.sfx * 0.85;
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.ambienceBus.connect(this.master);

    // 2 seconds of pink-ish noise reused by every noise-based sound
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    this.noise = buf;
    this.started = true;
  }

  get ready() { return this.started && !!this.ctx; }

  setVolumes(master: number, music: number, sfx: number) {
    this.volumes = { master, music, sfx };
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(master, t, 0.1);
    this.musicBus.gain.setTargetAtTime(music * 0.7, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(sfx, t, 0.1);
    this.ambienceBus.gain.setTargetAtTime(sfx * 0.85, t, 0.1);
  }

  private noiseSource(loop = false) {
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    src.loop = loop;
    return src;
  }

  private panner(pos?: Vec, refDistance = 2.2, rolloff = 1.4): PannerNode | null {
    if (!this.ctx) return null;
    if (!pos) return null;
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'exponential';
    p.refDistance = refDistance;
    p.maxDistance = 60;
    p.rolloffFactor = rolloff;
    p.positionX.value = pos.x;
    p.positionY.value = pos.y;
    p.positionZ.value = pos.z;
    return p;
  }

  updateListener(pos: Vec, forward: Vec) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, this.ctx.currentTime, 0.02);
      l.positionY.setTargetAtTime(pos.y, this.ctx.currentTime, 0.02);
      l.positionZ.setTargetAtTime(pos.z, this.ctx.currentTime, 0.02);
      l.forwardX.setTargetAtTime(forward.x, this.ctx.currentTime, 0.02);
      l.forwardY.setTargetAtTime(forward.y, this.ctx.currentTime, 0.02);
      l.forwardZ.setTargetAtTime(forward.z, this.ctx.currentTime, 0.02);
      l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
    } else {
      (l as any).setPosition(pos.x, pos.y, pos.z);
      (l as any).setOrientation(forward.x, forward.y, forward.z, 0, 1, 0);
    }
  }

  /* ------------------------------------------------------------------ steps */
  footstep(surface: Surface = 'tile', sprint = false, crouch = false) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    if (now - this.lastStep < (sprint ? 0.24 : crouch ? 0.62 : 0.38)) return;
    this.lastStep = now;
    const src = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    const freqs: Record<Surface, number> = { tile: 1350, concrete: 800, metal: 2100, wood: 950, dirt: 500, water: 1600 };
    bp.type = 'bandpass';
    bp.frequency.value = freqs[surface] * (0.9 + Math.random() * 0.2);
    bp.Q.value = surface === 'metal' ? 6 : 1.6;
    const vol = (crouch ? 0.045 : sprint ? 0.14 : 0.09);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    src.connect(bp).connect(gain).connect(this.sfxBus);
    src.start(now, Math.random());
    src.stop(now + 0.2);
    // low thump
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.frequency.setValueAtTime(surface === 'metal' ? 160 : 92, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);
    og.gain.setValueAtTime(vol * 0.9, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
    osc.connect(og).connect(this.sfxBus);
    osc.start(now); osc.stop(now + 0.18);
  }

  /* --------------------------------------------------------------- ambience */
  startAmbience(kind: 'exterior' | 'interior' | 'ward' | 'lab' | 'basement' | 'morgue') {
    if (!this.ctx) return;
    if (this.currentAmbience === kind && this.ambienceNodes.length) return;
    this.stopAmbience();
    this.currentAmbience = kind;
    const ctx = this.ctx;

    // continuous bed ------------------------------------------------------
    const src = this.noiseSource(true);
    const lp = ctx.createBiquadFilter();
    const hp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    lp.type = 'lowpass';
    hp.type = 'highpass';
    const config = {
      exterior: { lp: 900, hp: 60, gain: 0.16 },
      interior: { lp: 420, hp: 45, gain: 0.09 },
      ward: { lp: 300, hp: 40, gain: 0.075 },
      lab: { lp: 520, hp: 55, gain: 0.08 },
      basement: { lp: 240, hp: 28, gain: 0.11 },
      morgue: { lp: 190, hp: 25, gain: 0.13 },
    }[kind];
    lp.frequency.value = config.lp;
    hp.frequency.value = config.hp;
    g.gain.value = 0;
    g.gain.setTargetAtTime(config.gain, ctx.currentTime, 1.4);
    src.connect(hp).connect(lp).connect(g).connect(this.ambienceBus);
    src.start();

    // slow breathing LFO on the wind
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = kind === 'exterior' ? 0.14 : 0.07;
    lfoGain.gain.value = config.gain * 0.45;
    lfo.connect(lfoGain).connect(g.gain);
    lfo.start();

    const stops = [() => { try { src.stop(); } catch {} }, () => { try { lfo.stop(); } catch {} }];
    this.ambienceNodes.push({ stop: () => stops.forEach((s) => s()) });

    // mains hum for powered interiors
    if (kind !== 'exterior') {
      const hum = ctx.createOscillator();
      const hum2 = ctx.createOscillator();
      const hg = ctx.createGain();
      hum.type = 'sine'; hum.frequency.value = 60;
      hum2.type = 'triangle'; hum2.frequency.value = 120.4;
      hg.gain.value = 0.0;
      hg.gain.setTargetAtTime(kind === 'basement' ? 0.02 : 0.012, ctx.currentTime, 2);
      hum.connect(hg); hum2.connect(hg); hg.connect(this.ambienceBus);
      hum.start(); hum2.start();
      this.ambienceNodes.push({ stop: () => { try { hum.stop(); hum2.stop(); } catch {} } });
    }

    // random distant creaks / drips
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const r = Math.random();
      if (r < 0.28) this.creak(undefined, 0.5 + Math.random() * 0.5);
      else if (r < 0.45) this.drip();
      else if (r < 0.52 && kind !== 'exterior') this.distantMetal();
      else if (r < 0.56) this.whisper(0.35);
    }, 6500);
  }

  stopAmbience() {
    this.ambienceNodes.forEach((n) => n.stop());
    this.ambienceNodes = [];
    if (this.ambienceTimer) { clearInterval(this.ambienceTimer); this.ambienceTimer = null; }
    this.currentAmbience = '';
  }

  drip() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 1400 + Math.random() * 800; bp.Q.value = 8;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1800, t);
    osc.frequency.exponentialRampToValueAtTime(500, t + 0.12);
    g.gain.setValueAtTime(0.0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    osc.connect(bp).connect(g).connect(this.ambienceBus);
    osc.start(t); osc.stop(t + 0.4);
  }

  creak(pos?: Vec, vol = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(70 + Math.random() * 40, t);
    osc.frequency.linearRampToValueAtTime(110 + Math.random() * 90, t + 0.9);
    bp.type = 'bandpass'; bp.Q.value = 6;
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.linearRampToValueAtTime(1500, t + 0.8);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.06 * vol, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    const pan = this.panner(pos, 3, 1.2);
    osc.connect(bp).connect(g);
    (pan ? g.connect(pan).connect(this.sfxBus) : g.connect(this.sfxBus));
    osc.start(t); osc.stop(t + 1.2);
  }

  distantMetal() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 24;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    src.connect(bp).connect(g).connect(this.ambienceBus);
    src.start(t, Math.random()); src.stop(t + 1.7);
  }

  /* ------------------------------------------------------------------ music */
  startDrone(intensity = 0.5) {
    if (!this.ctx || this.droneNodes.length) return;
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.16 * intensity, ctx.currentTime, 3);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420; lp.Q.value = 1.2;
    g.connect(lp).connect(this.musicBus);
    const freqs = [55, 55.4, 82.5, 110.3];
    const oscs = freqs.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = i === 0 ? 0.5 : 0.12;
      o.connect(og).connect(g);
      o.start();
      return o;
    });
    // slow filter sweep
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.035;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(lp.frequency);
    lfo.start();
    this.droneNodes.push({
      stop: () => {
        try {
          g.gain.setTargetAtTime(0, ctx.currentTime, 1);
          oscs.forEach((o) => o.stop(ctx.currentTime + 3));
          lfo.stop(ctx.currentTime + 3);
        } catch {}
      },
    });
  }

  stopDrone() {
    this.droneNodes.forEach((d) => d.stop());
    this.droneNodes = [];
  }

  stinger(intensity = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // dissonant cluster + noise swell
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.34 * intensity, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    g.connect(this.musicBus);
    [233, 246.9, 349.2, 466].forEach((f) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 1.01, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 2);
      const og = ctx.createGain();
      og.gain.value = 0.25;
      o.connect(og).connect(g);
      o.start(t); o.stop(t + 2.3);
    });
    const src = this.noiseSource();
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2 * intensity, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    src.connect(hp).connect(ng).connect(this.musicBus);
    src.start(t); src.stop(t + 1.5);
  }

  /* --------------------------------------------------------------- creature */
  growl(pos?: Vec, intensity = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16 * intensity, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 3;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.linearRampToValueAtTime(44, t + 1.4);
    osc.connect(lp).connect(g);
    const pan = this.panner(pos, 2.4, 1.6);
    (pan ? g.connect(pan).connect(this.sfxBus) : g.connect(this.sfxBus));
    osc.start(t); osc.stop(t + 1.7);
  }

  breath(pos?: Vec, vol = 0.1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 2.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
    const pan = this.panner(pos, 2, 1.8);
    src.connect(bp).connect(g);
    (pan ? g.connect(pan).connect(this.sfxBus) : g.connect(this.sfxBus));
    src.start(t, Math.random()); src.stop(t + 1.2);
  }

  monsterStep(pos?: Vec, vol = 0.25) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.frequency.setValueAtTime(70, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    const pan = this.panner(pos, 2.6, 1.4);
    (pan ? g.connect(pan).connect(this.sfxBus) : g.connect(this.sfxBus));
    osc.start(t); osc.stop(t + 0.25);
  }

  attack() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.stinger(1.3);
    const src = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(2400, t);
    bp.frequency.exponentialRampToValueAtTime(320, t + 0.5);
    bp.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.start(t); src.stop(t + 0.8);
  }

  /* ------------------------------------------------------------------- misc */
  click() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square'; osc.frequency.value = 1400;
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t); osc.stop(t + 0.06);
  }

  beep(ok = true) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(ok ? 880 : 220, t);
    if (ok) osc.frequency.setValueAtTime(1320, t + 0.09);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g).connect(this.sfxBus);
    osc.start(t); osc.stop(t + 0.24);
  }

  pickup() {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    [660, 990].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + i * 0.06);
      g.gain.linearRampToValueAtTime(0.05, t + i * 0.06 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.06 + 0.25);
      o.connect(g).connect(this.sfxBus);
      o.start(t + i * 0.06); o.stop(t + i * 0.06 + 0.3);
    });
  }

  whisper(vol = 0.5) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const src = this.noiseSource();
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900 + Math.random() * 1600, t + i * 0.18);
      bp.frequency.linearRampToValueAtTime(600 + Math.random() * 900, t + i * 0.18 + 0.3);
      bp.Q.value = 7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.18);
      g.gain.linearRampToValueAtTime(0.05 * vol, t + i * 0.18 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.18 + 0.42);
      src.connect(bp).connect(g).connect(this.sfxBus);
      src.start(t + i * 0.18, Math.random()); src.stop(t + i * 0.18 + 0.5);
    }
  }

  heartbeat(intensity: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const beat = (delay: number, vol: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(64, now + delay);
      o.frequency.exponentialRampToValueAtTime(38, now + delay + 0.14);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.3);
      o.connect(g).connect(this.sfxBus);
      o.start(now + delay); o.stop(now + delay + 0.32);
    };
    beat(0, 0.16 * intensity);
    beat(0.22, 0.1 * intensity);
  }

  setHeartbeatRate(bpm: number | null) {
    if (this.heartTimer) { clearInterval(this.heartTimer); this.heartTimer = null; }
    if (!bpm) return;
    const interval = Math.max(320, 60000 / bpm);
    this.heartTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      this.heartbeat(0.7 + Math.min(0.9, (bpm - 60) / 90));
    }, interval);
  }

  alarm() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * 0.62;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(520, t);
      o.frequency.linearRampToValueAtTime(780, t + 0.28);
      o.frequency.linearRampToValueAtTime(520, t + 0.58);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1800;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.05);
      g.gain.setValueAtTime(0.11, t + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(lp).connect(g).connect(this.sfxBus);
      o.start(t); o.stop(t + 0.62);
    }
  }

  electricHum(duration = 2) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'square'; o.frequency.value = 100;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.04, t + 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    o.connect(g).connect(this.sfxBus);
    o.start(t); o.stop(t + duration + 0.1);
  }

  doorSlam(pos?: Vec) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = this.noiseSource();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    const pan = this.panner(pos, 3, 1.1);
    src.connect(lp).connect(g);
    (pan ? g.connect(pan).connect(this.sfxBus) : g.connect(this.sfxBus));
    src.start(t); src.stop(t + 0.55);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    og.gain.setValueAtTime(0.3, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(og).connect(this.sfxBus);
    o.start(t); o.stop(t + 0.32);
  }

  playEvent(kind: string, pos?: Vec) {
    switch (kind) {
      case 'footsteps': this.monsterStep(pos, 0.3); setTimeout(() => this.monsterStep(pos, 0.22), 420); break;
      case 'slam': this.doorSlam(pos); break;
      case 'scream': this.stinger(0.7); this.whisper(0.9); break;
      case 'whisper': this.whisper(0.8); break;
      case 'breath': this.breath(pos, 0.12); break;
      case 'alarm': this.alarm(); break;
      case 'apparition': this.growl(pos, 1.2); this.stinger(0.5); break;
      case 'chase': this.stinger(1); this.growl(pos, 1.4); break;
      case 'flicker': this.electricHum(1.2); break;
      default: break;
    }
  }
}

export const audio = new AudioEngine();
