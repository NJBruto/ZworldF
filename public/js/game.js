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

    map: $('map'),
    mapCanvas: $('map-canvas'),
    mapSub: $('map-sub'),
    mapRemove: $('map-remove'),
    mapClose: $('map-close'),
    homeMap: $('home-map'),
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
    setBest: $('set-best'),
    setReset: $('set-reset'),
    setBack: $('set-back'),
  };

  // ------------------------------------------------------------------ viewport
  let W = 1;
  let H = 1;
  let DPR = 1;
  let vignetteCanvas = null;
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
    walker: { hp: 58, speed: 62, radius: 15, dmg: 9, color: '#5d7a4a', eye: '#ff5a3c', score: 10, atk: 1.0 },
    runner: { hp: 36, speed: 152, radius: 12, dmg: 6, color: '#8a7a42', eye: '#ffb03c', score: 16, atk: 0.72 },
    brute: { hp: 300, speed: 50, radius: 26, dmg: 24, color: '#4a6a58', eye: '#ff2f2f', score: 55, atk: 1.5 },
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
    bounds: { w: WORLD_W, h: WORLD_H },
    map: null, // { explored: Uint8Array, waypoint: {x,y}|null }
    focus: null, // current interaction target
    focusKey: null,
    focusHold: 0,
    zoom: ZOOM_OUT,
    zoomTarget: ZOOM_OUT,
    shake: 0,
    hurt: 0,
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
    load() {
      try {
        const raw = JSON.parse(localStorage.getItem('zworldf.settings') || '{}');
        if (typeof raw.vol === 'number') this.vol = clamp(raw.vol, 0, 100);
        if (typeof raw.shake === 'boolean') this.shake = raw.shake;
        if (typeof raw.fps === 'boolean') this.fps = raw.fps;
      } catch {
        /* private mode / bad json */
      }
    },
    save() {
      try {
        localStorage.setItem('zworldf.settings', JSON.stringify({ vol: this.vol, shake: this.shake, fps: this.fps }));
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
    busy: false, // scene transition fade in progress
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
      this.burst(0.07, 700, 1.4, 0.3);
    },
    gib() {
      this.burst(0.24, 420, 0.9, 0.42);
      this.tone(70, 0.22, 0.2, 'triangle', 0.5);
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
    reload: false, dash: false, start: false, pause: false, weapon: 0,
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
    if (G.mode !== 'playing' && G.mode !== 'paused') return;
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
          st: 'paused',
        });
      }
      Audio2.tone(180, 0.2, 0.12, 'sine', 0.7);
    }
    G.disc = true;
    ui.paused.classList.add('hidden');
    ui.disc.classList.remove('hidden');
    updateQrPanel();
    rotateCode();
  }

  function leaveDisconnectPause() {
    if (!G.disc) return;
    // a device verified again: keep the run frozen until the player presses resume
    G.disc = false;
    ui.disc.classList.add('hidden');
    if (G.mode === 'paused') {
      ui.pauseMsg.textContent = 'Device reconnected — press ✕ on the controller (or P / Enter) to resume';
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
    S.screen = name;
    if (name !== 'pair') S.advanced = false;
    const browsing = name === 'home' || name === 'pair' || name === 'settings';
    ui.home.classList.toggle('hidden', name !== 'home');
    ui.pair.classList.toggle('hidden', name !== 'pair');
    ui.settings.classList.toggle('hidden', name !== 'settings');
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
    if (k === 'tab') ctrl.weapon = e.shiftKey ? -1 : 1;
    if (k === '1') selectWeapon('pistol');
    if (k === '2') selectWeapon('smg');
    if (k === '3') selectWeapon('shotgun');
    if (k === '4') selectWeapon('rifle');
    if (k === 'enter') {
      if (S.mapOpen) ctrl.interactKey = true; // place waypoint from the keyboard
      else if (G.mode === 'paused') ctrl.pause = true;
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
    interact: false, crouch: false, map: false, connected: false,
  };
  const padHeld = { l3: false, touch: false };

  function pollGamepad() {
    pad.reload = false;
    pad.dash = false;
    pad.start = false;
    pad.pause = false;
    pad.weapon = 0;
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
    if (btn(0)) pad.start = true; // cross
    if (btn(9) || btn(8)) pad.pause = true; // options / create
    if (btn(5)) pad.weapon = 1; // R1
    else if (btn(4)) pad.weapon = -1; // L1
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
    interact: false, crouch: false, map: false, aimFrom: 'none',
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
    if (ctrl.weapon) merged.weapon = ctrl.weapon;
    ctrl.reload = false;
    ctrl.dash = false;
    ctrl.start = false;
    ctrl.pause = false;
    ctrl.crouch = false;
    ctrl.map = false;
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
    if (keys[' ']) merged.dash = true;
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

    // street props, never inside or right at a door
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
        ok = Math.hypot(x - cx, y - cy) >= 300;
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

    // stash the outside scene bundle; active arrays already point at it
    G.outside = {
      zombies: G.zombies, walls: G.walls, obstacles: G.obstacles, decor: G.decor,
      decals: G.decals, containers: G.containers, pickups: G.pickups,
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
    };
  }

  function resetRun() {
    // a fresh/reset run is never paused or playing: boot and reload always land on the home page
    G.mode = 'ready';
    G.disc = false;
    G.time = 0;
    G.wave = 0;
    G.waveActive = false;
    G.spawnQueue = 0;
    G.spawnTimer = 0;
    G.intermission = 1.2;
    G.kills = 0;
    G.score = 0;
    G.zombies = [];
    G.bullets = [];
    G.particles = [];
    G.decals = [];
    G.pickups = [];
    G.texts = [];
    G.shake = 0;
    G.hurt = 0;
    G.player = newPlayer();
    G.cam.x = G.player.x;
    G.cam.y = G.player.y;
    buildWorld();
    ui.dead.classList.add('hidden');
    ui.paused.classList.add('hidden');
    ui.disc.classList.add('hidden');
    ui.hud.classList.add('hidden');
  }

  function startRun() {
    Audio2.resume();
    if (G.mode === 'playing') return;
    if (G.mode === 'dead' || !G.player) resetRun();
    G.mode = 'playing';
    G.disc = false;
    S.screen = 'play';
    S.qrManual = false;
    ui.home.classList.add('hidden');
    ui.pair.classList.add('hidden');
    ui.settings.classList.add('hidden');
    ui.start.classList.add('hidden');
    ui.dead.classList.add('hidden');
    ui.paused.classList.add('hidden');
    ui.disc.classList.add('hidden');
    ui.hud.classList.remove('hidden');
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

  // home / pairing / settings
  ui.btnSingle.addEventListener('click', () => {
    Audio2.resume();
    S.keyboard = false;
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
      angle: 0,
      wob: rand(0, TAU),
      flash: 0,
      knockX: 0,
      knockY: 0,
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
    if (G.mode === 'paused' && G.disc) {
      // disconnected pause: cannot resume until a verified device is back
      if (S.verified > 0 || S.kiosk) leaveDisconnectPause();
      else return;
    }
    if (G.mode === 'playing' && S.screen === 'play') {
      G.mode = 'paused';
      ui.pauseMsg.textContent = 'Press ✕ on the controller (or P / Enter) to resume';
      ui.paused.classList.remove('hidden');
      ui.disc.classList.add('hidden');
      const p = G.player;
      netSend({
        t: 'state',
        hp: Math.ceil(p.hp),
        ammo: p.mag[p.weapon],
        wave: G.wave,
        score: G.score,
        kills: G.kills,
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

    Audio2.shot(w.sfx);
    fx('shot', 0.25 + w.kick / 10);

    if (p.mag[p.weapon] === 0) startReload();
  }

  function damagePlayer(amount, fromX, fromY) {
    const p = G.player;
    if (p.invuln > 0 || G.mode !== 'playing') return;
    p.hp -= amount;
    p.invuln = 0.38;
    G.hurt = 1;
    G.shake = Math.min(24, G.shake + 8);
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
    G.score += z.score;
    decal(z.x, z.y, z.radius * rand(1.4, 2.3));
    particles(z.x, z.y, 16, { color: '#8c1414', speed: 260, life: 0.6, size: 4 });
    particles(z.x, z.y, 6, { color: '#3f5c34', speed: 200, life: 0.5, size: 3 });
    floatText(z.x, z.y - z.radius, `+${z.score}`, '#b6ff9a', z.type === 'brute' ? 17 : 12);
    Audio2.gib();

    const roll = Math.random();
    if (roll < 0.1) dropPickup(z.x, z.y, 'ammo');
    else if (roll < 0.16) dropPickup(z.x, z.y, 'med');
    else if (roll < 0.2) dropPickup(z.x, z.y, pick(['smg', 'shotgun', 'rifle']));
  }

  function die() {
    G.mode = 'dead';
    G.deadAt = performance.now();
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

  // ------------------------------------------------------------------ update
  function update(dt) {
    const input = readInput();

    // paused: the world is frozen, only the resume press gets through
    if (G.mode === 'paused') {
      if (input.pause || input.start) togglePause();
      return;
    }

    G.time += dt;
    G.shake = Math.max(0, G.shake - dt * 26);
    G.hurt = Math.max(0, G.hurt - dt * 2.2);

    if (G.mode !== 'playing') {
      // Pause is a game-only action: on the home page (and pairing / settings) it is ignored.
      if (G.mode === 'ready') {
        if (input.start) {
          if (S.screen === 'home') showScreen('pair');
          else if (S.screen === 'pair') {
            if (S.verified > 0) showScreen('ready');
          } else if (S.screen === 'ready') startRun();
        }
      } else if (G.mode === 'dead' && (input.start || input.pause) && performance.now() - G.deadAt > 450) {
        resetRun();
        startRun();
      }
      updateParticles(dt);
      updateCamera(dt);
      return;
    }

    if (input.pause) {
      togglePause();
      return;
    }

    const p = G.player;

    if (input.weapon > 0) cycleWeapon(1);
    else if (input.weapon < 0) cycleWeapon(-1);

    // ---- movement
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
      tvx = mx * PLAYER.speed;
      tvy = my * PLAYER.speed;
    }

    const accel = 1 - Math.exp(-(p.dashT > 0 ? 30 : 16) * dt);
    p.vx = lerp(p.vx, tvx, accel);
    p.vy = lerp(p.vy, tvy, accel);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    p.walk += Math.hypot(p.vx, p.vy) * dt * 0.06;

    // world bounds + obstacles
    p.x = clamp(p.x, p.radius, WORLD_W - p.radius);
    p.y = clamp(p.y, p.radius, WORLD_H - p.radius);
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

    // ---- aim
    if (input.aimFrom === 'stick') {
      const a = Math.atan2(input.ay, input.ax);
      p.angle += angDiff(a, p.angle) * Math.min(1, dt * 26);
    } else if (input.aimFrom === 'mouse') {
      const wx = G.cam.x + (mouse.x - W / 2) / ZOOM;
      const wy = G.cam.y + (mouse.y - H / 2) / ZOOM;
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

    // ---- zombies
    updateZombies(dt);
    updateBullets(dt);
    updatePickups(dt);
    updateParticles(dt);
    updateCamera(dt);
    updateWaves(dt);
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
        st: G.mode,
      });
    }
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

      z.angle = Math.atan2(ny, nx);

      // perpendicular wobble gives a shambling gait
      const wob = Math.sin(z.wob) * (z.type === 'runner' ? 0.12 : 0.3);
      let vx = nx * z.speed + -ny * wob * z.speed * 0.4;
      let vy = ny * z.speed + nx * wob * z.speed * 0.4;

      // knockback decays
      vx += z.knockX;
      vy += z.knockY;
      z.knockX *= Math.exp(-9 * dt);
      z.knockY *= Math.exp(-9 * dt);

      z.x += vx * dt;
      z.y += vy * dt;

      z.x = clamp(z.x, z.radius, WORLD_W - z.radius);
      z.y = clamp(z.y, z.radius, WORLD_H - z.radius);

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

      // attack
      z.atkCd -= dt;
      if (d < z.radius + p.radius + 3 && z.atkCd <= 0) {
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
      const steps = 2;
      for (let s = 0; s < steps && !dead; s++) {
        b.x += (b.vx * dt) / steps;
        b.y += (b.vy * dt) / steps;

        if (b.x < 0 || b.y < 0 || b.x > WORLD_W || b.y > WORLD_H) {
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

        for (let zi = 0; zi < G.zombies.length; zi++) {
          const z = G.zombies[zi];
          if (Math.hypot(b.x - z.x, b.y - z.y) < z.radius + b.size) {
            z.hp -= b.dmg;
            z.flash = 1;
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
    const halfW = W / (2 * ZOOM);
    const halfH = H / (2 * ZOOM);
    const lookX = Math.cos(p.angle) * 70;
    const lookY = Math.sin(p.angle) * 70;
    const tx = clamp(p.x + lookX, halfW, WORLD_W - halfW);
    const ty = clamp(p.y + lookY, halfH, WORLD_H - halfH);
    const k = 1 - Math.exp(-8 * dt);
    G.cam.x = lerp(G.cam.x, WORLD_W > halfW * 2 ? tx : WORLD_W / 2, k);
    G.cam.y = lerp(G.cam.y, WORLD_H > halfH * 2 ? ty : WORLD_H / 2, k);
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
  const hudCache = { hp: -1, mag: -1, res: -1, wave: -1, score: -1, kills: -1, weapon: '', reload: null };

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

    drawGun();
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
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-cam.x + shakeX, -cam.y + shakeY);

    const halfW = W / (2 * ZOOM);
    const halfH = H / (2 * ZOOM);
    const view = {
      x0: cam.x - halfW - 120,
      y0: cam.y - halfH - 120,
      x1: cam.x + halfW + 120,
      y1: cam.y + halfH + 120,
    };

    drawGround(view);
    drawDecor(view);
    drawDecals(view);
    drawPlayerGlow();
    drawObstacles(view);
    drawPickups(view);
    drawZombies(view);
    drawBullets();
    drawPlayer();
    drawParticles();
    drawTexts();

    ctx.restore();

    // world edge fade
    ctx.drawImage(vignetteCanvas, 0, 0, W, H);

    if (G.hurt > 0) {
      ctx.fillStyle = `rgba(150, 12, 12, ${G.hurt * 0.32})`;
      ctx.fillRect(0, 0, W, H);
    }

    drawReticle();
  }

  function drawGround(view) {
    ctx.fillStyle = gridPattern;
    ctx.fillRect(view.x0, view.y0, view.x1 - view.x0, view.y1 - view.y0);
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

  function drawObstacles(view) {
    for (const o of G.obstacles) {
      if (o.x < view.x0 - 80 || o.x > view.x1 + 80 || o.y < view.y0 - 80 || o.y > view.y1 + 80) continue;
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
      const colors = { ammo: '#ffe08a', med: '#7dff8a', smg: '#9fe9ff', shotgun: '#ffb27a', rifle: '#bff6ff' };
      const c = colors[pk.type] || '#fff';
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
      if (pk.type === 'med') {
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
    ctx.fillStyle = '#3f5a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.9, r * 0.78, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160, 220, 150, 0.25)';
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
      sx = W / 2 + (p.x + Math.cos(p.angle) * 150 - G.cam.x) * ZOOM;
      sy = H / 2 + (p.y + Math.sin(p.angle) * 150 - G.cam.y) * ZOOM;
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

  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    update(dt);
    render();
    fpsFrames++;
    if (now - fpsAt >= 500) {
      if (settings.fps) ui.fps.textContent = `${Math.round((fpsFrames * 1000) / (now - fpsAt))} FPS`;
      fpsFrames = 0;
      fpsAt = now;
    }
  }

  // ------------------------------------------------------------------ boot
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
  };
})();
