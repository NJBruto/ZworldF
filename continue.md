# ZWORLDF — continue.md

Working memory for this project. **Update this file whenever something important changes**
(new feature, protocol change, port/URL change, bug fixed, pending work).

_Last updated: 2026-12-20 — home screen, device pairing with 4-char verification code, settings;
pause is game-only and reload always lands on home. Verified via test4.js + ws-verify.js, 0 errors._

---

## What this is

Top-down zombie survival shooter (HTML5 canvas) played on a computer/tablet screen.
The **phone is the controller**: the game page (home screen → Play Single Player) shows a QR code
and a 4-character verification code, the phone scans it, types the code to get verified, and then
streams input over a WebSocket relayed by the Node server.

Flow: **home** (`#home`: Play Single Player / Multiplayer coming soon / Settings) → **pair**
(`#pair`: QR + room + 4-char code; CONTINUE disabled until a device verifies, auto-advances 0.9 s
after verification) → **ready** (`#start`: press ✕ / START) → **play** → paused/dead overlays
(Quit to Menu / Menu available). Reload or first open always lands on home.

- Transport: **Node + Express + `ws`** (NOT `python3 -m http.server` — that can't relay input).
  Input is pushed at display refresh rate (~60–83 Hz); RTT measured at 3–8 ms on LAN.
- No game assets: everything is procedural canvas 2D + WebAudio-synthesised SFX.

## Run

```bash
npm install          # express, ws, qrcode
npm start            # http://localhost:3000  (auto-increments port if 3000 is busy)
npm run dev          # node --watch server.js
```

- Server binds `0.0.0.0`; LAN IP printed at startup. Current LAN: `10.55.146.120:3000`.
- `/` and `/game` → game page. `/c/<ROOM>` → phone controller.
  `/api/session[?room=]` → `{room, code, url, qr, controllers, verified, gameConnected}`.
- Editing anything under `public/` hot-reloads open pages (SSE `/__lr`, `/__lr.js`).
- The game page never auto-starts from the URL: there is **no `?autostart` hook** (removed — it was
  the one path that started a run without input). `window.ZWORLDF.kioskStart()` is a console/test-only
  helper (sets `S.kiosk = true` and calls `startRun()`).
- Restarting the server: `cd` to project, `(npm start > /tmp/opencode/zworldf.log 2>&1 &)`.
  Do NOT kill via `pgrep -f "server[.]js" | xargs kill` in a shell whose own command line contains
  `server.js` (e.g. `node --check server.js` in the same `&&` chain) — pgrep matches that shell too and
  kills it; use `pgrep -f "^node server\.js$"` or check PIDs first.

## Files

| File | Role |
|---|---|
| `server.js` | Express static + routes, room registry, WS relay (`/ws`), QR generation (PNG data URL + terminal), hot reload (fs.watch → SSE), auto free port |
| `package.json` | deps: express, qrcode, ws |
| `public/game.html` | game page: canvas, HUD, corner QR, overlays: `#home`, `#pair`, `#settings`, `#start` (ready), `#dead`, `#paused` |
| `public/css/style.css` | game page styles (incl. home menu, pairing, settings panel, `#fps`) |
| `public/js/game.js` | entire game: loop, world, weapons, zombies, waves, pickups, particles, audio, input merge, net, screens/pairing, settings |
| `public/controller.html` | DualSense-style phone pad (landscape) + gate with 4-box code entry (`#gate-verify`, `#code-input`, `#code-row`) |
| `public/css/controller.css` | controller layout; sizes derive from CSS var `--u` (set in JS) |
| `public/js/controller.js` | touch handling, sticks (pointer capture), button bindings, send loop, latency probe, haptics, fullscreen |
| `continue.md` | this file |
| `README.md` | operator docs: run, controls, gameplay, troubleshooting |

Test harness (outside repo, not shipped): `/tmp/opencode/harness/` (puppeteer-core + cached Chrome at
`/home/njbruto/.cache/puppeteer/chrome/linux-156.0.8078.47/chrome-linux64/chrome`).
- `test4.js` — **current** end-to-end test: boot→home, pause keys ignored on home, settings
  (volume/fps persist), Single Player→pair screen (QR, code format, CONTINUE disabled), phone gate →
  code panel, wrong code rejected, right code → verified → gate closes → ready screen → ✕ starts,
  stick move, R2 fire, Options pause/resume, quit to menu, Options/P/Esc ignored on home, re-pair
  auto-continue, death saves BEST, ✕ restarts, reload mid-run → home. Two browser instances
  (game 1280×800, phone 892×412 landscape).
- `ws-verify.js` — raw WS protocol test: unverified `in` dropped, wrong code → `left`, correct code
  (case/space-insensitive) → `{ok:true}` + `peer.verified`, input passes after verify, 5 wrong tries
  closes socket (4003), verified controller leaving drops `verified` to 0.
- `test3.js` — older pad-only test for the pre-home flow (expects ✕ to start directly from the menu,
  no code). Superseded by `test4.js`; pad-only details (D-pad, weapon cycle, reload, dash, haptics,
  portrait hint) are there if needed.
- `keyboard.js` — keyboard mode: `PLAY WITH KEYBOARD` under the QR (position/width), ready screen,
  Enter starts, badge `KEYBOARD`, corner QR hidden, WASD/mouse/R control, P/Enter pause, quit clears
  the mode, death restart keeps it, 0 console errors.
- `phone-smoke.js` — phone path regression after the keyboard option: verify → ready → ✕ start →
  drop → reconnect panel + new code → new phone verifies → ✕ resumes, 0 console errors.
- `gun.js` — weapon HUD figure: starts a kiosk run, screenshots all four profiles, verifies the canvas
  has real drawn pixels, recoil/muzzle-flash and reload frames, empty-mag tint, HUD hidden on menus,
  0 console errors.
- `disconnect.js` — controller-drop regression: verified phone closed mid-run → game pauses
  (`G.mode='paused'`, `G.disc=true`), `#disc` overlay shows QR + room + a **new** 4-char code matching
  `/api/session`, old code rejected, P/Enter/Space can't resume, new phone + new code → `#paused`
  overlay ("Device reconnected…"), ✕ resumes and R2 fires; drop from a manual pause also enters disc
  mode and rotates again; QUIT TO MENU works from `#disc`.
- `reload.js` — reload/boot regression: `?autostart=1` URL stays on home, reload mid-run with verified
  phone stays on home for 5 s (never auto-starts/pauses) while the phone auto re-verifies, Single
  Player auto-continues afterwards, reload while paused → home, brand-new tab → home with 0 verified,
  menu canvas is a flat dark backdrop (no world drawn).
- `stress.js` — 60+ zombies, sustained mouse fire, wave clear → next wave, fps, errors; starts via
  `ZWORLDF.kioskStart()` on `/`.
- Test extras on the game page: `window.ZWORLDF.{state, session, settings, start, kioskStart, showScreen, spawn(type,n)}`.
  **Uses two browser instances** (one per "device"): background tabs freeze rAF, so one browser cannot
  simulate both sides.

## Networking protocol (`/ws`)

Join: client sends `{t:'join', role:'game'|'controller', room:'ABC123'}`.
Rooms are created by `/api/session` (6 hex chars). A client arriving with an unknown code
gets a room with **that exact code** (`ensureRoom`) so halves never land in different rooms.

| Direction | Message |
|---|---|
| controller → game | `{t:'in', mx,my, ax,ay, f:0/1, r:0/1, d:0/1, s:0/1, w:-1/0/1, p:0/1}` — **dropped by server unless the socket is verified** |
| controller → server → controller | `{t:'verify', code}` → `{t:'verified', ok:true}` or `{t:'verified', ok:false, left}` |
| controller → server → controller | `{t:'ping', ts}` → `{t:'pong', ts, srv}` (RTT shown on phone) |
| game → controllers | `{t:'state', hp, ammo, wave, score, kills, st}` (10 Hz) |
| game → controllers | `{t:'fx', k:'hit'|'shot'|'pickup'|'death', p}` (haptics, throttled 55 ms) |
| server → game | `{t:'peer', n:<controllers>, verified:<verified>, joined?}` |
| game → server | `{t:'newcode'}` → rotates `room.code = makePairCode()` (intercepted, **never** broadcast to controllers) |
| server → game | `{t:'code', code}` — the rotated code (game updates `S.code`) |
| server → game | `{t:'joined', room, role:'game', code, peers, verified:0}` — a game join/reload always resets `room.verified` first |
| server → controllers | `{t:'peer', game:bool, n, verified?:false}` (`verified:false` = game page (re)loaded, device must re-verify) / `{t:'joined', room, role:'controller', game:bool}` |

Input fields: `mx,my` move stick; `ax,ay` aim stick; `f` fire; `r` reload edge; `d` dash edge;
`s` start edge; `w` weapon cycle edge (+1 next / −1 prev); `p` pause edge.

Pairing code: 4 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`), guaranteed at least one
letter + one digit, generated per room (`room.code`). `/api/session` and the game `joined` message
carry it; controllers never receive it. 5 wrong `verify` attempts → socket closed with 4003
(phone sets `locked` and stops reconnecting). Verification is per WS socket and **per game page
load**: when a game socket joins, the server clears `room.verified`, reports `verified: 0` to the game
and sends `{t:'peer', game:true, n:1, verified:false}` to controllers; a verified phone reacts by
re-sending its remembered `lastCode` automatically (invisible re-verify) or, if it has none, reopening
the gate/verify panel. Controllers also re-send `lastCode` on reconnect, and the phone's send loop
refuses to send `in` while `!verified`.

## Phone controller → game action map (DualSense-style)

| Pad | Action |
|---|---|
| Left stick / D-pad | Move (D-pad overrides stick while touched) |
| Right stick | Aim; push past ~0.52 to fire (hysteresis 0.38) |
| R2 | Fire (hold) |
| L2, ○ | Dash |
| □ | Reload |
| L1 / R1, △ | Previous / next owned weapon |
| ✕ | Start / restart / resume |
| Options ≡ | Pause / resume |
| Create ⧉ | Toggle haptics (persisted in `localStorage` `zworldf.haptics`) |
| PS | Fullscreen toggle + wake lock |
| Touchpad | Mirrors game state (HP bar, ammo, wave, score) |

Phone layout is landscape; portrait shows a "rotate your phone" overlay. First tap on the gate
requests fullscreen and opens the code entry (4 boxes over a hidden `#code-input`, auto-submits at
4 chars); the gate closes 320 ms after `{t:'verified', ok:true}`. Keyboard fallback: WASD, mouse
aim/click fire, R reload, Space dash, Tab / 1–4 weapon, P/Esc pause, Enter start, Q toggle QR (in-game only).
Native gamepad (standard mapping): L-stick move, R-stick aim, R2 fire, □ reload, ○/L2 dash,
L1/R1 weapon, ✕ start, Options/Create pause, D-pad move.

## Game design constants (`public/js/game.js`)

- World 3600×3600, camera zoom 1.3, player speed 238, dash 980 px/s for 0.15 s (cd 1.9 s), HP 100.
- Weapons: pistol (∞ reserve), smg, shotgun, rifle — pickups grant weapon + 3 mags.
- Zombies: walker (58 hp), runner (36 hp, fast), brute (300 hp, from wave 3). HP scales +7%/wave.
- Waves: `round(7 + wave*3.4)` spawns, 4.2 s intermission, +18 HP and an ammo drop on clear, weapon drop every 2nd wave.
- Pickups: 10% ammo, 6% med (+35 HP), 4% weapon.

## Decisions / gotchas

- Game is client-authoritative; server only relays. Latency = WS hop + 1 frame.
- One-shot actions (`reload`, `dash`, `start`, `pause`, `weapon`) are consumed from `ctrl` in
  `readInput()` regardless of `ctrlLive`; only continuous values (sticks, `fire`) require a live
  controller. The keyboard writes the same `ctrl` flags, so gating edges on `ctrlLive` breaks
  keyboard play when no phone is attached.
- Player starts with **only the pistol**; other weapons' mags/reserves start at 0 and are granted by
  weapon pickups (`collect` sets `mag = w.mag`, `res += 3 mags`). Do not refill starting mags —
  `ownsWeapon()` keys off `mag>0 || res>0`, so full starting mags would hand out free guns.
- Controller pad is laid out in % of viewport + sizes in `calc(var(--u)*N)`, where JS sets
  `--u = min(vw/100, vh/53.33)`. Key positions (landscape): triggers top 1.2% at the corners, L1/R1
  top 9% at 15.5% from each side, D-pad left 15.5% top 20%, face diamond right 15.5% top 19%,
  sticks bottom 6% at 3.2% from the sides, touchpad top 7.4% centred, centre row top 26.5%.
  Safe-area insets (`--sl/--sr`) added to left/right offsets. Portrait shows `#rotate` overlay.
- Screens live in `S.screen` = `home | pair | settings | ready | play`. `G.mode` stays
  `ready | playing | paused | dead`. `showScreen(name)` toggles `#home/#pair/#settings/#start` and,
  when browsing, hides `#dead/#paused/#hud`. `G.mode` is only `playing` on the `play` screen.
- **Pause is a game-only action.** In `ready` mode `update()` ignores `input.pause` entirely; only
  `input.start` navigates (home → pair; pair → ready if `S.verified > 0`; ready → `startRun()`).
  `togglePause()` also guards `G.mode === 'playing' && S.screen === 'play'`. On dead, start/pause
  restart after 450 ms (`G.deadAt`). On home/pair/settings, Options/P/Esc do nothing.
- **Controller disconnect = paused + rotated code**: when `S.verified` drops from >0 to 0 while
  `G.mode` is `playing` or `paused` (and not kiosk), `enterDisconnectPause()` sets
  `G.mode='paused'`, `G.disc=true`, hides `#paused`, shows `#disc` (full-screen overlay: QR, room,
  `#disc-code`, `#disc-status`, QUIT TO MENU), hides the corner `#qr-panel`, and calls
  `rotateCode()` (`S.code=''`, sends `{t:'newcode'}`, applies `{t:'code'}`). `togglePause()` refuses
  to resume while `G.disc && S.verified<=0 && !S.kiosk` (keyboard/gamepad included). When a device
  re-verifies, `leaveDisconnectPause()` clears `G.disc`, hides `#disc`, shows `#paused` with
  `#pause-msg = "Device reconnected — press ✕ …"` and sends a paused state snapshot; ✕/P/Enter then
  resumes. `G.disc` is cleared by `startRun()`/`resetRun()`/browsing screens.
- **Disconnect detection**: clean WS close is instant; dead sockets are culled by the server heartbeat
  (`ws.ping` every 4 s, terminate on missed pong → up to ~8 s). Phone reconnects auto-send their
  remembered `lastCode`, which is now stale → rejected (`WRONG CODE — 4 TRIES LEFT`, `lastCode`
  cleared, gate reopens) and the player types the new code from `#disc`.
- **`newcode` interception**: the server's game branch handles `{t:'newcode'}` before the generic
  game→controllers broadcast so the code is never leaked to phones.
- **Weapon figure (HUD)**: `.hud-right` has a 440×180 `#gun-fig` canvas above the ammo row, drawn at
  2× into a 220×90 logical space by `drawGun()` (called at the end of `updateHud`, so only during
  play). `GUN_SHAPES` holds a side profile (pistol/smg/shotgun/rifle) with a muzzle `tip`; the drawing
  applies recoil (`p.kick`), muzzle flash (`p.muzzle`), reload dip/fade (`p.reloading`/`reloadT`),
  idle bob (`G.time`), an ammo tick bar, and an empty-mag red tint. A rounded translucent backing
  plate keeps it readable over the world. It is a plain side profile pointing right — the player's
  actual aim direction is unaffected.
- **Keyboard mode (`S.keyboard`)**: `#pair-keyboard` (dashed button under the QR, same width as the QR
  column) sets `S.keyboard = true`, updates the badge and calls `showScreen('ready')`; the ready
  message switches to "Keyboard mode — press ENTER or click START to begin". `startRun()` shows the
  `KEYBOARD` badge, `updateQrPanel()` treats it as paired (no corner QR), and `enterDisconnectPause()`
  returns early so a controller drop never gates a keyboard run. `quitToMenu()` and the Single Player
  button clear `S.keyboard`; death restart keeps it. Phone pairing (CONTINUE gated on verification)
  is untouched.
- **Boot and reload always land on home**: `resetRun()` sets `G.mode='ready'`, boot calls
  `showScreen('home')` and explicitly hides `#paused/#dead/#hud`. No state persists across reload:
  `?autostart` was removed, `pageshow` (`e.persisted`, bfcache/tab restore) resets to home, the game
  WS join revokes existing device verification (phone auto re-verifies), and on `ready` mode
  `render()` paints only a flat dark backdrop (no world/player behind menus). Only
  `sessionStorage['zworldf.room']` reuses the room code.
- **Pairing/verification (game side)**: `S.code` from `/api/session` + `joined.code`; `S.verified`
  comes only from the live WS (`joined`/`peer`) — not from `/api/session`. `setVerified(n)` updates badge/QR status,
  auto-advances pair→ready 0.9 s after verify, sends ready→pair if the device drops before the run,
  and auto-pauses a running game if verified drops to 0 (corner QR reappears). `refreshPair()` fills
  `#pair-code` boxes, status text, and enables `#pair-continue` only when `S.verified > 0`.
- Corner `#qr-panel` is hidden on home/pair/settings; in game it only shows when `S.verified === 0`
  or manually toggled with Q (`S.qrManual`, reset on `startRun`). Primary QR is the big one on `#pair`.
- Settings (`localStorage` `zworldf.settings` JSON `{vol, shake, fps}`): volume scales
  `Audio2.master.gain = vol/100 * 0.28`; shake off zeroes the camera offset in `render()`;
  FPS updates `#fps` every 500 ms. Best score in `localStorage` `zworldf.best` (updated in `die()`,
  shown on home/settings and as a BEST row on the death screen; reset in settings).
- `Quit to Menu` on the pause overlay and `MENU` on the death overlay call `quitToMenu()`
  (`G.mode='ready'`, `resetRun()`, `showScreen('home')`). Re-entering Single Player with a still
  verified device shows the pair screen briefly (`DEVICE VERIFIED — CONTINUING…`) then ready.
- HP bar colour switches green → orange → red by ratio; phone touchpad mirrors HP bar/ammo/wave/score.
- Glow effects use additive `globalCompositeOperation='lighter'` circles instead of `shadowBlur` (cheaper).
- Vignette is pre-rendered to an offscreen canvas at resize and blitted; grid is a 96px pattern.
- Headless test FPS is ~15–32 (software rasterization, no GPU) — not representative of real hardware.
- `fs.watch` recursive hot reload works (verified via `/__lr` SSE) and can cause surprise reloads
  while editing during a live session.
- `pkill -f "node server.js"` also matches the invoking shell command — kill by PID or
  `pgrep -f "server[.]js"` instead.
- Chrome gotchas seen in tests: background tabs freeze rAF and CSS transitions (bring tab to front
  or use two browser instances); headless multi-page runs occasionally die from sandbox OOM (3.7 GB RAM).

## Status

Done & verified (`test4.js`, `ws-verify.js`, `stress.js`, `reload.js`, `disconnect.js`, `gun.js`,
`keyboard.js`, `phone-smoke.js`, 0 console errors):
- **Keyboard option**: `PLAY WITH KEYBOARD` under the pairing QR starts a controller-free run on
  keyboard + mouse (`KEYBOARD` HUD badge, no code, no disconnect pause).
- **Weapon HUD figure**: bottom-right gun profile for every weapon with recoil, muzzle flash, reload
  dip, ammo bar, empty tint; drawn only while playing and hidden with the HUD on menus.
- **Controller disconnect**: auto-pauses the run, rotates the 4-char code server-side, shows the
  full-screen `CONTROLLER DISCONNECTED` QR + new code; old code rejected; no resume until re-verified;
  reconnect keeps the game paused until ✕; verified drop is detected for both playing and paused
  states (heartbeat 4 s).
- **Home screen**: Play Single Player / Multiplayer (disabled, COMING SOON) / Settings; best score;
  loads and reloads always land on home; pause actions ignored on home/pair/settings.
- **No self-starting on reload/open**: `?autostart` removed; a game page load/reload revokes device
  verification server-side (the phone silently re-verifies) so a reloaded game never inherits live
  control; `render()` shows only a dark backdrop on menus; bfcache restore (`pageshow`) resets to home.
  `reload.js` proves a run never starts by itself for 5 s after reload, both mid-run and while paused.
- **Settings**: volume (applies to WebAudio master gain), screen shake, FPS counter, reset best;
  persisted in `localStorage`.
- **Pairing**: Single Player → QR + room + 4-char code (letters+digits, unambiguous alphabet),
  CONTINUE disabled until verified; phone gate → tap → 4-box code entry → wrong code rejected
  (`WRONG CODE — N TRIES LEFT`, boxes cleared, shake) → right code accepted (case-insensitive,
  auto-submit) → gate closes → game auto-advances to ready → ✕ starts.
- **Server enforcement**: unverified controller input dropped (raw WS test), 5 wrong tries closes
  the socket, verified drop immediately downs `verified` count and pauses a running run.
- **Quit/reload**: pause → QUIT TO MENU, death → MENU; reload mid-run (even with phone connected)
  returns to home, not to a paused game.
- DualSense-style pad + all pad actions (stick, D-pad, R-stick aim/fire, R2, L1/R1/△, □, ○, Options,
  Create haptics, PS fullscreen, touchpad mirror), keyboard/mouse and physical gamepad mappings.
- Game loop: movement, shooting, pickups, zombie kill → drops, wave clear → intermission → next wave.
- Hot reload verified (touch under `public/` → SSE `data: reload`).
- `README.md` and this file updated.

Possible next steps (not requested yet):
- Multiplayer, weapon icons on the pad, more enemy types, an on-screen legend of the pad mapping
  in the pause overlay, a settings option for controller sensitivity.
