/* ZWORLDF — zombie survival
 * Single-player survival shooter. The phone (or keyboard/gamepad) drives one player.
 */
(() => {
  'use strict';

  // ------------------------------------------------------------------ math
  const TAU = Math.PI * 2;
  const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const angDiff = (a, b) => {
    let d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  };

  // ------------------------------------------------------------------ dom
  const $ = (id) => document.getElementById(id);
  const canvas = $('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  const ui = {
    hud: $('hud'),
    hpFill: $('hp-fill'),
    hpText: $('hp-text'),
    waveText: $('wave-text'),
    aliveText: $('alive-text'),
    ammoMag: $('ammo-mag'),
    ammoRes: $('ammo-res'),
    weaponText: $('weapon-text'),
    scoreText: $('score-text'),
    killsText: $('kills-text'),
    combo: $('combo'),
    comboMult: $('combo-mult'),
    comboBar: $('combo-bar'),
    reloadHint: $('reload-hint'),
    waveBanner: $('wave-banner'),
    linkBadge: $('link-badge'),
    gunFig: $('gun-fig'),
    qrPanel: $('qr-panel'),
    qrImg: $('qr-img'),
    qrStatus: $('qr-status'),
    roomCode: $('room-code'),
    qrUrl: $('qr-url'),
    start: $('start'),
    startBtn: $('start-btn'),
    startMsg: $('start-msg'),
    dead: $('dead'),
    deadStats: $('dead-stats'),
    restartBtn: $('restart-btn'),
    deadHome: $('dead-home'),
    paused: $('paused'),
    pauseHome: $('pause-home'),
    pauseMsg: $('pause-msg'),
    pauseStats: $('pause-stats'),
    disc: $('disc'),
    discQrImg: $('disc-qr-img'),
    discRoom: $('disc-room'),
    discCode: $('disc-code'),
    discStatus: $('disc-status'),
    discHome: $('disc-home'),
    fps: $('fps'),
    minimap: $('minimap'),
    stance: $('stance'),
    interact: $('interact'),
    intKey: $('int-key'),
    intText: $('int-text'),
    intFill: $('int-fill'),
    fade: $('fade'),

    inv: $('inv'),
    invChestName: $('inv-chest-name'),
    invSub: $('inv-sub'),
    invToast: $('inv-toast'),
    invPlayerCap: $('inv-player-cap'),
    invChestCap: $('inv-chest-cap'),
    invPlayerGrid: $('inv-player-grid'),
    invChestGrid: $('inv-chest-grid'),
    invLoadout: $('inv-loadout'),
    invChestNote: $('inv-chest-note'),
    invDetail: $('inv-detail'),

    map: $('map'),
    mapCanvas: $('map-canvas'),
    mapSub: $('map-sub'),
    mapRemove: $('map-remove'),
    mapClose: $('map-close'),
    homeMap: $('home-map'),
    homeHelp: $('home-help'),
    help: $('help'),
    helpBack: $('help-back'),
    pauseMap: $('pause-map'),

    home: $('home'),
    btnSingle: $('btn-single'),
    btnMulti: $('btn-multi'),
    btnSettings: $('btn-settings'),
    homeBest: $('home-best'),

    pair: $('pair'),
    pairQrImg: $('pair-qr-img'),
    pairRoom: $('pair-room'),
    pairCode: $('pair-code'),
    pairStatus: $('pair-status'),
    pairContinue: $('pair-continue'),
    pairBack: $('pair-back'),
    pairKeyboard: $('pair-keyboard'),

    settings: $('settings'),
    setVol: $('set-vol'),
    setVolVal: $('set-vol-val'),
    setShake: $('set-shake'),
    setShakeVal: $('set-shake-val'),
    setFps: $('set-fps'),
    setFpsVal: $('set-fps-val'),
    setMusic: $('set-music'),
    setMusicVal: $('set-music-val'),
    setBest: $('set-best'),
    setReset: $('set-reset'),
    setBack: $('set-back'),
  };

  // ------------------------------------------------------------------ viewport
  let W = 1;
  let H = 1;
  let DPR = 1;
  let vignetteCanvas = null;
  let redVignetteCanvas = null;
  let gridPattern = null;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    // pre-render the vignette once; blitting a bitmap beats evaluating a full-screen gradient every frame
    vignetteCanvas = document.createElement('canvas');
    vignetteCanvas.width = Math.max(1, Math.floor(W / 2));
    vignetteCanvas.height = Math.max(1, Math.floor(H / 2));
    const vg = vignetteCanvas.getContext('2d');
    const cw = vignetteCanvas.width;
    const ch = vignetteCanvas.height;
    const grad = vg.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.8);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.68, 'rgba(0,0,0,0.22)');
    grad.addColorStop(1, 'rgba(0,0,0,0.7)');
    vg.fillStyle = grad;
    vg.fillRect(0, 0, cw, ch);

    // red edge vignette reused for the low-health warning pulse
    redVignetteCanvas = document.createElement('canvas');
    redVignetteCanvas.width = cw;
    redVignetteCanvas.height = ch;
    const rg = redVignetteCanvas.getContext('2d');
    const rgrad = rg.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.26, cw / 2, ch / 2, Math.max(cw, ch) * 0.72);
    rgrad.addColorStop(0, 'rgba(190, 20, 14, 0)');
    rgrad.addColorStop(0.62, 'rgba(190, 20, 14, 0.22)');
    rgrad.addColorStop(1, 'rgba(170, 12, 10, 0.92)');
    rg.fillStyle = rgrad;
    rg.fillRect(0, 0, cw, ch);

    if (!gridPattern) {
      const tile = document.createElement('canvas');
      tile.width = 96;
      tile.height = 96;
      const tg = tile.getContext('2d');
      tg.strokeStyle = 'rgba(126, 220, 110, 0.075)';
      tg.lineWidth = 1.5;
      tg.beginPath();
      tg.moveTo(0, 0);
      tg.lineTo(96, 0);
      tg.moveTo(0, 0);
      tg.lineTo(0, 96);
      tg.stroke();
      gridPattern = ctx.createPattern(tile, 'repeat');
    }
  }
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------------ config
  const WORLD_W = 3600;
  const WORLD_H = 3600;
  const MAX_ALIVE = 64;
  const ZOOM_OUT = 1.3; // pulled in a little so the character reads clearly
  const ZOOM_IN = 1.95; // interiors are zoomed in
  const MAP_CELL = 120;
  const MAP_COLS = Math.ceil(WORLD_W / MAP_CELL);
  const MAP_ROWS = Math.ceil(WORLD_H / MAP_CELL);

  // combat feel / score chain
  const COMBO_WINDOW = 3.4; // seconds between kills before the chain drops
  const COMBO_MAX = 8; // ×8 score cap

  // street grid: two avenues + two cross streets divide the 3×3 blocks
  const ROAD_CENTERS = [1200, 2400];
  const ROAD_HALF = 76;
  const SIDEWALK = 18;
  const PLAZA_X = WORLD_W / 2;
  const PLAZA_Y = WORLD_H / 2;
  const PLAZA_R = 282;
  const WALK_HALF = 24;
  // road stretches between intersections (used for lane paint + dashes)
  const ROAD_SPANS = [
    [0, ROAD_CENTERS[0] - ROAD_HALF - 58],
    [ROAD_CENTERS[0] + ROAD_HALF + 58, ROAD_CENTERS[1] - ROAD_HALF - 58],
    [ROAD_CENTERS[1] + ROAD_HALF + 58, WORLD_W],
  ];

  function onRoad(x, y, pad = 0) {
    for (const r of ROAD_CENTERS) {
      if (Math.abs(x - r) < ROAD_HALF + SIDEWALK + pad) return true;
      if (Math.abs(y - r) < ROAD_HALF + SIDEWALK + pad) return true;
    }
    return false;
  }

  function onPlazaPath(x, y, pad = 0) {
    const dx = Math.abs(x - PLAZA_X);
    const dy = Math.abs(y - PLAZA_Y);
    if (dx < WALK_HALF + pad && dy > PLAZA_R - 30 && dy < 620 + pad) return true;
    if (dy < WALK_HALF + pad && dx > PLAZA_R - 30 && dx < 620 + pad) return true;
    return false;
  }

  // street lamp positions (decorative light pools + poles): four corners at each
  // intersection, one mid-avenue lamp per road, and four lamps around the plaza
  const LAMPS = [];
  for (const x of ROAD_CENTERS) {
    for (const y of ROAD_CENTERS) {
      const off = ROAD_HALF + SIDEWALK + 8;
      LAMPS.push({ x: x - off, y: y - off }, { x: x + off, y: y - off }, { x: x - off, y: y + off }, { x: x + off, y: y + off });
    }
  }
  for (const r of ROAD_CENTERS) {
    LAMPS.push({ x: WORLD_W / 2, y: r - ROAD_HALF - SIDEWALK - 8 }, { x: r - ROAD_HALF - SIDEWALK - 8, y: WORLD_H / 2 });
  }
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * (Math.PI / 2);
    LAMPS.push({ x: PLAZA_X + Math.cos(a) * (PLAZA_R + 42), y: PLAZA_Y + Math.sin(a) * (PLAZA_R + 42) });
  }

  // deterministic road patches / manholes / cracks (computed once, drawn in view)
  const ROAD_BITS = (() => {
    const bits = { manholes: [], patches: [], cracks: [] };
    const offs = [-38, 34, 60, -22, 8, 46];
    let k = 0;
    for (const r of ROAD_CENTERS) {
      for (const along of [360, 760, 1640, 2100, 2940, 3300]) {
        bits.manholes.push({ x: along, y: r + (k % 2 ? 24 : -26), r: 13 + (k % 3) });
        bits.patches.push({ x: along + 90, y: r + (k % 3 ? -44 : 42), w: 62 + (k % 4) * 16, h: 22 + (k % 2) * 12 });
        bits.manholes.push({ x: r + (k % 2 ? -20 : 26), y: along + 60, r: 13 + ((k + 1) % 3) });
        bits.patches.push({ x: r - 42 * (k % 3 ? 1 : -1), y: along + 180, w: 22 + (k % 3) * 10, h: 58 + (k % 4) * 14 });
        k++;
      }
    }
    for (let i = 0; i < 14; i++) {
      const seed = Math.abs(Math.sin(i * 91.7 + 3.1));
      bits.cracks.push({
        x: 500 + ((i * 733) % (WORLD_W - 1000)),
        y: ROAD_CENTERS[i % 2] + (seed - 0.5) * 120,
        len: 46 + seed * 70,
        a: seed * TAU,
      });
    }
    return bits;
  })();

  const PLAYER = {
    radius: 15,
    speed: 238,
    dashSpeed: 980,
    dashTime: 0.15,
    dashCd: 1.9,
    maxHp: 100,
  };

  const WEAPONS = {
    pistol: { name: 'PISTOL', dmg: 26, rate: 0.19, mag: 12, reload: 1.0, spread: 0.022, pellets: 1, speed: 1180, kick: 2.4, size: 2.6, color: '#ffe9a8', sfx: 'pistol' },
    smg: { name: 'SMG', dmg: 13, rate: 0.066, mag: 32, reload: 1.3, spread: 0.075, pellets: 1, speed: 1240, kick: 1.5, size: 2.2, color: '#ffd27a', sfx: 'smg' },
    shotgun: { name: 'SHOTGUN', dmg: 11, rate: 0.76, mag: 6, reload: 1.85, spread: 0.19, pellets: 9, speed: 1020, kick: 9, size: 2.8, color: '#ffc46b', sfx: 'shotgun' },
    rifle: { name: 'RIFLE', dmg: 58, rate: 0.42, mag: 8, reload: 1.7, spread: 0.006, pellets: 1, speed: 1700, kick: 6.5, size: 2.4, color: '#bff6ff', sfx: 'rifle' },
  };

  const ZTYPES = {
    walker: { hp: 58, speed: 62, radius: 15, dmg: 9, color: '#5d7a4a', eye: '#ff5a3c', score: 10, atk: 1.0, view: 300, cone: 1.05 },
    runner: { hp: 36, speed: 152, radius: 12, dmg: 6, color: '#8a7a42', eye: '#ffb03c', score: 16, atk: 0.72, view: 380, cone: 1.3 },
    brute: { hp: 300, speed: 50, radius: 26, dmg: 24, color: '#4a6a58', eye: '#ff2f2f', score: 55, atk: 1.5, view: 280, cone: 0.95 },
  };

  // ------------------------------------------------------------------ state
  const G = {
    mode: 'ready', // ready | playing | dead
    time: 0,
    wave: 0,
    waveActive: false,
    spawnQueue: 0,
    spawnTimer: 0,
    intermission: 0,
    kills: 0,
    score: 0,
    player: null,
    zombies: [],
    bullets: [],
    particles: [],
    decals: [],
    pickups: [],
    texts: [],
    obstacles: [],
    decor: [],
    walls: [], // active scene rect colliders (building blocks outside, walls + furniture inside)
    containers: [], // active scene loot containers (interiors only)
    buildings: [], // outside landmarks (each owns a generated interior)
    scene: { kind: 'outside', b: null },
    outside: null, // stashed outside scene bundle
    nav: null, // active navigation grid for zombie pathfinding
    stepNoiseT: 0,
    bounds: { w: WORLD_W, h: WORLD_H },
    map: null, // { explored: Uint8Array, waypoint: {x,y}|null }
    focus: null, // current interaction target
    focusKey: null,
    focusHold: 0,
    zoom: ZOOM_OUT,
    zoomTarget: ZOOM_OUT,
    shake: 0,
    hurt: 0,
    hurtDir: 0,
    hitStop: 0,
    combo: 0,
    comboT: 0,
    beatT: 0,
    cam: { x: WORLD_W / 2, y: WORLD_H / 2 },
    banner: 0,
    deadAt: 0,
    disc: false, // paused because the verified controller disappeared
  };

  // ------------------------------------------------------------------ settings / menu state
  const settings = {
    vol: 70,
    shake: true,
    fps: false,
    music: true,
    load() {
      try {
        const raw = JSON.parse(localStorage.getItem('zworldf.settings') || '{}');
        if (typeof raw.vol === 'number') this.vol = clamp(raw.vol, 0, 100);
        if (typeof raw.shake === 'boolean') this.shake = raw.shake;
        if (typeof raw.fps === 'boolean') this.fps = raw.fps;
        if (typeof raw.music === 'boolean') this.music = raw.music;
      } catch {
        /* private mode / bad json */
      }
    },
    save() {
      try {
        localStorage.setItem(
          'zworldf.settings',
          JSON.stringify({ vol: this.vol, shake: this.shake, fps: this.fps, music: this.music })
        );
      } catch {
        /* ignore */
      }
    },
  };
  settings.load();

  function getBest() {
    try {
      return Math.max(0, Number(localStorage.getItem('zworldf.best')) || 0);
    } catch {
      return 0;
    }
  }
  function setBest(v) {
    try {
      localStorage.setItem('zworldf.best', String(v));
    } catch {
      /* ignore */
    }
  }

  // screen = home | pair | settings | ready | play (pause/death are G.mode overlays on top of play)
  const S = {
    screen: 'home',
    code: '',
    verified: 0,
    advanced: false,
    qrManual: false,
    kiosk: false, // ZWORLDF.kioskStart() debug/test only: skip the pairing gate
    keyboard: false, // "PLAY WITH KEYBOARD" on the pairing screen: no phone required
    mapOpen: false,
    mapWasPlaying: false,
    mapCursor: { x: WORLD_W / 2, y: WORLD_H / 2 },
    invOpen: false, // dual-inventory search overlay (world paused)
    invWasPlaying: false,
    invC: null, // container whose chest is open
    invCursor: { side: 'player', idx: 0 },
    invHeld: null, // { side, idx } picked up with triangle for rearrange / swap
    inv: null, // edge latches + nav repeat state while the overlay is open
    busy: false, // scene transition fade in progress
    interactLatch: false, // interact must be released after a transition before another hold starts
  };

  // ------------------------------------------------------------------ audio
  const Audio2 = {
    ctx: null,
    master: null,
    noise: null,
    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = (settings.vol / 100) * 0.28;
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;
    },
    resume() {
      this.init();
      this.musicInit();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    setVolume(v) {
      if (this.master) this.master.gain.value = (clamp(v, 0, 100) / 100) * 0.28;
    },
    burst(dur, freq, q, gain, type = 'lowpass') {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noise;
      const filt = this.ctx.createBiquadFilter();
      filt.type = type;
      filt.frequency.setValueAtTime(freq, t);
      filt.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 0.35), t + dur);
      filt.Q.value = q;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filt).connect(g).connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    },
    tone(freq, dur, gain, type = 'sine', slide = 1) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    },
    shot(kind) {
      if (!this.ctx) return;
      if (kind === 'shotgun') {
        this.burst(0.22, 1500, 0.8, 0.9);
        this.tone(120, 0.16, 0.28, 'square', 0.4);
      } else if (kind === 'rifle') {
        this.burst(0.16, 2400, 1.2, 0.7);
        this.tone(190, 0.1, 0.2, 'sawtooth', 0.4);
      } else if (kind === 'smg') {
        this.burst(0.06, 3000, 1.5, 0.4);
      } else {
        this.burst(0.09, 2600, 1.1, 0.55);
        this.tone(240, 0.06, 0.12, 'square', 0.5);
      }
    },
    hit() {
      // slight random pitch so rapid fire does not sound like a loop
      this.burst(0.06 + Math.random() * 0.025, 620 + Math.random() * 220, 1.4, 0.3);
    },
    gib(type = 'walker', mult = 1) {
      const p = 1 + Math.min(0.55, Math.max(0, mult - 1) * 0.075);
      this.burst(0.24, 420 * p, 0.9, 0.42);
      this.tone(type === 'brute' ? 48 : 70, 0.22, 0.2, 'triangle', 0.5);
    },
    combo(mult) {
      this.tone(430 + mult * 62, 0.07, 0.085, 'triangle', 1.32);
    },
    heartbeat() {
      if (!this.ctx) return;
      this.tone(56, 0.1, 0.2, 'sine', 0.8);
      setTimeout(() => this.tone(48, 0.13, 0.13, 'sine', 0.75), 150);
    },
    hurt() {
      this.tone(160, 0.22, 0.3, 'sawtooth', 0.55);
      this.burst(0.16, 900, 0.7, 0.25);
    },
    pickup() {
      this.tone(660, 0.08, 0.16, 'sine', 1.6);
      setTimeout(() => this.tone(990, 0.1, 0.14, 'sine', 1.2), 60);
    },
    wave() {
      this.tone(220, 0.5, 0.16, 'sawtooth', 0.5);
      setTimeout(() => this.tone(165, 0.7, 0.14, 'sawtooth', 0.6), 180);
    },
    empty() {
      this.tone(140, 0.04, 0.1, 'square', 0.8);
    },

    // ---- procedural adaptive score -------------------------------------------------
    // A dark 4-bar synth loop (pads, bass pulse, drums, arp) scheduled ahead on the
    // audio clock. Its gain and layers follow the threat level; menus/pause fade out.
    mStarted: false,
    mBus: null,
    mDry: null,
    mWetIn: null,
    mMood: 0,
    mTarget: 0,
    mStep: 0,
    mNext: 0,
    mLastT: 0,
    musicInit() {
      if (this.mStarted || !this.ctx) return;
      const c = this.ctx;
      this.mStarted = true;
      const bus = c.createGain();
      bus.gain.value = 0;
      bus.connect(this.master);
      const dry = c.createGain();
      dry.gain.value = 1;
      dry.connect(bus);
      const wetIn = c.createGain();
      wetIn.gain.value = 0.55;
      const delay = c.createDelay(1.2);
      delay.delayTime.value = 0.39;
      const fb = c.createGain();
      fb.gain.value = 0.32;
      const wet = c.createGain();
      wet.gain.value = 0.72;
      wetIn.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(bus);
      this.mBus = bus;
      this.mDry = dry;
      this.mWetIn = wetIn;
      this.mNext = 0;
      // 60 ms tick is plenty for a 170 ms look-ahead window and stays cheap in the background
      setInterval(() => this.musicTick(), 60);
    },
    setMood(x) {
      this.mTarget = clamp(x, 0, 1);
    },
    mOsc(type, freq, t, dur, gain, opts = {}) {
      const c = this.ctx;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (opts.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), t + dur);
      if (opts.detune) o.detune.value = opts.detune;
      const atk = opts.attack ?? 0.006;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      let node = o;
      if (opts.lp) {
        const f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(opts.lp, t);
        if (opts.lpTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, opts.lpTo), t + dur);
        f.Q.value = opts.q ?? 0.6;
        node.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(this.mDry);
      if (opts.send) {
        const sg = c.createGain();
        sg.gain.value = opts.send;
        g.connect(sg);
        sg.connect(this.mWetIn);
      }
      o.start(t);
      o.stop(t + dur + 0.06);
    },
    mNoise(t, dur, gain, opts = {}) {
      const c = this.ctx;
      const src = c.createBufferSource();
      src.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = opts.type || 'highpass';
      f.frequency.setValueAtTime(opts.freq || 6000, t);
      f.Q.value = opts.q ?? 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.mDry);
      if (opts.send) {
        const sg = c.createGain();
        sg.gain.value = opts.send;
        g.connect(sg);
        sg.connect(this.mWetIn);
      }
      src.start(t, rand(0, 0.24));
      src.stop(t + dur + 0.03);
    },
    musicStep(step, t, sd) {
      const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
      const BAR_ROOTS = [38, 34, 31, 33]; // D2, Bb1, G1, A1
      const BAR_CHORDS = [
        [50, 53, 57, 62], // Dm
        [46, 50, 53, 58], // Bb
        [43, 50, 55, 58], // Gm
        [45, 52, 57, 60], // Am
      ];
      const BASSLINE = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 0, 14: 7 };
      const mood = this.mMood;
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      const root = BAR_ROOTS[bar];
      const chord = BAR_CHORDS[bar];

      // pad: detuned saws held for the whole bar
      if (s === 0) {
        for (const n of chord) {
          const f = mtof(n);
          this.mOsc('sawtooth', f, t, sd * 16.4, 0.032, { detune: -7, lp: 520, attack: 0.34, send: 0.3 });
          this.mOsc('sawtooth', f, t, sd * 16.4, 0.032, { detune: 7, lp: 520, attack: 0.34, send: 0.3 });
        }
      }

      // bass pulse + sub weight
      if (s in BASSLINE) {
        const note = root + BASSLINE[s] + 12;
        this.mOsc('sawtooth', mtof(note), t, sd * 1.75, 0.2, { lp: 260, lpTo: 130, q: 1.4, attack: 0.008 });
        if (s === 0 || s === 8) {
          this.mOsc('sine', mtof(root), t, sd * 5.5, 0.16, { attack: 0.03 });
        }
      }

      // drums
      if (mood > 0.2) {
        if (s === 0 || s === 8 || (mood > 0.62 && s === 10)) {
          this.mOsc('sine', 132, t, 0.2, 0.42, { to: 42, attack: 0.004 });
        }
        if (s === 4 || s === 12) {
          this.mNoise(t, 0.13, 0.1, { type: 'bandpass', freq: 1800, q: 0.9, send: 0.22 });
        }
        if ((s === 2 || s === 6 || s === 10 || s === 14) || (mood > 0.62 && s % 2 === 1)) {
          this.mNoise(t, 0.035, s % 2 === 1 ? 0.035 : 0.055, { type: 'highpass', freq: 7200, q: 0.7 });
        }
      }

      // rising arp only when the street is genuinely hot
      if (mood > 0.58 && s % 2 === 0) {
        const n = chord[(s / 2 + bar) % chord.length] + 12;
        this.mOsc('triangle', mtof(n), t, sd * 1.6, 0.05, { attack: 0.008, send: 0.6 });
      }
    },
    musicTick() {
      const c = this.ctx;
      if (!c || !this.mBus) return;
      const now = c.currentTime;
      const delta = Math.min(0.25, Math.max(0.005, now - (this.mLastT || now)));
      this.mLastT = now;
      this.mMood += (this.mTarget - this.mMood) * Math.min(1, delta * 2.2);
      const on = settings.music;
      this.mBus.gain.setTargetAtTime(on ? this.mMood * 0.85 : 0, now, 0.12);
      if (!on) {
        this.mNext = 0;
        return;
      }
      if (c.state !== 'running') {
        this.mNext = 0;
        return;
      }
      const bpm = 92 + this.mMood * 16;
      const sd = 60 / bpm / 4;
      if (!this.mNext || this.mNext < now - 0.25) this.mNext = now + 0.06;
      let guard = 0;
      while (this.mNext < now + 0.17 && guard++ < 8) {
        if (this.mMood > 0.01) this.musicStep(this.mStep, this.mNext, sd);
        this.mNext += sd;
        this.mStep = (this.mStep + 1) % 64;
      }
    },
  };

  // ------------------------------------------------------------------ session / ws
  let ROOM = null;
  let ws = null;
  let controllerCount = 0;
  let ctrlSeen = 0;
  let lastStateSend = 0;
  let lastFx = 0;

  const ctrl = {
    mx: 0, my: 0, ax: 0, ay: 0, fire: false, interact: false,
    crouch: false, map: false,
    reload: false, dash: false, start: false, pause: false, weapon: 0, tri: false,
  };

  async function initSession() {
    let room = null;
    try {
      room = sessionStorage.getItem('zworldf.room');
    } catch {
      /* ignore */
    }
    try {
      const res = await fetch('/api/session' + (room ? '?room=' + encodeURIComponent(room) : ''));
      const data = await res.json();
      ROOM = data.room;
      S.code = data.code || '';
      try {
        sessionStorage.setItem('zworldf.room', ROOM);
      } catch {
        /* ignore */
      }
      ui.roomCode.textContent = data.room;
      ui.qrUrl.textContent = data.url || '';
      if (data.qr) {
        ui.qrImg.src = data.qr;
        ui.pairQrImg.src = data.qr;
        ui.discQrImg.src = data.qr;
      }
      // verification state comes only from the live WS session (the server resets it on game join)
      refreshPair();
    } catch {
      ui.qrStatus.textContent = 'session unavailable';
      refreshPair();
      return;
    }
    connect();
  }

  function connect() {
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?room=${ROOM}`);

    ws.onopen = () => {
      ws.send(JSON.stringify({ t: 'join', role: 'game', room: ROOM }));
    };

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.t === 'joined') {
        if (msg.role === 'game') {
          if (msg.code) {
            S.code = String(msg.code);
            refreshPair();
          }
          if (typeof msg.verified === 'number') setVerified(msg.verified);
          else setVerified(0);
        }
      } else if (msg.t === 'peer') {
        controllerCount = msg.n || 0;
        if (typeof msg.verified === 'number') setVerified(msg.verified);
        else updateLinkBadge();
      } else if (msg.t === 'code') {
        // server rotated the pairing code (controller disconnected mid-run)
        S.code = String(msg.code || '');
        refreshPair();
        refreshDisc();
      } else if (msg.t === 'in') {
        ctrlSeen = performance.now();
        ctrl.mx = typeof msg.mx === 'number' ? clamp(msg.mx, -1, 1) : 0;
        ctrl.my = typeof msg.my === 'number' ? clamp(msg.my, -1, 1) : 0;
        ctrl.ax = typeof msg.ax === 'number' ? clamp(msg.ax, -1, 1) : 0;
        ctrl.ay = typeof msg.ay === 'number' ? clamp(msg.ay, -1, 1) : 0;
        ctrl.fire = !!msg.f;
        ctrl.interact = !!msg.i;
        if (msg.r) ctrl.reload = true;
        if (msg.d) ctrl.dash = true;
        if (msg.s) ctrl.start = true;
        if (msg.p) ctrl.pause = true;
        if (msg.c) ctrl.crouch = true;
        if (msg.m) ctrl.map = true;
        if (msg.tr) ctrl.tri = true;
        if (msg.w === 1) ctrl.weapon = 1;
        else if (msg.w === -1) ctrl.weapon = -1;
      }
    };

    ws.onclose = () => {
      controllerCount = 0;
      updateLinkBadge();
      setTimeout(connect, 1200);
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    };
  }

  function netSend(obj) {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  function fx(kind, power) {
    const now = performance.now();
    if (now - lastFx < 55) return;
    lastFx = now;
    netSend({ t: 'fx', k: kind, p: power });
  }

  function updateLinkBadge() {
    if (S.verified > 0) {
      ui.linkBadge.textContent = `CONTROLLER ×${S.verified}`;
      ui.linkBadge.classList.add('live');
      ui.qrStatus.textContent = 'device verified';
      ui.qrStatus.classList.add('ok');
    } else if (S.keyboard) {
      ui.linkBadge.textContent = 'KEYBOARD';
      ui.linkBadge.classList.add('live');
      ui.qrStatus.textContent = 'keyboard mode';
      ui.qrStatus.classList.add('ok');
    } else if (controllerCount > 0) {
      ui.linkBadge.textContent = 'UNVERIFIED DEVICE';
      ui.linkBadge.classList.remove('live');
      ui.qrStatus.textContent = 'device connected — verify on phone';
      ui.qrStatus.classList.remove('ok');
    } else {
      ui.linkBadge.textContent = 'NO CONTROLLER';
      ui.linkBadge.classList.remove('live');
      ui.qrStatus.textContent = 'waiting for device…';
      ui.qrStatus.classList.remove('ok');
    }
  }

  // ------------------------------------------------------------------ menu screens / pairing
  function refreshHome() {
    ui.homeBest.textContent = String(getBest());
  }

  function refreshSettings() {
    ui.setVol.value = String(settings.vol);
    ui.setVolVal.textContent = String(settings.vol);
    ui.setShake.checked = settings.shake;
    ui.setShakeVal.textContent = settings.shake ? 'ON' : 'OFF';
    ui.setFps.checked = settings.fps;
    ui.setFpsVal.textContent = settings.fps ? 'ON' : 'OFF';
    ui.setMusic.checked = settings.music;
    ui.setMusicVal.textContent = settings.music ? 'ON' : 'OFF';
    ui.setBest.textContent = String(getBest());
    ui.fps.classList.toggle('hidden', !settings.fps);
  }

  function paintCodeRow(row, code) {
    const full = (code || '····').padEnd(4, '·').slice(0, 4);
    if (row.dataset.code === full) return;
    row.dataset.code = full;
    row.innerHTML = full
      .split('')
      .map((ch) => `<span class="ready">${ch === '·' ? '·' : ch}</span>`)
      .join('');
  }

  function refreshPair() {
    ui.pairRoom.textContent = ROOM || '------';
    paintCodeRow(ui.pairCode, S.code);
    const ok = S.verified > 0;
    ui.pairStatus.classList.toggle('ok', ok);
    if (ok) ui.pairStatus.textContent = 'DEVICE VERIFIED — CONTINUING…';
    else if (controllerCount > 0) ui.pairStatus.textContent = 'DEVICE CONNECTED — ENTER THE CODE ON YOUR PHONE';
    else ui.pairStatus.textContent = 'WAITING FOR A DEVICE TO SCAN…';
    ui.pairContinue.disabled = !ok;
  }

  function refreshDisc() {
    ui.discRoom.textContent = ROOM || '------';
    paintCodeRow(ui.discCode, S.code);
    const ok = S.verified > 0;
    ui.discStatus.classList.toggle('ok', ok);
    if (ok) ui.discStatus.textContent = 'DEVICE VERIFIED — CONTINUING…';
    else if (controllerCount > 0) ui.discStatus.textContent = 'DEVICE CONNECTED — ENTER THE NEW CODE ON YOUR PHONE';
    else ui.discStatus.textContent = 'WAITING FOR A DEVICE TO SCAN…';
  }

  function updateQrPanel() {
    const inGame = G.mode === 'playing' || G.mode === 'paused' || G.mode === 'dead';
    const paired = S.verified > 0 || S.kiosk || S.keyboard;
    // in a disconnected pause the big QR lives in the #disc overlay
    const show = !G.disc && (S.qrManual || (inGame && !paired));
    ui.qrPanel.classList.toggle('collapsed', !show);
  }

  function rotateCode() {
    // ask the server for a fresh 4-character code (never reuse the old one after a drop)
    S.code = '';
    refreshPair();
    refreshDisc();
    netSend({ t: 'newcode' });
  }

  function enterDisconnectPause() {
    if (S.kiosk || S.keyboard) return;
    if (S.invOpen) closeInventory(true);
    if (G.mode !== 'playing' && G.mode !== 'paused') return;
    if (S.mapOpen) closeMap(true);
    if (G.mode === 'playing') {
      G.mode = 'paused';
      const p = G.player;
      if (p) {
        netSend({
          t: 'state',
          hp: Math.ceil(p.hp),
          ammo: p.mag[p.weapon],
          wave: G.wave,
          score: G.score,
          kills: G.kills,
          combo: comboMult(),
          st: 'paused',
        });
      }
      Audio2.tone(180, 0.2, 0.12, 'sine', 0.7);
    }
    G.disc = true;
    clearMenuFocus();
    ui.paused.classList.add('hidden');
    ui.disc.classList.remove('hidden');
    updateQrPanel();
    rotateCode();
  }

  function leaveDisconnectPause() {
    if (!G.disc) return;
    // a device verified again: keep the run frozen until the player presses resume
    G.disc = false;
    clearMenuFocus();
    ui.disc.classList.add('hidden');
    if (G.mode === 'paused') {
      ui.pauseMsg.textContent = 'Device reconnected — press ✕ (or P / Enter) to resume';
      ui.paused.classList.remove('hidden');
      const p = G.player;
      if (p) {
        netSend({
          t: 'state',
          hp: Math.ceil(p.hp),
          ammo: p.mag[p.weapon],
          wave: G.wave,
          score: G.score,
          kills: G.kills,
          st: 'paused',
        });
      }
    }
    updateQrPanel();
  }

  function maybeAdvanceFromPair() {
    if (S.screen !== 'pair' || S.verified <= 0 || S.advanced) return;
    S.advanced = true;
    setTimeout(() => {
      if (S.screen === 'pair' && S.verified > 0) showScreen('ready');
    }, 900);
  }

  function showScreen(name) {
    if (S.invOpen) closeInventory(true);
    if (S.mapOpen) closeMap(true);
    clearMenuFocus();
    S.screen = name;
    if (name !== 'pair') S.advanced = false;
    const browsing = name === 'home' || name === 'pair' || name === 'settings' || name === 'help';
    ui.home.classList.toggle('hidden', name !== 'home');
    ui.pair.classList.toggle('hidden', name !== 'pair');
    ui.settings.classList.toggle('hidden', name !== 'settings');
    ui.help.classList.toggle('hidden', name !== 'help');
    ui.start.classList.toggle('hidden', name !== 'ready');
    if (browsing) {
      ui.dead.classList.add('hidden');
      ui.paused.classList.add('hidden');
      ui.disc.classList.add('hidden');
      ui.hud.classList.add('hidden');
      G.disc = false;
    }
    if (name === 'home') refreshHome();
    if (name === 'settings') refreshSettings();
    if (name === 'ready') {
      ui.startMsg.textContent =
        S.keyboard && S.verified === 0
          ? 'Keyboard mode — press ENTER or click START to begin'
          : 'Device verified — press ✕ on the controller to begin';
    }
    refreshPair();
    updateQrPanel();
    if (name === 'pair') maybeAdvanceFromPair();
  }

  function quitToMenu() {
    G.mode = 'ready';
    S.keyboard = false;
    S.kiosk = false;
    resetRun();
    showScreen('home');
    updateLinkBadge();
  }

  function setVerified(n) {
    const prev = S.verified;
    S.verified = Math.max(0, n | 0);
    updateLinkBadge();
    refreshPair();
    refreshDisc();
    updateQrPanel();
    if (S.verified > 0) {
      maybeAdvanceFromPair();
      if (G.disc) leaveDisconnectPause();
    }
    if (S.screen === 'ready' && prev > 0 && S.verified === 0) {
      // device dropped before the run began: back to pairing
      S.advanced = false;
      showScreen('pair');
    }
    if (prev > 0 && S.verified === 0 && !S.kiosk && (G.mode === 'playing' || G.mode === 'paused')) {
      // controller gone mid-run: pause, rotate the code, show the reconnect QR
      enterDisconnectPause();
    }
  }

  // ------------------------------------------------------------------ input merge
  const keys = Object.create(null);
  const mouse = { x: 0, y: 0, active: false, down: false, t: 0 };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    if (k === 'q') toggleQr();
    if (k === 'r') ctrl.reload = true;
    if (k === 'shift') ctrl.dash = true;
    if (k === 'c') ctrl.crouch = true;
    if (k === 'm') ctrl.map = true;
    if (k === 'p' || k === 'escape') ctrl.pause = true;
    if (k === 't') ctrl.tri = true; // triangle: cycle weapon in play, pick up / move items in a chest
    if (k === 'tab') ctrl.weapon = e.shiftKey ? -1 : 1;
    if (k === '1') selectWeapon('pistol');
    if (k === '2') selectWeapon('smg');
    if (k === '3') selectWeapon('shotgun');
    if (k === '4') selectWeapon('rifle');
    if (k === 'enter' || k === ' ') {
      // on the map Enter places a waypoint; everywhere else it confirms (or resumes when
      // nothing is highlighted) — handled by updateMenus for every menu/overlay
      if (S.mapOpen) ctrl.interactKey = true;
      else ctrl.start = true;
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false;
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    mouse.down = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    mouse.t = performance.now();
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mouse.down = true;
    Audio2.resume();
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const pad = {
    mx: 0, my: 0, ax: 0, ay: 0, fire: false, reload: false, dash: false, start: false, pause: false, weapon: 0,
    interact: false, crouch: false, map: false, tri: false, connected: false,
  };
  const padHeld = { l3: false, touch: false, cross: false, opt: false, tri: false };

  function pollGamepad() {
    pad.reload = false;
    pad.dash = false;
    pad.start = false;
    pad.pause = false;
    pad.weapon = 0;
    pad.tri = false;
    pad.interact = false;
    pad.crouch = false;
    pad.map = false;
    if (!navigator.getGamepads) return;
    const list = navigator.getGamepads();
    let gp = null;
    for (const p of list) {
      if (p && p.connected) {
        gp = p;
        break;
      }
    }
    pad.connected = !!gp;
    if (!gp) {
      pad.mx = pad.my = pad.ax = pad.ay = 0;
      pad.fire = false;
      padHeld.l3 = false;
      padHeld.touch = false;
      padHeld.cross = false;
      padHeld.opt = false;
      padHeld.tri = false;
      return;
    }
    const dz = (v) => (Math.abs(v) < 0.16 ? 0 : v);
    const btn = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4));

    // left stick, or d-pad as the digital alternative
    let mx = dz(gp.axes[0] || 0);
    let my = dz(gp.axes[1] || 0);
    if (!mx && !my) {
      mx = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
      my = (btn(13) ? 1 : 0) - (btn(12) ? 1 : 0);
    }
    pad.mx = mx;
    pad.my = my;
    pad.ax = dz(gp.axes[2] || 0);
    pad.ay = dz(gp.axes[3] || 0);

    pad.fire = btn(7); // R2
    if (btn(2)) pad.reload = true; // square
    if (btn(1) || btn(6)) pad.dash = true; // circle / L2
    const cross = btn(0); // cross: edge-triggered so holding it cannot repeat a menu action
    if (cross && !padHeld.cross) pad.start = true;
    padHeld.cross = cross;
    const opt = btn(9) || btn(8); // options / create
    if (opt && !padHeld.opt) pad.pause = true;
    padHeld.opt = opt;
    if (btn(5)) pad.weapon = 1; // R1
    else if (btn(4)) pad.weapon = -1; // L1
    const tri = btn(3); // triangle: edge-triggered (cycle weapon / pick up inventory item)
    if (tri && !padHeld.tri) pad.tri = true;
    padHeld.tri = tri;
    pad.interact = btn(11); // R3 hold: interact
    const l3 = btn(10); // L3: crouch toggle
    if (l3 && !padHeld.l3) pad.crouch = true;
    padHeld.l3 = l3;
    const touch = btn(17) || btn(16); // touchpad click: map
    if (touch && !padHeld.touch) pad.map = true;
    padHeld.touch = touch;
  }

  const merged = {
    mx: 0, my: 0, ax: 0, ay: 0, fire: false, reload: false, dash: false, start: false, pause: false, weapon: 0,
    interact: false, crouch: false, map: false, tri: false, aimFrom: 'none',
  };

  function readInput() {
    pollGamepad();
    const ctrlLive = performance.now() - ctrlSeen < 500;

    merged.mx = 0;
    merged.my = 0;
    merged.ax = 0;
    merged.ay = 0;
    merged.fire = false;
    merged.reload = false;
    merged.dash = false;
    merged.start = false;
    merged.pause = false;
    merged.weapon = 0;
    merged.interact = false;
    merged.crouch = false;
    merged.map = false;
    merged.tri = false;
    merged.aimFrom = 'none';

    if (ctrlLive) {
      merged.mx = ctrl.mx;
      merged.my = ctrl.my;
      merged.ax = ctrl.ax;
      merged.ay = ctrl.ay;
      merged.fire = ctrl.fire;
      merged.interact = ctrl.interact;
      if (Math.hypot(ctrl.ax, ctrl.ay) > 0.2) merged.aimFrom = 'stick';
    }

    // one-shot actions are not gated on a live controller: the keyboard sets the same flags
    merged.reload = merged.reload || ctrl.reload;
    merged.dash = merged.dash || ctrl.dash;
    merged.start = merged.start || ctrl.start;
    merged.pause = merged.pause || ctrl.pause;
    merged.crouch = merged.crouch || ctrl.crouch;
    merged.map = merged.map || ctrl.map;
    merged.tri = merged.tri || ctrl.tri;
    if (ctrl.weapon) merged.weapon = ctrl.weapon;
    ctrl.reload = false;
    ctrl.dash = false;
    ctrl.start = false;
    ctrl.pause = false;
    ctrl.crouch = false;
    ctrl.map = false;
    ctrl.tri = false;
    ctrl.weapon = 0;

    if (pad.connected) {
      if (Math.hypot(pad.mx, pad.my) > Math.hypot(merged.mx, merged.my)) {
        merged.mx = pad.mx;
        merged.my = pad.my;
      }
      merged.fire = merged.fire || pad.fire;
      merged.reload = merged.reload || pad.reload;
      merged.dash = merged.dash || pad.dash;
      merged.start = merged.start || pad.start;
      merged.pause = merged.pause || pad.pause;
      merged.interact = merged.interact || pad.interact;
      merged.crouch = merged.crouch || pad.crouch;
      merged.map = merged.map || pad.map;
      merged.tri = merged.tri || pad.tri;
      if (pad.weapon) merged.weapon = pad.weapon;
      if (Math.hypot(pad.ax, pad.ay) > 0.2) {
        merged.ax = pad.ax;
        merged.ay = pad.ay;
        merged.aimFrom = 'stick';
      }
    }

    // keyboard
    let kx = 0;
    let ky = 0;
    if (keys['a'] || keys['arrowleft']) kx -= 1;
    if (keys['d'] || keys['arrowright']) kx += 1;
    if (keys['w'] || keys['arrowup']) ky -= 1;
    if (keys['s'] || keys['arrowdown']) ky += 1;
    if (kx || ky) {
      merged.mx = kx;
      merged.my = ky;
    }
    if (mouse.down) merged.fire = true;
    if (keys[' '] && !S.invOpen) merged.dash = true;
    if (keys['f'] || keys['e']) merged.interact = true;

    if (performance.now() - mouse.t < 2500 && mouse.active) merged.aimFrom = 'mouse';

    // edge-triggered keyboard helpers
    if (ctrl.interactKey) {
      merged.interact = true;
      merged.start = true;
      ctrl.interactKey = false;
    }

    return merged;
  }

  // ------------------------------------------------------------------ world
  const BUILDING_TYPES = [
    { type: 'house', prefix: 'HOUSE' },
    { type: 'garage', prefix: 'GARAGE' },
    { type: 'house', prefix: 'HOUSE' },
    { type: 'store', prefix: 'STORE' },
    { type: 'house', prefix: 'HOUSE' },
    { type: 'garage', prefix: 'GARAGE' },
    { type: 'house', prefix: 'HOUSE' },
    { type: 'store', prefix: 'STORE' },
  ];

  function rectContains(r, x, y, pad = 0) {
    return x > r.x - pad && x < r.x + r.w + pad && y > r.y - pad && y < r.y + r.h + pad;
  }

  function doorFor(b) {
    const side = pick(['n', 's', 'e', 'w']);
    if (side === 'n') return { x: b.x + b.w * rand(0.3, 0.7), y: b.y - 20, nx: 0, ny: -1, side };
    if (side === 's') return { x: b.x + b.w * rand(0.3, 0.7), y: b.y + b.h + 20, nx: 0, ny: 1, side };
    if (side === 'w') return { x: b.x - 20, y: b.y + b.h * rand(0.3, 0.7), nx: -1, ny: 0, side };
    return { x: b.x + b.w + 20, y: b.y + b.h * rand(0.3, 0.7), nx: 1, ny: 0, side };
  }

  function makeStealthZombie(x, y, type = 'walker', level = 1) {
    const t = ZTYPES[type] || ZTYPES.walker;
    const hp = t.hp * level;
    return {
      x, y, vx: 0, vy: 0, type,
      hp, maxHp: hp, speed: t.speed, radius: t.radius, dmg: t.dmg, color: t.color, eye: t.eye, score: t.score,
      atkCd: rand(0, 0.6), angle: rand(0, TAU), wob: rand(0, TAU), flash: 0, knockX: 0, knockY: 0,
      stealth: true, home: { x, y }, alertT: 0, wanderT: rand(0.4, 3), wanderA: rand(0, TAU), wanderR: rand(40, 110),
      lastX: x, lastY: y, path: null, pathIdx: 0, repathT: 0, goalX: 0, goalY: 0, stuckT: 0,
    };
  }

  function generateInterior(b) {
    const garage = b.type === 'garage';
    const store = b.type === 'store';
    const w = garage ? 1040 : store ? 1360 : 1280;
    const h = garage ? 760 : store ? 920 : 880;
    const t = 26;
    const walls = [
      { x: 0, y: 0, w, h: t },
      { x: 0, y: h - t, w, h: t },
      { x: 0, y: 0, w: t, h },
      { x: w - t, y: 0, w: t, h },
    ];
    const containers = [];
    const spawns = [];
    const add = (x, y, cw, ch, type, label) => {
      const c = { x, y, w: cw, h: ch, type, label, searched: false };
      containers.push(c);
      walls.push({ x, y, w: cw, h: ch, container: true });
      return c;
    };
    const exit = { x: w / 2, y: h - 54 };
    const entry = { x: w / 2, y: h - 126 };

    if (garage) {
      add(w * 0.2, t + 16, 196, 58, 'workbench', 'WORKBENCH');
      add(w * 0.6, t + 16, 150, 54, 'cabinet', 'CABINET');
      add(w - t - 66, h * 0.24, 54, 150, 'shelf', 'SHELF');
      add(w - t - 66, h * 0.58, 54, 130, 'shelf', 'SHELF');
      add(t + 16, h * 0.3, 60, 130, 'cabinet', 'CABINET');
      add(w * 0.34, h * 0.62, 150, 54, 'workbench', 'TOOL BENCH');
      walls.push({ x: w * 0.44, y: h * 0.4, w: 118, h: 176, car: true });
      spawns.push({ x: w * 0.22, y: h * 0.68 }, { x: w * 0.78, y: h * 0.66 }, { x: w * 0.8, y: h * 0.3 }, { x: w * 0.22, y: h * 0.38 });
    } else {
      const px = w * 0.46;
      // partition with a doorway gap in the middle
      walls.push({ x: px, y: t, w: t, h: h * 0.3 });
      walls.push({ x: px, y: h * 0.62, w: t, h: h - t - h * 0.62 });
      // right half split into two rooms with a gap
      walls.push({ x: px + t, y: h * 0.5, w: w - px - t - 180, h: t });

      // kitchen / right-bottom
      add(w - t - 78, h * 0.5 + t + 26, 62, 84, 'fridge', 'FRIDGE');
      add(w - t - 74, h * 0.5 + t + 140, 58, 96, 'drawer', 'DRAWER');
      add(w * 0.56, t + 18, 170, 54, 'shelf', 'SHELF');
      // living / left
      add(t + 16, t + 24, 150, 56, 'cabinet', 'CABINET');
      add(t + 16, h * 0.36, 56, 140, 'shelf', 'SHELF');
      add(w * 0.16, h - t - 78, 170, 56, 'drawer', 'DRAWERS');
      add(w * 0.3, h * 0.62, 130, 54, 'cabinet', 'CABINET');
      // right-top bedroom
      add(w * 0.66, h * 0.2, 56, 120, 'shelf', 'SHELF');
      add(w - t - 76, h * 0.12, 58, 92, 'drawer', 'NIGHTSTAND');
      // furniture blockers
      walls.push({ x: w * 0.2, y: h * 0.24, w: 150, h: 86, table: true });
      walls.push({ x: w * 0.62, y: h * 0.16, w: 140, h: 200, bed: true });
      walls.push({ x: w * 0.62, y: h * 0.78, w: 150, h: 70, table: true });
      spawns.push(
        { x: w * 0.24, y: h * 0.66 },
        { x: w * 0.34, y: h * 0.42 },
        { x: w * 0.82, y: h * 0.32 },
        { x: w * 0.6, y: h * 0.84 },
        { x: w * 0.76, y: h * 0.7 }
      );
    }

    // loot containers are re-typed by room for variety
    for (const c of containers) {
      if (garage) continue;
      if (c.type === 'shelf' && Math.random() < 0.35) {
        c.type = 'drawer';
        c.label = 'DRAWER';
      }
    }

    const level = 1 + Math.min(0.5, Math.max(0, G.wave - 1) * 0.05);
    const zs = [];
    const n = garage ? randInt(1, 3) : randInt(2, 4);
    const used = [];
    for (let i = 0; i < n; i++) {
      let s = pick(spawns);
      for (let tries = 0; tries < 6 && used.some((u) => Math.hypot(u.x - s.x, u.y - s.y) < 90); tries++) s = pick(spawns);
      used.push(s);
      const type = !garage && Math.random() < 0.25 ? 'runner' : 'walker';
      zs.push(makeStealthZombie(s.x + rand(-24, 24), s.y + rand(-24, 24), type, level));
    }

    const decor = [];
    for (let i = 0; i < 50; i++) {
      decor.push({
        x: rand(t, w - t),
        y: rand(t, h - t),
        r: rand(10, 54),
        a: rand(0.03, 0.08),
        hue: Math.random() < 0.7 ? '92, 70, 38' : '40, 28, 22',
      });
    }

    return {
      w, h, walls, containers, exit, entry, zombies: zs, obstacles: [], decor, decals: [], pickups: [], visited: false,
      nav: buildNavGrid({ w, h }, walls, [], 46, 15),
    };
  }

  function buildWorld() {
    // fresh outside scene + world map
    G.obstacles = [];
    G.decor = [];
    G.zombies = [];
    G.pickups = [];
    G.decals = [];
    G.bullets = [];
    G.particles = [];
    G.texts = [];
    G.buildings = [];
    G.walls = [];
    G.containers = [];
    G.scene = { kind: 'outside', b: null };
    G.bounds = { w: WORLD_W, h: WORLD_H };
    G.zoom = ZOOM_OUT;
    G.zoomTarget = ZOOM_OUT;
    G.focus = null;
    G.focusKey = null;
    G.focusHold = 0;

    // scattered ground grime
    for (let i = 0; i < 620; i++) {
      G.decor.push({
        x: rand(0, WORLD_W),
        y: rand(0, WORLD_H),
        r: rand(14, 90),
        a: rand(0.035, 0.1),
        hue: Math.random() < 0.72 ? '30, 52, 28' : '58, 30, 26',
      });
    }

    // city blocks: a 3×3 grid, spawn cell stays open, each other cell gets a building
    const cx = WORLD_W / 2;
    const cy = WORLD_H / 2;
    const counts = {};
    let bi = 0;
    for (let gy = 0; gy < 3; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (gx === 1 && gy === 1) continue;
        const def = BUILDING_TYPES[bi % BUILDING_TYPES.length];
        const w = def.type === 'garage' ? rand(320, 360) : def.type === 'store' ? rand(450, 500) : rand(380, 430);
        const h = def.type === 'garage' ? rand(250, 290) : def.type === 'store' ? rand(330, 380) : rand(290, 340);
        const cellX = 600 + gx * 1200;
        const cellY = 600 + gy * 1200;
        const bx = clamp(cellX + rand(-130, 130), w / 2 + 140, WORLD_W - w / 2 - 140);
        const by = clamp(cellY + rand(-130, 130), h / 2 + 140, WORLD_H - h / 2 - 140);
        counts[def.type] = (counts[def.type] || 0) + 1;
        bi++;
        const b = {
          id: bi, name: `${def.prefix} ${counts[def.type]}`, type: def.type,
          x: bx - w / 2, y: by - h / 2, w, h,
          door: null, discovered: false, cleared: false, interior: null,
        };
        b.door = doorFor(b);
        b.interior = generateInterior(b);
        G.buildings.push(b);
      }
    }
    G.walls = G.buildings.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.h, building: true }));

    // abandoned cars parked along the avenues: solid cover, built into collision + nav
    const CAR_COLORS = ['#6e3a32', '#324f66', '#4a5157', '#7a6a4a', '#3f5a45', '#8b8f86', '#5a3f52'];
    const CAR_ROOFS = ['rgba(12,16,18,0.78)', 'rgba(22,26,28,0.72)', 'rgba(30,24,20,0.7)'];
    for (const road of ROAD_CENTERS) {
      for (const c of [600, 1800, 3000]) {
        for (const side of [-1, 1]) {
          const offs = side < 0 ? [-240, -118] : [118, 240];
          for (const off of offs) {
            if (Math.random() < 0.32) continue; // leave gaps in the parking lane
            const along = c + off + rand(-12, 12);
            const lane = side * rand(32, 36);
            const horizRoad = Math.random() < 0.5;
            G.obstacles.push({
              x: horizRoad ? along : road + lane,
              y: horizRoad ? road + lane : along,
              r: 36,
              type: 'car',
              rot: (horizRoad ? 0 : Math.PI / 2) + (Math.random() < 0.5 ? Math.PI : 0),
              color: pick(CAR_COLORS),
              roof: pick(CAR_ROOFS),
              rustX: rand(-22, 20),
              rustY: rand(-11, 11),
            });
          }
        }
      }
    }

    // street props, never inside or right at a door, never on the roads, paths or lamps
    const types = ['crate', 'barrel', 'rock', 'crate'];
    for (let i = 0; i < 40; i++) {
      let x;
      let y;
      let tries = 0;
      let ok = false;
      do {
        x = rand(200, WORLD_W - 200);
        y = rand(200, WORLD_H - 200);
        tries++;
        ok = Math.hypot(x - cx, y - cy) >= 320;
        if (ok && (onRoad(x, y, 46) || onPlazaPath(x, y, 34))) ok = false;
        if (ok) {
          for (const l of LAMPS) {
            if (Math.hypot(x - l.x, y - l.y) < 76) {
              ok = false;
              break;
            }
          }
        }
        if (ok) {
          for (const b of G.buildings) {
            if (rectContains(b, x, y, 70) || Math.hypot(x - b.door.x, y - b.door.y) < 130) {
              ok = false;
              break;
            }
          }
        }
      } while (!ok && tries < 60);
      if (!ok) continue;
      const type = pick(types);
      const r = type === 'barrel' ? rand(16, 22) : type === 'rock' ? rand(22, 34) : rand(24, 32);
      G.obstacles.push({ x, y, r, type, rot: rand(0, TAU) });
    }

    // fog of war: only the spawn clearing is known at the start
    G.map = { explored: new Uint8Array(MAP_COLS * MAP_ROWS), waypoint: null };
    revealAt(cx, cy, 430);

    // navigation grid for zombie pathfinding around buildings and street props
    const nav = buildNavGrid({ w: WORLD_W, h: WORLD_H }, G.walls, G.obstacles, 80, 22);
    G.nav = nav;

    // stash the outside scene bundle; active arrays already point at it
    G.outside = {
      zombies: G.zombies, walls: G.walls, obstacles: G.obstacles, decor: G.decor,
      decals: G.decals, containers: G.containers, pickups: G.pickups, nav,
    };
  }

  // ---- fog of war / discovery
  function revealAt(x, y, r = 380) {
    const m = G.map;
    if (!m) return;
    const c = MAP_CELL;
    const i0 = clamp(Math.floor((x - r) / c), 0, MAP_COLS - 1);
    const i1 = clamp(Math.floor((x + r) / c), 0, MAP_COLS - 1);
    const j0 = clamp(Math.floor((y - r) / c), 0, MAP_ROWS - 1);
    const j1 = clamp(Math.floor((y + r) / c), 0, MAP_ROWS - 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = (i + 0.5) * c;
        const py = (j + 0.5) * c;
        if (Math.hypot(px - x, py - y) <= r + c * 0.35) m.explored[j * MAP_COLS + i] = 1;
      }
    }
  }

  function isExplored(x, y) {
    const m = G.map;
    if (!m) return false;
    const i = Math.floor(x / MAP_CELL);
    const j = Math.floor(y / MAP_CELL);
    if (i < 0 || j < 0 || i >= MAP_COLS || j >= MAP_ROWS) return false;
    return !!m.explored[j * MAP_COLS + i];
  }

  function revealBuilding(b) {
    if (!b.discovered) {
      b.discovered = true;
      showBanner(`${b.name} DISCOVERED`);
      G.score += 15;
    }
    const i0 = clamp(Math.floor((b.x - 60) / MAP_CELL), 0, MAP_COLS - 1);
    const i1 = clamp(Math.floor((b.x + b.w + 60) / MAP_CELL), 0, MAP_COLS - 1);
    const j0 = clamp(Math.floor((b.y - 60) / MAP_CELL), 0, MAP_ROWS - 1);
    const j1 = clamp(Math.floor((b.y + b.h + 60) / MAP_CELL), 0, MAP_ROWS - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) G.map.explored[j * MAP_COLS + i] = 1;
  }

  const INV_SLOTS = 12;
  const INV_COLS = 4;
  const INV_ROWS = INV_SLOTS / INV_COLS;
  const INV_STACK_MAX = { weapon: 1, ammo: 5, med: 5, food: 5 };
  const ITEM_RANK = { weapon: 0, ammo: 1, med: 2, food: 3 };
  const ITEM_GLYPH = { smg: 'SMG', shotgun: 'SG', rifle: 'AR', ammo: '≡', med: '✚', food: '◒' };
  const ITEM_COLOR = { smg: '#8fdcff', shotgun: '#ffb27a', rifle: '#bff6ff', ammo: '#ffe08a', med: '#7dff8a', food: '#ffc46b' };

  function newPlayer() {
    return {
      x: WORLD_W / 2,
      y: WORLD_H / 2,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      radius: PLAYER.radius,
      hp: PLAYER.maxHp,
      maxHp: PLAYER.maxHp,
      weapon: 'pistol',
      mag: { pistol: 12, smg: 0, shotgun: 0, rifle: 0 },
      res: { pistol: Infinity, smg: 0, shotgun: 0, rifle: 0 },
      reloading: false,
      reloadT: 0,
      reloadDur: 1,
      fireCd: 0,
      dashT: 0,
      dashCd: 0,
      dashX: 0,
      dashY: 0,
      invuln: 0,
      muzzle: 0,
      kick: 0,
      walk: 0,
      crouch: false,
      outsideX: WORLD_W / 2,
      outsideY: WORLD_H / 2,
      inv: startingBackpack(),
    };
  }

  function startingBackpack() {
    const inv = new Array(INV_SLOTS).fill(null);
    inv[0] = { kind: 'med', qty: 1 };
    return inv;
  }

  function resetRun() {
    // a fresh/reset run is never paused or playing: boot and reload always land on the home page
    G.mode = 'ready';
    G.disc = false;
    if (S.invOpen) closeInventory(true);
    S.invWasPlaying = false;
    if (ui.inv) ui.inv.classList.add('hidden');
    G.time = 0;
    G.wave = 0;
    G.waveActive = false;
    G.spawnQueue = 0;
    G.spawnTimer = 0;
    G.intermission = 1.2;
    G.kills = 0;
    G.score = 0;
    G.shake = 0;
    G.hurt = 0;
    G.hurtDir = 0;
    G.hitStop = 0;
    G.combo = 0;
    G.comboT = 0;
    G.beatT = 0;
    G.player = newPlayer();
    G.cam.x = G.player.x;
    G.cam.y = G.player.y;
    if (S.mapOpen) closeMap(true);
    clearMenuFocus();
    S.busy = false;
    ui.fade.classList.remove('on');
    buildWorld();
    ui.dead.classList.add('hidden');
    ui.paused.classList.add('hidden');
    ui.disc.classList.add('hidden');
    ui.help.classList.add('hidden');
    ui.hud.classList.add('hidden');
    ui.minimap.classList.add('hidden');
  }

  function startRun() {
    Audio2.resume();
    if (G.mode === 'playing') return;
    if (G.mode === 'dead' || !G.player) resetRun();
    G.mode = 'playing';
    G.disc = false;
    clearMenuFocus();
    S.screen = 'play';
    S.qrManual = false;
    ui.home.classList.add('hidden');
    ui.pair.classList.add('hidden');
    ui.settings.classList.add('hidden');
    ui.help.classList.add('hidden');
    ui.start.classList.add('hidden');
    ui.dead.classList.add('hidden');
    ui.paused.classList.add('hidden');
    ui.disc.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    ui.minimap.classList.remove('hidden');
    updateQrPanel();
    updateLinkBadge();
    if (!G.wave) nextWave();
  }

  function toggleQr() {
    if (G.mode !== 'playing' && G.mode !== 'paused' && G.mode !== 'dead') return;
    S.qrManual = !S.qrManual;
    updateQrPanel();
  }

  ui.startBtn.addEventListener('click', startRun);
  ui.restartBtn.addEventListener('click', () => {
    resetRun();
    startRun();
  });
  ui.pauseHome.addEventListener('click', quitToMenu);
  ui.discHome.addEventListener('click', quitToMenu);
  ui.deadHome.addEventListener('click', quitToMenu);
  ui.homeMap.addEventListener('click', () => openMap());
  ui.homeHelp.addEventListener('click', () => {
    Audio2.resume();
    showScreen('help');
  });
  ui.helpBack.addEventListener('click', () => showScreen('home'));
  ui.pauseMap.addEventListener('click', () => openMap());
  ui.mapClose.addEventListener('click', () => closeMap());
  ui.mapRemove.addEventListener('click', () => removeWaypoint());

  // home / pairing / settings
  ui.btnSingle.addEventListener('click', () => {
    Audio2.resume();
    S.keyboard = false;
    S.kiosk = false;
    showScreen('pair');
  });

  // no phone? play on the keyboard/mouse straight from the pairing screen
  ui.pairKeyboard.addEventListener('click', () => {
    Audio2.resume();
    S.keyboard = true;
    updateLinkBadge();
    showScreen('ready');
  });
  ui.btnSettings.addEventListener('click', () => showScreen('settings'));
  ui.pairBack.addEventListener('click', () => showScreen('home'));
  ui.pairContinue.addEventListener('click', () => {
    if (S.verified > 0) showScreen('ready');
  });
  ui.setBack.addEventListener('click', () => showScreen('home'));
  ui.setVol.addEventListener('input', () => {
    settings.vol = clamp(Number(ui.setVol.value) || 0, 0, 100);
    ui.setVolVal.textContent = String(settings.vol);
    Audio2.resume();
    Audio2.setVolume(settings.vol);
    settings.save();
  });
  ui.setShake.addEventListener('change', () => {
    settings.shake = ui.setShake.checked;
    ui.setShakeVal.textContent = settings.shake ? 'ON' : 'OFF';
    settings.save();
  });
  ui.setFps.addEventListener('change', () => {
    settings.fps = ui.setFps.checked;
    ui.setFpsVal.textContent = settings.fps ? 'ON' : 'OFF';
    ui.fps.classList.toggle('hidden', !settings.fps);
    settings.save();
  });
  ui.setMusic.addEventListener('change', () => {
    settings.music = ui.setMusic.checked;
    ui.setMusicVal.textContent = settings.music ? 'ON' : 'OFF';
    settings.save();
    if (settings.music) Audio2.resume();
    Audio2.tone(settings.music ? 520 : 320, 0.06, 0.08, 'sine', settings.music ? 1.25 : 0.8);
  });
  ui.setReset.addEventListener('click', () => {
    setBest(0);
    ui.setBest.textContent = '0';
    ui.homeBest.textContent = '0';
  });

  // ------------------------------------------------------------------ spawn helpers
  function spawnPointNear(minR, maxR) {
    for (let i = 0; i < 24; i++) {
      const a = rand(0, TAU);
      const d = rand(minR, maxR);
      const x = clamp(G.player.x + Math.cos(a) * d, 60, WORLD_W - 60);
      const y = clamp(G.player.y + Math.sin(a) * d, 60, WORLD_H - 60);
      let blocked = false;
      for (const o of G.obstacles) {
        if (Math.hypot(o.x - x, o.y - y) < o.r + 34) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (const b of G.buildings) {
          if (rectContains(b, x, y, 70)) {
            blocked = true;
            break;
          }
        }
      }
      if (!blocked) return { x, y };
    }
    return { x: clamp(G.player.x + rand(-600, 600), 60, WORLD_W - 60), y: clamp(G.player.y + rand(-600, 600), 60, WORLD_H - 60) };
  }

  function spawnZombie(type) {
    const t = ZTYPES[type] || ZTYPES.walker;
    const p = spawnPointNear(430, 800);
    G.zombies.push({
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      type,
      hp: t.hp * (1 + (G.wave - 1) * 0.07),
      maxHp: t.hp * (1 + (G.wave - 1) * 0.07),
      speed: t.speed * (1 + (G.wave - 1) * 0.012),
      radius: t.radius,
      dmg: t.dmg,
      color: t.color,
      eye: t.eye,
      score: t.score,
      atkCd: rand(0, 0.6),
      angle: rand(0, TAU),
      wob: rand(0, TAU),
      flash: 0,
      knockX: 0,
      knockY: 0,
      // outside zombies start calm: they roam on their own and only chase once they notice the player
      stealth: false,
      home: { x: p.x, y: p.y },
      alertT: 0,
      lastX: p.x,
      lastY: p.y,
      roamT: rand(0.4, 2.8),
      roamGoal: null,
      path: null,
      pathIdx: 0,
      repathT: rand(0, 0.5),
      goalX: 0,
      goalY: 0,
      stuckT: 0,
    });
  }

  function nextWave() {
    G.wave += 1;
    G.waveActive = true;
    G.spawnQueue = Math.round(7 + G.wave * 3.4);
    G.spawnTimer = 0.2;
    G.intermission = 0;
    showBanner(`WAVE ${G.wave}`);
    Audio2.wave();
  }

  function showBanner(text) {
    ui.waveBanner.textContent = text;
    ui.waveBanner.classList.remove('hidden');
    ui.waveBanner.classList.remove('pop');
    void ui.waveBanner.offsetWidth;
    ui.waveBanner.classList.add('pop');
    clearTimeout(showBanner._t);
    showBanner._t = setTimeout(() => ui.waveBanner.classList.add('hidden'), 1700);
  }

  // ------------------------------------------------------------------ fx helpers
  function particles(x, y, n, opts = {}) {
    const {
      color = '#8b1a1a',
      speed = 180,
      spread = TAU,
      dir = 0,
      life = 0.5,
      size = 3,
      drag = 3.2,
      glow = false,
    } = opts;
    for (let i = 0; i < n; i++) {
      const a = dir + rand(-spread / 2, spread / 2);
      const s = rand(speed * 0.25, speed);
      G.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: rand(life * 0.5, life),
        max: life,
        r: rand(size * 0.4, size),
        color,
        drag,
        glow,
      });
    }
  }

  function decal(x, y, r, color = 'rgba(92,10,12,0.55)') {
    G.decals.push({ x, y, r, color });
    if (G.decals.length > 420) G.decals.shift();
  }

  function floatText(x, y, txt, color = '#c9ffb8', size = 13) {
    G.texts.push({ x, y, txt, color, size, life: 0.85, max: 0.85, vy: -46 });
  }

  // ------------------------------------------------------------------ combat
  function currentWeapon() {
    return WEAPONS[G.player.weapon];
  }

  function comboMult() {
    return G.combo >= 2 ? Math.min(COMBO_MAX, G.combo) : 0;
  }

  // called by every kill (bullets + silent takedowns): grows the chain and multiplies score
  function awardKill(base) {
    G.combo += 1;
    G.comboT = COMBO_WINDOW;
    const mult = Math.min(COMBO_MAX, G.combo);
    const awarded = Math.round(base * mult);
    G.score += awarded;
    if (mult >= 2) {
      Audio2.combo(mult);
      fx('combo', clamp(mult / COMBO_MAX, 0.25, 1));
    }
    return { mult, awarded };
  }

  function startReload() {
    const p = G.player;
    const w = currentWeapon();
    if (p.reloading) return;
    if (p.mag[p.weapon] >= w.mag) return;
    if (p.res[p.weapon] <= 0) {
      Audio2.empty();
      return;
    }
    p.reloading = true;
    p.reloadDur = w.reload;
    p.reloadT = w.reload;
  }

  function finishReload() {
    const p = G.player;
    const w = currentWeapon();
    const need = w.mag - p.mag[p.weapon];
    const take = Math.min(need, p.res[p.weapon]);
    p.mag[p.weapon] += take;
    if (p.res[p.weapon] !== Infinity) p.res[p.weapon] -= take;
    p.reloading = false;
  }

  function switchWeapon(id) {
    const p = G.player;
    p.weapon = id;
    p.reloading = false;
    p.reloadT = 0;
    p.fireCd = Math.max(p.fireCd, 0.15);
  }

  const WEAPON_ORDER = ['pistol', 'smg', 'shotgun', 'rifle'];

  function ownsWeapon(id) {
    const p = G.player;
    return id === 'pistol' || p.mag[id] > 0 || p.res[id] > 0;
  }

  function selectWeapon(id) {
    const p = G.player;
    if (!p || G.mode !== 'playing') return;
    if (id === p.weapon) return;
    if (!ownsWeapon(id)) {
      Audio2.empty();
      return;
    }
    switchWeapon(id);
    Audio2.tone(540, 0.05, 0.1, 'square', 1.2);
    floatText(p.x, p.y - 30, WEAPONS[id].name, '#cfe9c8', 11);
  }

  function cycleWeapon(dir) {
    const p = G.player;
    if (!p) return;
    const n = WEAPON_ORDER.length;
    const i = WEAPON_ORDER.indexOf(p.weapon);
    for (let k = 1; k <= n; k++) {
      const id = WEAPON_ORDER[(i + dir * k + n * 4) % n];
      if (id !== p.weapon && ownsWeapon(id)) {
        selectWeapon(id);
        return;
      }
    }
    Audio2.empty();
  }

  function togglePause() {
    clearMenuFocus();
    if (G.mode === 'paused' && G.disc) {
      // disconnected pause: cannot resume until a verified device is back
      if (S.verified > 0 || S.kiosk) leaveDisconnectPause();
      else return;
    }
    if (G.mode === 'playing' && S.screen === 'play') {
      G.mode = 'paused';
      G.focusHold = 0;
      hidePrompt();
      ui.pauseMsg.textContent = 'Press ✕ to resume — or pick an option with the D-pad and press ✕';
      ui.paused.classList.remove('hidden');
      ui.disc.classList.add('hidden');
      const p = G.player;
      if (ui.pauseStats) {
        ui.pauseStats.innerHTML =
          `<div><span>WAVE</span><b>${G.wave}</b></div>` +
          `<div><span>SCORE</span><b>${G.score}</b></div>` +
          `<div><span>KILLS</span><b>${G.kills}</b></div>` +
          `<div><span>HP</span><b>${Math.ceil(p.hp)}</b></div>`;
      }
      netSend({
        t: 'state',
        hp: Math.ceil(p.hp),
        ammo: p.mag[p.weapon],
        wave: G.wave,
        score: G.score,
        kills: G.kills,
        combo: comboMult(),
        st: 'paused',
      });
      Audio2.tone(220, 0.12, 0.1, 'sine', 0.7);
    } else if (G.mode === 'paused') {
      G.mode = 'playing';
      G.disc = false;
      ui.paused.classList.add('hidden');
      ui.disc.classList.add('hidden');
      updateQrPanel();
      // small grace period so you are not instantly bitten on resume
      if (G.player) G.player.invuln = Math.max(G.player.invuln, 0.6);
      Audio2.tone(330, 0.1, 0.1, 'sine', 1.3);
    }
  }

  function shoot() {
    const p = G.player;
    const w = currentWeapon();
    if (p.fireCd > 0 || p.reloading) return;
    if (p.mag[p.weapon] <= 0) {
      if (p.res[p.weapon] > 0) startReload();
      else {
        Audio2.empty();
        p.fireCd = 0.25;
        if (p.weapon !== 'pistol' && p.mag.pistol + p.res.pistol > 0) switchWeapon('pistol');
      }
      return;
    }

    p.mag[p.weapon] -= 1;
    p.fireCd = w.rate;
    p.muzzle = 0.055;
    p.kick = w.kick;
    G.shake = Math.min(14, G.shake + w.kick * 0.55);

    const muzzleX = p.x + Math.cos(p.angle) * 26;
    const muzzleY = p.y + Math.sin(p.angle) * 26;

    for (let i = 0; i < w.pellets; i++) {
      const a = p.angle + rand(-w.spread, w.spread);
      G.bullets.push({
        x: muzzleX,
        y: muzzleY,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        dmg: w.dmg,
        life: 0.85,
        size: w.size,
        color: w.color,
        trail: 18,
      });
    }

    particles(muzzleX, muzzleY, w.pellets > 2 ? 8 : 4, {
      color: '#ffd88a',
      speed: 320,
      dir: p.angle,
      spread: 0.9,
      life: 0.14,
      size: 3,
      drag: 9,
      glow: true,
    });

    // ejected shell casing (pure flavour: spun brass that skitters and fades)
    const ca = p.angle + Math.PI / 2 + rand(-0.45, 0.25);
    const cs = rand(90, 170);
    G.particles.push({
      x: p.x + Math.cos(p.angle) * 8,
      y: p.y + Math.sin(p.angle) * 8,
      vx: Math.cos(ca) * cs,
      vy: Math.sin(ca) * cs,
      life: 0.72,
      max: 0.72,
      r: rand(1.5, 2.0),
      color: w.sfx === 'shotgun' ? '#cf5340' : '#e8c66b',
      drag: 4.2,
      glow: false,
      shell: true,
      rot: rand(0, TAU),
      vr: rand(-17, 17),
    });

    Audio2.shot(w.sfx);
    fx('shot', 0.25 + w.kick / 10);
    makeNoise(p.x, p.y, 560, 'shot'); // gunfire wakes up the whole house

    if (p.mag[p.weapon] === 0) startReload();
  }

  function damagePlayer(amount, fromX, fromY) {
    const p = G.player;
    if (p.invuln > 0 || G.mode !== 'playing') return;
    p.hp -= amount;
    p.invuln = 0.38;
    G.hurt = 1;
    G.hurtDir = Math.atan2(fromY - p.y, fromX - p.x); // points from player toward the attacker
    G.beatT = 0; // low-health heartbeat comes in immediately if this hurt us
    G.hitStop = Math.max(G.hitStop, 0.04);
    G.shake = Math.min(24, G.shake + 8);
    if (G.combo > 0) {
      if (G.combo >= 2) floatText(p.x, p.y - 40, 'COMBO LOST', '#ff9d94', 11);
      G.combo = 0;
      G.comboT = 0;
    }
    Audio2.hurt();
    fx('hit', clamp(amount / 20, 0.2, 1));

    const a = Math.atan2(p.y - fromY, p.x - fromX);
    p.vx += Math.cos(a) * 130;
    p.vy += Math.sin(a) * 130;

    particles(p.x, p.y, 8, { color: '#b31414', speed: 200, life: 0.4, size: 3.4 });

    if (p.hp <= 0) {
      p.hp = 0;
      die();
    }
  }

  function killZombie(z) {
    G.kills += 1;
    const { mult, awarded } = awardKill(z.score);
    const brute = z.type === 'brute';
    decal(z.x, z.y, z.radius * rand(1.4, brute ? 2.7 : 2.3));
    particles(z.x, z.y, brute ? 26 : 16, { color: '#8c1414', speed: brute ? 360 : 260, life: 0.6, size: 4 });
    particles(z.x, z.y, brute ? 10 : 6, { color: '#3f5c34', speed: 200, life: 0.5, size: 3 });
    if (brute) {
      // heavies pop with sparks and a harder jolt of hit-stop / shake
      particles(z.x, z.y, 12, { color: '#ffb86a', speed: 430, life: 0.38, size: 3, glow: true });
      G.shake = Math.min(28, G.shake + 10);
      G.hitStop = Math.max(G.hitStop, 0.11);
    } else {
      G.hitStop = Math.max(G.hitStop, z.type === 'runner' ? 0.028 : 0.05);
    }
    floatText(z.x, z.y - z.radius, `+${awarded}`, mult > 1 ? '#ffe08a' : '#b6ff9a', brute ? 17 : mult > 1 ? 14 : 12);
    Audio2.gib(z.type, mult);

    const roll = Math.random();
    if (roll < 0.1) dropPickup(z.x, z.y, 'ammo');
    else if (roll < 0.16) dropPickup(z.x, z.y, 'med');
    else if (roll < 0.2) dropPickup(z.x, z.y, pick(['smg', 'shotgun', 'rifle']));
  }

  function die() {
    if (S.invOpen) closeInventory(true);
    G.mode = 'dead';
    G.deadAt = performance.now();
    clearMenuFocus();
    hidePrompt();
    G.focus = null;
    G.focusHold = 0;
    G.combo = 0;
    G.comboT = 0;
    G.hitStop = 0;
    G.beatT = 0;
    G.shake = 30;
    decal(G.player.x, G.player.y, 60, 'rgba(80,8,10,0.7)');
    particles(G.player.x, G.player.y, 30, { color: '#9c1111', speed: 320, life: 0.8, size: 5 });
    fx('death', 1);
    const best = Math.max(getBest(), G.score);
    if (best > getBest()) setBest(best);
    const survived = Math.max(0, G.wave - (G.waveActive ? 1 : 0));
    ui.deadStats.innerHTML =
      `<div><span>WAVES SURVIVED</span><b>${survived}</b></div>` +
      `<div><span>KILLS</span><b>${G.kills}</b></div>` +
      `<div><span>SCORE</span><b>${G.score}</b></div>` +
      `<div><span>BEST</span><b>${best}</b></div>`;
    setTimeout(() => ui.dead.classList.remove('hidden'), 550);
  }

  // ------------------------------------------------------------------ pickups
  function dropPickup(x, y, type) {
    G.pickups.push({ x, y, type, t: rand(0, TAU), life: 26 });
  }

  function collect(pk) {
    const p = G.player;
    if (pk.type === 'med') {
      p.hp = Math.min(p.maxHp, p.hp + 35);
      floatText(p.x, p.y - 26, '+35 HP', '#7dff8a', 14);
    } else if (pk.type === 'ammo') {
      let gave = false;
      if (p.weapon !== 'pistol') {
        p.res[p.weapon] += WEAPONS[p.weapon].mag * 2;
        gave = true;
      } else {
        for (const k of ['smg', 'shotgun', 'rifle']) {
          if (p.res[k] > 0) {
            p.res[k] += WEAPONS[k].mag;
            gave = true;
          }
        }
      }
      if (!gave) p.res.shotgun += WEAPONS.shotgun.mag * 2;
      floatText(p.x, p.y - 26, 'AMMO', '#ffe08a', 14);
    } else {
      const w = WEAPONS[pk.type];
      p.res[pk.type] += w.mag * 3;
      p.mag[pk.type] = w.mag;
      switchWeapon(pk.type);
      floatText(p.x, p.y - 26, w.name, '#9fe9ff', 15);
    }
    Audio2.pickup();
    fx('pickup', 0.6);
  }

  // ------------------------------------------------------------------ scene switching / stealth / loot
  function stashScene() {
    const store = G.scene.kind === 'outside' ? G.outside : G.scene.b.interior;
    store.zombies = G.zombies;
    store.walls = G.walls;
    store.obstacles = G.obstacles;
    store.decor = G.decor;
    store.decals = G.decals;
    store.containers = G.containers;
    store.pickups = G.pickups;
  }

  function loadScene(store) {
    G.zombies = store.zombies;
    G.walls = store.walls;
    G.obstacles = store.obstacles;
    G.decor = store.decor;
    G.decals = store.decals;
    G.containers = store.containers;
    G.pickups = store.pickups;
  }

  // push a circle out of every active wall / furniture rect
  function collideWalls(ent) {
    const r = ent.radius;
    for (const w of G.walls) {
      const nx = clamp(ent.x, w.x, w.x + w.w);
      const ny = clamp(ent.y, w.y, w.y + w.h);
      const dx = ent.x - nx;
      const dy = ent.y - ny;
      const d = Math.hypot(dx, dy);
      if (d >= r) continue;
      if (d > 0.001) {
        ent.x = nx + (dx / d) * r;
        ent.y = ny + (dy / d) * r;
      } else {
        const l = ent.x - w.x;
        const rr = w.x + w.w - ent.x;
        const t = ent.y - w.y;
        const bb = w.y + w.h - ent.y;
        const m = Math.min(l, rr, t, bb);
        if (m === l) ent.x = w.x - r;
        else if (m === rr) ent.x = w.x + w.w + r;
        else if (m === t) ent.y = w.y - r;
        else ent.y = w.y + w.h + r;
      }
    }
  }

  // ------------------------------------------------------------------ navigation / pathfinding
  // Grid built from the active scene colliders; zombies run A* over it when their target is
  // behind a building / prop so they walk around obstacles instead of pressing against them.
  function buildNavGrid(bounds, walls, obstacles, cell, pad) {
    const cols = Math.ceil(bounds.w / cell);
    const rows = Math.ceil(bounds.h / cell);
    const walk = new Uint8Array(cols * rows);
    const objPad = pad * 0.8;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = (i + 0.5) * cell;
        const y = (j + 0.5) * cell;
        let ok = x > pad && y > pad && x < bounds.w - pad && y < bounds.h - pad;
        if (ok) {
          for (const w of walls) {
            if (x > w.x - pad && x < w.x + w.w + pad && y > w.y - pad && y < w.y + w.h + pad) { ok = false; break; }
          }
        }
        if (ok) {
          for (const o of obstacles) {
            const dx = x - o.x;
            const dy = y - o.y;
            const rr = o.r + objPad;
            if (dx * dx + dy * dy < rr * rr) { ok = false; break; }
          }
        }
        if (ok) walk[j * cols + i] = 1;
      }
    }
    return { bounds, walls, obstacles, cell, pad, cols, rows, walk };
  }

  function pointBlocked(x, y, r, walls, obstacles) {
    for (const w of walls) {
      if (x > w.x - r && x < w.x + w.w + r && y > w.y - r && y < w.y + w.h + r) return true;
    }
    for (const o of obstacles) {
      const dx = x - o.x;
      const dy = y - o.y;
      const rr = o.r + r;
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }

  function hasLOS(x1, y1, x2, y2, r = 8, walls = G.walls, obstacles = G.obstacles) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy);
    const steps = Math.max(1, Math.ceil(d / 16));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (pointBlocked(x1 + dx * t, y1 + dy * t, r, walls, obstacles)) return false;
    }
    return !pointBlocked(x2, y2, r, walls, obstacles);
  }

  function nearestWalkable(nav, ci, cj, maxR = 5) {
    ci = clamp(ci, 0, nav.cols - 1);
    cj = clamp(cj, 0, nav.rows - 1);
    if (nav.walk[cj * nav.cols + ci]) return cj * nav.cols + ci;
    let best = -1;
    let bestD = Infinity;
    for (let r = 1; r <= maxR && best < 0; r++) {
      for (let dj = -r; dj <= r; dj++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= nav.cols || j >= nav.rows) continue;
          if (!nav.walk[j * nav.cols + i]) continue;
          const d = di * di + dj * dj;
          if (d < bestD) { bestD = d; best = j * nav.cols + i; }
        }
      }
    }
    return best;
  }

  function findPath(nav, sx, sy, tx, ty) {
    if (!nav) return null;
    const { cols, rows, cell, walk } = nav;
    const start = nearestWalkable(nav, Math.floor(sx / cell), Math.floor(sy / cell), 4);
    const goal = nearestWalkable(nav, Math.floor(tx / cell), Math.floor(ty / cell), 6);
    if (start < 0 || goal < 0) return null;
    if (start === goal) return [{ x: tx, y: ty }];

    const N = cols * rows;
    const g = new Float32Array(N).fill(Infinity);
    const from = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const hf = [];
    const hi = [];
    const push = (f, idx) => {
      let i = hf.length;
      hf.push(f);
      hi.push(idx);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (hf[p] <= hf[i]) break;
        const tf = hf[p]; hf[p] = hf[i]; hf[i] = tf;
        const ti = hi[p]; hi[p] = hi[i]; hi[i] = ti;
        i = p;
      }
    };
    const pop = () => {
      const out = hi[0];
      const lf = hf.pop();
      const li = hi.pop();
      if (hf.length) {
        hf[0] = lf;
        hi[0] = li;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let m = i;
          if (l < hf.length && hf[l] < hf[m]) m = l;
          if (r < hf.length && hf[r] < hf[m]) m = r;
          if (m === i) break;
          const tf = hf[m]; hf[m] = hf[i]; hf[i] = tf;
          const ti = hi[m]; hi[m] = hi[i]; hi[i] = ti;
          i = m;
        }
      }
      return out;
    };
    const gi0 = goal % cols;
    const gj0 = (goal / cols) | 0;
    const heur = (idx) => {
      const dx = Math.abs((idx % cols) - gi0);
      const dy = Math.abs(((idx / cols) | 0) - gj0);
      return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };

    g[start] = 0;
    push(heur(start), start);
    let found = false;
    while (hf.length) {
      const cur = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      if (cur === goal) { found = true; break; }
      const ci = cur % cols;
      const cj = (cur / cols) | 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = ci + di;
          const nj = cj + dj;
          if (ni < 0 || nj < 0 || ni >= cols || nj >= rows) continue;
          const nIdx = nj * cols + ni;
          if (!walk[nIdx] || closed[nIdx]) continue;
          if (di && dj && (!walk[cj * cols + ni] || !walk[nj * cols + ci])) continue; // no corner cutting
          const step = di && dj ? Math.SQRT2 : 1;
          const ng = g[cur] + step;
          if (ng < g[nIdx]) {
            g[nIdx] = ng;
            from[nIdx] = cur;
            push(ng + heur(nIdx), nIdx);
          }
        }
      }
    }
    if (!found) return null;

    const pts = [];
    let c = goal;
    let guard = 0;
    while (c >= 0 && guard++ < N) {
      pts.push({ x: ((c % cols) + 0.5) * cell, y: (((c / cols) | 0) + 0.5) * cell });
      c = from[c];
    }
    pts.reverse(); // start cell first, goal cell last

    // exact target when the last cell can see it, otherwise the goal cell center
    const last = pts[pts.length - 1];
    if (hasLOS(last.x, last.y, tx, ty, 9, nav.walls, nav.obstacles)) pts[pts.length - 1] = { x: tx, y: ty };
    // drop the leading cell-center when it is behind us (we already stand inside the start cell)
    while (pts.length > 1 && Math.hypot(pts[0].x - sx, pts[0].y - sy) < cell * 0.62) pts.shift();

    // string pulling: jump straight to the farthest visible waypoint
    const smooth = [];
    let ax = sx;
    let ay = sy;
    let i = 0;
    while (i < pts.length) {
      let far = i;
      for (let j = pts.length - 1; j > i; j--) {
        if (hasLOS(ax, ay, pts[j].x, pts[j].y, 9, nav.walls, nav.obstacles)) { far = j; break; }
      }
      smooth.push(pts[far]);
      ax = pts[far].x;
      ay = pts[far].y;
      i = far + 1;
    }
    return smooth;
  }

  function enterBuilding(b) {
    if (S.busy || S.mapOpen || G.mode !== 'playing') return;
    S.busy = true;
    G.focus = null;
    G.focusHold = 0;
    ui.fade.classList.add('on');
    Audio2.tone(170, 0.22, 0.1, 'sine', 0.62);
    setTimeout(() => {
      if (G.mode !== 'playing') {
        S.busy = false;
        ui.fade.classList.remove('on');
        return;
      }
      stashScene();
      const it = b.interior;
      const p = G.player;
      p.outsideX = p.x;
      p.outsideY = p.y;
      G.scene = { kind: 'interior', b };
      G.bounds = { w: it.w, h: it.h };
      loadScene(it);
      G.nav = it.nav;
      p.x = it.entry.x;
      p.y = it.entry.y;
      p.vx = 0;
      p.vy = 0;
      p.dashT = 0;
      p.angle = -Math.PI / 2;
      G.cam.x = p.x;
      G.cam.y = p.y;
      G.zoom = ZOOM_IN;
      G.zoomTarget = ZOOM_IN;
      G.bullets = [];
      G.particles = [];
      G.texts = [];
      it.visited = true;
      revealBuilding(b);
      collideWalls(p);
      G.focusKey = null;
      G.focusHold = 0;
      showBanner(`${b.name} · ${b.cleared ? 'CLEARED' : 'CLEAR IT QUIETLY'}`);
      Audio2.tone(220, 0.18, 0.08, 'sine', 0.8);
      setTimeout(() => {
        ui.fade.classList.remove('on');
        setTimeout(() => {
          S.busy = false;
        }, 250);
      }, 70);
    }, 250);
  }

  function leaveBuilding() {
    if (S.busy || S.mapOpen || G.mode !== 'playing' || G.scene.kind !== 'interior') return;
    S.busy = true;
    G.focus = null;
    G.focusHold = 0;
    ui.fade.classList.add('on');
    Audio2.tone(150, 0.22, 0.1, 'sine', 0.7);
    setTimeout(() => {
      if (G.mode !== 'playing') {
        S.busy = false;
        ui.fade.classList.remove('on');
        return;
      }
      const b = G.scene.b;
      stashScene();
      G.scene = { kind: 'outside', b: null };
      G.bounds = { w: WORLD_W, h: WORLD_H };
      loadScene(G.outside);
      G.nav = G.outside.nav;
      const p = G.player;
      p.x = clamp(b.door.x + b.door.nx * 52, p.radius + 12, WORLD_W - p.radius - 12);
      p.y = clamp(b.door.y + b.door.ny * 52, p.radius + 12, WORLD_H - p.radius - 12);
      p.outsideX = p.x;
      p.outsideY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.dashT = 0;
      p.angle = Math.atan2(b.door.ny, b.door.nx);
      G.cam.x = p.x;
      G.cam.y = p.y;
      G.zoom = ZOOM_OUT;
      G.zoomTarget = ZOOM_OUT;
      G.bullets = [];
      G.particles = [];
      G.texts = [];
      p.invuln = Math.max(p.invuln, 1.2);
      collideWalls(p);
      revealAt(p.x, p.y, 380);
      G.focusKey = null;
      G.focusHold = 0;
      setTimeout(() => {
        ui.fade.classList.remove('on');
        setTimeout(() => {
          S.busy = false;
        }, 250);
      }, 70);
    }, 250);
  }

  function checkInteriorCleared() {
    if (G.scene.kind !== 'interior') return;
    const b = G.scene.b;
    if (b.cleared || G.zombies.length > 0) return;
    b.cleared = true;
    G.score += 75;
    showBanner(`${b.name} CLEARED  +75`);
    Audio2.pickup();
    const p = G.player;
    dropPickup(p.x + 46, p.y, 'med');
  }

  // footsteps / gunshots: inside they wake the quiet ones, outside they draw calm roamers
  function makeNoise(x, y, r, kind = 'step') {
    for (const z of G.zombies) {
      if (z.stealth) {
        if (G.scene.kind !== 'interior') continue;
        if (Math.hypot(z.x - x, z.y - y) <= r + z.radius) {
          z.alertT = Math.max(z.alertT, kind === 'shot' ? 9 : 5.5);
        }
      } else {
        // outside roamers hear gunfire from further away; walls muffle footsteps, not shots
        const hear = kind === 'shot' ? r * 1.2 : r;
        if (Math.hypot(z.x - x, z.y - y) <= hear + z.radius) {
          z.alertT = Math.max(z.alertT, kind === 'shot' ? 8 : 4.2);
          z.lastX = x + rand(-34, 34);
          z.lastY = y + rand(-34, 34);
          z.roamGoal = null;
          z.path = null;
        }
      }
    }
  }

  function takedown(z) {
    const i = G.zombies.indexOf(z);
    if (i < 0) return;
    G.zombies.splice(i, 1);
    G.kills += 1;
    const { mult, awarded } = awardKill(30);
    G.hitStop = Math.max(G.hitStop, 0.07);
    decal(z.x, z.y, z.radius * 1.3, 'rgba(70,8,10,0.5)');
    particles(z.x, z.y, 10, { color: '#6e1010', speed: 150, life: 0.45, size: 3 });
    floatText(z.x, z.y - z.radius, mult > 1 ? `SILENT +${awarded}` : 'SILENT +30', '#9fe9ff', 13);
    Audio2.burst(0.1, 500, 1.2, 0.22);
    Audio2.tone(90, 0.12, 0.16, 'triangle', 0.6);
    checkInteriorCleared();
  }

  // ---- items & dual inventory
  let invToastTimer = 0;

  function cloneItem(it) {
    return it ? { ...it } : null;
  }

  function itemKey(it) {
    return it.kind + ':' + (it.id || '');
  }

  function stackMax(it) {
    return it.kind === 'weapon' ? 1 : INV_STACK_MAX[it.kind] || 1;
  }

  function itemName(it) {
    if (!it) return 'ITEM';
    if (it.kind === 'weapon') return `${WEAPONS[it.id] ? WEAPONS[it.id].name : String(it.id).toUpperCase()} CRATE`;
    if (it.kind === 'ammo') return 'AMMO BOX';
    if (it.kind === 'med') return 'MEDKIT';
    if (it.kind === 'food') return 'FOOD';
    return 'ITEM';
  }

  function itemShort(it) {
    if (!it) return '';
    if (it.kind === 'weapon') return WEAPONS[it.id] ? WEAPONS[it.id].name : String(it.id).toUpperCase();
    if (it.kind === 'ammo') return 'AMMO';
    if (it.kind === 'med') return 'MEDKIT';
    if (it.kind === 'food') return 'FOOD';
    return 'ITEM';
  }

  function itemGlyph(it) {
    if (!it) return '?';
    if (it.kind === 'weapon') return ITEM_GLYPH[it.id] || 'GUN';
    return ITEM_GLYPH[it.kind] || '?';
  }

  function itemColor(it) {
    if (!it) return '#eaffdf';
    if (it.kind === 'weapon') return ITEM_COLOR[it.id] || '#9fe9ff';
    return ITEM_COLOR[it.kind] || '#eaffdf';
  }

  function itemDesc(it) {
    if (!it) return '';
    if (it.kind === 'weapon') {
      const w = WEAPONS[it.id];
      return `Weapon crate — unlocks the ${w ? w.name : 'gun'} with ammo, or adds reserve ammo if you already own it.`;
    }
    if (it.kind === 'ammo') return 'Ammo box — ✕ uses one to add a full magazine to every owned gun (needs a gun).';
    if (it.kind === 'med') return 'Medkit — ✕ uses one to restore 35 HP.';
    if (it.kind === 'food') return 'Food — ✕ uses one to restore 15 HP, or +20 score when HP is full.';
    return '';
  }

  function invArray(side) {
    if (side === 'player') return G.player ? G.player.inv : null;
    return S.invC ? S.invC.inv : null;
  }

  function invItemAt(side, idx) {
    const arr = invArray(side);
    return arr && arr[idx] ? arr[idx] : null;
  }

  function hasItems(arr) {
    return !!(arr && arr.some(Boolean));
  }

  function containerHasItems(c) {
    return !!(c && hasItems(c.inv));
  }

  // put a stack (or part of it) into an inventory, merging stacks first; mutates
  // existing stacks and new slot objects, never the source item
  function addStackToInv(inv, item) {
    if (!inv || !item || !(item.qty > 0)) return { moved: 0, left: item && item.qty ? item.qty : 0 };
    const original = item.qty;
    let left = original;
    const max = stackMax(item);
    const key = itemKey(item);
    if (max > 1) {
      for (let i = 0; i < inv.length && left > 0; i++) {
        const t = inv[i];
        if (t && itemKey(t) === key && t.qty < max) {
          const add = Math.min(max - t.qty, left);
          t.qty += add;
          left -= add;
        }
      }
    }
    for (let i = 0; i < inv.length && left > 0; i++) {
      if (!inv[i]) {
        const take = Math.min(max, left);
        inv[i] = { ...item, qty: take };
        left -= take;
      }
    }
    return { moved: original - left, left };
  }

  function sortInventory(inv) {
    if (!inv) return;
    const items = inv.filter(Boolean).map(cloneItem);
    const merged = [];
    for (const it of items) {
      const max = stackMax(it);
      let left = it.qty;
      if (max > 1) {
        for (const t of merged) {
          if (left <= 0) break;
          if (itemKey(t) === itemKey(it) && t.qty < max) {
            const add = Math.min(max - t.qty, left);
            t.qty += add;
            left -= add;
          }
        }
      }
      while (left > 0) {
        const take = Math.min(max, left);
        merged.push({ ...it, qty: take });
        left -= take;
      }
    }
    merged.sort((a, b) => {
      const ra = ITEM_RANK[a.kind] ?? 9;
      const rb = ITEM_RANK[b.kind] ?? 9;
      if (ra !== rb) return ra - rb;
      const wa = WEAPON_ORDER.indexOf(a.id);
      const wb = WEAPON_ORDER.indexOf(b.id);
      if (wa !== wb) return wa - wb;
      return (b.qty || 1) - (a.qty || 1);
    });
    for (let i = 0; i < inv.length; i++) inv[i] = merged[i] || null;
  }

  function ensureContainerLoot(c) {
    if (!c) return;
    if (c.inv) return;
    const inv = new Array(INV_SLOTS).fill(null);
    const put = (item) => addStackToInv(inv, item);
    const garage = G.scene.kind === 'interior' && G.scene.b && G.scene.b.type === 'garage';
    const r = Math.random();
    if (garage) {
      if (r < 0.4) put({ kind: 'ammo', qty: 2 });
      else if (r < 0.55) put({ kind: 'weapon', id: pick(['smg', 'shotgun', 'rifle']), qty: 1 });
      else if (r < 0.82) put({ kind: 'food', qty: randInt(1, 2) });
      else if (r < 0.9) put({ kind: 'med', qty: 1 });
    } else {
      if (r < 0.5) put({ kind: 'food', qty: randInt(1, 2) });
      else if (r < 0.68) put({ kind: 'ammo', qty: 1 });
      else if (r < 0.72) put({ kind: 'weapon', id: pick(['smg', 'shotgun', 'rifle']), qty: 1 });
      else if (r < 0.82) put({ kind: 'med', qty: 1 });
    }
    c.inv = inv;
  }

  function dropInventoryItem(x, y, item, noCollect = true) {
    if (!item) return;
    G.pickups.push({
      x: clamp(x, 20, G.bounds.w - 20),
      y: clamp(y, 20, G.bounds.h - 20),
      type: 'item',
      item: cloneItem(item),
      t: rand(0, TAU),
      life: 240,
      noCollect,
    });
  }

  function inventoryDropSpot() {
    const p = G.player;
    const tries = [
      [p.angle, 36],
      [p.angle + Math.PI / 2, 36],
      [p.angle - Math.PI / 2, 36],
      [p.angle + Math.PI, 36],
      [p.angle, 0],
    ];
    for (const [a, r] of tries) {
      const x = clamp(p.x + Math.cos(a) * r, 24, G.bounds.w - 24);
      const y = clamp(p.y + Math.sin(a) * r, 24, G.bounds.h - 24);
      if (!pointBlocked(x, y, 10, G.walls, G.obstacles)) return { x, y };
    }
    return { x: p.x, y: p.y };
  }

  function buildInventoryDom() {
    if (!ui.inv) return;
    const make = (el, side) => {
      if (!el || el.children.length) return;
      for (let i = 0; i < INV_SLOTS; i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'inv-slot';
        b.tabIndex = -1;
        b.dataset.side = side;
        b.dataset.idx = String(i);
        b.addEventListener('mousedown', (e) => e.preventDefault());
        b.addEventListener('click', () => {
          if (!S.invOpen) return;
          invClickSlot(side, i);
        });
        b.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          if (!S.invOpen) return;
          S.invCursor = { side, idx: i };
          invDrop();
        });
        el.appendChild(b);
      }
    };
    make(ui.invPlayerGrid, 'player');
    make(ui.invChestGrid, 'chest');
    // mouse selection follows actual pointer movement only: a parked cursor must not
    // steal the initial controller selection when the overlay appears underneath it
    ui.inv.addEventListener('pointermove', (e) => {
      if (!S.invOpen) return;
      const b = e.target && e.target.closest ? e.target.closest('.inv-slot') : null;
      if (!b) return;
      const side = b.dataset.side;
      const idx = +b.dataset.idx;
      if (!side || !Number.isFinite(idx)) return;
      if (S.invCursor.side === side && S.invCursor.idx === idx) return;
      S.invCursor = { side, idx };
      renderInventory();
    });
    ui.inv.classList.add('hidden');
  }

  function invFeedback(text, ok = true) {
    if (!ui.invToast) return;
    ui.invToast.textContent = text;
    ui.invToast.classList.toggle('bad', !ok);
    ui.invToast.classList.add('show');
    if (invToastTimer) clearTimeout(invToastTimer);
    invToastTimer = setTimeout(() => {
      invToastTimer = 0;
      ui.invToast.classList.remove('show');
    }, 1800);
  }

  function renderInventory() {
    if (!S.invOpen || !S.invC || !G.player) return;
    const c = S.invC;
    const p = G.player;
    ui.invChestName.textContent = c.label || 'CHEST';
    const heldItem = S.invHeld ? invItemAt(S.invHeld.side, S.invHeld.idx) : null;

    for (const side of ['player', 'chest']) {
      const arr = invArray(side);
      const grid = side === 'player' ? ui.invPlayerGrid : ui.invChestGrid;
      for (let i = 0; i < INV_SLOTS; i++) {
        const btn = grid.children[i];
        if (!btn) continue;
        const it = arr ? arr[i] : null;
        const selected = S.invCursor.side === side && S.invCursor.idx === i;
        const moving = S.invHeld && S.invHeld.side === side && S.invHeld.idx === i;
        btn.className = 'inv-slot' + (it ? ' has-item' : '') + (selected ? ' selected' : '') + (moving ? ' moving' : '');
        btn.style.removeProperty('--it');
        if (it) {
          btn.style.setProperty('--it', itemColor(it));
          btn.innerHTML =
            `<span class="it-glyph">${itemGlyph(it)}</span>` +
            `<span class="it-name">${itemShort(it)}</span>` +
            (it.qty > 1 ? `<span class="it-qty">×${it.qty}</span>` : '');
          btn.setAttribute('aria-label', `${itemName(it)}${it.qty > 1 ? ' ×' + it.qty : ''} — ${itemDesc(it)}`);
        } else {
          btn.innerHTML = '<span class="it-empty"></span>';
          btn.setAttribute('aria-label', `Empty ${side === 'player' ? 'backpack' : 'chest'} slot ${i + 1}`);
        }
        btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      }
    }

    const usedP = p.inv.filter(Boolean).length;
    const usedC = c.inv ? c.inv.filter(Boolean).length : 0;
    ui.invPlayerCap.textContent = `${usedP} / ${INV_SLOTS}`;
    ui.invChestCap.textContent = `${usedC} / ${INV_SLOTS}`;

    let lo = `<span class="lo-hp${p.hp <= 25 ? ' low' : ''}">HP <b>${Math.ceil(p.hp)}</b>/${p.maxHp}</span>`;
    for (const id of WEAPON_ORDER) {
      if (!ownsWeapon(id)) continue;
      const res = p.res[id] === Infinity ? '∞' : p.res[id];
      lo += `<span class="lo-weapon${p.weapon === id ? ' on' : ''}">${WEAPONS[id].name} <b>${p.mag[id]}</b>/${res}</span>`;
    }
    ui.invLoadout.innerHTML = lo;
    ui.invChestNote.textContent = usedC
      ? 'LEAVE ITEMS AND REOPEN LATER — THE CHEST REMEMBERS'
      : 'EMPTY — YOU CAN STORE ITEMS HERE';

    if (heldItem) {
      ui.invSub.innerHTML = `<strong>HOLDING ${itemName(heldItem)}${heldItem.qty > 1 ? ' ×' + heldItem.qty : ''}</strong> · MOVE CURSOR · ✕ PLACE / SWAP · △ CANCEL`;
    } else {
      ui.invSub.innerHTML = '<strong>GAME PAUSED</strong> · ✕ TAKE / USE / PLACE · △ MOVE · □ DROP · ○ SORT · OPTIONS CLOSE';
    }

    const cur = invItemAt(S.invCursor.side, S.invCursor.idx);
    let detail;
    if (heldItem) {
      const atOrigin = S.invHeld.side === S.invCursor.side && S.invHeld.idx === S.invCursor.idx;
      const target = !atOrigin && cur ? cur : null;
      detail =
        `<b>${itemName(heldItem)}${heldItem.qty > 1 ? ' ×' + heldItem.qty : ''}</b> — ` +
        (target
          ? `target: <em>${itemName(target)}${target.qty > 1 ? ' ×' + target.qty : ''}</em> · <span class="det-hint">✕ ${itemKey(target) === itemKey(heldItem) && stackMax(heldItem) > 1 ? 'STACK' : 'PLACE / SWAP'}</span>`
          : '<span class="det-hint">✕ put back · move cursor then ✕ to place or swap · △ cancel · □ drop</span>') +
        ` · ${itemDesc(heldItem)}`;
    } else if (cur) {
      const act = S.invCursor.side === 'chest' ? '✕ TAKE' : '✕ USE';
      detail = `<b>${itemName(cur)}${cur.qty > 1 ? ' ×' + cur.qty : ''}</b> — ${itemDesc(cur)} <span class="det-hint">${act} · △ MOVE · □ DROP</span>`;
    } else {
      detail =
        S.invCursor.side === 'chest'
          ? '<span class="det-hint">EMPTY CHEST SLOT — △ pick up an item to move it, or leave items for later.</span>'
          : '<span class="det-hint">EMPTY BACKPACK SLOT — △ move an item here; items you carry can be used with ✕.</span>';
    }
    ui.invDetail.innerHTML = detail;
  }

  function openInventory(c, first = false) {
    if (!c || !G.player || !ui.inv) return;
    const wasPlaying = G.mode === 'playing';
    if (S.mapOpen) closeMap(true);
    clearMenuFocus();
    ensureContainerLoot(c);
    S.invOpen = true;
    S.invWasPlaying = wasPlaying;
    S.invC = c;
    S.invHeld = null;
    S.inv = {
      navDir: '',
      nextAt: 0,
      startHeld: false,
      pauseHeld: false,
      triHeld: false,
      reloadHeld: false,
      dashHeld: false,
      weaponHeld: 0,
    };
    const firstChest = c.inv.findIndex(Boolean);
    const firstPlayer = G.player.inv.findIndex(Boolean);
    S.invCursor = firstChest >= 0 ? { side: 'chest', idx: firstChest } : { side: 'player', idx: firstPlayer >= 0 ? firstPlayer : 0 };
    if (wasPlaying) G.mode = 'paused';
    G.focus = null;
    G.focusKey = null;
    G.focusHold = 0;
    hidePrompt();
    ui.paused.classList.add('hidden');
    ui.disc.classList.add('hidden');
    if (invToastTimer) {
      clearTimeout(invToastTimer);
      invToastTimer = 0;
    }
    ui.invToast.classList.remove('show');
    ui.invToast.textContent = '';
    ui.inv.classList.remove('hidden');
    renderInventory();
    if (first) {
      Audio2.pickup();
      fx('pickup', 0.5);
    } else {
      Audio2.tone(420, 0.07, 0.09, 'sine', 1.1);
      fx('pickup', 0.25);
    }
  }

  function closeInventory(silent = false) {
    if (!S.invOpen) return;
    S.invOpen = false;
    S.invC = null;
    S.invHeld = null;
    S.inv = null;
    if (ui.inv) ui.inv.classList.add('hidden');
    if (ui.invToast) ui.invToast.classList.remove('show');
    if (invToastTimer) {
      clearTimeout(invToastTimer);
      invToastTimer = 0;
    }
    const wasPlaying = S.invWasPlaying;
    S.invWasPlaying = false;
    if (wasPlaying && G.mode === 'paused' && !G.disc) {
      G.mode = 'playing';
      if (G.player) G.player.invuln = Math.max(G.player.invuln, 0.6);
      if (!silent) Audio2.tone(330, 0.1, 0.1, 'sine', 1.3);
    }
    updateHud();
  }

  // direct chest click / cross: move as much of the stack as the backpack can hold
  function takeFromChest(idx) {
    const c = S.invC;
    const p = G.player;
    if (!c || !c.inv) return;
    const it = c.inv[idx];
    if (!it) {
      Audio2.empty();
      return;
    }
    const res = addStackToInv(p.inv, it);
    if (res.moved <= 0) {
      invFeedback('BACKPACK FULL', false);
      Audio2.empty();
      return;
    }
    const label = itemName(it);
    let msg = `TAKEN ${label}${res.moved > 1 ? ' ×' + res.moved : ''}`;
    if (res.left <= 0) c.inv[idx] = null;
    else {
      it.qty = res.left;
      msg += ` — ${res.left} LEFT`;
    }
    invFeedback(msg, true);
    Audio2.pickup();
    fx('pickup', 0.35);
    renderInventory();
  }

  function usePlayerItem(idx) {
    const p = G.player;
    const it = p.inv[idx];
    if (!it) {
      Audio2.empty();
      return;
    }
    let msg = '';
    let consumed = false;
    if (it.kind === 'weapon') {
      const w = WEAPONS[it.id];
      if (w) {
        const had = ownsWeapon(it.id);
        if (!had) {
          p.mag[it.id] = w.mag;
          p.res[it.id] = (p.res[it.id] || 0) + w.mag * 2;
          msg = `${w.name} ACQUIRED — EQUIPPED`;
        } else {
          p.res[it.id] = (p.res[it.id] || 0) + w.mag * 2;
          msg = `${w.name} +${w.mag * 2} RESERVE — EQUIPPED`;
        }
        switchWeapon(it.id);
        consumed = true;
      }
    } else if (it.kind === 'med') {
      if (p.hp >= p.maxHp) {
        invFeedback('HP ALREADY FULL', false);
        Audio2.empty();
        return;
      }
      const heal = Math.min(35, p.maxHp - p.hp);
      p.hp += heal;
      msg = `+${Math.round(heal)} HP`;
      consumed = true;
    } else if (it.kind === 'food') {
      if (p.hp < p.maxHp) {
        const heal = Math.min(15, p.maxHp - p.hp);
        p.hp += heal;
        msg = `+${Math.round(heal)} HP`;
      } else {
        G.score += 20;
        msg = 'FOOD +20 SCORE';
      }
      consumed = true;
    } else if (it.kind === 'ammo') {
      const owned = WEAPON_ORDER.filter((k) => k !== 'pistol' && ownsWeapon(k));
      if (!owned.length) {
        invFeedback('NO GUN — AMMO KEPT', false);
        Audio2.empty();
        return;
      }
      for (const k of owned) p.res[k] = (p.res[k] || 0) + WEAPONS[k].mag;
      msg = `AMMO → +1 MAG (${owned.map((k) => WEAPONS[k].name).join(', ')})`;
      consumed = true;
    }
    if (!consumed) {
      Audio2.empty();
      return;
    }
    it.qty -= 1;
    if (it.qty <= 0) p.inv[idx] = null;
    invFeedback(msg, true);
    Audio2.pickup();
    fx('pickup', 0.3);
    renderInventory();
  }

  function invCross() {
    if (S.invHeld) {
      placeHeld(S.invCursor.side, S.invCursor.idx);
      return;
    }
    if (S.invCursor.side === 'chest') takeFromChest(S.invCursor.idx);
    else usePlayerItem(S.invCursor.idx);
  }

  function invTriangle() {
    if (!S.invOpen) return;
    if (S.invHeld) {
      S.invHeld = null;
      invFeedback('MOVE CANCELLED', true);
      Audio2.tone(240, 0.05, 0.07, 'sine', 0.9);
      renderInventory();
      return;
    }
    const it = invItemAt(S.invCursor.side, S.invCursor.idx);
    if (!it) {
      Audio2.empty();
      return;
    }
    S.invHeld = { side: S.invCursor.side, idx: S.invCursor.idx };
    invFeedback(`HOLDING ${itemName(it)} — MOVE CURSOR, ✕ PLACE / SWAP, △ CANCEL`, true);
    Audio2.tone(420, 0.05, 0.07, 'sine', 1.1);
    renderInventory();
  }

  function placeHeld(side, dstIdx) {
    const h = S.invHeld;
    if (!h) return;
    const srcArr = invArray(h.side);
    const dstArr = invArray(side);
    const srcItem = srcArr ? srcArr[h.idx] : null;
    S.invHeld = null;
    if (!srcItem || !dstArr) {
      renderInventory();
      return;
    }
    if (h.side === side && h.idx === dstIdx) {
      invFeedback('ITEM RETURNED', true);
      Audio2.tone(320, 0.04, 0.05, 'sine', 0.9);
      renderInventory();
      return;
    }
    const dstItem = dstArr[dstIdx];
    let msg;
    if (!dstItem) {
      dstArr[dstIdx] = srcItem;
      srcArr[h.idx] = null;
      msg = `MOVED ${itemName(srcItem)}`;
    } else if (itemKey(dstItem) === itemKey(srcItem) && stackMax(srcItem) > 1) {
      const room = stackMax(dstItem) - dstItem.qty;
      if (room > 0) {
        const moved = Math.min(room, srcItem.qty);
        dstItem.qty += moved;
        srcItem.qty -= moved;
        if (srcItem.qty <= 0) srcArr[h.idx] = null;
        msg = `STACKED ${itemName(srcItem)}${moved > 1 ? ' ×' + moved : ''}${srcItem.qty > 0 ? ' — ' + srcItem.qty + ' LEFT' : ''}`;
      } else {
        msg = 'STACK ALREADY FULL';
      }
    } else {
      dstArr[dstIdx] = srcItem;
      srcArr[h.idx] = dstItem;
      msg = `SWAPPED ${itemName(dstItem)} ↔ ${itemName(srcItem)}`;
    }
    invFeedback(msg, true);
    Audio2.tone(380, 0.05, 0.07, 'sine', 1.15);
    fx('pickup', 0.2);
    renderInventory();
  }

  function invSort() {
    if (!S.invOpen) return;
    if (S.invHeld) S.invHeld = null;
    const side = S.invCursor.side;
    const arr = invArray(side);
    if (!arr) return;
    sortInventory(arr);
    invFeedback(`SORTED ${side === 'player' ? 'BACKPACK' : 'CHEST'}`, true);
    Audio2.tone(500, 0.06, 0.08, 'square', 1.1);
    fx('pickup', 0.18);
    renderInventory();
  }

  function invDrop() {
    if (!S.invOpen) return;
    let side = S.invCursor.side;
    let idx = S.invCursor.idx;
    if (S.invHeld) {
      side = S.invHeld.side;
      idx = S.invHeld.idx;
      S.invHeld = null;
    }
    const arr = invArray(side);
    const it = arr ? arr[idx] : null;
    if (!it) {
      invFeedback('NOTHING TO DROP', false);
      Audio2.empty();
      return;
    }
    arr[idx] = null;
    const spot = inventoryDropSpot();
    dropInventoryItem(spot.x, spot.y, it, true);
    invFeedback(`DROPPED ${itemName(it)}${it.qty > 1 ? ' ×' + it.qty : ''} — WALK AWAY AND RETURN TO PICK UP`, true);
    Audio2.tone(190, 0.07, 0.09, 'triangle', 0.9);
    fx('pickup', 0.25);
    renderInventory();
  }

  function invSwitchPanel() {
    if (!S.invOpen) return;
    S.invCursor.side = S.invCursor.side === 'player' ? 'chest' : 'player';
    Audio2.tone(S.invCursor.side === 'chest' ? 520 : 430, 0.04, 0.05, 'sine', 1.05);
    renderInventory();
  }

  function moveInvCursor(dx, dy) {
    if (!S.invCursor) return;
    let side = S.invCursor.side;
    let idx = clamp(S.invCursor.idx | 0, 0, INV_SLOTS - 1);
    let row = Math.floor(idx / INV_COLS);
    let col = idx % INV_COLS;
    if (dx) {
      let gcol = (side === 'chest' ? INV_COLS : 0) + col + dx;
      gcol = ((gcol % (INV_COLS * 2)) + INV_COLS * 2) % (INV_COLS * 2);
      side = gcol < INV_COLS ? 'player' : 'chest';
      col = gcol % INV_COLS;
    } else if (dy) {
      row = ((row + dy) % INV_ROWS + INV_ROWS) % INV_ROWS;
    }
    S.invCursor = { side, idx: row * INV_COLS + col };
    Audio2.tone(560, 0.018, 0.025, 'sine', 0.55);
    renderInventory();
  }

  function invClickSlot(side, idx) {
    if (!S.invOpen) return;
    S.invCursor = { side, idx };
    if (S.invHeld) {
      placeHeld(side, idx);
      return;
    }
    const it = invItemAt(side, idx);
    if (!it) {
      Audio2.empty();
      renderInventory();
      return;
    }
    if (side === 'chest') takeFromChest(idx);
    else usePlayerItem(idx);
  }

  function updateInventory(dt, input) {
    if (!S.invOpen) return;
    const lat = S.inv;
    if (!lat) return;
    const now = performance.now();
    const sNow = !!input.start;
    const pNow = !!input.pause;
    const triNow = !!input.tri;
    const relNow = !!input.reload;
    const dashNow = !!input.dash;
    const wNow = input.weapon | 0;

    if (pNow && !lat.pauseHeld) {
      lat.pauseHeld = pNow;
      closeInventory();
      return;
    }
    lat.pauseHeld = pNow;

    // move cursor: D-pad, left stick or keyboard directions; hold to repeat
    let dx = 0;
    let dy = 0;
    if (Math.abs(input.mx) > 0.45 || Math.abs(input.my) > 0.45) {
      if (Math.abs(input.mx) >= Math.abs(input.my)) dx = Math.sign(input.mx);
      else dy = Math.sign(input.my);
    }
    const dir = dx ? `x${dx}` : dy ? `y${dy}` : '';
    if (dir) {
      if (dir !== lat.navDir) {
        lat.navDir = dir;
        lat.nextAt = now + 310;
        moveInvCursor(dx, dy);
      } else if (now >= lat.nextAt) {
        lat.nextAt = now + 105;
        moveInvCursor(dx, dy);
      }
    } else {
      lat.navDir = '';
      lat.nextAt = 0;
    }

    if (sNow && !lat.startHeld) invCross();
    lat.startHeld = sNow;
    if (triNow && !lat.triHeld) invTriangle();
    lat.triHeld = triNow;
    if (relNow && !lat.reloadHeld) invDrop();
    lat.reloadHeld = relNow;
    if (dashNow && !lat.dashHeld) invSort();
    lat.dashHeld = dashNow;
    if (wNow && !lat.weaponHeld) invSwitchPanel();
    lat.weaponHeld = wNow;
  }

  function searchContainer(c) {
    if (!c || S.busy || S.invOpen) return;
    if (G.mode !== 'playing' || !G.player) return;
    if (c.searched && c.inv && !containerHasItems(c)) return;
    const first = !c.searched;
    ensureContainerLoot(c);
    if (first) {
      c.searched = true;
      G.score += 5;
    }
    openInventory(c, first);
  }

  // ---- interaction focus (F / R3, hold)
  function computeFocus() {
    const p = G.player;
    G.focus = null;
    if (G.scene.kind === 'outside') {
      for (const b of G.buildings) {
        const d = Math.hypot(p.x - b.door.x, p.y - b.door.y);
        if (d < 96 && (!G.focus || d < G.focus.d)) {
          G.focus = { kind: 'enter', b, d, label: `ENTER ${b.name}`, hold: 0.85, key: `enter:${b.id}` };
        }
      }
      return;
    }

    const it = G.scene.b.interior;
    // crouched behind a quiet zombie: silent takedown takes priority
    if (p.crouch) {
      for (const z of G.zombies) {
        if (!z.stealth) continue;
        const dx = p.x - z.x;
        const dy = p.y - z.y;
        const d = Math.hypot(dx, dy);
        if (d > 66) continue;
        const toP = Math.atan2(dy, dx);
        if (Math.abs(angDiff(toP, z.angle)) < 1.95) continue; // standing in front, not behind
        if (!G.focus || d < G.focus.d) {
          G.focus = { kind: 'takedown', z, d, label: 'SILENT TAKEDOWN', hold: 0.18, key: `td:${z.home.x}:${z.home.y}` };
        }
      }
      if (G.focus) return;
    }

    for (const c of G.containers) {
      if (c.searched && !containerHasItems(c)) continue;
      const d = Math.hypot(p.x - (c.x + c.w / 2), p.y - (c.y + c.h / 2));
      if (d < 78 && (!G.focus || d < G.focus.d)) {
        const reopen = c.searched;
        G.focus = {
          kind: 'loot',
          c,
          d,
          label: `${reopen ? 'OPEN' : 'SEARCH'} ${c.label}`,
          hold: reopen ? 0.3 : 0.45,
          key: `loot:${c.x}:${c.y}`,
        };
      }
    }

    const de = Math.hypot(p.x - it.exit.x, p.y - it.exit.y);
    if (de < 84 && (!G.focus || de < G.focus.d)) {
      G.focus = { kind: 'exit', d: de, label: `LEAVE ${G.scene.b.name}`, hold: 0.85, key: 'exit' };
    }
  }

  function executeFocus() {
    const f = G.focus;
    if (!f) return;
    if (f.kind === 'enter') enterBuilding(f.b);
    else if (f.kind === 'exit') leaveBuilding();
    else if (f.kind === 'loot') searchContainer(f.c);
    else if (f.kind === 'takedown') takedown(f.z);
    G.focus = null;
  }

  // ------------------------------------------------------------------ map overlay (fog of war + waypoints)
  const mapCtx = ui.mapCanvas.getContext('2d');
  const MAPW = 1600;
  const MAPH = 1000;
  const MAP_S = Math.min(MAPW / WORLD_W, MAPH / WORLD_H);
  const MAP_OX = (MAPW - WORLD_W * MAP_S) / 2;
  const MAP_OY = (MAPH - WORLD_H * MAP_S) / 2;
  const mmCtx = ui.minimap.getContext('2d');

  function playerMapPos() {
    const p = G.player;
    if (!p) return { x: WORLD_W / 2, y: WORLD_H / 2 };
    if (G.scene.kind === 'interior' && G.scene.b) return { x: G.scene.b.door.x, y: G.scene.b.door.y };
    return { x: p.x, y: p.y };
  }

  function mapEventToWorld(e) {
    const r = ui.mapCanvas.getBoundingClientRect();
    const cx = ((e.clientX - r.left) / r.width) * MAPW;
    const cy = ((e.clientY - r.top) / r.height) * MAPH;
    return { x: clamp((cx - MAP_OX) / MAP_S, 0, WORLD_W), y: clamp((cy - MAP_OY) / MAP_S, 0, WORLD_H) };
  }

  function setMapSub(text) {
    if (ui.mapSub) ui.mapSub.textContent = text;
  }

  function openMap() {
    if (S.invOpen) closeInventory(true);
    if (S.mapOpen || S.busy || G.mode === 'dead') return;
    if (!G.player || !G.map) return;
    if (S.screen !== 'home' && S.screen !== 'ready' && S.screen !== 'play') return;
    if (G.disc) return;
    S.mapOpen = true;
    clearMenuFocus();
    S.mapWasPlaying = G.mode === 'playing';
    if (G.mode === 'playing') {
      G.mode = 'paused';
      G.focusHold = 0;
    }
    ui.paused.classList.add('hidden');
    const wp = G.map.waypoint;
    const base = wp || playerMapPos();
    S.mapCursor.x = base.x;
    S.mapCursor.y = base.y;
    ui.mapClose.textContent = S.mapWasPlaying ? 'RESUME' : 'CLOSE';
    setMapSub(wp ? (isExplored(wp.x, wp.y) ? 'WAYPOINT SET' : 'MARK PLACED — UNDISCOVERED AREA (MARK ONLY)') : 'UNEXPLORED PARTS STAY DARK · MARK A DIRECTION');
    ui.map.classList.remove('hidden');
    drawMap();
  }

  function closeMap(silent = false) {
    if (!S.mapOpen) return;
    S.mapOpen = false;
    clearMenuFocus();
    ui.map.classList.add('hidden');
    const wasPlaying = S.mapWasPlaying;
    S.mapWasPlaying = false;
    if (silent) return;
    if (wasPlaying && G.mode === 'paused' && !G.disc) {
      G.mode = 'playing';
      if (G.player) G.player.invuln = Math.max(G.player.invuln, 0.6);
      ui.paused.classList.add('hidden');
      Audio2.tone(330, 0.1, 0.1, 'sine', 1.3);
    } else if (G.mode === 'paused' && S.screen === 'play' && !G.disc) {
      ui.paused.classList.remove('hidden');
    }
  }

  function toggleMap() {
    if (S.mapOpen) closeMap();
    else openMap();
  }

  function placeWaypoint() {
    if (!G.map) return;
    const x = clamp(S.mapCursor.x, 0, WORLD_W);
    const y = clamp(S.mapCursor.y, 0, WORLD_H);
    G.map.waypoint = { x, y };
    const known = isExplored(x, y);
    setMapSub(known ? 'WAYPOINT SET — DISCOVERED AREA' : 'MARK PLACED — UNDISCOVERED AREA (MARK ONLY)');
    Audio2.resume();
    Audio2.tone(known ? 620 : 360, 0.09, 0.12, 'sine', 1.25);
  }

  function removeWaypoint() {
    if (!G.map || !G.map.waypoint) return;
    G.map.waypoint = null;
    setMapSub('WAYPOINT REMOVED');
    Audio2.tone(220, 0.09, 0.1, 'sine', 0.7);
  }

  function updateMap(dt, input) {
    if (input.pause) {
      closeMap();
      return;
    }
    const sp = 950 * dt;
    S.mapCursor.x = clamp(S.mapCursor.x + input.mx * sp, 0, WORLD_W);
    S.mapCursor.y = clamp(S.mapCursor.y + input.my * sp, 0, WORLD_H);
    if (input.interact || input.start) placeWaypoint();
    if (input.reload) removeWaypoint();
    drawMap();
  }

  function drawMap() {
    if (!G.map) return;
    const g = mapCtx;
    const s = MAP_S;
    const ox = MAP_OX;
    const oy = MAP_OY;
    const m = G.map;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#040604';
    g.fillRect(0, 0, MAPW, MAPH);

    // faint grid + frame
    g.strokeStyle = 'rgba(132,255,106,0.05)';
    g.lineWidth = 1;
    for (let x = 0; x <= WORLD_W; x += 300) {
      g.beginPath();
      g.moveTo(ox + x * s, oy);
      g.lineTo(ox + x * s, oy + WORLD_H * s);
      g.stroke();
    }
    for (let y = 0; y <= WORLD_H; y += 300) {
      g.beginPath();
      g.moveTo(ox, oy + y * s);
      g.lineTo(ox + WORLD_W * s, oy + y * s);
      g.stroke();
    }
    g.strokeStyle = 'rgba(132,255,106,0.18)';
    g.lineWidth = 2;
    g.strokeRect(ox, oy, WORLD_W * s, WORLD_H * s);

    // explored cells
    const cs = MAP_CELL * s;
    for (let j = 0; j < MAP_ROWS; j++) {
      for (let i = 0; i < MAP_COLS; i++) {
        if (!m.explored[j * MAP_COLS + i]) continue;
        g.fillStyle = (i + j) % 2 ? 'rgba(64,98,56,0.55)' : 'rgba(58,90,52,0.55)';
        g.fillRect(ox + i * cs + 1, oy + j * cs + 1, cs - 2, cs - 2);
      }
    }

    // charted street grid (always known) + plaza disc
    const rw = ROAD_HALF * 2 * s;
    g.fillStyle = 'rgba(38, 48, 50, 0.92)';
    for (const r of ROAD_CENTERS) {
      g.fillRect(ox + r * s - rw / 2, oy, rw, WORLD_H * s);
      g.fillRect(ox, oy + r * s - rw / 2, WORLD_W * s, rw);
    }
    g.strokeStyle = 'rgba(222, 198, 116, 0.34)';
    g.lineWidth = 1.5;
    g.setLineDash([9, 11]);
    for (const r of ROAD_CENTERS) {
      g.beginPath();
      g.moveTo(ox + r * s, oy);
      g.lineTo(ox + r * s, oy + WORLD_H * s);
      g.stroke();
      g.beginPath();
      g.moveTo(ox, oy + r * s);
      g.lineTo(ox + WORLD_W * s, oy + r * s);
      g.stroke();
    }
    g.setLineDash([]);
    g.strokeStyle = 'rgba(150, 205, 150, 0.28)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(ox + PLAZA_X * s, oy + PLAZA_Y * s, PLAZA_R * s, 0, TAU);
    g.stroke();

    // discovered buildings
    for (const b of G.buildings) {
      if (!b.discovered) continue;
      const bx = ox + b.x * s;
      const by = oy + b.y * s;
      const bw = b.w * s;
      const bh = b.h * s;
      g.fillStyle = b.cleared ? '#263326' : '#3b553a';
      g.fillRect(bx, by, bw, bh);
      g.strokeStyle = b.cleared ? 'rgba(150,180,150,0.6)' : '#9ad68f';
      g.lineWidth = 2.5;
      g.strokeRect(bx, by, bw, bh);
      g.fillStyle = '#ffcc66';
      g.beginPath();
      g.arc(ox + b.door.x * s, oy + b.door.y * s, 6, 0, TAU);
      g.fill();
      g.font = '700 20px ui-monospace, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = 'rgba(225,250,215,0.9)';
      g.fillText(b.cleared ? `${b.name} ✓` : b.name, bx + bw / 2, by + bh / 2);
    }

    // waypoint: full waypoint only in discovered areas, a plain mark in the dark
    if (m.waypoint) {
      const wx = ox + m.waypoint.x * s;
      const wy = oy + m.waypoint.y * s;
      const known = isExplored(m.waypoint.x, m.waypoint.y);
      g.font = '700 17px ui-monospace, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (known) {
        g.strokeStyle = '#ffd45a';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(wx, wy, 22, 0, TAU);
        g.stroke();
        g.save();
        g.translate(wx, wy);
        g.rotate(Math.PI / 4);
        g.fillStyle = '#ffd45a';
        g.fillRect(-9, -9, 18, 18);
        g.restore();
        g.fillStyle = '#ffe9a8';
        g.fillText('WAYPOINT', wx, wy - 34);
      } else {
        g.strokeStyle = 'rgba(225,230,215,0.75)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(wx - 12, wy);
        g.lineTo(wx + 12, wy);
        g.moveTo(wx, wy - 12);
        g.lineTo(wx, wy + 12);
        g.stroke();
        g.fillStyle = 'rgba(225,230,215,0.8)';
        g.fillText('MARK', wx, wy - 30);
      }
    }

    // player marker (building door when inside)
    const pm = playerMapPos();
    g.save();
    g.translate(ox + pm.x * s, oy + pm.y * s);
    g.rotate(G.player ? G.player.angle : 0);
    g.fillStyle = '#9dff6a';
    g.strokeStyle = 'rgba(5,12,6,0.9)';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(19, 0);
    g.lineTo(-12, -12);
    g.lineTo(-6, 0);
    g.lineTo(-12, 12);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();

    // crosshair cursor
    const cx = ox + S.mapCursor.x * s;
    const cy = oy + S.mapCursor.y * s;
    const known = isExplored(S.mapCursor.x, S.mapCursor.y);
    const col = known ? '#b6ff9a' : 'rgba(215,222,205,0.78)';
    const bob = Math.sin(performance.now() / 220) * 1.6;
    g.strokeStyle = col;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(cx, cy, 17 + bob, 0, TAU);
    g.stroke();
    g.beginPath();
    g.moveTo(cx - 30, cy);
    g.lineTo(cx - 8, cy);
    g.moveTo(cx + 8, cy);
    g.lineTo(cx + 30, cy);
    g.moveTo(cx, cy - 30);
    g.lineTo(cx, cy - 8);
    g.moveTo(cx, cy + 8);
    g.lineTo(cx, cy + 30);
    g.stroke();
    g.font = '700 17px ui-monospace, monospace';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    g.fillStyle = col;
    g.fillText(
      known ? 'DISCOVERED — SET WAYPOINT' : 'UNEXPLORED — MARK ONLY',
      clamp(cx, ox + 160, ox + WORLD_W * s - 160),
      clamp(cy + 38, oy + 8, oy + WORLD_H * s - 40)
    );
  }

  function drawMinimap() {
    if (!G.player || !G.map || !ui.minimap) return;
    const g = mmCtx;
    const size = ui.minimap.width;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#040604';
    g.fillRect(0, 0, size, size);

    if (G.scene.kind === 'interior' && G.scene.b) {
      const it = G.scene.b.interior;
      const pad = 20;
      const s = Math.min((size - pad * 2) / it.w, (size - pad * 2) / it.h);
      const ox = (size - it.w * s) / 2;
      const oy = (size - it.h * s) / 2;
      g.fillStyle = G.scene.b.type === 'garage' ? '#23262a' : '#2c261d';
      g.fillRect(ox, oy, it.w * s, it.h * s);
      g.fillStyle = '#6a6456';
      for (const w of it.walls) {
        if (w.container) continue;
        g.fillRect(ox + w.x * s, oy + w.y * s, w.w * s, w.h * s);
      }
      for (const c of G.containers) {
        g.fillStyle = c.searched ? '#3a3a34' : '#ffc25a';
        g.fillRect(ox + c.x * s, oy + c.y * s, Math.max(3, c.w * s), Math.max(3, c.h * s));
      }
      g.fillStyle = '#6ad8ff';
      g.fillRect(ox + (it.exit.x - 30) * s, oy + (it.h - 26) * s, 60 * s, Math.max(3, 12 * s));
      const p = G.player;
      g.save();
      g.translate(ox + p.x * s, oy + p.y * s);
      g.rotate(p.angle);
      g.fillStyle = '#9dff6a';
      g.beginPath();
      g.moveTo(10, 0);
      g.lineTo(-7, -7);
      g.lineTo(-3, 0);
      g.lineTo(-7, 7);
      g.closePath();
      g.fill();
      g.restore();
      g.font = '700 15px ui-monospace, monospace';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillStyle = 'rgba(190,235,180,0.8)';
      g.fillText(G.scene.b.name, 14, 12);
      return;
    }

    const m = G.map;
    const cs = size / MAP_COLS;
    for (let j = 0; j < MAP_ROWS; j++) {
      for (let i = 0; i < MAP_COLS; i++) {
        if (!m.explored[j * MAP_COLS + i]) continue;
        g.fillStyle = (i + j) % 2 ? 'rgba(66,100,58,0.55)' : 'rgba(60,92,54,0.55)';
        g.fillRect(i * cs, j * cs, Math.ceil(cs), Math.ceil(cs));
      }
    }
    const sx = size / WORLD_W;

    // charted street grid (always known) + plaza disc
    const roadPx = ROAD_HALF * 2 * sx;
    g.fillStyle = 'rgba(44, 56, 58, 0.82)';
    for (const r of ROAD_CENTERS) {
      g.fillRect(r * sx - roadPx / 2, 0, roadPx, size);
      g.fillRect(0, r * sx - roadPx / 2, size, roadPx);
    }
    g.strokeStyle = 'rgba(222, 198, 116, 0.3)';
    g.lineWidth = 1;
    g.setLineDash([4, 5]);
    for (const r of ROAD_CENTERS) {
      g.beginPath();
      g.moveTo(r * sx, 0);
      g.lineTo(r * sx, size);
      g.stroke();
      g.beginPath();
      g.moveTo(0, r * sx);
      g.lineTo(size, r * sx);
      g.stroke();
    }
    g.setLineDash([]);
    g.fillStyle = 'rgba(26, 38, 30, 0.9)';
    g.beginPath();
    g.arc(PLAZA_X * sx, PLAZA_Y * sx, PLAZA_R * sx, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(150, 205, 150, 0.3)';
    g.lineWidth = 1.5;
    g.stroke();

    for (const b of G.buildings) {
      if (!b.discovered) continue;
      g.fillStyle = b.cleared ? '#2c3a2c' : '#425a3e';
      g.fillRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
      g.strokeStyle = '#8fcf85';
      g.lineWidth = 1.5;
      g.strokeRect(b.x * sx, b.y * sx, b.w * sx, b.h * sx);
      g.fillStyle = '#ffcc66';
      g.fillRect(b.door.x * sx - 3, b.door.y * sx - 3, 6, 6);
    }
    if (m.waypoint) {
      const wx = m.waypoint.x * sx;
      const wy = m.waypoint.y * sx;
      if (isExplored(m.waypoint.x, m.waypoint.y)) {
        g.save();
        g.translate(wx, wy);
        g.rotate(Math.PI / 4);
        g.fillStyle = '#ffd45a';
        g.fillRect(-6, -6, 12, 12);
        g.restore();
      } else {
        g.strokeStyle = 'rgba(220,225,210,0.7)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(wx - 6, wy);
        g.lineTo(wx + 6, wy);
        g.moveTo(wx, wy - 6);
        g.lineTo(wx, wy + 6);
        g.stroke();
      }
    }
    const pm = playerMapPos();
    const p = G.player;
    g.save();
    g.translate(pm.x * sx, pm.y * sx);
    g.rotate(p.angle);
    g.fillStyle = '#9dff6a';
    g.beginPath();
    g.moveTo(11, 0);
    g.lineTo(-8, -8);
    g.lineTo(-3, 0);
    g.lineTo(-8, 8);
    g.closePath();
    g.fill();
    g.restore();
  }

  ui.mapCanvas.addEventListener('mousemove', (e) => {
    if (!S.mapOpen) return;
    const w = mapEventToWorld(e);
    S.mapCursor.x = w.x;
    S.mapCursor.y = w.y;
  });
  ui.mapCanvas.addEventListener('mousedown', (e) => {
    if (!S.mapOpen || e.button !== 0) return;
    const w = mapEventToWorld(e);
    S.mapCursor.x = w.x;
    S.mapCursor.y = w.y;
    placeWaypoint();
  });

  // ------------------------------------------------------------------ menu navigation
  // Arrow keys / D-pad / left stick move a highlight across every menu; ✕, Enter or Space
  // activates the highlighted option. With nothing highlighted, ✕/Enter runs the screen's
  // default option (PLAY / CONTINUE / START / RESUME / TRY AGAIN) and Options/Esc goes back.
  const menuNav = { el: null, root: null, dir: '', nextAt: 0, startHeld: false, pauseHeld: false };

  function clearMenuFocus() {
    if (menuNav.el) {
      menuNav.el.classList.remove('nav-focus');
      const row = menuNav.el.closest('.set-row');
      if (row) row.classList.remove('nav-focus');
    }
    menuNav.el = null;
    menuNav.root = null;
    menuNav.dir = '';
    menuNav.nextAt = 0;
  }

  function menuOverlayRoot() {
    if (S.mapOpen) return null;
    if (G.mode === 'paused') return G.disc ? ui.disc : ui.paused;
    if (G.mode === 'dead') return ui.dead;
    if (G.mode === 'playing') return null;
    if (S.screen === 'home') return ui.home;
    if (S.screen === 'pair') return ui.pair;
    if (S.screen === 'settings') return ui.settings;
    if (S.screen === 'help') return ui.help;
    if (S.screen === 'ready') return ui.start;
    return null;
  }

  function menuItems(root) {
    if (!root) return [];
    const out = [];
    for (const el of root.querySelectorAll('button, input')) {
      if (el.disabled) continue;
      if (el.tagName === 'INPUT' && (el.type === 'hidden' || el.type === 'text')) continue;
      if (el.closest('.hidden')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      out.push(el);
    }
    return out;
  }

  function setMenuFocus(el, root) {
    if (menuNav.el && menuNav.el !== el) {
      menuNav.el.classList.remove('nav-focus');
      const prevRow = menuNav.el.closest('.set-row');
      if (prevRow) prevRow.classList.remove('nav-focus');
    }
    menuNav.el = el;
    menuNav.root = root || null;
    if (el) {
      el.classList.add('nav-focus');
      const row = el.closest('.set-row');
      if (row) row.classList.add('nav-focus');
      Audio2.resume();
      Audio2.tone(540, 0.035, 0.045, 'sine', 1.18);
    }
  }

  function moveMenuFocus(root, dir) {
    const items = menuItems(root);
    if (!items.length) return;
    const cur = menuNav.el && items.includes(menuNav.el) ? menuNav.el : null;
    if (!cur) {
      setMenuFocus(items[0], root);
      return;
    }
    // left/right adjusts sliders and toggles instead of leaving the row
    if (cur.tagName === 'INPUT' && cur.type === 'range' && (dir === 'left' || dir === 'right')) {
      const step = Number(cur.step) || 5;
      const min = Number(cur.min) || 0;
      const max = Number(cur.max) || 100;
      cur.value = clamp(Number(cur.value) + (dir === 'right' ? step : -step), min, max);
      cur.dispatchEvent(new Event('input', { bubbles: true }));
      Audio2.tone(dir === 'right' ? 600 : 460, 0.03, 0.045, 'sine', 1);
      return;
    }
    if (cur.tagName === 'INPUT' && cur.type === 'checkbox' && (dir === 'left' || dir === 'right')) {
      cur.click();
      return;
    }
    const cr = cur.getBoundingClientRect();
    const cx = cr.left + cr.width / 2;
    const cy = cr.top + cr.height / 2;
    let best = null;
    let bestScore = Infinity;
    for (const el of items) {
      if (el === cur) continue;
      const r = el.getBoundingClientRect();
      const ox = r.left + r.width / 2 - cx;
      const oy = r.top + r.height / 2 - cy;
      let primary;
      let secondary;
      if (dir === 'right') { if (ox <= 6) continue; primary = ox; secondary = Math.abs(oy); }
      else if (dir === 'left') { if (ox >= -6) continue; primary = -ox; secondary = Math.abs(oy); }
      else if (dir === 'down') { if (oy <= 6) continue; primary = oy; secondary = Math.abs(ox); }
      else { if (oy >= -6) continue; primary = -oy; secondary = Math.abs(ox); }
      let score = primary + secondary * 2.1;
      // home screen: step down into the extra row left-to-right (OPEN MAP, then HOW TO PLAY)
      if (root === ui.home && (dir === 'down' || dir === 'up')) score = primary * 14 + (r.left - cr.left);
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (!best) {
      // wrap around to the far side in the pressed direction
      let bestVal = -Infinity;
      for (const el of items) {
        if (el === cur) continue;
        const r = el.getBoundingClientRect();
        const ox = r.left + r.width / 2 - cx;
        const oy = r.top + r.height / 2 - cy;
        const val = dir === 'right' ? -ox : dir === 'left' ? ox : dir === 'down' ? -oy : oy;
        if (val > bestVal) { bestVal = val; best = el; }
      }
    }
    if (best) setMenuFocus(best, root);
  }

  function activateMenuItem(el) {
    if (!el) return;
    if (el.tagName === 'INPUT') {
      if (el.type === 'checkbox') el.click();
      // sliders are adjusted with left/right; confirming does nothing
      return;
    }
    el.click();
  }

  function activateMenuDefault(root) {
    if (root === ui.home) ui.btnSingle.click();
    else if (root === ui.pair) {
      if (!ui.pairContinue.disabled) ui.pairContinue.click();
      else ui.pairKeyboard.click();
    } else if (root === ui.settings) ui.setBack.click();
    else if (root === ui.help) ui.helpBack.click();
    else if (root === ui.start) ui.startBtn.click();
    else if (root === ui.paused) togglePause();
    else if (root === ui.dead) {
      if (!ui.dead.classList.contains('hidden')) ui.restartBtn.click();
    }
    // disconnected pause: only an explicit QUIT selection acts
  }

  function menuBack(root) {
    if (root === ui.settings) ui.setBack.click();
    else if (root === ui.help) ui.helpBack.click();
    else if (root === ui.pair) ui.pairBack.click();
    else if (root === ui.paused) togglePause();
    else if (root === ui.start) { if (!S.keyboard) showScreen('pair'); }
    // home / dead / disc: back does nothing
  }

  function updateMenus(dt, input, root) {
    // keep the highlight valid when options appear/disappear or the screen changes
    if (menuNav.root !== root) clearMenuFocus();
    if (menuNav.el && !menuItems(root).includes(menuNav.el)) {
      menuNav.el.classList.remove('nav-focus');
      const row = menuNav.el.closest('.set-row');
      if (row) row.classList.remove('nav-focus');
      menuNav.el = null;
    }
    menuNav.root = root;

    // direction (left stick / D-pad / arrow keys / WASD) with hold-repeat
    let dx = input.mx;
    let dy = input.my;
    if (Math.abs(dx) < 0.5) dx = 0;
    if (Math.abs(dy) < 0.5) dy = 0;
    if (dx && dy) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    let dir = '';
    if (dx > 0) dir = 'right';
    else if (dx < 0) dir = 'left';
    else if (dy > 0) dir = 'down';
    else if (dy < 0) dir = 'up';

    const now = performance.now();
    if (dir !== menuNav.dir) {
      menuNav.dir = dir;
      if (dir) {
        moveMenuFocus(root, dir);
        menuNav.nextAt = now + 380;
      }
    } else if (dir && now >= menuNav.nextAt) {
      moveMenuFocus(root, dir);
      menuNav.nextAt = now + 130;
    }

    // Confirm / back are edge-triggered: holding ✕ or Options across a screen
    // change must not activate the default option of the screen that appears next
    const sNow = !!input.start;
    const pNow = !!input.pause;
    input.start = false;
    input.pause = false;
    let acted = false;
    if (sNow && !menuNav.startHeld) {
      const el = menuNav.el && menuItems(root).includes(menuNav.el) ? menuNav.el : null;
      if (el) activateMenuItem(el);
      else activateMenuDefault(root);
      acted = true;
    }
    menuNav.startHeld = sNow;
    if (pNow && !menuNav.pauseHeld) {
      menuBack(root);
      acted = true;
    }
    menuNav.pauseHeld = pNow;
    return acted;
  }

  // ------------------------------------------------------------------ update
  // threat-driven intensity for the adaptive score: 0 in menus / pause / transitions
  function computeMood() {
    const p = G.player;
    if (!p || G.mode !== 'playing' || S.screen !== 'play' || S.busy || S.mapOpen) return 0;
    let alerted = 0;
    for (const z of G.zombies) if (z.alertT > 0) alerted++;
    let m = 0.34 + Math.min(0.32, alerted * 0.045) + (G.waveActive ? 0.12 : 0);
    if (p.hp <= 25) m += 0.12;
    if (G.scene.kind === 'interior') m *= 0.78;
    return clamp(m, 0, 0.86);
  }

  function update(dt) {
    const input = readInput();
    Audio2.setMood(computeMood());

    // touchpad/map while a chest is open: put the chest away and open the map in one tap
    if (input.map && S.invOpen) closeInventory();
    // map overlay works from home, pause and play; it captures all input while open
    if (input.map && !S.busy && (S.screen === 'home' || S.screen === 'ready' || S.screen === 'play') && G.mode !== 'dead') {
      toggleMap();
    }
    if (S.mapOpen) {
      updateMap(dt, input);
      // keep confirm/back latches in sync so a held button that closed the map does not
      // immediately trigger the menu underneath (e.g. Options closing the map from pause
      // and resuming in the same press)
      menuNav.startHeld = !!input.start;
      menuNav.pauseHeld = !!input.pause;
      return;
    }

    if (S.invOpen) {
      updateInventory(dt, input);
      menuNav.startHeld = !!input.start;
      menuNav.pauseHeld = !!input.pause;
      return;
    }

    if (S.busy) {
      updateParticles(dt);
      updateCamera(dt);
      return;
    }

    // menus (home / pair / settings / ready / paused / dead / reconnect): arrows move a
    // highlight, ✕ / Enter activates it, Options / Esc goes back
    const menuRoot = menuOverlayRoot();
    if (menuRoot) updateMenus(dt, input, menuRoot);
    else {
      menuNav.startHeld = !!input.start;
      menuNav.pauseHeld = !!input.pause;
    }

    if (G.mode !== 'playing') hidePrompt();

    // paused: the world is frozen; updateMenus already handled resume/selection above
    if (G.mode === 'paused') return;

    G.time += dt;
    G.shake = Math.max(0, G.shake - dt * 26);
    G.hurt = Math.max(0, G.hurt - dt * 2.2);
    if (G.comboT > 0) {
      G.comboT -= dt;
      if (G.comboT <= 0) {
        G.comboT = 0;
        G.combo = 0;
      }
    }

    if (G.mode !== 'playing') {
      // menus and ready/dead screens are fully driven by updateMenus above
      updateParticles(dt);
      updateCamera(dt);
      return;
    }

    if (input.pause) {
      togglePause();
      return;
    }

    if (G.hitStop > 0) {
      // brief impact freeze: the world holds its breath while particles / shake keep moving
      G.hitStop = Math.max(0, G.hitStop - dt);
      updateParticles(dt);
      updateCamera(dt);
      updateHud();
      return;
    }

    const p = G.player;

    // low-health heartbeat + warning pulse
    if (p.hp > 0 && p.hp <= 25) {
      G.beatT -= dt;
      if (G.beatT <= 0) {
        G.beatT = 0.92;
        Audio2.heartbeat();
      }
    } else {
      G.beatT = 0;
    }

    if (input.crouch) {
      p.crouch = !p.crouch;
      Audio2.tone(p.crouch ? 240 : 320, 0.07, 0.09, 'sine', p.crouch ? 0.75 : 1.25);
      floatText(p.x, p.y - 32, p.crouch ? 'CROUCH' : 'STAND', '#9fe9ff', 11);
    }

    if (input.weapon > 0 || input.tri) cycleWeapon(1);
    else if (input.weapon < 0) cycleWeapon(-1);

    // ---- movement (crouching is slower and much quieter)
    let mx = input.mx;
    let my = input.my;
    const mlen = Math.hypot(mx, my);
    if (mlen > 1) {
      mx /= mlen;
      my /= mlen;
    }

    if (input.dash && p.dashCd <= 0) {
      p.dashCd = PLAYER.dashCd;
      p.dashT = PLAYER.dashTime;
      const dx = mlen > 0.2 ? mx : Math.cos(p.angle);
      const dy = mlen > 0.2 ? my : Math.sin(p.angle);
      p.dashX = dx;
      p.dashY = dy;
      p.invuln = Math.max(p.invuln, 0.2);
      particles(p.x, p.y, 10, { color: '#9adf8a', speed: 190, life: 0.35, size: 3, glow: true });
      Audio2.tone(300, 0.14, 0.12, 'sine', 0.5);
    }

    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);

    let tvx;
    let tvy;
    if (p.dashT > 0) {
      p.dashT -= dt;
      tvx = p.dashX * PLAYER.dashSpeed;
      tvy = p.dashY * PLAYER.dashSpeed;
      particles(p.x, p.y, 1, { color: 'rgba(150,255,140,0.5)', speed: 40, life: 0.3, size: 4, glow: true });
    } else {
      const moveSpeed = PLAYER.speed * (p.crouch ? 0.52 : 1);
      tvx = mx * moveSpeed;
      tvy = my * moveSpeed;
    }

    const accel = 1 - Math.exp(-(p.dashT > 0 ? 30 : 16) * dt);
    p.vx = lerp(p.vx, tvx, accel);
    p.vy = lerp(p.vy, tvy, accel);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.walk += Math.hypot(p.vx, p.vy) * dt * 0.06;

    // scene bounds + circular props + wall / furniture / building rects
    p.x = clamp(p.x, p.radius, G.bounds.w - p.radius);
    p.y = clamp(p.y, p.radius, G.bounds.h - p.radius);
    for (const o of G.obstacles) {
      const dx = p.x - o.x;
      const dy = p.y - o.y;
      const d = Math.hypot(dx, dy);
      const min = o.r + p.radius;
      if (d < min && d > 0.001) {
        p.x = o.x + (dx / d) * min;
        p.y = o.y + (dy / d) * min;
        p.vx *= 0.6;
        p.vy *= 0.6;
      }
    }
    collideWalls(p);

    // ---- aim
    if (input.aimFrom === 'stick') {
      const a = Math.atan2(input.ay, input.ax);
      p.angle += angDiff(a, p.angle) * Math.min(1, dt * 26);
    } else if (input.aimFrom === 'mouse') {
      const wx = G.cam.x + (mouse.x - W / 2) / G.zoom;
      const wy = G.cam.y + (mouse.y - H / 2) / G.zoom;
      const a = Math.atan2(wy - p.y, wx - p.x);
      p.angle = a;
    } else if (mlen > 0.25) {
      const a = Math.atan2(my, mx);
      p.angle += angDiff(a, p.angle) * Math.min(1, dt * 12);
    }

    // ---- weapons
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.kick = lerp(p.kick, 0, 1 - Math.exp(-10 * dt));

    if (input.reload) startReload();
    if (p.reloading) {
      p.reloadT -= dt;
      if (p.reloadT <= 0) finishReload();
    }
    if (input.fire) shoot();

    // ---- stealth: standing footsteps are loud inside buildings; crouch-walking is silent
    const spd = Math.hypot(p.vx, p.vy);
    if (G.scene.kind === 'interior') {
      if (!p.crouch && spd > 46) makeNoise(p.x, p.y, 280, 'step');
    } else {
      // outside, a normal walking gait is only heard up close
      G.stepNoiseT -= dt;
      if (!p.crouch && spd > 90 && G.stepNoiseT <= 0) {
        G.stepNoiseT = 0.36;
        makeNoise(p.x, p.y, 150, 'step');
      }
    }

    // ---- interaction focus + hold (F / R3)
    // holding the key through a fade must not chain actions (e.g. enter then instantly exit)
    if (S.interactLatch && !input.interact) S.interactLatch = false;
    computeFocus();
    if (G.focus) {
      if (input.interact && !S.interactLatch) {
        if (G.focusKey !== G.focus.key) {
          G.focusKey = G.focus.key;
          G.focusHold = 0;
        }
        G.focusHold += dt;
        if (G.focusHold >= G.focus.hold) {
          G.focusHold = 0;
          G.focusKey = null;
          S.interactLatch = true;
          executeFocus();
          if (S.invOpen) {
            // searching opens the dual-inventory overlay: freeze the world this frame
            updateHud();
            return;
          }
        }
      } else {
        G.focusHold = 0;
        G.focusKey = G.focus.key;
      }
    } else {
      G.focusHold = 0;
      G.focusKey = null;
    }

    // ---- exploration: fog of war, building discovery, waypoint arrival (outside only)
    if (G.scene.kind === 'outside') {
      revealAt(p.x, p.y, 380);
      for (const b of G.buildings) {
        if (b.discovered) continue;
        const bd = Math.hypot(p.x - (b.x + b.w / 2), p.y - (b.y + b.h / 2));
        if (bd < Math.max(b.w, b.h) / 2 + 330) revealBuilding(b);
      }
      const wp = G.map.waypoint;
      if (wp && Math.hypot(p.x - wp.x, p.y - wp.y) < 110) {
        G.map.waypoint = null;
        showBanner('WAYPOINT REACHED');
        G.score += 25;
        Audio2.pickup();
      }
    }

    // ---- zombies
    updateZombies(dt);
    updateBullets(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateCamera(dt);
    if (G.scene.kind === 'outside') updateWaves(dt); // waves wait while you are inside a building
    updateHud(dt);

    // ---- controller mirror
    const now = performance.now();
    if (now - lastStateSend > 100) {
      lastStateSend = now;
      netSend({
        t: 'state',
        hp: Math.ceil(p.hp),
        ammo: p.reloading ? '··' : p.mag[p.weapon],
        wave: G.wave,
        score: G.score,
        kills: G.kills,
        combo: comboMult(),
        st: G.mode,
      });
    }
  }

  // steer a zombie toward (tx, ty): straight when visible, otherwise along an A* route
  function zombieSteer(z, tx, ty, speed, dt) {
    const nav = G.nav;
    let dx = tx - z.x;
    let dy = ty - z.y;
    const d = Math.hypot(dx, dy) || 1;
    if (hasLOS(z.x, z.y, tx, ty, 8)) {
      z.path = null;
      z.angle = Math.atan2(dy, dx);
      return { vx: (dx / d) * speed, vy: (dy / d) * speed, arrived: d < 14 };
    }
    z.repathT -= dt;
    const goalMoved = !z.path || Math.hypot((z.goalX || 0) - tx, (z.goalY || 0) - ty) > 110;
    if (!nav || !z.path || z.repathT <= 0 || goalMoved) {
      z.path = findPath(nav, z.x, z.y, tx, ty);
      z.pathIdx = 0;
      z.goalX = tx;
      z.goalY = ty;
      z.repathT = rand(0.55, 0.95);
    }
    if (!z.path || !z.path.length) {
      // surrounded or no grid: shove straight and let collision slide us along the wall
      z.angle = Math.atan2(dy, dx);
      return { vx: (dx / d) * speed, vy: (dy / d) * speed, arrived: d < 14 };
    }
    let wp = z.path[z.pathIdx];
    let guard = 0;
    while (wp && Math.hypot(wp.x - z.x, wp.y - z.y) < 24 && z.pathIdx < z.path.length - 1 && guard++ < 4) {
      z.pathIdx++;
      wp = z.path[z.pathIdx];
    }
    if (!wp) {
      z.angle = Math.atan2(dy, dx);
      return { vx: (dx / d) * speed, vy: (dy / d) * speed, arrived: d < 14 };
    }
    dx = wp.x - z.x;
    dy = wp.y - z.y;
    const wd = Math.hypot(dx, dy) || 1;
    z.angle = Math.atan2(dy, dx);
    const lastWp = z.pathIdx >= z.path.length - 1;
    return { vx: (dx / wd) * speed, vy: (dy / wd) * speed, arrived: lastWp && Math.hypot(tx - z.x, ty - z.y) < 26 };
  }

  function pickRoamGoal(z) {
    for (let tries = 0; tries < 8; tries++) {
      const a = rand(0, TAU);
      const dist = rand(170, 640);
      const x = clamp(z.x + Math.cos(a) * dist, 90, WORLD_W - 90);
      const y = clamp(z.y + Math.sin(a) * dist, 90, WORLD_H - 90);
      if (pointBlocked(x, y, z.radius + 26, G.walls, G.obstacles)) continue;
      const path = findPath(G.nav, z.x, z.y, x, y);
      if (!path || !path.length) continue;
      z.roamGoal = { x, y };
      z.path = path;
      z.pathIdx = 0;
      z.goalX = x;
      z.goalY = y;
      z.repathT = 0;
      return true;
    }
    return false;
  }

  function updateZombies(dt) {
    const p = G.player;
    const zs = G.zombies;

    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      z.flash = Math.max(0, z.flash - dt * 6);
      z.wob += dt * (2.2 + (i % 7) * 0.14);

      const dx = p.x - z.x;
      const dy = p.y - z.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = dx / d;
      const ny = dy / d;
      const tdef = ZTYPES[z.type] || ZTYPES.walker;

      if (z.stealth) {
        // indoor zombies only notice you through noise or if you step into their sight cone
        const toPlayer = Math.atan2(dy, dx);
        const inFront = Math.abs(angDiff(toPlayer, z.angle)) < 1.05;
        const behind = Math.abs(angDiff(toPlayer, z.angle)) >= 1.95;
        const touch = z.radius + p.radius;
        // sneaking up from directly behind is allowed (silent takedown); only bumping
        // into the zombie or approaching from the front/side raises the alarm
        if ((d < 250 && inFront) || (!behind && d < touch + 26) || d < touch + 6) {
          z.alertT = Math.max(z.alertT, 6);
        }
      } else {
        // outdoor roamers stay calm unless they spot or hear you
        const touch = z.radius + p.radius;
        const view = (tdef.view || 300) * (p.crouch ? 0.62 : 1);
        let saw = d < touch + 16;
        if (!saw && d < view) {
          const toPlayer = Math.atan2(dy, dx);
          const diff = Math.abs(angDiff(toPlayer, z.angle));
          if (diff < (tdef.cone || 1.05) || d < 64) saw = hasLOS(z.x, z.y, p.x, p.y, 8);
        }
        if (saw) {
          z.alertT = Math.max(z.alertT, 5.5);
          z.lastX = p.x;
          z.lastY = p.y;
        }
        if (z.alertT > 0) {
          // keep tracking while you stay in sight; otherwise lose interest and calm down
          const seeNow = d < view * 1.3 && hasLOS(z.x, z.y, p.x, p.y, 8);
          if (seeNow) {
            z.alertT = Math.max(z.alertT, 2.4);
            z.lastX = p.x;
            z.lastY = p.y;
          } else {
            z.alertT -= dt;
            if (z.alertT <= 0) {
              z.alertT = 0;
              z.roamGoal = null;
              z.path = null;
              z.roamT = rand(0.8, 2.4);
              z.stuckT = 0;
            }
          }
        }
      }

      const alerted = z.alertT > 0;
      let vx = 0;
      let vy = 0;

      if (!alerted) {
        if (z.stealth) {
          // quiet patrol around the spawn point; angle = walking direction
          z.wanderT -= dt;
          if (z.wanderT <= 0) {
            z.wanderT = rand(2.2, 5);
            z.wanderA = rand(0, TAU);
            z.wanderR = rand(40, 120);
          }
          const tx = z.home.x + Math.cos(z.wanderA) * z.wanderR;
          const ty = z.home.y + Math.sin(z.wanderA) * z.wanderR;
          const wdx = tx - z.x;
          const wdy = ty - z.y;
          const wd = Math.hypot(wdx, wdy);
          if (wd >= 14) {
            const ws = z.speed * 0.32;
            vx = (wdx / wd) * ws;
            vy = (wdy / wd) * ws;
            z.angle = Math.atan2(wdy, wdx);
          }
        } else {
          // outdoor idle / aimless stroll at random intervals
          if (z.roamT > 0) {
            z.roamT -= dt;
            z.angle += Math.sin(G.time * 0.6 + z.wob * 0.5) * 0.35 * dt; // looking around
          } else if (z.roamGoal) {
            const mv = zombieSteer(z, z.roamGoal.x, z.roamGoal.y, z.speed * 0.34, dt);
            vx = mv.vx;
            vy = mv.vy;
            if (mv.arrived) {
              z.roamGoal = null;
              z.path = null;
              z.roamT = rand(1.6, 5.4);
            }
          } else {
            z.repathT -= dt;
            if (z.repathT <= 0) {
              z.repathT = 0.7;
              if (!pickRoamGoal(z)) z.roamT = rand(0.5, 1.2);
            }
          }
        }
      } else {
        if (z.stealth && z.alertT > 0) {
          z.alertT -= dt;
          if (z.alertT <= 0) z.alertT = 0;
        }
        // chase the player while visible; outside, walk to the last known spot via A*
        const tx = z.stealth ? p.x : z.lastX;
        const ty = z.stealth ? p.y : z.lastY;
        const mv = zombieSteer(z, tx, ty, z.speed, dt);
        vx = mv.vx;
        vy = mv.vy;
        if (!z.stealth && !z.path && mv.arrived && z.alertT > 0 && !hasLOS(z.x, z.y, p.x, p.y, 8)) {
          z.alertT = Math.min(z.alertT, 1.1);
        }
        // perpendicular wobble gives a shambling gait
        const bl = Math.hypot(vx, vy);
        if (bl > 1) {
          const wob = Math.sin(z.wob) * (z.type === 'runner' ? 0.12 : 0.3);
          const ux = vx / bl;
          const uy = vy / bl;
          vx += -uy * wob * bl * 0.38;
          vy += ux * wob * bl * 0.38;
        }
      }

      // knockback decays
      vx += z.knockX;
      vy += z.knockY;
      z.knockX *= Math.exp(-9 * dt);
      z.knockY *= Math.exp(-9 * dt);

      const px0 = z.x;
      const py0 = z.y;
      z.x += vx * dt;
      z.y += vy * dt;

      z.x = clamp(z.x, z.radius, G.bounds.w - z.radius);
      z.y = clamp(z.y, z.radius, G.bounds.h - z.radius);

      for (const o of G.obstacles) {
        const ox = z.x - o.x;
        const oy = z.y - o.y;
        const od = Math.hypot(ox, oy);
        const min = o.r + z.radius;
        if (od < min && od > 0.001) {
          z.x = o.x + (ox / od) * min;
          z.y = o.y + (oy / od) * min;
        }
      }
      collideWalls(z);

      // wedged against something: drop the route, recompute and shuffle sideways
      const wanted = Math.hypot(vx, vy) * dt;
      const moved = Math.hypot(z.x - px0, z.y - py0);
      if (wanted > 0.4 && moved < wanted * 0.28) {
        z.stuckT += dt;
        if (z.stuckT > 0.28) {
          z.stuckT = 0;
          z.path = null;
          z.repathT = 0;
          const side = Math.sin(z.wob * 3.1 + i) >= 0 ? 1 : -1;
          const sp = Math.hypot(vx, vy) || 1;
          z.knockX += (-vy / sp) * side * 130;
          z.knockY += (vx / sp) * side * 130;
          if (!z.stealth && !alerted && z.roamGoal) {
            z.roamGoal = null;
            z.roamT = rand(0.2, 0.6);
          }
        }
      } else {
        z.stuckT = 0;
      }

      // attack (only while hunting; calm roamers never lash out)
      z.atkCd -= dt;
      if (alerted && d < z.radius + p.radius + 3 && z.atkCd <= 0) {
        z.atkCd = ZTYPES[z.type].atk;
        damagePlayer(z.dmg, z.x, z.y);
        z.knockX = -nx * 60;
        z.knockY = -ny * 60;
      }
    }

    // separation
    for (let i = 0; i < zs.length; i++) {
      const a = zs[i];
      for (let j = i + 1; j < zs.length; j++) {
        const b = zs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2);
          const push = (min - d) * 0.5;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          b.x += ux * push;
          b.y += uy * push;
        }
      }
    }
  }

  function updateBullets(dt) {
    const p = G.player;
    for (let i = G.bullets.length - 1; i >= 0; i--) {
      const b = G.bullets[i];
      b.life -= dt;

      let dead = false;
      // adaptive substeps: fast rounds must not tunnel through small zombies at low frame rates
      const steps = clamp(Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 8), 2, 16);
      for (let s = 0; s < steps && !dead; s++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;

        if (b.x < 0 || b.y < 0 || b.x > G.bounds.w || b.y > G.bounds.h) {
          dead = true;
          break;
        }

        for (const o of G.obstacles) {
          if (Math.hypot(b.x - o.x, b.y - o.y) < o.r + b.size) {
            particles(b.x, b.y, 4, { color: '#c9b78a', speed: 130, life: 0.25, size: 2 });
            dead = true;
            break;
          }
        }
        if (dead) break;

        // building blocks / interior walls and furniture stop bullets
        for (const w of G.walls) {
          if (b.x > w.x && b.x < w.x + w.w && b.y > w.y && b.y < w.y + w.h) {
            particles(b.x, b.y, 4, { color: '#c9b78a', speed: 130, life: 0.25, size: 2 });
            dead = true;
            break;
          }
        }
        if (dead) break;

        for (let zi = 0; zi < G.zombies.length; zi++) {
          const z = G.zombies[zi];
          if (Math.hypot(b.x - z.x, b.y - z.y) < z.radius + b.size) {
            z.hp -= b.dmg;
            z.flash = 1;
            // being hit always wakes a zombie, stealth or outside roamer
            z.alertT = Math.max(z.alertT || 0, 8);
            if (!z.stealth) {
              z.lastX = G.player.x;
              z.lastY = G.player.y;
              z.roamGoal = null;
              z.path = null;
            }
            const kb = 120 / (z.radius / 12);
            const bl = Math.hypot(b.vx, b.vy) || 1;
            z.knockX += (b.vx / bl) * kb;
            z.knockY += (b.vy / bl) * kb;
            particles(b.x, b.y, 6, { color: '#a51616', speed: 220, dir: Math.atan2(b.vy, b.vx), spread: 1.6, life: 0.35, size: 3 });
            Audio2.hit();
            if (z.hp <= 0) {
              killZombie(z);
              G.zombies.splice(zi, 1);
            }
            dead = true;
            break;
          }
        }
      }

      if (dead || b.life <= 0) G.bullets.splice(i, 1);
    }
  }

  function updatePickups(dt) {
    const p = G.player;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      pk.t += dt * 3;
      pk.life -= dt;
      const d = Math.hypot(p.x - pk.x, p.y - pk.y);
      if (pk.type === 'item') {
        // dropped inventory items stay put until you step well away; then they behave
        // like normal pickups and come back into the backpack when you return
        if (pk.noCollect && d > 120) pk.noCollect = false;
        if (!pk.noCollect) {
          if (d < 90) {
            const s = (1 - d / 90) * 420 * dt;
            pk.x += ((p.x - pk.x) / (d || 1)) * s;
            pk.y += ((p.y - pk.y) / (d || 1)) * s;
          }
          if (d < 28 && pk.item) {
            const res = addStackToInv(p.inv, pk.item);
            if (res.moved > 0) {
              const label = itemName(pk.item);
              if (res.left <= 0) G.pickups.splice(i, 1);
              else pk.item.qty = res.left;
              floatText(p.x, p.y - 28, `+${label}${res.moved > 1 ? ' ×' + res.moved : ''}`, itemColor(pk.item), 12);
              Audio2.pickup();
              fx('pickup', 0.4);
              continue;
            } else if (!pk.hintT || G.time - pk.hintT > 1.6) {
              pk.hintT = G.time;
              floatText(p.x, p.y - 28, 'BACKPACK FULL', '#ffc24a', 11);
            }
          }
        }
        if (pk.life <= 0) G.pickups.splice(i, 1);
        continue;
      }
      if (d < 90) {
        const s = (1 - d / 90) * 420 * dt;
        pk.x += ((p.x - pk.x) / (d || 1)) * s;
        pk.y += ((p.y - pk.y) / (d || 1)) * s;
      }
      if (d < 26) {
        collect(pk);
        G.pickups.splice(i, 1);
      } else if (pk.life <= 0) {
        G.pickups.splice(i, 1);
      }
    }
  }

  function updateParticles(dt) {
    for (let i = G.particles.length - 1; i >= 0; i--) {
      const pt = G.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        G.particles.splice(i, 1);
        continue;
      }
      const dragF = Math.exp(-pt.drag * dt);
      pt.vx *= dragF;
      pt.vy *= dragF;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.shell) {
        pt.rot += pt.vr * dt;
        pt.vr *= dragF;
      }
    }
    for (let i = G.texts.length - 1; i >= 0; i--) {
      const t = G.texts[i];
      t.life -= dt;
      t.y += t.vy * dt;
      t.vy *= Math.exp(-2 * dt);
      if (t.life <= 0) G.texts.splice(i, 1);
    }
  }

  function updateCamera(dt) {
    const p = G.player;
    if (!p) return;
    G.zoom = lerp(G.zoom, G.zoomTarget, 1 - Math.exp(-5 * dt));
    const bw = G.bounds.w;
    const bh = G.bounds.h;
    const halfW = W / (2 * G.zoom);
    const halfH = H / (2 * G.zoom);
    const lookX = Math.cos(p.angle) * 70;
    const lookY = Math.sin(p.angle) * 70;
    const tx = clamp(p.x + lookX, halfW, Math.max(halfW, bw - halfW));
    const ty = clamp(p.y + lookY, halfH, Math.max(halfH, bh - halfH));
    const k = 1 - Math.exp(-8 * dt);
    G.cam.x = lerp(G.cam.x, bw > halfW * 2 ? tx : bw / 2, k);
    G.cam.y = lerp(G.cam.y, bh > halfH * 2 ? ty : bh / 2, k);
  }

  function updateWaves(dt) {
    if (!G.waveActive) {
      if (G.intermission > 0) {
        G.intermission -= dt;
        if (G.intermission <= 0) nextWave();
      }
      return;
    }

    if (G.spawnQueue > 0 && G.zombies.length < MAX_ALIVE) {
      G.spawnTimer -= dt;
      if (G.spawnTimer <= 0) {
        const n = Math.min(G.spawnQueue, randInt(1, 3));
        for (let i = 0; i < n; i++) {
          const roll = Math.random();
          const runnerChance = clamp(0.1 + G.wave * 0.03, 0, 0.45);
          const bruteChance = G.wave >= 3 ? clamp((G.wave - 2) * 0.055, 0, 0.2) : 0;
          if (roll < bruteChance) spawnZombie('brute');
          else if (roll < bruteChance + runnerChance) spawnZombie('runner');
          else spawnZombie('walker');
          G.spawnQueue--;
        }
        G.spawnTimer = Math.max(0.22, 0.95 - G.wave * 0.055);
      }
    }

    if (G.spawnQueue === 0 && G.zombies.length === 0) {
      G.waveActive = false;
      G.intermission = 4.2;
      G.score += 50 * G.wave;
      showBanner('WAVE CLEARED');
      const p = G.player;
      p.hp = Math.min(p.maxHp, p.hp + 18);
      dropPickup(p.x + rand(-60, 60), p.y + rand(-60, 60), 'ammo');
      if (G.wave % 2 === 0) dropPickup(p.x + rand(-80, 80), p.y + rand(-80, 80), pick(['smg', 'shotgun', 'rifle']));
    }
  }

  // ------------------------------------------------------------------ hud
  const hudCache = { hp: -1, mag: -1, res: -1, wave: -1, score: -1, kills: -1, weapon: '', reload: null, combo: -1 };

  // ------------------------------------------------------------------ gun figure (HUD)
  const gunCanvas = ui.gunFig;
  const gunCtx = gunCanvas.getContext('2d');
  const GUN_W = 220;
  const GUN_H = 90;

  const gunRect = (g, x, y, w, h, r, style) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fillStyle = style;
    g.fill();
  };
  const gunPoly = (g, pts, style) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    g.fillStyle = style;
    g.fill();
  };
  const gunLine = (g, pts, style, width) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokeStyle = style;
    g.lineWidth = width || 1.3;
    g.lineCap = 'round';
    g.stroke();
  };

  // side profiles, gun pointing right, muzzle tip per weapon
  const GUN_SHAPES = {
    pistol: {
      tip: [170, 39],
      draw(g, body, dark) {
        gunRect(g, 44, 30, 106, 18, 3, body); // slide
        gunRect(g, 146, 34, 22, 10, 2, body); // barrel
        gunRect(g, 50, 24, 9, 7, 1, body); // rear sight
        gunRect(g, 150, 24, 7, 7, 1, body); // front sight
        gunRect(g, 58, 48, 56, 8, 2, body); // frame
        gunPoly(g, [[58, 52], [94, 52], [84, 76], [50, 76]], body); // grip
        gunLine(g, [[102, 55], [102, 67], [90, 70]], dark, 3); // trigger guard
        gunRect(g, 66, 35, 46, 2.6, 1, dark); // slide serration
        gunLine(g, [[56, 58], [86, 58]], dark, 1.2);
        gunLine(g, [[54, 64], [84, 64]], dark, 1.2);
        gunLine(g, [[52, 70], [82, 70]], dark, 1.2);
      },
    },
    smg: {
      tip: [182, 36],
      draw(g, body, dark) {
        gunRect(g, 34, 28, 98, 22, 4, body); // receiver
        gunRect(g, 128, 32, 48, 9, 2, body); // barrel
        gunRect(g, 172, 30, 8, 13, 2, body); // muzzle
        gunRect(g, 18, 32, 20, 10, 2, body); // stock
        gunRect(g, 50, 21, 62, 6, 1.5, body); // top rail
        gunRect(g, 118, 49, 11, 22, 3, body); // foregrip
        gunPoly(g, [[76, 50], [92, 50], [88, 76], [72, 76]], body); // magazine
        gunPoly(g, [[42, 50], [62, 50], [56, 76], [38, 76]], body); // grip
        gunLine(g, [[70, 55], [70, 72]], dark, 2);
        gunLine(g, [[108, 54], [110, 68], [98, 70]], dark, 3); // trigger guard
        gunRect(g, 138, 34, 4, 5, 1, dark);
        gunRect(g, 148, 34, 4, 5, 1, dark);
        gunRect(g, 158, 34, 4, 5, 1, dark);
      },
    },
    shotgun: {
      tip: [196, 33],
      draw(g, body, dark) {
        gunRect(g, 74, 31, 50, 18, 3, body); // receiver
        gunRect(g, 122, 30, 72, 9, 2, body); // barrel
        gunRect(g, 122, 41, 56, 7, 2, body); // magazine tube
        gunRect(g, 130, 39, 28, 13, 4, body); // pump
        gunPoly(g, [[76, 34], [44, 28], [24, 38], [26, 50], [48, 56], [76, 50]], body); // stock
        gunPoly(g, [[76, 50], [92, 50], [88, 74], [72, 74]], body); // grip
        gunLine(g, [[96, 55], [96, 67], [84, 69]], dark, 3); // trigger guard
        gunLine(g, [[50, 38], [70, 40]], dark, 1.2);
        gunLine(g, [[48, 46], [70, 46]], dark, 1.2);
        gunRect(g, 138, 42, 4, 7, 1, dark);
        gunRect(g, 148, 42, 4, 7, 1, dark);
        gunLine(g, [[126, 35], [190, 35]], dark, 1);
        gunRect(g, 190, 25, 3, 6, 1, body); // bead
      },
    },
    rifle: {
      tip: [204, 38],
      draw(g, body, dark) {
        gunRect(g, 76, 33, 44, 17, 3, body); // receiver
        gunRect(g, 118, 34, 80, 7, 2, body); // barrel
        gunRect(g, 194, 31, 10, 13, 2, body); // muzzle brake
        gunRect(g, 82, 20, 36, 11, 4, body); // scope
        gunRect(g, 88, 29, 4, 7, 1, body);
        gunRect(g, 108, 29, 4, 7, 1, body);
        gunRect(g, 80, 17, 4, 4, 1, body);
        gunRect(g, 116, 17, 4, 4, 1, body);
        gunPoly(g, [[78, 35], [42, 40], [24, 50], [28, 60], [54, 56], [78, 48]], body); // stock
        gunPoly(g, [[94, 49], [110, 49], [106, 72], [90, 72]], body); // magazine
        gunPoly(g, [[74, 49], [90, 49], [86, 74], [70, 74]], body); // grip
        gunLine(g, [[100, 54], [100, 66], [88, 68]], dark, 3); // trigger guard
        gunLine(g, [[126, 38], [186, 38]], dark, 1);
        gunLine(g, [[86, 23], [114, 23]], dark, 1.6);
        gunRect(g, 118, 36, 30, 3, 1, dark);
      },
    },
  };

  function drawGun() {
    const g = gunCtx;
    const p = G.player;
    if (!p) return;
    const w = currentWeapon();
    const shape = GUN_SHAPES[p.weapon] || GUN_SHAPES.pistol;

    g.setTransform(2, 0, 0, 2, 0, 0);
    g.clearRect(0, 0, GUN_W, GUN_H);

    // backing plate
    g.beginPath();
    g.roundRect(1, 1, GUN_W - 2, GUN_H - 2, 12);
    g.fillStyle = 'rgba(5, 10, 6, 0.58)';
    g.fill();
    g.strokeStyle = 'rgba(132, 255, 106, 0.16)';
    g.lineWidth = 1;
    g.stroke();

    const empty = p.mag[p.weapon] <= 0;
    const body = g.createLinearGradient(0, 14, 0, 82);
    if (empty) {
      body.addColorStop(0, '#ffd9cf');
      body.addColorStop(0.55, '#d89a8b');
      body.addColorStop(1, '#77413a');
    } else {
      body.addColorStop(0, '#f2ffe8');
      body.addColorStop(0.55, '#b7d8ad');
      body.addColorStop(1, '#62805a');
    }
    const dark = 'rgba(7, 14, 8, 0.85)';

    const recoil = clamp(p.kick, 0, 12);
    const reloadP = p.reloading && p.reloadDur > 0 ? clamp(1 - p.reloadT / p.reloadDur, 0, 1) : 0;
    const dip = p.reloading ? Math.sin(reloadP * Math.PI) * 13 : 0;
    const bob = G.mode === 'playing' ? Math.sin(G.time * 2.1) * 0.9 : 0;

    g.save();
    g.translate(96, 62); // pivot near the grip
    g.rotate(-recoil * 0.007 - (p.reloading ? Math.sin(reloadP * Math.PI) * 0.2 : 0));
    g.translate(-96, -62);
    g.translate(-recoil * 1.7, dip + bob);
    if (p.reloading) g.globalAlpha = 0.72;

    shape.draw(g, body, dark);

    if (p.muzzle > 0) {
      const [tx, ty] = shape.tip;
      const fl = 0.9 + Math.random() * 0.5;
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = 'rgba(255, 170, 70, 0.35)';
      g.beginPath();
      g.arc(tx + 6, ty, 13 * fl, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 236, 160, 0.9)';
      g.beginPath();
      g.moveTo(tx + 2, ty);
      g.lineTo(tx + 12 * fl, ty - 8 * fl);
      g.lineTo(tx + 21 * fl, ty);
      g.lineTo(tx + 12 * fl, ty + 8 * fl);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255, 255, 220, 0.95)';
      g.beginPath();
      g.arc(tx + 4, ty, 5 * fl, 0, Math.PI * 2);
      g.fill();
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();

    // ammo tick bar
    const magPct = w.mag > 0 ? clamp(p.mag[p.weapon] / w.mag, 0, 1) : 0;
    g.fillStyle = 'rgba(132, 255, 106, 0.12)';
    g.beginPath();
    g.roundRect(16, GUN_H - 12, GUN_W - 32, 4, 2);
    g.fill();
    g.fillStyle = empty ? 'rgba(255, 110, 80, 0.85)' : 'rgba(132, 255, 106, 0.75)';
    g.beginPath();
    g.roundRect(16, GUN_H - 12, Math.max(2, (GUN_W - 32) * magPct), 4, 2);
    g.fill();
  }

  function updateHud() {
    const p = G.player;
    const w = currentWeapon();

    const hpPct = clamp(p.hp / p.maxHp, 0, 1);
    if (hudCache.hp !== Math.ceil(p.hp)) {
      hudCache.hp = Math.ceil(p.hp);
      ui.hpText.textContent = hudCache.hp;
    }
    ui.hpFill.style.transform = `scaleX(${hpPct})`;
    ui.hpFill.style.background =
      hpPct > 0.5 ? 'linear-gradient(90deg, #35c94a, #9dff6a)' : hpPct > 0.25 ? 'linear-gradient(90deg, #c9861f, #ffc24a)' : 'linear-gradient(90deg, #a81a12, #ff4b3e)';

    if (hudCache.mag !== p.mag[p.weapon]) {
      hudCache.mag = p.mag[p.weapon];
      ui.ammoMag.textContent = hudCache.mag;
    }
    const res = p.res[p.weapon] === Infinity ? '∞' : p.res[p.weapon];
    if (hudCache.res !== res) {
      hudCache.res = res;
      ui.ammoRes.textContent = res;
    }
    if (hudCache.weapon !== p.weapon) {
      hudCache.weapon = p.weapon;
      ui.weaponText.textContent = w.name;
    }
    if (hudCache.wave !== G.wave) {
      hudCache.wave = G.wave;
      ui.waveText.textContent = `WAVE ${G.wave}`;
    }
    const alive = G.zombies.length + G.spawnQueue;
    ui.aliveText.textContent = `${alive} LEFT`;
    if (hudCache.score !== G.score) {
      hudCache.score = G.score;
      ui.scoreText.textContent = G.score;
    }
    if (hudCache.kills !== G.kills) {
      hudCache.kills = G.kills;
      ui.killsText.textContent = `${G.kills} KILLS`;
    }
    if (hudCache.reload !== p.reloading) {
      hudCache.reload = p.reloading;
      ui.reloadHint.classList.toggle('hidden', !p.reloading);
    }
    if (hudCache.crouch !== p.crouch) {
      hudCache.crouch = p.crouch;
      ui.stance.classList.toggle('hidden', !p.crouch);
    }

    const mult = comboMult();
    if (hudCache.combo !== mult) {
      hudCache.combo = mult;
      const show = mult >= 2;
      ui.combo.classList.toggle('hidden', !show);
      if (show) {
        ui.comboMult.textContent = `×${mult}`;
        ui.combo.classList.remove('bump');
        void ui.combo.offsetWidth;
        ui.combo.classList.add('bump');
      }
    }
    if (mult >= 2) ui.comboBar.style.transform = `scaleX(${clamp(G.comboT / COMBO_WINDOW, 0, 1)})`;

    updatePromptDom();
    drawGun();
  }

  function hidePrompt() {
    ui.interact.classList.add('hidden');
  }

  function updatePromptDom() {
    const f = G.focus;
    if (!f || G.mode !== 'playing' || S.busy || S.mapOpen) {
      hidePrompt();
      return;
    }
    ui.interact.classList.remove('hidden');
    ui.intKey.textContent = 'F';
    ui.intText.textContent = (f.kind === 'takedown' ? '' : 'HOLD · ') + f.label;
    ui.intFill.style.width = `${clamp(G.focusHold / f.hold, 0, 1) * 100}%`;
    ui.intFill.style.background = G.focusHold > 0.001 ? 'linear-gradient(90deg, #4fd84a, #d8ff9c)' : 'rgba(132,255,106,0.25)';
  }

  // ------------------------------------------------------------------ render
  function render() {
    // menu / pairing / settings screens never show the world behind them
    if (G.mode === 'ready') {
      ctx.fillStyle = '#060807';
      ctx.fillRect(0, 0, W, H);
      return;
    }

    const cam = G.cam;
    const sh = settings.shake ? G.shake : 0;
    const shakeX = sh > 0 ? rand(-sh, sh) * 0.5 : 0;
    const shakeY = sh > 0 ? rand(-sh, sh) * 0.5 : 0;

    ctx.fillStyle = '#10150e';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(G.zoom, G.zoom);
    ctx.translate(-cam.x + shakeX, -cam.y + shakeY);

    const halfW = W / (2 * G.zoom);
    const halfH = H / (2 * G.zoom);
    const view = {
      x0: cam.x - halfW - 120,
      y0: cam.y - halfH - 120,
      x1: cam.x + halfW + 120,
      y1: cam.y + halfH + 120,
    };

    if (G.scene.kind === 'interior') {
      drawInterior(view);
      drawDecals(view);
      drawPlayerGlow();
      drawContainers(view);
    } else {
      drawGround(view);
      drawDecor(view);
      drawBuildings(view);
      drawDecals(view);
      drawPlayerGlow();
      drawObstacles(view);
    }
    drawPickups(view);
    drawZombies(view);
    drawBullets();
    drawPlayer();
    drawParticles();
    drawTexts();
    drawWaypointWorld();

    ctx.restore();

    // world edge fade
    ctx.drawImage(vignetteCanvas, 0, 0, W, H);

    if (G.hurt > 0) {
      ctx.fillStyle = `rgba(150, 12, 12, ${G.hurt * 0.32})`;
      ctx.fillRect(0, 0, W, H);
    }

    // low-health warning: pulsing red edges (the heartbeat audio runs in update)
    const pp = G.player;
    if (pp && G.mode === 'playing' && pp.hp > 0 && pp.hp <= 25) {
      const k = 1 - pp.hp / 25;
      ctx.globalAlpha = (0.46 + 0.22 * Math.sin(G.time * 6)) * (0.62 + 0.38 * k);
      ctx.drawImage(redVignetteCanvas, 0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (G.hurt > 0 && G.mode === 'playing') drawHurtArc();

    drawWaypointEdge();
    drawReticle();
  }

  // red arc on the side the hit came from (helps you turn toward the threat)
  function drawHurtArc() {
    const a = G.hurt;
    const r = Math.min(W, H) * 0.36;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(G.hurtDir);
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(255, 74, 56, ${a * 0.16})`;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(0, 0, r, -0.42, 0.42);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 96, 70, ${a * 0.85})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, r, -0.34, 0.34);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 120, 92, ${a * 0.9})`;
    ctx.beginPath();
    ctx.moveTo(r + 22, 0);
    ctx.lineTo(r - 2, -10);
    ctx.lineTo(r - 2, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- outside buildings
  function drawBuildings(view) {
    for (const b of G.buildings) {
      if (b.x + b.w < view.x0 || b.x > view.x1 || b.y + b.h < view.y0 || b.y > view.y1) continue;
      // ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.fillRect(b.x + 14, b.y + 18, b.w, b.h);
      // base
      ctx.fillStyle = '#151b15';
      ctx.fillRect(b.x - 8, b.y - 8, b.w + 16, b.h + 16);
      // roof
      const g = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
      if (b.type === 'garage') {
        g.addColorStop(0, '#30363b');
        g.addColorStop(1, '#1b1f23');
      } else if (b.type === 'store') {
        g.addColorStop(0, '#36342d');
        g.addColorStop(1, '#1f1e1a');
      } else {
        g.addColorStop(0, '#2c362a');
        g.addColorStop(1, '#182018');
      }
      ctx.fillStyle = g;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = b.cleared ? 'rgba(150,200,140,0.6)' : 'rgba(130,170,122,0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3);
      // roof ridges
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2;
      for (let yy = b.y + 64; yy < b.y + b.h - 10; yy += 64) {
        ctx.beginPath();
        ctx.moveTo(b.x + 12, yy);
        ctx.lineTo(b.x + b.w - 12, yy);
        ctx.stroke();
      }
      // roof vent
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(b.x + b.w * 0.62, b.y + 26, 42, 30);

      // door on the perimeter
      const d = b.door;
      let dx;
      let dy;
      let dw;
      let dh;
      if (d.side === 'n' || d.side === 's') {
        dw = 56;
        dh = 16;
        dx = d.x - dw / 2;
        dy = d.side === 'n' ? b.y - 11 : b.y + b.h - 5;
      } else {
        dw = 16;
        dh = 56;
        dx = d.side === 'w' ? b.x - 11 : b.x + b.w - 5;
        dy = d.y - dh / 2;
      }
      const hot = G.focus && G.focus.kind === 'enter' && G.focus.b === b;
      const pulse = 0.7 + Math.sin(G.time * 5) * 0.22;
      ctx.fillStyle = hot ? `rgba(214,255,166,${pulse})` : 'rgba(255,196,90,0.92)';
      ctx.fillRect(dx, dy, dw, dh);
      ctx.strokeStyle = hot ? '#eaffc8' : 'rgba(255,220,150,0.55)';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 4, dy - 4, dw + 8, dh + 8);
      // doormat
      const mx = d.x + d.nx * 30;
      const my = d.y + d.ny * 30;
      ctx.fillStyle = hot ? 'rgba(214,255,166,0.25)' : 'rgba(255,196,90,0.1)';
      ctx.beginPath();
      ctx.arc(mx, my, 34, 0, TAU);
      ctx.fill();

      // name
      ctx.font = '700 15px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = b.discovered ? 'rgba(200,235,190,0.72)' : 'rgba(160,185,155,0.35)';
      ctx.fillText(b.cleared ? `${b.name} · CLEARED` : b.name, b.x + b.w / 2, b.y - 14);
    }
  }

  // ---------------------------------------------------------------- interiors
  function drawInterior(view) {
    const it = G.scene.b.interior;
    const garage = G.scene.b.type === 'garage';
    ctx.fillStyle = '#050706';
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);

    // floor
    ctx.fillStyle = garage ? '#23262a' : '#2c261d';
    ctx.fillRect(0, 0, it.w, it.h);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    if (garage) {
      for (let x = 120; x < it.w; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, it.h);
        ctx.stroke();
      }
      for (let y = 120; y < it.h; y += 120) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(it.w, y);
        ctx.stroke();
      }
    } else {
      for (let y = 34; y < it.h; y += 34) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(it.w, y);
        ctx.stroke();
      }
    }

    // rugs / room tint so rooms read apart
    if (!garage) {
      ctx.fillStyle = 'rgba(96, 52, 34, 0.22)';
      ctx.fillRect(it.w * 0.1, it.h * 0.5, it.w * 0.26, it.h * 0.32);
    }

    // walls + furniture blockers
    for (const w of it.walls) {
      if (w.container) continue;
      if (w.x > view.x1 || w.x + w.w < view.x0 || w.y > view.y1 || w.y + w.h < view.y0) continue;
      if (w.car) {
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.fillRect(w.x + 8, w.y + 10, w.w, w.h);
        ctx.fillStyle = '#36424c';
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 26);
        ctx.fill();
        ctx.fillStyle = '#1b232a';
        ctx.beginPath();
        ctx.roundRect(w.x + 18, w.y + 30, w.w - 36, w.h * 0.32, 12);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(w.x + 18, w.y + w.h * 0.62, w.w - 36, w.h * 0.24, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(170,200,220,0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(w.x, w.y, w.w, w.h, 26);
        ctx.stroke();
      } else if (w.bed) {
        ctx.fillStyle = '#3a3f52';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = '#545a72';
        ctx.fillRect(w.x + 10, w.y + 12, w.w - 20, 46);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
      } else if (w.table) {
        ctx.fillStyle = '#4a3826';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(220,180,120,0.28)';
        ctx.lineWidth = 3;
        ctx.strokeRect(w.x + 6, w.y + 6, w.w - 12, w.h - 12);
      } else {
        ctx.fillStyle = '#3b382f';
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = 'rgba(160,150,120,0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
      }
    }

    // exit door marker
    const ex = it.exit;
    const hotExit = G.focus && G.focus.kind === 'exit';
    const pulse = 0.6 + Math.sin(G.time * 5) * 0.25;
    ctx.fillStyle = hotExit ? `rgba(200,245,255,${pulse})` : 'rgba(120,220,255,0.85)';
    ctx.fillRect(ex.x - 34, it.h - 18, 68, 12);
    ctx.fillStyle = hotExit ? 'rgba(160,230,255,0.28)' : 'rgba(120,220,255,0.14)';
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, 38 + Math.sin(G.time * 4) * 4, 0, TAU);
    ctx.fill();
  }

  function drawContainers(view) {
    for (const c of G.containers) {
      if (c.x + c.w < view.x0 || c.x > view.x1 || c.y + c.h < view.y0 || c.y > view.y1) continue;
      const hot = G.focus && G.focus.kind === 'loot' && G.focus.c === c;
      const spent = c.searched && !containerHasItems(c);
      ctx.fillStyle = spent
        ? '#1d1a16'
        : c.type === 'fridge'
          ? '#4b5458'
          : c.type === 'shelf'
            ? '#4a3a26'
            : c.type === 'workbench'
              ? '#3d3a36'
              : '#5a4229';
      ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.strokeStyle = hot
        ? 'rgba(214,255,166,0.95)'
        : spent
          ? 'rgba(120,110,90,0.25)'
          : c.searched
            ? 'rgba(255,179,71,0.42)'
            : 'rgba(220,190,130,0.5)';
      ctx.lineWidth = hot ? 3 : 2;
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2);
      // drawer / door seam
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (c.w > c.h) {
        ctx.moveTo(c.x + 8, c.y + c.h * 0.5);
        ctx.lineTo(c.x + c.w - 8, c.y + c.h * 0.5);
      } else {
        ctx.moveTo(c.x + c.w * 0.5, c.y + 8);
        ctx.lineTo(c.x + c.w * 0.5, c.y + c.h - 8);
      }
      ctx.stroke();
      if (spent) {
        ctx.strokeStyle = 'rgba(200,190,160,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x + 8, c.y + 8);
        ctx.lineTo(c.x + c.w - 8, c.y + c.h - 8);
        ctx.moveTo(c.x + c.w - 8, c.y + 8);
        ctx.lineTo(c.x + 8, c.y + c.h - 8);
        ctx.stroke();
      }
      if (hot) {
        ctx.font = '700 13px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = '#eaffc8';
        ctx.fillText(c.label, c.x + c.w / 2, c.y - 8);
      }
    }
  }

  // ---------------------------------------------------------------- waypoint markers
  function drawWaypointWorld() {
    if (G.scene.kind !== 'outside' || !G.map || !G.map.waypoint) return;
    const wp = G.map.waypoint;
    if (!isExplored(wp.x, wp.y)) return; // dark targets only get a mark on the map
    const pulse = (G.time * 1.2) % 1;
    ctx.save();
    ctx.translate(wp.x, wp.y);
    ctx.strokeStyle = `rgba(255,214,90,${(1 - pulse) * 0.6})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + pulse * 46, 0, TAU);
    ctx.stroke();
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd45a';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = 'rgba(40,30,5,0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();
  }

  function drawWaypointEdge() {
    if (G.mode !== 'playing' || S.mapOpen || G.scene.kind !== 'outside' || !G.map || !G.map.waypoint) return;
    const wp = G.map.waypoint;
    if (!isExplored(wp.x, wp.y)) return;
    const sx = W / 2 + (wp.x - G.cam.x) * G.zoom;
    const sy = H / 2 + (wp.y - G.cam.y) * G.zoom;
    if (sx > 80 && sx < W - 80 && sy > 80 && sy < H - 80) return; // on-screen: the world diamond is enough
    const cx = W / 2;
    const cy = H / 2;
    const a = Math.atan2(sy - cy, sx - cx);
    const tx = Math.cos(a) || 1e-6;
    const ty = Math.sin(a) || 1e-6;
    const mx = Math.max(70, W / 2 - 96);
    const my = Math.max(70, H / 2 - 116);
    const k = Math.min(mx / Math.abs(tx), my / Math.abs(ty));
    const ex = cx + tx * k;
    const ey = cy + ty * k;
    const dist = Math.hypot(wp.x - G.player.x, wp.y - G.player.y);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(a);
    ctx.fillStyle = '#ffd45a';
    ctx.strokeStyle = 'rgba(30,22,4,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-11, -12);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,228,150,0.92)';
    ctx.fillText(`${Math.round(dist / 10)}m`, ex - Math.cos(a) * 36, ey - Math.sin(a) * 36);
  }

  function drawGround(view) {
    ctx.fillStyle = gridPattern;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
    drawStreets(view);
  }

  // ------------------------------------------------------------------ streets / plaza
  let lampGlow = null;
  function getLampGlow() {
    if (lampGlow) return lampGlow;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255, 214, 138, 0.42)');
    gr.addColorStop(0.3, 'rgba(255, 194, 104, 0.18)');
    gr.addColorStop(0.65, 'rgba(255, 178, 88, 0.06)');
    gr.addColorStop(1, 'rgba(255, 170, 80, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    lampGlow = c;
    return c;
  }

  function drawStreets(view) {
    const x0 = view.x0;
    const y0 = view.y0;
    const x1 = view.x1;
    const y1 = view.y1;
    const inX = (x, pad = 0) => x + pad > x0 && x - pad < x1;
    const inY = (y, pad = 0) => y + pad > y0 && y - pad < y1;

    // ---- central plaza (spawn clearing): paved disc + rings + evac-style marker
    if (inX(PLAZA_X, PLAZA_R + 10) && inY(PLAZA_Y, PLAZA_R + 10)) {
      ctx.fillStyle = '#18231c';
      ctx.beginPath();
      ctx.arc(PLAZA_X, PLAZA_Y, PLAZA_R, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150, 205, 150, 0.15)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(PLAZA_X, PLAZA_Y, PLAZA_R - 10, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 205, 150, 0.09)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(PLAZA_X, PLAZA_Y, PLAZA_R - 62, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PLAZA_X, PLAZA_Y, 112, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(150, 205, 150, 0.055)';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(PLAZA_X + Math.cos(a) * 118, PLAZA_Y + Math.sin(a) * 118);
        ctx.lineTo(PLAZA_X + Math.cos(a) * (PLAZA_R - 16), PLAZA_Y + Math.sin(a) * (PLAZA_R - 16));
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 204, 112, 0.22)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(PLAZA_X, PLAZA_Y, 58, 0, TAU);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(PLAZA_X - 22, PLAZA_Y);
      ctx.lineTo(PLAZA_X + 22, PLAZA_Y);
      ctx.moveTo(PLAZA_X, PLAZA_Y - 22);
      ctx.lineTo(PLAZA_X, PLAZA_Y + 22);
      ctx.stroke();
      ctx.fillStyle = 'rgba(180, 225, 180, 0.12)';
      ctx.font = '700 22px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('S A F E   Z O N E', PLAZA_X, PLAZA_Y + PLAZA_R - 92);
    }

    // ---- four paved walkways from the plaza out to the avenues (visual guides)
    const walkEnd = 600 - ROAD_HALF; // plaza centre sits 600px from each avenue centre
    const walkStart = PLAZA_R - 30;
    const walkLen = walkEnd - walkStart;
    const walkCol = '#1d2921';
    for (const s of [-1, 1]) {
      const vy = s < 0 ? PLAZA_Y - walkEnd : PLAZA_Y + walkStart;
      if (inY(vy + walkLen / 2, walkLen / 2) && inX(PLAZA_X, WALK_HALF)) {
        ctx.fillStyle = walkCol;
        ctx.fillRect(PLAZA_X - WALK_HALF, vy, WALK_HALF * 2, walkLen);
        ctx.strokeStyle = 'rgba(150, 205, 150, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(PLAZA_X - WALK_HALF, vy);
        ctx.lineTo(PLAZA_X - WALK_HALF, vy + walkLen);
        ctx.moveTo(PLAZA_X + WALK_HALF, vy);
        ctx.lineTo(PLAZA_X + WALK_HALF, vy + walkLen);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(210, 230, 200, 0.08)';
        ctx.lineWidth = 3;
        ctx.setLineDash([16, 26]);
        ctx.beginPath();
        ctx.moveTo(PLAZA_X, vy + 10);
        ctx.lineTo(PLAZA_X, vy + walkLen - 10);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      const hx = s < 0 ? PLAZA_X - walkEnd : PLAZA_X + walkStart;
      if (inX(hx + walkLen / 2, walkLen / 2) && inY(PLAZA_Y, WALK_HALF)) {
        ctx.fillStyle = walkCol;
        ctx.fillRect(hx, PLAZA_Y - WALK_HALF, walkLen, WALK_HALF * 2);
        ctx.strokeStyle = 'rgba(150, 205, 150, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(hx, PLAZA_Y - WALK_HALF);
        ctx.lineTo(hx + walkLen, PLAZA_Y - WALK_HALF);
        ctx.moveTo(hx, PLAZA_Y + WALK_HALF);
        ctx.lineTo(hx + walkLen, PLAZA_Y + WALK_HALF);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(210, 230, 200, 0.08)';
        ctx.lineWidth = 3;
        ctx.setLineDash([16, 26]);
        ctx.beginPath();
        ctx.moveTo(hx + 10, PLAZA_Y);
        ctx.lineTo(hx + walkLen - 10, PLAZA_Y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // ---- pass 1: sidewalk aprons with curb edges and paving joints
    for (const r of ROAD_CENTERS) {
      if (inY(r, ROAD_HALF + SIDEWALK + 10)) {
        ctx.fillStyle = '#232b24';
        ctx.fillRect(x0, r - ROAD_HALF - SIDEWALK, x1 - x0, (ROAD_HALF + SIDEWALK) * 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = Math.floor(x0 / 90) * 90; x < x1; x += 90) {
          ctx.moveTo(x, r - ROAD_HALF - SIDEWALK);
          ctx.lineTo(x, r - ROAD_HALF);
          ctx.moveTo(x, r + ROAD_HALF);
          ctx.lineTo(x, r + ROAD_HALF + SIDEWALK);
        }
        ctx.stroke();
      }
      if (inX(r, ROAD_HALF + SIDEWALK + 10)) {
        ctx.fillStyle = '#232b24';
        ctx.fillRect(r - ROAD_HALF - SIDEWALK, y0, (ROAD_HALF + SIDEWALK) * 2, y1 - y0);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let y = Math.floor(y0 / 90) * 90; y < y1; y += 90) {
          ctx.moveTo(r - ROAD_HALF - SIDEWALK, y);
          ctx.lineTo(r - ROAD_HALF, y);
          ctx.moveTo(r + ROAD_HALF, y);
          ctx.lineTo(r + ROAD_HALF + SIDEWALK, y);
        }
        ctx.stroke();
      }
    }

    // ---- pass 2: asphalt over the aprons (clean crossings at intersections)
    for (const r of ROAD_CENTERS) {
      if (inY(r, ROAD_HALF + 10)) {
        ctx.fillStyle = '#171d1e';
        ctx.fillRect(x0, r - ROAD_HALF, x1 - x0, ROAD_HALF * 2);
      }
      if (inX(r, ROAD_HALF + 10)) {
        ctx.fillStyle = '#171d1e';
        ctx.fillRect(r - ROAD_HALF, y0, ROAD_HALF * 2, y1 - y0);
      }
    }
    // curb edge lines
    ctx.fillStyle = 'rgba(190, 210, 185, 0.16)';
    for (const r of ROAD_CENTERS) {
      if (inY(r, ROAD_HALF + SIDEWALK + 10)) {
        ctx.fillRect(x0, r - ROAD_HALF - SIDEWALK, x1 - x0, 3);
        ctx.fillRect(x0, r + ROAD_HALF + SIDEWALK - 3, x1 - x0, 3);
      }
      if (inX(r, ROAD_HALF + SIDEWALK + 10)) {
        ctx.fillRect(r - ROAD_HALF - SIDEWALK, y0, 3, y1 - y0);
        ctx.fillRect(r + ROAD_HALF + SIDEWALK - 3, y0, 3, y1 - y0);
      }
    }

    // ---- lane edge lines + dashed centre lines (only between intersections)
    ctx.fillStyle = 'rgba(208, 222, 206, 0.11)';
    for (const r of ROAD_CENTERS) {
      if (inY(r, ROAD_HALF + 10)) {
        for (const [a, b] of ROAD_SPANS) {
          const sx = Math.max(a, x0);
          const ex = Math.min(b, x1);
          if (ex - sx < 4) continue;
          ctx.fillRect(sx, r - ROAD_HALF + 13, ex - sx, 3);
          ctx.fillRect(sx, r + ROAD_HALF - 16, ex - sx, 3);
        }
      }
      if (inX(r, ROAD_HALF + 10)) {
        for (const [a, b] of ROAD_SPANS) {
          const sy = Math.max(a, y0);
          const ey = Math.min(b, y1);
          if (ey - sy < 4) continue;
          ctx.fillRect(r - ROAD_HALF + 13, sy, 3, ey - sy);
          ctx.fillRect(r + ROAD_HALF - 16, sy, 3, ey - sy);
        }
      }
    }
    ctx.fillStyle = 'rgba(226, 198, 112, 0.42)';
    for (const r of ROAD_CENTERS) {
      if (inY(r, ROAD_HALF + 10)) {
        for (const [a, b] of ROAD_SPANS) {
          let x = Math.max(a + 16, Math.floor((x0 - 90) / 84) * 84);
          const end = Math.min(b - 16, x1 + 90);
          for (; x < end; x += 84) {
            const sx = Math.max(x, a + 14);
            const ex = Math.min(x + 44, b - 14);
            if (ex - sx > 4) ctx.fillRect(sx, r - 2.5, ex - sx, 5);
          }
        }
      }
      if (inX(r, ROAD_HALF + 10)) {
        for (const [a, b] of ROAD_SPANS) {
          let y = Math.max(a + 16, Math.floor((y0 - 90) / 84) * 84);
          const end = Math.min(b - 16, y1 + 90);
          for (; y < end; y += 84) {
            const sy = Math.max(y, a + 14);
            const ey = Math.min(y + 44, b - 14);
            if (ey - sy > 4) ctx.fillRect(r - 2.5, sy, 5, ey - sy);
          }
        }
      }
    }

    // ---- zebra crossings on all four approaches of each intersection
    ctx.fillStyle = 'rgba(222, 230, 216, 0.27)';
    const cwOut = ROAD_HALF + 14;
    const cwThick = 40;
    for (const cx of ROAD_CENTERS) {
      for (const cy of ROAD_CENTERS) {
        if (!inX(cx, ROAD_HALF + 70) || !inY(cy, ROAD_HALF + 70)) continue;
        for (let yy = cy - ROAD_HALF + 10; yy < cy + ROAD_HALF - 10; yy += 26) {
          ctx.fillRect(cx - cwOut - cwThick, yy, cwThick, 14);
          ctx.fillRect(cx + cwOut, yy, cwThick, 14);
        }
        for (let xx = cx - ROAD_HALF + 10; xx < cx + ROAD_HALF - 10; xx += 26) {
          ctx.fillRect(xx, cy - cwOut - cwThick, 14, cwThick);
          ctx.fillRect(xx, cy + cwOut, 14, cwThick);
        }
      }
    }

    // ---- wear: patches, manholes, cracks
    ctx.fillStyle = 'rgba(8, 10, 11, 0.38)';
    for (const p of ROAD_BITS.patches) {
      if (p.x + p.w < x0 || p.x > x1 || p.y + p.h < y0 || p.y > y1) continue;
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    for (const m of ROAD_BITS.manholes) {
      if (m.x + m.r < x0 || m.x - m.r > x1 || m.y + m.r < y0 || m.y - m.r > y1) continue;
      ctx.fillStyle = 'rgba(8, 10, 10, 0.6)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(130, 150, 140, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.lineWidth = 1.6;
    for (const c of ROAD_BITS.cracks) {
      if (c.x + c.len < x0 || c.x - c.len > x1 || c.y + c.len < y0 || c.y - c.len > y1) continue;
      const dx = Math.cos(c.a) * c.len;
      const dy = Math.sin(c.a) * c.len;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.x + dx, c.y + dy);
      ctx.lineTo(c.x + dx + Math.cos(c.a + 0.7) * c.len * 0.32, c.y + dy + Math.sin(c.a + 0.7) * c.len * 0.32);
      ctx.stroke();
    }

    // ---- warm lamp light pools (additive bitmap) + pole bases
    const lg = getLampGlow();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.55;
    for (const l of LAMPS) {
      if (l.x < x0 - 230 || l.x > x1 + 230 || l.y < y0 - 230 || l.y > y1 + 230) continue;
      ctx.drawImage(lg, l.x - 230, l.y - 230, 460, 460);
    }
    ctx.restore();
    for (const l of LAMPS) {
      if (l.x < x0 - 20 || l.x > x1 + 20 || l.y < y0 - 20 || l.y > y1 + 20) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath();
      ctx.ellipse(l.x + 3, l.y + 4, 9, 6, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#2c3630';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 7, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(l.x, l.y, 3.4, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 220, 150, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(l.x, l.y, 11, 0, TAU);
      ctx.stroke();
    }
  }

  function drawDecor(view) {
    for (const d of G.decor) {
      if (d.x < view.x0 - d.r || d.x > view.x1 + d.r || d.y < view.y0 - d.r || d.y > view.y1 + d.r) continue;
      ctx.fillStyle = `rgba(${d.hue}, ${d.a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, TAU);
      ctx.fill();
    }
  }

  let playerGlow = null;
  let muzzleGlow = null;

  function getMuzzleGlow() {
    if (muzzleGlow) return muzzleGlow;
    const c = document.createElement('canvas');
    c.width = 180;
    c.height = 180;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(90, 90, 2, 90, 90, 90);
    gr.addColorStop(0, 'rgba(255, 232, 160, 0.85)');
    gr.addColorStop(0.25, 'rgba(255, 200, 100, 0.35)');
    gr.addColorStop(0.6, 'rgba(255, 170, 70, 0.1)');
    gr.addColorStop(1, 'rgba(255, 150, 60, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 180, 180);
    muzzleGlow = c;
    return c;
  }

  function drawPlayerGlow() {
    const p = G.player;
    if (!p) return;
    if (!playerGlow) {
      playerGlow = ctx.createRadialGradient(0, 0, 10, 0, 0, 460);
      playerGlow.addColorStop(0, 'rgba(130, 215, 115, 0.13)');
      playerGlow.addColorStop(0.45, 'rgba(120, 200, 110, 0.05)');
      playerGlow.addColorStop(1, 'rgba(120, 200, 110, 0)');
    }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = playerGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 460, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawDecals(view) {
    for (const d of G.decals) {
      if (d.x < view.x0 - d.r || d.x > view.x1 + d.r || d.y < view.y0 - d.r || d.y > view.y1 + d.r) continue;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, TAU);
      ctx.fill();
    }
  }

  function drawCar(o) {
    const L = 92;
    const Wd = 44;
    ctx.save();
    ctx.translate(o.x, o.y);
    ctx.rotate(o.rot);
    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 5, -Wd / 2 + 7, L, Wd, 11);
    ctx.fill();
    // tyres
    ctx.fillStyle = '#0d1011';
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) ctx.fillRect(sx * 25 - 8, sy * (Wd / 2) - 4, 17, 8);
    }
    // body
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.roundRect(-L / 2, -Wd / 2, L, Wd, 11);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // hood highlight
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(-L / 2 + 6, -Wd / 2 + 5, L - 12, 5, 2);
    ctx.fill();
    // cabin / roof
    ctx.fillStyle = o.roof;
    ctx.beginPath();
    ctx.roundRect(-17, -Wd / 2 + 5, 38, Wd - 10, 7);
    ctx.fill();
    // windshield (front = +x) + rear glass
    ctx.fillStyle = 'rgba(135, 180, 195, 0.38)';
    ctx.beginPath();
    ctx.moveTo(21, -Wd / 2 + 6);
    ctx.lineTo(33, -Wd / 2 + 9);
    ctx.lineTo(33, Wd / 2 - 9);
    ctx.lineTo(21, Wd / 2 - 6);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-17, -Wd / 2 + 6);
    ctx.lineTo(-28, -Wd / 2 + 9);
    ctx.lineTo(-28, Wd / 2 - 9);
    ctx.lineTo(-17, Wd / 2 - 6);
    ctx.closePath();
    ctx.fill();
    // headlights front / tail lights back
    ctx.fillStyle = 'rgba(255, 240, 190, 0.82)';
    ctx.fillRect(L / 2 - 5, -Wd / 2 + 5, 4, 8);
    ctx.fillRect(L / 2 - 5, Wd / 2 - 13, 4, 8);
    ctx.fillStyle = 'rgba(232, 72, 52, 0.8)';
    ctx.fillRect(-L / 2 + 2, -Wd / 2 + 5, 4, 8);
    ctx.fillRect(-L / 2 + 2, Wd / 2 - 13, 4, 8);
    // rust / grime patch
    ctx.fillStyle = 'rgba(58, 34, 24, 0.38)';
    ctx.beginPath();
    ctx.ellipse(o.rustX ?? 6, o.rustY ?? 9, 10, 4, 0.5, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawObstacles(view) {
    for (const o of G.obstacles) {
      if (o.x < view.x0 - 80 || o.x > view.x1 + 80 || o.y < view.y0 - 80 || o.y > view.y1 + 80) continue;
      if (o.type === 'car') {
        drawCar(o);
        continue;
      }
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(4, 6, o.r * 1.02, o.r * 0.92, 0, 0, TAU);
      ctx.fill();

      if (o.type === 'barrel') {
        ctx.fillStyle = '#3c4a33';
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = '#54683f';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, o.r * 0.62, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = '#8a3b1e';
        ctx.fillRect(-o.r * 0.25, -o.r * 0.25, o.r * 0.5, o.r * 0.5);
      } else if (o.type === 'rock') {
        ctx.rotate(o.rot);
        ctx.fillStyle = '#2f3830';
        ctx.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          const rr = o.r * (0.82 + ((i * 37) % 10) / 34);
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(120,150,120,0.18)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.rotate(o.rot);
        const s = o.r * 1.5;
        ctx.fillStyle = '#4a3a24';
        ctx.fillRect(-s / 2, -s / 2, s, s);
        ctx.strokeStyle = '#6b5535';
        ctx.lineWidth = 3;
        ctx.strokeRect(-s / 2, -s / 2, s, s);
        ctx.beginPath();
        ctx.moveTo(-s / 2, -s / 2);
        ctx.lineTo(s / 2, s / 2);
        ctx.moveTo(s / 2, -s / 2);
        ctx.lineTo(-s / 2, s / 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPickups(view) {
    for (const pk of G.pickups) {
      if (pk.x < view.x0 || pk.x > view.x1 || pk.y < view.y0 || pk.y > view.y1) continue;
      const bob = Math.sin(pk.t) * 3;
      const isItem = pk.type === 'item' && pk.item;
      const colors = { ammo: '#ffe08a', med: '#7dff8a', smg: '#9fe9ff', shotgun: '#ffb27a', rifle: '#bff6ff' };
      const c = isItem ? itemColor(pk.item) : colors[pk.type] || '#fff';
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.globalAlpha = pk.life < 4 ? 0.35 + 0.65 * Math.abs(Math.sin(pk.life * 6)) : 1;

      ctx.shadowColor = c;
      ctx.shadowBlur = 18;
      ctx.fillStyle = 'rgba(10,16,10,0.9)';
      ctx.strokeStyle = c;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(-13, -13, 26, 26, 5) : ctx.rect(-13, -13, 26, 26);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = c;
      if (isItem) {
        ctx.font = pk.item.kind === 'weapon' ? '800 9px ui-monospace, monospace' : '800 15px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(itemGlyph(pk.item), 0, 1);
      } else if (pk.type === 'med') {
        ctx.fillRect(-8, -2.5, 16, 5);
        ctx.fillRect(-2.5, -8, 5, 16);
      } else if (pk.type === 'ammo') {
        for (let i = -1; i <= 1; i++) ctx.fillRect(i * 6 - 2, -7, 4, 14);
      } else {
        ctx.fillRect(-8, -2, 16, 4);
        ctx.fillRect(-2, -8, 4, 10);
      }
      ctx.restore();
    }
  }

  function drawZombies(view) {
    for (const z of G.zombies) {
      if (z.x < view.x0 - 60 || z.x > view.x1 + 60 || z.y < view.y0 - 60 || z.y > view.y1 + 60) continue;
      const r = z.radius;
      ctx.save();
      ctx.translate(z.x, z.y);

      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(3, 5, r * 1.05, r * 0.9, 0, 0, TAU);
      ctx.fill();

      ctx.rotate(z.angle);

      // arms reaching forward
      ctx.strokeStyle = z.flash > 0.5 ? '#ffffff' : z.color;
      ctx.lineWidth = r * 0.42;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.55);
      ctx.lineTo(r * 1.2, -r * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(r * 0.15, r * 0.55);
      ctx.lineTo(r * 1.2, r * 0.42);
      ctx.stroke();

      // body
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : z.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.98, r * 0.86, 0, 0, TAU);
      ctx.fill();

      // torn shirt
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : 'rgba(20, 26, 20, 0.45)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.2, 0, r * 0.5, r * 0.62, 0, 0, TAU);
      ctx.fill();

      // head
      ctx.fillStyle = z.flash > 0 ? '#ffffff' : '#8a9a72';
      ctx.beginPath();
      ctx.arc(r * 0.42, 0, r * 0.52, 0, TAU);
      ctx.fill();

      // eyes: soft additive halo + bright core (no shadowBlur per zombie)
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = z.eye;
      ctx.globalAlpha = 0.3;
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.2, r * 0.36, 0, TAU);
      ctx.arc(r * 0.62, r * 0.2, r * 0.36, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(r * 0.62, -r * 0.2, r * 0.13, 0, TAU);
      ctx.arc(r * 0.62, r * 0.2, r * 0.13, 0, TAU);
      ctx.fill();

      ctx.restore();

      // state: calm = small z, hunting = red !; takedown target glows
      {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 16px ui-monospace, monospace';
        if (z.alertT > 0) {
          ctx.fillStyle = '#ff6a4a';
          ctx.fillText('!', z.x, z.y - r - 18);
        } else {
          ctx.fillStyle = 'rgba(170,225,160,0.5)';
          ctx.fillText('z', z.x + r + 8, z.y - r - 6);
        }
      }
      if (G.focus && G.focus.kind === 'takedown' && G.focus.z === z) {
        ctx.strokeStyle = 'rgba(150,235,255,0.95)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(z.x, z.y, r + 11, 0, TAU);
        ctx.stroke();
      }

      // health bar for tough zombies
      if (z.maxHp > 100 && z.hp < z.maxHp) {
        const w = r * 2.2;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(z.x - w / 2, z.y - r - 12, w, 4);
        ctx.fillStyle = '#ff5a3c';
        ctx.fillRect(z.x - w / 2, z.y - r - 12, w * clamp(z.hp / z.maxHp, 0, 1), 4);
      }
    }
  }

  function drawBullets() {
    ctx.lineCap = 'round';
    for (const b of G.bullets) {
      const sp = Math.hypot(b.vx, b.vy) || 1;
      const tx = b.x - (b.vx / sp) * b.trail;
      const ty = b.y - (b.vy / sp) * b.trail;
      const grad = ctx.createLinearGradient(tx, ty, b.x, b.y);
      grad.addColorStop(0, 'rgba(255,220,140,0)');
      grad.addColorStop(1, b.color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = b.size;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const p = G.player;
    if (!p) return;
    const r = p.radius;

    ctx.save();
    ctx.translate(p.x, p.y);

    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 5, r * 1.08, r * 0.92, 0, 0, TAU);
    ctx.fill();

    ctx.rotate(p.angle);
    if (p.crouch) ctx.scale(0.84, 0.84); // hunched, harder to notice

    if (p.invuln > 0) {
      ctx.globalAlpha = 0.72 + Math.sin(G.time * 40) * 0.16;
    }

    // legs
    const stride = Math.sin(p.walk * 6) * 4;
    ctx.strokeStyle = '#2b3a2a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -6);
    ctx.lineTo(-10 + stride, -8);
    ctx.moveTo(-4, 6);
    ctx.lineTo(-10 - stride, 8);
    ctx.stroke();

    // torso
    ctx.fillStyle = p.crouch ? '#36505a' : '#3f5a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, r * 0.78, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = p.crouch ? 'rgba(150, 225, 255, 0.55)' : 'rgba(160, 220, 150, 0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // weapon
    const w = currentWeapon();
    const kick = -p.kick * 0.8;
    ctx.fillStyle = '#1d2422';
    const gunLen = p.weapon === 'shotgun' ? 30 : p.weapon === 'rifle' ? 34 : p.weapon === 'smg' ? 24 : 20;
    ctx.fillRect(6 + kick, -3, gunLen, 6);
    ctx.fillStyle = '#2f3a35';
    ctx.fillRect(6 + kick, -3, 8, 6);

    // muzzle flash
    if (p.muzzle > 0) {
      ctx.fillStyle = 'rgba(255, 224, 140, 0.95)';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.moveTo(6 + gunLen + kick, 0);
      ctx.lineTo(6 + gunLen + 16 + kick, -7);
      ctx.lineTo(6 + gunLen + 12 + kick, 0);
      ctx.lineTo(6 + gunLen + 16 + kick, 7);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // warm light bloom around the muzzle
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(p.muzzle / 0.055, 0, 1) * 0.62;
      ctx.drawImage(getMuzzleGlow(), 6 + gunLen + 16 + kick - 90, -90, 180, 180);
      ctx.restore();
    }

    // head
    ctx.fillStyle = '#8fa87c';
    ctx.beginPath();
    ctx.arc(2, 0, r * 0.46, 0, TAU);
    ctx.fill();

    // facing marker
    ctx.fillStyle = 'rgba(200, 255, 190, 0.85)';
    ctx.beginPath();
    ctx.arc(r * 0.36, 0, 2.4, 0, TAU);
    ctx.fill();

    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawParticles() {
    for (const pt of G.particles) {
      const a = clamp(pt.life / pt.max, 0, 1);
      const r = pt.r * (0.4 + a * 0.8);
      if (pt.shell) {
        // spent casing: a tiny spinning brass rectangle
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.globalAlpha = a;
        ctx.fillStyle = pt.color;
        ctx.fillRect(-r * 1.8, -r * 0.62, r * 3.6, r * 1.24);
        ctx.restore();
        continue;
      }
      if (pt.glow) {
        // additive halo instead of shadowBlur: far cheaper per particle in software raster
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.45;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 2.4, 0, TAU);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTexts() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of G.texts) {
      const a = clamp(t.life / t.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = `700 ${t.size}px ui-monospace, monospace`;
      ctx.fillStyle = t.color;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(t.txt, t.x, t.y);
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }

  function drawReticle() {
    if (G.mode !== 'playing') return;
    const p = G.player;
    let sx;
    let sy;
    if (performance.now() - mouse.t < 2500 && mouse.active) {
      sx = mouse.x;
      sy = mouse.y;
    } else {
      sx = W / 2 + (p.x + Math.cos(p.angle) * 150 - G.cam.x) * G.zoom;
      sy = H / 2 + (p.y + Math.sin(p.angle) * 150 - G.cam.y) * G.zoom;
    }
    ctx.strokeStyle = 'rgba(180, 255, 170, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, 9, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 15, sy);
    ctx.lineTo(sx - 4, sy);
    ctx.moveTo(sx + 4, sy);
    ctx.lineTo(sx + 15, sy);
    ctx.moveTo(sx, sy - 15);
    ctx.lineTo(sx, sy - 4);
    ctx.moveTo(sx, sy + 4);
    ctx.lineTo(sx, sy + 15);
    ctx.stroke();
  }

  // ------------------------------------------------------------------ loop
  let last = performance.now();
  let fpsFrames = 0;
  let fpsAt = last;
  let miniAt = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    update(dt);
    render();
    // minimap refresh is throttled: it is a second canvas and does not need 60 Hz
    if (now - miniAt >= 110) {
      miniAt = now;
      if (G.mode === 'playing' || G.mode === 'paused' || G.mode === 'dead') drawMinimap();
    }
    fpsFrames++;
    if (now - fpsAt >= 500) {
      if (settings.fps) ui.fps.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsAt))} FPS`;
      fpsFrames = 0;
      fpsAt = now;
    }
  }

  // ------------------------------------------------------------------ boot
  buildInventoryDom();
  resetRun();
  updateLinkBadge();
  updateHud();
  initSession();
  showScreen('home');
  refreshSettings();
  // never restore into a paused/running game on load or reload
  ui.paused.classList.add('hidden');
  ui.dead.classList.add('hidden');
  ui.hud.classList.add('hidden');
  ui.map.classList.add('hidden');
  ui.inv.classList.add('hidden');
  S.mapOpen = false;
  S.busy = false;
  ui.fade.classList.remove('on');
  hidePrompt();
  requestAnimationFrame(frame);

  window.addEventListener('visibilitychange', () => {
    last = performance.now();
  });

  // browser back/forward cache or tab restore must never resurrect a run
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      resetRun();
      showScreen('home');
      updateLinkBadge();
      updateHud();
    }
  });

  // expose a tiny debug handle (kioskStart is dev/test only — never triggered by URL or on load)
  window.ZWORLDF = {
    start: startRun,
    kioskStart: () => {
      S.kiosk = true;
      startRun();
    },
    state: G,
    session: S,
    settings,
    showScreen,
    spawn: (t = 'walker', n = 1) => {
      for (let i = 0; i < n; i++) spawnZombie(t);
    },
    // debug/test helpers for the map + interiors + stealth systems
    openMap,
    closeMap,
    placeWaypoint,
    removeWaypoint,
    isExplored,
    enterBuilding: (b) => enterBuilding(b || G.buildings[0]),
    leaveBuilding,
    searchContainer,
    closeInventory,
    takedown,
    die,
    focus: computeFocus,
    findPath: (sx, sy, tx, ty) => findPath(G.nav, sx, sy, tx, ty),
    hasLOS: (x1, y1, x2, y2, r = 8) => hasLOS(x1, y1, x2, y2, r),
    damage: (n, x, y) => damagePlayer(n, x, y),
    audio: Audio2,
  };
})();
