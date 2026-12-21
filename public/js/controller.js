/* ZWORLDF — DualSense-style phone controller
 * Left stick / D-pad = move (and navigate menus), right stick = aim (push far to fire),
 * R2 = fire, L2 / ○ = dash, □ = reload, L1 / R1 / △ = cycle weapon, ✕ = start / confirm,
 * Options = pause / back, Create = haptics, PS = fullscreen.
 * Survival on the classic layout: hold the right stick press (R3) = interact (doors,
 * containers, takedowns), click the left stick (L3) = crouch toggle,
 * tap the touchpad = map (place / remove waypoints).
 * Input is streamed at display refresh rate over WebSocket.
 */
(() => {
  'use strict';

  const ROOM = (location.pathname.match(/\/c\/([A-Za-z0-9]+)/) || [])[1] || '';
  const $ = (id) => document.getElementById(id);

  const el = {
    root: document.documentElement,
    link: $('link'),
    linkText: $('link-text'),
    latency: $('latency'),
    room: $('room'),
    hapticTag: $('haptic-tag'),

    hpFill: $('hp-fill'),
    hp: $('s-hp'),
    ammo: $('s-ammo'),
    wave: $('s-wave'),
    score: $('s-score'),

    gate: $('gate'),
    gateMsg: $('gate-msg'),
    gateRoom: $('gate-room'),
    verify: $('gate-verify'),
    codeRow: $('code-row'),
    codeInput: $('code-input'),
    verifyMsg: $('verify-msg'),

    stickL: $('stickL'),
    stickR: $('stickR'),

    btnL1: $('btnL1'),
    btnL2: $('btnL2'),
    btnR1: $('btnR1'),
    btnR2: $('btnR2'),
    btnTri: $('btnTri'),
    btnCir: $('btnCir'),
    btnCro: $('btnCro'),
    btnSqr: $('btnSqr'),
    btnCreate: $('btnCreate'),
    btnPs: $('btnPs'),
    btnOptions: $('btnOptions'),

    touchpad: $('touchpad'),
    combo: $('tp-combo'),
  };

  if (ROOM) {
    el.gateRoom.textContent = 'ROOM ' + ROOM;
    el.room.textContent = ROOM;
  }

  // ------------------------------------------------------------ scale unit

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const u = Math.min(w / 100, h / 53.33);
    el.root.style.setProperty('--u', u.toFixed(3) + 'px');
  }
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', () => setTimeout(fit, 120));
  fit();

  // ------------------------------------------------------------ state

  const input = {
    mx: 0,
    my: 0,
    ax: 0,
    ay: 0,
    fire: false,
    reload: false,
    dash: false,
    start: false,
    weapon: 0, // -1 previous, +1 next
    pause: false,
    interact: false, // held (F / R3): enter doors, search containers, takedown
    crouch: false, // edge: toggle crouch
    map: false, // edge: open/close the map
  };

  const dpad = { up: false, down: false, left: false, right: false };
  let stickFire = false;
  let r2Fire = false;

  let ws = null;
  let connected = false;
  let gameLive = false;
  let rtt = null;
  let gateOpen = true;
  let verifyOpen = false;
  let verified = false;
  let locked = false;
  let entered = '';
  let lastCode = '';
  let haptics = true;
  try {
    haptics = localStorage.getItem('zworldf.haptics') !== '0';
  } catch {
    /* private mode */
  }

  function renderHaptics() {
    el.hapticTag.textContent = haptics ? 'HAPTICS ON' : 'HAPTICS OFF';
    el.hapticTag.classList.toggle('off', !haptics);
  }
  renderHaptics();

  // ------------------------------------------------------------ socket

  function setLink(text, cls) {
    el.linkText.textContent = text;
    el.link.className = cls || '';
  }

  function connect() {
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    try {
      ws = new WebSocket(`${proto}://${location.host}/ws`);
    } catch {
      setTimeout(connect, 1000);
      return;
    }
    setLink('connecting…', '');

    ws.onopen = () => {
      connected = true;
      setLink(gameLive ? 'connected' : 'waiting for game', gameLive ? 'ok' : '');
      ws.send(JSON.stringify({ t: 'join', role: 'controller', room: ROOM }));
      startPing();
    };

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      switch (msg.t) {
        case 'joined':
          gameLive = !!msg.game;
          setLink(gameLive ? 'connected' : 'waiting for game', gameLive ? 'ok' : '');
          // after a reconnect the code is re-sent automatically; the server forgets verification per socket
          if (!verified && lastCode) tryVerify(lastCode);
          else updateVerifyHint();
          break;
        case 'peer':
          gameLive = !!msg.game;
          if (msg.verified === false && verified) {
            // the game page (re)loaded: this device has to verify again
            verified = false;
            if (lastCode) tryVerify(lastCode);
            else reopenGateForVerify('GAME RESTARTED — ENTER THE CODE');
          }
          setLink(gameLive ? 'connected' : 'waiting for game', gameLive ? 'ok' : '');
          updateVerifyHint();
          break;
        case 'verified':
          if (msg.ok) {
            verified = true;
            setVerifyMsg('VERIFIED ✓', 'ok');
            tap(18);
            setTimeout(closeGate, 320);
          } else {
            verified = false;
            lastCode = '';
            entered = '';
            el.codeInput.value = '';
            renderCode();
            el.codeRow.classList.remove('shake');
            void el.codeRow.offsetWidth;
            el.codeRow.classList.add('shake');
            const failText = !msg.left
              ? 'TOO MANY ATTEMPTS — RELOAD THIS PAGE'
              : `WRONG CODE — ${msg.left} TRIES LEFT`;
            if (!msg.left) {
              locked = true;
              el.codeInput.disabled = true;
            } else {
              tap(30);
            }
            if (!gateOpen) reopenGateForVerify(failText);
            else setVerifyMsg(failText, 'bad');
          }
          break;
        case 'pong':
          if (typeof msg.ts === 'number') rtt = performance.now() - msg.ts;
          break;
        case 'state':
          el.hp.textContent = msg.hp ?? '—';
          el.ammo.textContent = msg.ammo ?? '—';
          el.wave.textContent = msg.wave ?? '—';
          el.score.textContent = msg.score ?? '—';
          if (el.combo) {
            const n = Number(msg.combo) || 0;
            const show = n >= 2;
            if (show) el.combo.textContent = `×${n} COMBO`;
            el.combo.classList.toggle('show', show);
          }
          if (el.touchpad) el.touchpad.classList.toggle('lowhp', typeof msg.hp === 'number' && msg.hp > 0 && msg.hp <= 25);
          if (typeof msg.hp === 'number') {
            const pct = Math.max(0, Math.min(1, msg.hp / 100));
            el.hpFill.style.transform = `scaleX(${pct})`;
            el.hpFill.style.background =
              pct > 0.5 ? 'linear-gradient(90deg, #35c94a, #9dff6a)' : pct > 0.25 ? 'linear-gradient(90deg, #c9861f, #ffc24a)' : 'linear-gradient(90deg, #a81a12, #ff4b3e)';
          }
          break;
        case 'fx':
          buzz(msg.k, msg.p);
          break;
      }
    };

    ws.onclose = () => {
      connected = false;
      gameLive = false;
      verified = false;
      if (locked) {
        setLink('locked', 'bad');
        return;
      }
      setLink('reconnecting…', 'bad');
      updateVerifyHint();
      setTimeout(connect, 700);
    };

    ws.onerror = () => {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    };
  }

  function send(obj) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  let pingTimer = null;
  function startPing() {
    if (pingTimer) return;
    const tick = () => send({ t: 'ping', ts: performance.now() });
    tick();
    pingTimer = setInterval(tick, 1200);
  }

  // ------------------------------------------------------------ haptics

  function buzz(kind, power) {
    if (!haptics || !navigator.vibrate) return;
    const p = typeof power === 'number' ? Math.min(1, Math.max(0.15, power)) : 0.5;
    if (kind === 'hit') navigator.vibrate([18, 22, 34]);
    else if (kind === 'shot') navigator.vibrate(Math.round(6 + p * 8));
    else if (kind === 'pickup') navigator.vibrate([10, 30, 10]);
    else if (kind === 'combo') navigator.vibrate([10, 20, Math.round(12 + p * 24)]);
    else if (kind === 'death') navigator.vibrate([90, 60, 160]);
  }

  function tap(power) {
    if (haptics && navigator.vibrate) navigator.vibrate(power || 8);
  }

  // ------------------------------------------------------------ buttons

  /** pointerdown / pointerup binding with visual pressed state */
  function hold(node, onDown, onUp) {
    if (!node) return;
    const down = (e) => {
      e.preventDefault();
      try {
        node.setPointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
      node.classList.add('pressed');
      if (onDown) onDown();
    };
    const up = () => {
      if (!node.classList.contains('pressed')) return;
      node.classList.remove('pressed');
      if (onUp) onUp();
    };
    node.addEventListener('pointerdown', down, { passive: false });
    node.addEventListener('pointerup', up);
    node.addEventListener('pointercancel', up);
  }

  // shoulders / triggers
  hold(el.btnL2, () => {
    input.dash = true;
    tap(12);
  });
  hold(el.btnR2, () => {
    r2Fire = true;
    tap(6);
  }, () => {
    r2Fire = false;
  });
  hold(el.btnL1, () => {
    input.weapon = -1;
    tap(7);
  });
  hold(el.btnR1, () => {
    input.weapon = 1;
    tap(7);
  });

  // face buttons
  hold(el.btnTri, () => {
    input.weapon = 1;
    tap(7);
  });
  hold(el.btnCir, () => {
    input.dash = true;
    tap(12);
  });
  hold(el.btnCro, () => {
    input.start = true;
    tap(14);
  });
  hold(el.btnSqr, () => {
    input.reload = true;
    tap(8);
  });

  // d-pad: digital movement alternative to the stick
  document.querySelectorAll('.dbtn').forEach((node) => {
    const dir = node.dataset.dir;
    hold(node, () => {
      dpad[dir] = true;
      tap(6);
    }, () => {
      dpad[dir] = false;
    });
  });

  // centre buttons
  hold(el.btnOptions, () => {
    input.pause = true;
    tap(10);
  });
  hold(el.btnCreate, () => {
    haptics = !haptics;
    try {
      localStorage.setItem('zworldf.haptics', haptics ? '1' : '0');
    } catch {
      /* ignore */
    }
    renderHaptics();
    tap(15);
  });
  hold(el.btnPs, () => {
    toggleFullscreen();
  });

  // tapping the touchpad mirror opens the map (classic DualSense touchpad click)
  if (el.touchpad) {
    el.touchpad.addEventListener(
      'pointerdown',
      (e) => {
        input.map = true;
        el.touchpad.classList.add('tap');
        setTimeout(() => el.touchpad.classList.remove('tap'), 180);
        tap(9);
        e.preventDefault();
      },
      { passive: false }
    );
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        if (navigator.wakeLock && navigator.wakeLock.request) await navigator.wakeLock.request('screen');
      } else {
        await document.exitFullscreen();
      }
    } catch {
      /* iPhone Safari and some webviews refuse — fine */
    }
  }

  // ------------------------------------------------------------ sticks

  function makeStick(root, opts) {
    const knob = root.querySelector('.knob');
    const st = { id: null, cx: 0, cy: 0, travel: 1, onMove: opts.onMove };
    let press = null; // pending L3 / R3 click: press the cap and hold still

    const apply = (px, py) => {
      let dx = px - st.cx;
      let dy = py - st.cy;
      const d = Math.hypot(dx, dy);
      const max = st.travel;
      if (d > max) {
        dx = (dx / d) * max;
        dy = (dy / d) * max;
      }
      const nx = dx / max;
      const ny = dy / max;
      const mag = Math.min(1, Math.hypot(nx, ny));
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      st.onMove(nx, ny, mag);
    };

    const endPress = () => {
      if (!press) return;
      clearTimeout(press.timer);
      const fired = press.fired;
      press = null;
      root.classList.remove('clicked');
      if (fired && opts.onStillRelease) opts.onStillRelease();
    };

    const release = () => {
      st.id = null;
      root.classList.remove('active');
      knob.style.transform = 'translate(-50%, -50%)';
      st.onMove(0, 0, 0);
    };

    root.addEventListener(
      'pointerdown',
      (e) => {
        if (st.id !== null) return;
        st.id = e.pointerId;
        const r = root.getBoundingClientRect();
        st.cx = r.left + r.width / 2;
        st.cy = r.top + r.height / 2;
        st.travel = r.width * 0.3;
        root.classList.add('active');
        try {
          root.setPointerCapture(e.pointerId);
        } catch {
          /* ignore */
        }
        if (opts.onStillHold) {
          // press without dragging = clicking the stick (L3 / R3)
          const p = { x0: e.clientX, y0: e.clientY, timer: 0, fired: false, moved: false };
          p.timer = setTimeout(() => {
            if (press !== p || p.moved || st.id === null) return;
            p.fired = true;
            root.classList.add('clicked');
            // a click is not a deflection: recentre the cap and clear the axis
            knob.style.transform = 'translate(-50%, -50%)';
            st.onMove(0, 0, 0);
            opts.onStillHold();
          }, 150);
          press = p;
        } else {
          apply(e.clientX, e.clientY);
        }
        e.preventDefault();
      },
      { passive: false }
    );

    root.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerId !== st.id) return;
        if (press) {
          const moved = Math.hypot(e.clientX - press.x0, e.clientY - press.y0);
          if (!press.fired && moved > 12) {
            // dragged before the click threshold: cancel the stick click, it is a normal drag
            press.moved = true;
            clearTimeout(press.timer);
          } else if (press.fired && moved > 12) {
            // held for R3 (interact) then dragged to aim: stop holding interact, steer the stick
            endPress();
          }
        }
        apply(e.clientX, e.clientY);
        e.preventDefault();
      },
      { passive: false }
    );

    const end = (e) => {
      if (e.pointerId !== st.id) return;
      endPress();
      release();
      e.preventDefault();
    };
    root.addEventListener('pointerup', end, { passive: false });
    root.addEventListener('pointercancel', end, { passive: false });
    root.addEventListener('lostpointercapture', () => {
      if (st.id !== null) {
        endPress();
        release();
      }
    });
  }

  let stickX = 0;
  let stickY = 0;

  makeStick(el.stickL, {
    onMove: (x, y, m) => {
      const dz = 0.14;
      if (m < dz) {
        stickX = 0;
        stickY = 0;
        return;
      }
      const scaled = (m - dz) / (1 - dz) / m;
      stickX = x * scaled;
      stickY = y * scaled;
    },
    // L3 click (left stick pressed without dragging) = crouch toggle
    onStillHold: () => {
      input.crouch = true;
      el.stickL.classList.toggle('lit');
      tap(9);
    },
  });

  makeStick(el.stickR, {
    onMove: (x, y, m) => {
      if (m < 0.12) {
        input.ax = 0;
        input.ay = 0;
        stickFire = false;
        return;
      }
      input.ax = x;
      input.ay = y;
      // hysteresis so the trigger does not chatter at the threshold
      if (!stickFire && m > 0.52) stickFire = true;
      else if (stickFire && m < 0.38) stickFire = false;
    },
    // R3 hold (right stick pressed without dragging) = interact (F): doors, containers, takedowns
    onStillHold: () => {
      input.interact = true;
      tap(6);
    },
    onStillRelease: () => {
      input.interact = false;
    },
  });

  // ------------------------------------------------------------ send loop

  let lastSent = 0;

  function loop(now) {
    requestAnimationFrame(loop);

    if (rtt !== null) {
      el.latency.textContent = Math.round(rtt) + ' ms';
      el.latency.style.color =
        rtt < 60 ? 'rgba(132,255,106,0.6)' : rtt < 140 ? 'rgba(255,200,80,0.75)' : 'rgba(255,90,75,0.85)';
    }

    if (!connected) return;
    if (now - lastSent < 12) return; // cap ~83 Hz, above any phone refresh rate
    lastSent = now;

    if (!verified) {
      // unverified devices must not drive the game — drop queued presses
      input.reload = false;
      input.dash = false;
      input.start = false;
      input.pause = false;
      input.weapon = 0;
      input.interact = false;
      input.crouch = false;
      input.map = false;
      return;
    }

    // movement: D-pad wins when touched, otherwise the left stick
    let mx = stickX;
    let my = stickY;
    const dxp = (dpad.right ? 1 : 0) - (dpad.left ? 1 : 0);
    const dyp = (dpad.down ? 1 : 0) - (dpad.up ? 1 : 0);
    if (dxp || dyp) {
      mx = dxp;
      my = dyp;
      const m = Math.hypot(mx, my);
      if (m > 1) {
        mx /= m;
        my /= m;
      }
    }

    send({
      t: 'in',
      mx: +mx.toFixed(3),
      my: +my.toFixed(3),
      ax: +input.ax.toFixed(3),
      ay: +input.ay.toFixed(3),
      f: stickFire || r2Fire ? 1 : 0,
      r: input.reload ? 1 : 0,
      d: input.dash ? 1 : 0,
      s: input.start ? 1 : 0,
      w: input.weapon,
      p: input.pause ? 1 : 0,
      i: input.interact ? 1 : 0,
      c: input.crouch ? 1 : 0,
      m: input.map ? 1 : 0,
    });

    input.reload = false;
    input.dash = false;
    input.start = false;
    input.weapon = 0;
    input.pause = false;
    input.crouch = false;
    input.map = false;
  }
  requestAnimationFrame(loop);

  // ------------------------------------------------------------ gate / verification / fullscreen / wake lock

  function closeGate() {
    if (!gateOpen) return;
    gateOpen = false;
    el.gate.classList.add('gone');
    setTimeout(() => el.gate.classList.add('hidden'), 320);
  }

  async function goImmersive() {
    await toggleFullscreen();
  }

  function renderCode() {
    const boxes = el.codeRow.querySelectorAll('i');
    boxes.forEach((b, i) => {
      b.textContent = entered[i] || '';
      b.classList.toggle('filled', !!entered[i]);
    });
  }

  function setVerifyMsg(text, cls) {
    el.verifyMsg.textContent = text;
    el.verifyMsg.className = 'verify-msg' + (cls ? ' ' + cls : '');
  }

  function updateVerifyHint() {
    if (!verifyOpen || verified) return;
    if (locked) return;
    if (!connected) setVerifyMsg('RECONNECTING…', 'bad');
    else if (!gameLive) setVerifyMsg('WAITING FOR THE GAME PAGE…');
    else setVerifyMsg('CODE IS SHOWN ON THE GAME SCREEN');
  }

  function reopenGateForVerify(text) {
    gateOpen = true;
    verifyOpen = true;
    el.gate.classList.remove('hidden', 'gone');
    el.verify.classList.remove('hidden');
    el.gateMsg.classList.add('hidden');
    if (text) setVerifyMsg(text, 'bad');
    else updateVerifyHint();
    try {
      el.codeInput.focus();
    } catch {
      /* ignore */
    }
  }

  function openVerify() {
    if (verifyOpen || locked) return;
    verifyOpen = true;
    el.verify.classList.remove('hidden');
    el.gateMsg.classList.add('hidden');
    updateVerifyHint();
    try {
      el.codeInput.focus();
    } catch {
      /* ignore */
    }
  }

  function tryVerify(code) {
    const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (c.length !== 4) return;
    lastCode = c;
    if (!ws || ws.readyState !== 1) {
      setVerifyMsg('NOT CONNECTED — RECONNECTING…', 'bad');
      return;
    }
    setVerifyMsg('CHECKING…');
    send({ t: 'verify', code: c });
  }

  el.codeInput.addEventListener('input', () => {
    entered = el.codeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    el.codeInput.value = entered;
    renderCode();
    if (entered.length === 4) {
      if (!verified) tryVerify(entered);
    } else if (!locked) {
      updateVerifyHint();
    }
  });

  el.codeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (entered.length === 4) tryVerify(entered);
    }
  });

  el.gate.addEventListener(
    'pointerdown',
    (e) => {
      if (verifyOpen) {
        // keep the hidden input focused when the panel itself is tapped
        if (e.target !== el.codeInput) {
          e.preventDefault();
          try {
            el.codeInput.focus();
          } catch {
            /* ignore */
          }
          if (!verified && !locked) updateVerifyHint();
        }
        return;
      }
      if (locked) return;
      e.preventDefault();
      goImmersive();
      openVerify();
      tap(10);
    },
    { passive: false }
  );

  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stickX = 0;
      stickY = 0;
      input.ax = 0;
      input.ay = 0;
      stickFire = false;
      r2Fire = false;
      input.interact = false;
      dpad.up = dpad.down = dpad.left = dpad.right = false;
      document.querySelectorAll('.pressed, .clicked, .active, .tap').forEach((n) => n.classList.remove('pressed', 'clicked', 'active', 'tap'));
    }
  });

  window.addEventListener('beforeunload', () => {
    if (ws) {
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
  });

  connect();
})();
