# ZWORLDF — continue.md

Working memory for this project. **Update this file whenever something important changes**
(new feature, protocol change, port/URL change, bug fixed, pending work).

_Last updated: 2026-12-23 (round 4) — dual-inventory container searching (12-slot BACKPACK + 12-slot CHEST overlay, pad D-pad/L1/R1/✕/△/□/○/Options + mouse click-to-take/use + keyboard controls); loot now rolls into container inventory (food, medkits, ammo, weapon crates) with stacking, sorting, moving/swapping, dropping to ground pickups and reopening searched chests while items remain; phone controller cleaned up to classic pad only (removed Create haptics, PS fullscreen and topbar haptic tag; Options is the only centre button, haptics always enabled); phone Triangle sends dedicated `tr` field (no longer reuses `w`). Harnesses: `new.js` 35 checks incl. 5 phone/mouse inventory checks and removed-button layout check, `final.js` 18 checks incl. F-open dual inventory and map-from-inventory. Verified: `new.js` 35/35, `final.js` 18/18, `node --check` clean, 0 console/page errors; screenshots `/tmp/opencode/inv-*.png`, `/tmp/opencode/new-inventory-*.png`, `/tmp/opencode/controller-after.png` (1024×600 overlay fits without scroll)._

_Superseded notes below refer to the phone `F/C/M` buttons / `#extra-row` and `phone-features.js` /
`disconnect.js` — those buttons are gone; the harness now lives in `/home/njbruto/.cache/zworldf-harness/`
and the old `features.js` / `phone-features.js` / `disconnect.js` scripts were replaced by `final.js`
(18 checks) + `new.js` (35 checks). Earlier round 3 noted Create/PS pad extras; round 4 removed those too._

---

## Round 4 — dual-inventory search + controller cleanup (active design)

- **Phone pad**: only real DualSense controls remain. Removed `#btnCreate` (haptics toggle),
  `#btnPs` (fullscreen), `#haptic-tag` and their JS/CSS; `#btnOptions` is the sole centre-row button.
  Haptics have no user switch (always fire on supported phones). `controller.js` keeps `tri` as a
  one-shot edge in `input`, sends payload field `tr: 1` (the game reads `msg.tr` — `msg.t` is the
  message type), resets it in the send loop and on unverified/visibility reset. L3/R3 stick clicks,
  touchpad mirror/tap map, pairing, fullscreen-on-gate, wake lock and all existing haptics stay.
- **Item model** (`G.player.inv`, container `c.inv`): 12 slots each (`INV_SLOTS=12`, 4 columns ×
  3 rows). Item objects `{kind, qty, id?}`: `weapon` (crate, id smg/shotgun/rifle, stack max 1,
  unlock/equip or +2 mags reserve; auto-ammo on first unlock), `ammo` (stack max 5; use adds one mag
  to each owned non-pistol gun, requires a gun), `med` (stack max 5; use heals 35), `food` (stack
  max 5; use heals 15 or +20 score at full HP). Player starts with one medkit (slot 0). Weapon crates
  also include rifle/shotgun/smg from random container loot.
- **Container loot lazily generated** in `ensureContainerLoot(c)` on first open into `c.inv` (no
  immediate heal/ammo/weapon grant anymore). Garage odds: ammo ×2 (<.40), weapon (<.55), food 1–2
  (<.82), medkit (<.90), else empty. Other buildings: food 1–2 (<.50), ammo (<.68), weapon (<.72),
  medkit (<.82), else empty. First `searchContainer(c)` marks `c.searched`, adds +5 score, opens the
  overlay. Searched containers with items remain focusable (`OPEN <label>` prompt, shorter 0.3 s
  hold); only fully emptied searched containers are skipped and draw an X. `G.focus.key` now
  includes container coords, focus labels update to OPEN/SEARCH.
- **Overlay/state**: `#inv` in `index.html` (24 buttons built by `buildInventoryDom`), CSS in
  `style.css`; state on `S`: `invOpen`, `invWasPlaying`, `invC`, `invCursor {side,idx}`, `invHeld`,
  `inv` latches/nav-repeat. Opening pauses gameplay (`G.mode='paused'`), clears focus/prompt, hides
  pause/disc overlays, shows BACKPACK and CHEST grids, loadout strip (HP + owned weapons/mag/res),
  chest cap/note, detail line, toast. Closing resumes only if it paused a playing run and grants
  `invuln = max(invuln, 0.6)`. `S.inv` latches edge actions (✕, △, □, ○, L1/R1, Options) and D-pad /
  left-stick / keyboard navigation with 310 ms initial repeat then 105 ms.
- **Controls in overlay**: D-pad/stick/arrows (8-column row across both panels, wraps; up/down wraps
  3 rows) moves cursor; L1/R1 toggles panel; ✕ = take from chest / use backpack item / place or swap
  held; △ = hold selected item or cancel hold; □ = drop selected or held item to ground; ○ = sort
  active panel by weapon → ammo → med → food merging stacks; Options closes. Mouse click chest slot =
  take, click backpack slot = use, click with held = place/swap; right-click = drop; selection follows
  real pointermove only (no pointerenter, so a parked TV mouse cannot steal the initial controller
  selection). Keyboard: arrows/WASD move, Tab/Shift+Tab panel, Enter/Space confirm, T move/cancel,
  R drop, Shift sort, Esc/P close; Space dash suppressed while overlay open. TV page mouse click-to-take
  is covered in `new.js`.
- **Held rearrange rules**: holding leaves item visible/ghosted at origin; placing on empty moves it;
  placing matching stackable item with room merges (reports leftover); placing on occupied different
  item swaps slots; pressing △ again or placing back at origin cancels/returns. Close/Options cancels
  hold without dropping. Sorting while holding cancels held then sorts. Dropping while holding drops
  origin item and clears held.
- **Drop to ground + pickup**: `inventoryDropItem` pushes `G.pickups` entry `{type:'item', item, life:240,
  noCollect:true}` at `inventoryDropSpot()` (tries 36 px around player facing/perp/back, fallback player
  pos). `updatePickups` ignores item pickup while `noCollect`; clears it once player is >120 px away;
  after arming, normal 90 px magnet + 26 px collect calls `addStackToInv(p.inv, item)`, removes pickup
  when stack fits (or decrements remaining qty), floats `+ITEM ×N`; if backpack full floats `BACKPACK
  FULL` (throttled hint) and leaves pickup. `drawPickups` renders item pickups with item glyph/color
  and `ITEM_GLYPH` (`≡`-style ammo? actual `▥`, `✚`, `◒`, weapon short tags SMG/SG/AR) via text glyphs.
- **Pause/map/disconnect integration**: `update()` intercepts `S.invOpen` after map check; map tap
  while inventory open closes inventory then opens map (preserves old final regression flow of F search
  → M opens map). `showScreen`, `resetRun`, `die`, `openMap`, `enterDisconnectPause` all close an open
  inventory safely (silent for transitions); `showScreen` still clears menus; `resetRun` sets
  `S.invWasPlaying=false` and hides overlay. Debug API now exposes `searchContainer` and
  `closeInventory` in addition to prior map/world helpers.
- **Controller/trim**: `public/controller.html` removed extra centre buttons and haptic tag;
  `controller.css` removed `.mini.ps` etc. Visual verified `/tmp/opencode/controller-after.png`: one
  Options button centered under touchpad, full pad still fits 844×390.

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
  helper (sets `S.kiosk = true` and calls `startRun()`). `quitToMenu()` and the home page's
  SINGLE PLAYER button both clear `S.kiosk`, so a debug/kiosk run can never leak "paired" state
  into a later phone-paired run (it would otherwise silently disable the disconnect pause).
- Restarting the server: `cd` to project, `(npm start > /tmp/opencode/zworldf.log 2>&1 &)`.
  Do NOT kill via `pgrep -f "server[.]js" | xargs kill` in a shell whose own command line contains
  `server.js` (e.g. `node --check server.js` in the same `&&` chain) — pgrep matches that shell too and
  kills it; use `pgrep -f "^node server\.js$"` or check PIDs first.

## Files

| File | Role |
|---|---|
| `server.js` | Express static + routes, room registry, WS relay (`/ws`), QR generation (PNG data URL + terminal), hot reload (fs.watch → SSE), auto free port |
| `package.json` | deps: express, qrcode, ws |
| `public/index.html` | game page: canvas, HUD (`#combo` badge under score/kills), minimap, corner QR, `#interact` prompt, `#stance`, overlays: `#home` (extra row: `#home-map` + `#home-help`), `#pair`, `#settings` (vol, shake, fps, music), `#help` (field guide), `#start` (ready), `#dead`, `#paused` (with MAP + `#pause-stats`), `#disc`, `#map` (MAP overlay), `#fade` |
| `index.html` (repo root) + `.nojekyll` | GitHub Pages entry: redirects to `public/index.html` (static hosting has no WS relay; keyboard mode/menus/map still work) |
| `public/css/style.css` | game page styles (incl. home menu, pairing, settings, minimap, interact prompt, map overlay, `#fade`, `#fps`) |
| `public/js/game.js` | entire game: loop, city gen + interiors + scene swap, stealth/loot/map, weapons, zombies, waves, pickups, particles, audio, input merge, net, screens/pairing, settings |
| `public/controller.html` | DualSense-style phone pad (landscape) + gate with 4-box code entry (`#gate-verify`, `#code-input`, `#code-row`) |
| `public/css/controller.css` | controller layout; sizes derive from CSS var `--u` (set in JS) |
| `public/js/controller.js` | touch handling, sticks (pointer capture), button bindings, send loop, latency probe, haptics, fullscreen |
| `continue.md` | this file |
| `README.md` | operator docs: run, controls, gameplay, troubleshooting |

Test harness (outside repo, not shipped): `/home/njbruto/.cache/zworldf-harness/` (puppeteer-core +
cached Chrome at `/home/njbruto/.cache/puppeteer/chrome/linux-156.0.8078.47/chrome-linux64/chrome`).
The cache dir survives `/tmp` wipes; if missing recreate with
`mkdir -p /home/njbruto/.cache/zworldf-harness && cd /home/njbruto/.cache/zworldf-harness && npm i puppeteer-core@24`.
- `final.js` — **current** regression (17 checks): boots home, 8 buildings/interiors/zoom, hold F
  door + no interact chaining, crouch-walk SILENT TAKEDOWN, container search, keyboard map overlay
  (M/arrows/Enter/R), exit + waypoint arrival, MAP buttons on pause/home, full phone pairing +
  verification, controller layout (all DualSense controls, no extra row) + L3 crouch toggle, R3 hold
  interact at a door, touchpad map + left stick crosshair + ✕/□ waypoint + Options close, touchpad
  open/close, disconnect pause + rotated code + re-verify + ✕ resume, reload → home + silent
  re-verify, 0 console errors.
- `new.js` — **current** checks (29): keyboard arrows on home → settings (slider ±5, checkbox
  toggles incl. MUSIC persisted ON→OFF→ON, RESET/BACK left/right, BACK returns home), Options/Esc back,
  field guide (`Right` from OPEN MAP → `#home-help`, Enter opens `#help`, Esc + default BACK return
  home), pair/ready arrow select + Enter default PLAY/START, pause arrows (MAP / QUIT TO MENU) + Enter
  + Esc resume, pause → MAP → Esc back → Esc resume, dead screen arrows + no-selection Enter restart,
  outside AI (calm idle behind player, roam goal without chasing, sight cone alert + chase, gunshot
  noise alert, alerted runner A* path around a building), **V2**: parked cars valid obstacles on
  avenue lanes clear of buildings/doors, walker+walker+brute bullet combo scoring 10+20+165=195 with
  HUD ×2/×3 bump + hit-stop 50/110 ms, combo expiry after 3.4 s, hit-stop freezes movement,
  damage breaks combo (`COMBO LOST`) + hurtDir, low HP heartbeat/arc/audio target, pause summary +
  music mood 0 on pause / restored on resume, phone D-pad on ready/home/pause, phone touchpad
  low-HP pulse + ×3 combo badge (and clear), L3 crouch + lit badge + drag doesn't toggle, R3 click
  ring + door enter, touchpad map toggle, no console errors, layout overlap assertions. Screenshots
  go to `/tmp/opencode/new-*.png` (`new-streets`, `new-combo`, `new-lowhp`, `new-help`,
  `new-settings-music`, `new-phone-combo`).
- Earlier harnesses (`features.js` 27/27, `phone-features.js` 15/15, `disconnect.js` 9/9,
  `ws-verify.js`, `stress.js`, `reload.js`, `gun.js`, `keyboard.js`, `phone-smoke.js`) predate the
  button removal/menu navigation; behaviours are re-covered by `final.js`/`new.js`.

Launch headless with `--disable-background-timer-throttling --disable-backgrounding-occluded-windows
--disable-renderer-backgrounding` (new.js does) to avoid phone rAF throttling when two pages are open.
When staging an interior stealth test, pin `z.home = { x: z.x, y: z.y }` on the target (patrol walks
toward `home + wanderA*wanderR` and overwrites `z.angle`) and face parked zombies into their corner
so their sight cone cannot catch the player; otherwise the takedown test is flaky.
- Test extras on the game page: `window.ZWORLDF.{state, session, settings, start, kioskStart, showScreen, spawn(type,n), openMap, closeMap, placeWaypoint, removeWaypoint, isExplored, enterBuilding(b), leaveBuilding, searchContainer, takedown, die, focus, findPath(sx,sy,tx,ty), hasLOS(x1,y1,x2,y2), damage(n, fromX, fromY), audio}` (`audio` exposes the `Audio2` object for mood/music checks).
  Manual test bullets must include `{x,y,vx,vy,dmg,life,size,color,trail}` — `drawBullets()` reads
  `b.trail`/`b.color` for its gradient; omitting them throws `createLinearGradient non-finite`.
  Kill hit-stop is captured deterministically by wrapping `ZWORLDF.audio.gib(type, mult)` (called
  after `G.hitStop` is raised, with the combo multiplier and type).
  Pair room/code for a test must be read from the game page (`#pair-room`, `#pair-code`), NOT
  `/api/session` (that creates a new room when called without `?room=`).
  **Uses separate browser contexts** (one per "device"): background pages can throttle rAF, so one
  page cannot reliably simulate both sides. Kiosk runs set `S.kiosk = true`; reload the game page
  before phone-pairing tests so the run starts from a clean non-kiosk home screen.

## Networking protocol (`/ws`)

Join: client sends `{t:'join', role:'game'|'controller', room:'ABC123'}`.
Rooms are created by `/api/session` (6 hex chars). A client arriving with an unknown code
gets a room with **that exact code** (`ensureRoom`) so halves never land in different rooms.

| Direction | Message |
|---|---|
| controller → game | `{t:'in', mx,my, ax,ay, f:0/1, r:0/1, d:0/1, s:0/1, w:-1/0/1, p:0/1, i:0/1, c:0/1, m:0/1}` — **dropped by server unless the socket is verified** |
| controller → server → controller | `{t:'verify', code}` → `{t:'verified', ok:true}` or `{t:'verified', ok:false, left}` |
| controller → server → controller | `{t:'ping', ts}` → `{t:'pong', ts, srv}` (RTT shown on phone) |
| game → controllers | `{t:'state', hp, ammo, wave, score, kills, combo, st}` (10 Hz; `combo` = 0 or ×2..×8) |
| game → controllers | `{t:'fx', k:'hit'|'shot'|'pickup'|'death'|'combo', p}` (haptics, throttled 55 ms) |
| server → game | `{t:'peer', n:<controllers>, verified:<verified>, joined?}` |
| game → server | `{t:'newcode'}` → rotates `room.code = makePairCode()` (intercepted, **never** broadcast to controllers) |
| server → game | `{t:'code', code}` — the rotated code (game updates `S.code`) |
| server → game | `{t:'joined', room, role:'game', code, peers, verified:0}` — a game join/reload always resets `room.verified` first |
| server → controllers | `{t:'peer', game:bool, n, verified?:false}` (`verified:false` = game page (re)loaded, device must re-verify) / `{t:'joined', room, role:'controller', game:bool}` |

Input fields: `mx,my` move stick; `ax,ay` aim stick; `f` fire (hold); `r` reload edge; `d` dash edge;
`s` start edge (+ place waypoint in the map); `w` weapon cycle edge (+1 next / −1 prev); `p` pause edge
(+ close the map); `i` interact hold (enter/exit door, search container, takedown); `c` crouch edge;
`m` map open/close edge. `mx,my,ax,ay,f,i` need a live controller (`ctrlLive`); edges are consumed
regardless (keyboard/gamepad feed the same flags). The send loop clears `c/m/r/d/s/p/w` after each
send; only `i` stays held. Map overlay uses `s` = place, `r` = remove, `p` = close, `mx/my` = crosshair.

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
| ✕ | Confirm / default action in menus · start / restart / resume · place waypoint in map |
| Options ≡ | Pause / resume · back out of a menu · close map |
| Create ⧉ | Toggle haptics (persisted in `localStorage` `zworldf.haptics`) |
| PS | Fullscreen toggle + wake lock |
| Touchpad | Mirrors game state (HP bar, ammo, wave, score, `#tp-combo` badge ×2..×8, red `.lowhp` frame pulse at ≤25 HP); tap = open/close map (`m`) |
| **R3** (press right stick still ~150 ms, `#stickR.clicked`) | Interact hold (`i`) — door enter/exit, search container, takedown; drag past 12 px cancels into normal aim |
| **L3** (press left stick still ~150 ms, `#stickL.lit` toggled) | Crouch toggle (`c` edge); `.lit` badge mirrors crouched state; dragging does not toggle |
| D-pad / left stick in menus | Move the `.nav-focus` highlight (D-pad sets `mx/my` = ±1, overriding stick) |

Phone layout is landscape; portrait shows a "rotate your phone" overlay. First tap on the gate
requests fullscreen and opens the code entry (4 boxes over a hidden `#code-input`, auto-submits at
4 chars); the gate closes 320 ms after `{t:'verified', ok:true}`. Keyboard fallback: WASD/arrows
move, mouse aim/click fire, R reload, Space dash, Tab / 1–4 weapon, F/E hold interact, C crouch,
M map, P/Esc pause/back, Enter confirm/start (or place waypoint in map), R remove waypoint in map,
Q toggle QR (in-game only). Keyboard/mouse, phone and gamepad all feed the same `merged` input and
the same menu highlight.
Native gamepad (standard mapping): L-stick/D-pad move, R-stick aim, R2 fire, □ reload, ○/L2 dash,
L1/R1 weapon, ✕ start / place waypoint, Options/Create pause / close map, R3 interact hold, L3
crouch toggle, touchpad click (btn 16/17) map toggle, D-pad/left stick moves the map crosshair.

## Game design constants (`public/js/game.js`)

- World 3600×3600, camera zoom out 1.3 / interior zoom in 1.95 (`G.zoom` lerps to `ZOOM_IN` 1.95 or
  `ZOOM_OUT` 1.3), player speed 238, dash 980 px/s for 0.15 s (cd 1.9 s), HP 100.
- Weapons: pistol (∞ reserve), smg, shotgun, rifle — pickups grant weapon + 3 mags.
- Zombies: walker (58 hp), runner (36 hp, fast), brute (300 hp, from wave 3). HP scales +7%/wave.
- Waves: `round(7 + wave*3.4)` spawns, 4.2 s intermission, +18 HP and an ammo drop on clear, weapon drop every 2nd wave. Waves pause while `G.scene.kind === 'interior'`.
- Pickups: 10% ammo, 6% med (+35 HP), 4% weapon.
- **City**: 8 buildings in the 3×3 blocks (600/1800/3000 cells, ±130 jitter; spawn block empty),
  types `house / garage / store` cycling; footprint 380–500 × 250–380; `doorFor(b)` puts one door per
  building on a random side; buildings are solid AABB walls outside and revealed within
  `max(w,h)/2 + 330` px of the player (`+15` score, banner `NAME DISCOVERED`).
- **Street grid & plaza**: avenues along x/y = 1200 and 2400 (`ROAD_CENTERS`), `ROAD_HALF = 76`,
  `SIDEWALK = 18`, `ROAD_SPANS` = road stretches between intersections (excludes ±134 from crossings).
  Central spawn plaza at (1800,1800), `PLAZA_R = 282`, 4 paved paths (`WALK_HALF = 24`) to the road
  inner edges; `onRoad(x,y,pad)` / `onPlazaPath(x,y,pad)` keep props off streets/paths. `LAMPS` = 4
  corner poles per intersection + 2 mid-avenue + 4 around plaza (visual only, additive warm pool
  bitmap `getLampGlow()` drawn in `drawStreets`). `ROAD_BITS` precomputes deterministic manholes,
  patches, cracks. Cars: ~16 (candidates 2 roads × 3 centers × 2 sides × 2 offsets 118/240, 32% skip,
  `rand(-12,12)` jitter) pushed into `G.obstacles` as `{type:'car', r:36, rot, color, roof, rustX/Y}`
  in the parking lanes (±32..36 from road centre), so collision, bullets, nav/A* and scene stash/load
  include them automatically; `drawCar()` renders body/cabin/glass/lights/rust. Props (40) reject
  plaza < 320, roads, plaza paths and lamp clearance < 76. Streets (sidewalk aprons, asphalt, lane
  edges, yellow dashes, four-approach zebra crossings, wear) are drawn in `drawStreets()` called from
  `drawGround()`; minimap + map overlay always draw the street grid + plaza disc (unexplored blocks
  still fogged).
- **V2 combat feel**: `COMBO_WINDOW = 3.4`, `COMBO_MAX = 8`; `awardKill(base)` increments `G.combo`,
  sets `G.comboT`, `+round(base*min(8,combo))`, plays rising `Audio2.combo(mult)` + `fx('combo', p)`
  from mult ≥2 (`comboMult()` returns 0 below ×2 for HUD/phone). `killZombie` uses `awardKill(z.score)`
  (walkers/runners 10, brute 55; base score in `ZTYPES`), amber popup when mult>1, brute adds sparks
  + shake + hit-stop 0.11 s; other hit-stop walker 0.05 / runner 0.028 (takedown 0.07 via
  `awardKill(30)`). `update()` pauses the world while `G.hitStop > 0` (particles/camera/HUD still tick;
  `G.hurt`/shake/combo timer also tick; pause input handled before check). `damagePlayer` resets
  combo (+`COMBO LOST` popup), sets `G.hurtDir = atan2(fromY-py, fromX-px)`, hit-stop 0.04, shake +8,
  `G.beatT = 0`; `G.hurt` decays 2.2/s. `draw()`: hurt red fill, pulsing `redVignetteCanvas` at
  hp ≤ 25 (`0.46+0.22 sin * (0.62+0.38k)`), `drawHurtArc()` (red 48° wedge + arrowhead at 0.36×min
  screen side toward `G.hurtDir`), `update()` heartbeat (`Audio2.heartbeat`, every 0.92 s). `shoot()`
  pushes a brass `{shell:true, rot, vr}` particle (updateParticles spins it, drawParticles rect) and
  muzzle bloom (`getMuzzleGlow()`, additive). Bullets sub-step adaptively
  `clamp(ceil(speed*dt/8), 2, 16)` to prevent tunneling at low FPS.
- **Adaptive music (`Audio2`)**: lazy 60 ms scheduler (`musicInit` from `resume`, once; `mBus → master`
  gain faded to `mMood * 0.85` or 0 when `settings.music` off / ctx not running). 16th-note steps,
  92–106 BPM by mood, 4 bars Dm–Bb–Gm–Am (`BAR_ROOTS` [38,34,31,33], `BAR_CHORDS` pads 2 detuned saws
  per note lowpass 520, `BASSLINE` pulse + sub, kick steps 0/8 (+10 high mood), snare 4/12, hats
  offbeat 8ths (+16ths at mood >0.62), triangle arp every 2 steps at mood >0.58); dotted-eighth
  feedback delay send. `computeMood()` in `update`: 0 unless playing + `S.screen==='play'` + !busy +
  !mapOpen; base 0.34 + min(0.32, alerted*0.045) + 0.12 waveActive + 0.12 low HP, ×0.78 interior,
  clamped 0.86. `Settings.music` default true, persisted in `zworldf.settings`, Settings row after
  FPS; change calls `Audio2.resume()` if enabled + tone.
- **Navigation / screens V2**: `S.screen` adds `help`; `menuOverlayRoot()` returns `ui.help`,
  `activateMenuDefault` and `menuBack` click `#help-back`. `#home-help` opens `showScreen('help')`
  (`showScreen` toggles `#help`, treats it as browsing so HUD/minimap hide; `startRun`/`resetRun` hide
  it). `moveMenuFocus` tie-break when `root === ui.home` and dir is down/up:
  `score = primary*14 + (r.left - cr.left)` so Down from SETTINGS lands on the leftmost extra button
  (OPEN MAP) and Right moves to HOW TO PLAY. Pause fills `#pause-stats` with WAVE/SCORE/KILLS/HP.
  Phone `#tp-combo` gets `.show` + `×N COMBO` from `msg.combo`, touchpad gets `.lowhp` at hp ≤25;
  `fx('combo', p)` vibrates `[10,20,12+p*24]`.
- **Interiors**: house 1280×880, garage 1040×760, store 1360×920; outer walls + partitions with
  doorway gaps; containers/furniture are wall rectangles too; exit at `(w/2, h-54)`, entry 72 px above
  it; 1–3 stealth zombies in a garage, 2–4 in houses/stores (25% runners); 6 containers in garages,
  9 in houses+stores. Interior state persists on `b.interior` (killed zombies stay dead, searched
  containers stay searched).
- **Map/fog**: `G.map = {explored: Uint8Array(30×30), waypoint}` with `MAP_CELL = 120`; `revealAt(x,y,380)`
  each outside frame and on exit; spawn clearing 430 at build; `isExplored(x,y)`; `revealBuilding(b)`
  marks the footprint ±60 px.
- **Stealth**: crouch speed ×0.52; standing footsteps (speed > 46, not crouched) `makeNoise(…, 280)`;
  **crouch-walking is silent** (no noise). Gunshot `makeNoise(…, 560, 'shot')` (alertT 9 s, otherwise 5.5 s).
  Stealth zombies see `d < 250` in a ±1.05 rad front cone, or contact `d < r+p+26` from front/side, or
  bumping `d < r+p+6`; sneaking up from **directly behind** (`|angDiff| ≥ 1.95`) is safe until contact
  and gives the takedown prompt. Unaware = slow wander (0.32× speed, 40–120 px around `home`).
- **Outside zombies (calm by default)**: `spawnZombie` sets `stealth:false`, `speed` 62/152/50
  (walker/runner/brute), `view` 300/380/280, `cone` 1.05/1.3/0.95, `roamT = rand(0.4, 2.8)`,
  `roamGoal:null`, `path:null`, `pathIdx:0`, `repathT`, `goalX/Y`, `stuckT`. Calm behaviour: while
  `roamT > 0` stand and look around (`angle += sin(t)*0.35*dt`); else `pickRoamGoal(z)` picks a random
  reachable point 170–640 px away (nearestWalkable) and `zombieSteer` walks there at `0.34×speed`;
  arrival resets `roamGoal/path` and `roamT = rand(1.6, 5.4)`. Detection per frame: `saw` if
  `d < touch+16`, or `d < view*(p.crouch?0.62:1)` and (`|angDiff|<cone` or `d<64`) and
  `hasLOS(z,p,8)`; sight sets `alertT ≥ 5.5` + `lastX/lastY=p`; while alert and seen
  (`d < view*1.3 && hasLOS`) `alertT ≥ 2.4` and tracks the player; otherwise `alertT -= dt` and at
  0 resets roam state (`roamT = rand(0.8,2.4)`). `makeNoise` (shot `r=560` → hear `r*1.2`, step
  outside 150 every 0.36 s when standing + moving >90, interior standing 280) sets outside
  `alertT ≥ 4.2`/shot 8 and `lastX/lastY = noise ±34`, clearing `roamGoal/path`. Bullet hits set
  `alertT ≥ 8` + `lastX/lastY=p`. Alerted zombies chase `lastX/lastY`; if never had LOS they arrive
  and drop to `alertT ≤ 1.1`, calmed at 0. Walkers only melee when alerted; attack anim/knockback/
  separation unchanged (wobble gait added). HUD marker in world: `z` when calm, `!` when alerted
  (`drawZombies`).
- **Navigation grid + A* (`G.nav`)**: `buildNavGrid(w,h,cell,pad,blockers)` marks cells within
  `pad` of any wall/obstacle as blocked (blockers = `G.walls` rects + `G.obstacles` circles);
  cell size/pad = outside 80/22 (built in `buildWorld` and stored on `G.outside`), interior 46/15
  (built in `generateInterior`; `enterBuilding`/`leaveBuilding` swap `G.nav`). `findPath(nav,
  sx,sy,tx,ty)` A* 8-dir (no corner cutting, binary heap), returns smoothed waypoints (`nearestWalkable`
  snaps start/goal). `zombieSteer(z,tx,ty,speed,dt)`: straight line when `hasLOS(z,tx,ty,8)`,
  otherwise follow cached `z.path` from `z.pathIdx` (repath every `0.55–1.1 s` or when target moved
  > 70 px from `goalX/goalY`), advance within 26 px, smooth velocity; stuck detection (`stuckT > 0.45`
  without ≥ 4 px progress) → drop path + short sideways knock so zombies slide off corners.
- **Interact** (`computeFocus`, hold): takedown (crouch, within 66 px, behind, 0.18 s, +30 score, no
  noise) > loot (78 px, 0.45 s) > exit (84 px, 0.85 s); outside: enter (96 px, 0.85 s, per-building key).
  `S.busy` during fades (250 + 70 + 250 ms); `S.interactLatch` forces the interact key to be released
  after every action/fade so holding it never chains enter→exit.
- **Loot** (`searchContainer`, +5 score per search): houses/stores 55% food (+15 HP or +20 score at
  full HP), 17% ammo (needs an owned non-pistol gun), 3% weapon, else EMPTY; garages 42% ammo
  (rich: 65% grant a weapon if none owned, owned guns get ×2 mag), 16% weapon (random smg/shotgun/rifle
  + 2 mags), 24% food, else EMPTY. Clearing a house (all interior zombies dead) → `CLEARED` +75 and a
  med pickup at the player.
- **Waypoint**: `G.map.waypoint`; drawn as pulsing world diamond + off-screen edge arrow with metres
  when explored; as grey `+` labelled `MARK` when unexplored. Reached within 110 px outside → cleared,
  banner `WAYPOINT REACHED`, +25 score.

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
  `--u = min(vw/100, vh/53.33)`. Current layout (landscape, 100×53.33u): top strip top 0.8%
  centred (glass pill), triggers top 1.3% left/right 1.4% 10.6×5.9u, bumpers top 15.8%
  left/right 12.6% 9.6×3.15u, D-pad left 12.6% top 29.8% 15.6u, face diamond right 12% top 28.4%
  17.4u (buttons 7.3u), sticks bottom 8.2% left/right 3% 15u with `L3`/`R3` badge + captions,
  touchpad top 8.2% centred 26.8×9.4u with `#tp-cap` at 26.1%, centre mini row top 32.4%
  (`#center-row`: Create / PS / Options), brand bottom 16.6% + speaker grille bottom 9.4% centred.
  Safe-area insets (`--sl/--sr`) added to left/right offsets. Portrait shows `#rotate` overlay.
  Visual layers: SVG shell gradients (`#shellGrad/#shellRim/#shellGlow/#lightBar`, lightbar arc +
  glow above touchpad, pad glow), ambient radial animation, subtle scanlines, glass touchpad with
  glare + HP bar/stats, glossy face buttons tinted per button (`--c`), recessed D-pad plate, glowing
  ring/ticks on sticks, pressed/clicked/active/lit states.
- Screens live in `S.screen` = `home | pair | settings | help | ready | play`. `G.mode` stays
  `ready | playing | paused | dead`. `showScreen(name)` toggles `#home/#pair/#settings/#help/#start` and,
  when browsing, hides `#dead/#paused/#hud/#minimap`; when showing `play` it toggles the play overlay off.
  `G.mode` is only `playing` on the `play` screen.
- **Menu navigation (`menuNav`, arrows/D-pad/left stick + confirm/back)**: `menuOverlayRoot()`
  returns `ui.disc` while paused+disc, `ui.paused` while paused, `ui.dead` when dead, else
  `ui.home / ui.pair / ui.settings / ui.help / ui.start` for screens; `null` while playing or map open.
  `updateMenus()` runs right after the `S.busy` return and before the `G.mode === 'paused'` early
  return. `menuItems(root)` = visible enabled `button, input` (non-hidden, non-text, rect ≥ 2 px;
  setting rows' inputs included, `.set-row` highlighted together via `closest`). Direction comes from
  `input.mx/my` (≥ 0.5, single axis) with 380 ms initial delay + 130 ms repeat; when no item is
  focused the first direction selects `items[0]`, otherwise `moveMenuFocus` picks the best spatial
  candidate in that direction (`primary + 2.1*secondary`), wrapping to the far side if none. On a
  range input left/right adjusts `value ± step` and dispatches `input`; on a checkbox left/right or
  confirm clicks it; confirm on a button `.click()`s it. With nothing focused, confirm calls
  `activateMenuDefault(root)`: home → `#btn-single`, pair → `#pair-continue` if enabled else
  `#pair-keyboard`, settings → `#set-back`, help → `#help-back`, ready → `#start-btn`, paused → `togglePause()`, dead →
  `#restart-btn` (once the overlay is visible), disc → nothing. Back (`input.pause` / Esc / Options)
  calls `menuBack(root)`: settings → back, help → `#help-back`, pair → back, paused → `togglePause()`, ready → back to
  pair unless keyboard mode, others no-op. **Confirm/back are edge-latched** (`menuNav.startHeld` /
  `pauseHeld`, synced to raw input when `menuRoot` is null) so a held ✕ through a screen change
  (e.g. QUIT TO MENU → home) never auto-activates the next screen's default; the latches are also
  synced from raw input while the map is open, so a held Options that closes the map does not
  immediately resume the pause underneath. `clearMenuFocus()`
  removes `.nav-focus` from the item and `.set-row` and is called from `showScreen`, `resetRun`,
  `startRun`, `togglePause`, `die`, `enterDisconnectPause`, `leaveDisconnectPause`, `openMap`,
  `closeMap`. Keyboard: Arrow/WASD via `keys`, Enter **or Space** sets `ctrl.start = true` in menus
  (Space also still dashes in play); Esc sets `ctrl.pause`; keydown `repeat` ignored. Gamepad:
  `pollGamepad` sets `pad.mx/my` from left stick / D-pad, `padHeld.cross/opt` edge-triggers
  `pad.start`/`pad.pause`. Pause overlay hint mentions arrows; `#paused`/`#dead`/`#start`/menus have
  `.nav-hint` lines in `public/index.html`; `.nav-focus` style in `style.css` (green outline/glow,
  menu buttons slide 5 px, big buttons ring, settings rows tint + left bar).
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
- **City / interiors / scene swap**: `G.scene = {kind:'outside'|'interior', b}`, `G.bounds = {w,h}`.
  Active arrays (`zombies, walls, obstacles, decor, decals, containers, pickups`) are swapped by
  `stashScene()` / `loadScene(bundle)` between `G.outside` and `b.interior` (same bundle objects, so
  state persists). `enterBuilding(b)`/`leaveBuilding()` fade `#fade` (250 ms) → swap scene/player
  position/zoom → reveal → unfade; `S.busy` blocks input/update during the transition; both are
  refused unless `G.mode === 'playing'`. On enter: `p.angle=-π/2`, zoom snaps to 1.95; on exit:
  player at `door + normal×52`, 1.2 s invuln, `revealAt(p, 380)`. Waves pause inside buildings;
  outside wave zombies are frozen (not updated) while inside. `collideWalls(ent)` pushes circles out
  of `G.walls` (buildings outside; outer ring + partitions + furniture + containers inside); bullets
  die on `G.walls`. Debug `ZWORLDF.enterBuilding(b)` calls it directly (during `play`, not busy).
- **Interact hold + latch**: `computeFocus()` picks at most one `G.focus` (`takedown > loot > exit`
  inside; `enter` outside) with a `key`; `update()` accumulates `G.focusHold` while
  `input.interact`, resets on key/focus change, and calls `executeFocus()` at `hold`. **`S.interactLatch`**
  is set on every execute and forces the key to be released before a new hold starts — otherwise
  holding F at a door would enter and then immediately exit again at the entry point (which is 72 px
  from the exit, inside the 84 px exit radius). `G.focus` is also cleared on scene switches.
- **Stealth tuning (important)**: crouch-walking makes **no noise**; standing footsteps alert at
  280 px. The sneaking-from-behind rule (`|angDiff| ≥ 1.95`) means contact alert must NOT fire from
  directly behind until `r+p+6`; otherwise the zombie turns to face you before the takedown prompt
  (66 px) can be used. The alert check is `(d<250 && inFront) || (!behind && d<r+p+26) || d<r+p+6`.
  Crouch = 0.52× speed, 0.84× visual scale, cyan torso, `#stance` badge. Takedown kills instantly
  (no noise, +30); alerted stealth zombies chase and decrement `alertT`; `makeNoise` only inside.
  Tested with real `d`-key crouch-walking behind a frozen zombie (stays unalerted, prompt appears).
- **Map overlay** (`#map`, 1600×1000 `#map-canvas` letterboxed world square; `S.mapOpen`,
  `S.mapWasPlaying`, `S.mapCursor`): `openMap()` only on screens `home|ready|play`, not dead/disc/busy;
  opening while `playing` pauses (`S.mapWasPlaying=true`), hides `#paused`, shows the map; closing
  resumes (0.6 s invuln) or returns to pause/home. Input while open (`updateMap`): stick/WASD/arrows
  move the `+` at 950 px/s, mouse hover/move also; `interact/start/Enter/click` = `placeWaypoint()`;
  `reload/R/#map-remove` = `removeWaypoint()`; `pause/Esc/#map-close/M` = close. `M`/phone `m`/gamepad
  touchpad toggles it and `input.map` is handled before the paused/home branches. On the phone the
  map's own controls are: left stick move, ✕ (`s`) place, □ (`r`) remove, Options (`p`) close —
  ○ is dash on the phone/gamepad so the map hint says `OPTIONS / ESC — CLOSE`. Phone touchpad tap
  mirrors `map` (`m`).
- **Fog / waypoint rendering**: minimap `#minimap` is a 380×380 canvas in the top-left HUD, redrawn
  from `frame()` every ~110 ms while `playing|paused|dead` (hidden in `ready` and on boot/menus).
  Outside: explored cells (30×30 grid), discovered building footprints + door dots, explored waypoint
  = yellow diamond / unexplored = grey `+`, player arrow at the real position. Inside: floor plan,
  walls, containers amber (grey once searched), cyan exit, player, building name. Map overlay draws
  the same plus `DISCOVERED — SET WAYPOINT` / `UNEXPLORED — MARK ONLY` labels and the crosshair.
  World rendering: pulsing diamond + `drawWaypointEdge` screen-edge arrow with metres when explored;
  a grey `+` in the world when only marked. `placeWaypoint()` sets `G.map.waypoint = {x,y}` at the
  cursor (clamped to world); arrival check only runs outside (within 110 px).
- **GitHub Pages**: repo-root `index.html` meta-refreshes + `location.replace('public/index.html')`;
  `public/index.html` uses relative `css/style.css` + `js/game.js` paths (still fine when served at
  `/` by Node) and keeps `/__lr.js` (404s harmlessly on Pages). `.nojekyll` at the root stops Jekyll
  from processing `node_modules`. Static Pages has no `/ws`/`/api/session` — keyboard mode, menus,
  settings and the map run; pairing shows "session unavailable".
- **Phone survival controls (round 2 — extra row removed)**: `#extra-row`, `#btnInteract`,
  `#btnCrouch`, `#btnMap` and their CSS/hold bindings are deleted. `makeStick(root, opts)` detects a
  press-without-drag: on pointerdown with `opts.onStillHold`, a 150 ms timer fires if the pointer
  moved ≤ 12 px — it adds `.clicked` to the stick, recentres the knob, sends zero axis and calls
  `onStillHold`; moving > 12 px before 150 ms cancels the click and applies normal drag; after firing,
  dragging > 12 px calls `onStillRelease` and resumes the stick. Raw pointermove (not just
  `pointerdown`) starts the drag, so the first 150 ms of an L3/R3 press sends no axis. Left stick:
  `onStillHold` sets `input.crouch=true` (edge, cleared after send) and toggles `.lit` on `#stickL`.
  Right stick: `onStillHold` sets `input.interact=true` (held in `input`, stays 1 while `.clicked`),
  `onStillRelease` (and pointer up/cancel/lost capture) clears it. `#touchpad` pointerdown sets
  `input.map=true`, adds `.tap` for 180 ms. `send` payload still carries `i/c/m`; `c,m` cleared after
  send, `i` stays held; all reset on unverified/visibility change (also removes `.pressed/.clicked/
  .active/.tap`). Labels: `L3`, `R3` badges on sticks, captions `MOVE · L3 CROUCH`, `AIM · HOLD R3
  INTERACT`, `TOUCHPAD · TAP FOR MAP`, `D-PAD · MOVE / NAVIGATE`.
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

Done & verified (`/home/njbruto/.cache/zworldf-harness/final.js` 17/17 ×2, `new.js` 19/19 ×3;
0 console errors):
- **Random city + interiors**: 8 buildings (houses/garages/stores) on a 3×3 grid, doors on random
  sides, procedural interiors with walls/furniture/containers/stealth zombies; hold F/E/R3/phone-F at
  a door → fade to black → zoomed-in interior; hold at the exit → back outside; interact latch
  prevents enter→exit chaining; waves wait while inside.
- **Stealth**: crouch toggle (C / L3 stick click) slows and silences footsteps; standing footsteps
  alert at 280 px; interior sight cones + contact rules; crouch-walking behind an unaware zombie
  shows `SILENT TAKEDOWN` and kills silently (+30); gunfire wakes the house; clearing a house gives
  `CLEARED` +75 and a med drop.
- **Loot**: hold interact at fridges/drawers/shelves/cabinets/workbenches — opens dual BACKPACK/CHEST
  overlay; food, medkits, ammo, weapon crates per above; garages favour ammo/weapons. First open +5,
  containers reopen while items remain; stacks/sort/swap/drop + ground pickup; mouse click-to-take.
- **Minimap + fog of war**: top-left minimap, unexplored cells dark, walking reveals 380 px around
  you, approaching a building reveals its footprint/door/name (+15), interior floor plan view.
- **Map overlay + waypoints**: M / phone M / touchpad tap / gamepad touchpad / `OPEN MAP` on home and
  pause; crosshair moves with stick/WASD/arrows/mouse (phone left stick and gamepad stick/D-pad too);
  place (Enter/F/click/✕), remove (R/□/button), close (Esc/M/Options); waypoint shown fully only in
  explored areas (world diamond + edge arrow + metres), unexplored = grey `MARK`; clears on arrival
  (+25) or removal; opening mid-run pauses and closing resumes.
- **Phone pad (round 4)**: classic DualSense layout only — L3 (press left stick) crouch toggle,
  R3 (press right stick) interact hold, touchpad tap map; Create/PS/haptics extras removed; no extra
  buttons. Options is the single centre button. Redesigned visuals:
  layered shell, glowing light bar, glass touchpad mirror, tinted glossy face buttons, recessed
  D-pad, ringed sticks, speaker grille + wordmark, pressed/clicked/lit feedback.
- **Outside zombie AI (round 2)**: calm idle/roam at random intervals, sight cone + LOS gated by
  crouch, proximity/touch, noise (gunfire/steps) and bullet alerts, last-known-position chase with
  decay, A* grid navigation around buildings/props with repath + stuck recovery; interior stealth
  rules unchanged.
- **Menu navigation (round 2)**: D-pad / left stick / arrow keys / WASD move a glowing `.nav-focus`
  highlight on home, pair, settings, ready, pause, dead and reconnect overlays; ✕/Enter/Space
  confirms focused item or screen default; Options/Esc backs out (and resumes from pause when
  nothing is focused); edge-latched confirm/back; left/right adjusts sliders & toggles settings.
- **GitHub Pages entry**: root `index.html` → `public/index.html`, relative asset paths, `.nojekyll`.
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
  touchpad mirror), keyboard/mouse and physical gamepad mappings. Dual-inventory overlay actions
  covered by new.js (phone/mouse) + final.js (F open → map).
- Game loop: movement, shooting, pickups, zombie kill → drops, wave clear → intermission → next wave.
- Hot reload verified (touch under `public/` → SSE `data: reload`).
- `README.md` and this file updated.

Possible next steps (not requested yet):
- Multiplayer, weapon icons on the pad, more enemy types, a settings option for controller sensitivity,
  more interior/building variety.
- Earlier raw-WS checks (`ws-verify.js`, `stress.js`, `reload.js`, `gun.js`, `keyboard.js`) were not
  in the cached harness dir at round 2; protocol paths they covered are unchanged, and
  `final.js`/`new.js` cover pairing, dropping, reload and keyboard/menu paths.
- GitHub Pages was not deployed/tested live (no network push); static redirect + relative paths are
  in place.
