# ZWORLDF — Zombie Survival

Top-down zombie survival shooter for the big screen with **your phone as the controller**.
Pick **Single Player** on the home screen, scan the QR code with your phone, enter the 4-character
verification code shown on the game screen, and the phone becomes a DualSense-style pad that drives
the game over a WebSocket with LAN latency (single-digit milliseconds).

## Quick start

```bash
npm install        # first time only (express, ws, qrcode)
npm start          # or: npm run dev   (auto-restarts on server.js edits)
```

Open the printed URL on the gaming screen, e.g. `http://localhost:3000/`.

1. You land on the **home screen**: `PLAY SINGLE PLAYER`, `MULTIPLAYER` (coming soon), `SETTINGS`
   and the extra row `OPEN MAP` / `HOW TO PLAY` (field guide). Opening or reloading the page always brings you back here.
2. Press **PLAY SINGLE PLAYER**. The pairing screen shows a QR code, the room code and a
   **4-character verification code** (letters + digits, e.g. `C5B8`).
3. Scan the QR with your phone (same Wi-Fi). Hold the phone **sideways** and tap the screen to connect —
   it goes fullscreen and asks for the code.
4. Type the 4-character code shown on the game screen into your phone. Only a verified device can drive
   the game: `CONTINUE` stays disabled until the code is accepted, then the game moves on by itself.
   Five wrong attempts lock that phone out.
5. Press **✕** on the pad (or START / Enter on the keyboard) and survive.

No phone handy? Under the QR code on the pairing screen there is a **PLAY WITH KEYBOARD** button:
it skips the code entirely and takes you to the ready screen, where the game runs on keyboard + mouse
(the HUD badge reads `KEYBOARD` and no re-pair QR is shown). Pick `PLAY SINGLE PLAYER` again to go
back to phone pairing.

The server auto-picks the next free port if 3000 is taken. Edits under `public/` hot-reload open pages.

### GitHub Pages

The repo root has an `index.html` that redirects to `public/index.html` (the game page), plus
`.nojekyll`, so a Pages site served from the branch root lands on the game's home screen. Static
hosting has no WebSocket relay: pairing/QR needs the Node server above, but the home screen, settings,
map viewer and **PLAY WITH KEYBOARD** run entirely in the browser.

## Home screen & settings

- **Play Single Player** → pairing (QR + 4-char code) → verified device → ready screen → run.
- **Multiplayer** is shown as `COMING SOON` and disabled.
- **Open Map** on the home screen previews the next run's map (before you play, only the spawn
  clearing is revealed) and lets you place or remove a waypoint from the menu.
- **How to Play** opens the field guide overlay (survival, city search, combos, stealth, phone pad and
  keyboard controls); **BACK**, **Options / Esc** or Enter with nothing selected returns home.
- **Settings**: master volume, screen shake on/off, FPS counter on/off, adaptive music on/off, best
  score with reset. Settings and best score are saved in the browser (`localStorage`).
- **Pause** (Options ≡ / P / Esc) only works while a run is in progress. On the home, pairing and
  settings screens it is ignored. The pause overlay prints a run summary (wave, score, kills, HP).
- **Controller disconnected**: if the pairing device drops (page closed, phone sleeps/loses Wi-Fi,
  socket times out) during a run — or while paused — the game pauses itself, the **verification code
  is rotated to a new one**, and a full-screen `CONTROLLER DISCONNECTED` panel shows the QR, the room
  and the new code. The old code no longer works and nothing can resume the game (keyboard/gamepad
  included) until a device scans the QR and enters the new code; after that the run stays paused until
  you press **✕** (or P / Enter).
- Quitting from the pause overlay or the death screen returns to the home page.

## Controls

### Phone pad (landscape)

After scanning the QR, tap the screen and enter the 4-character code from the game screen.
The pad unlocks only once the server accepts the code (and asks again after a reload).

| Button | Action |
|---|---|
| Left stick / D-pad | Move (D-pad overrides the stick while touched) |
| Right stick | Aim — push further out to fire |
| **R2** | Fire (hold) |
| **L2** / ○ | Dash (brief invulnerability) |
| □ | Reload |
| **L1** / **R1**, △ | Previous / next weapon you own (in a chest: switch bag / pick up & move items) |
| ✕ | Confirm in menus · start · restart · resume (in a chest: take, use, place or swap) |
| Options ≡ | Pause / resume · back out of a menu (in a chest: close the overlay) |
| Touchpad | Live mirror of HP, ammo, wave, score, an amber `×N COMBO` badge (from ×2) and a red pulse on the frame at ≤25 HP — tap it to open/close the map |
| **R3** (press the right stick without dragging) | Interact — hold to enter/leave a building, search a container, silent takedown |
| **L3** (press the left stick without dragging) | Toggle crouch (quiet walking); the L3 badge lights while crouched |
| Touchpad tap | Open / close the map |

Haptics are always on for devices that support `navigator.vibrate`. The pad has no extra
Create/PS/haptics buttons.

While the map is open the phone drives the crosshair: left stick moves the `+`, **✕** places the
waypoint, **□** removes it, **Options** closes the map (and resumes if you opened it mid-run).

### Searching a container (dual inventory)

Hold interact at a fridge, drawer, shelf, cabinet or workbench to pause the run and open two
12-slot grids side by side: your **BACKPACK** and the **CHEST** you are searching. First open marks
the container searched and gives +5 score; reopen it while items remain to take or leave things.

| Button | Action in the BACKPACK / CHEST overlay |
|---|---|
| D-pad / left stick | Move the cursor across both grids (wraps) |
| **L1** / **R1** | Switch between BACKPACK and CHEST |
| **✕** | On a chest slot: take as much of the stack as fits (arms weapons, merges stacks). On a backpack slot: use it. While holding an item: place it, merge stacks or swap with the slot |
| **△** | Pick up / hold the selected item to rearrange it; press again to cancel the hold |
| **□** | Drop the selected (or held) item on the ground near you |
| **○** | Sort the active panel (weapons → ammo → med → food, merging stacks) |
| Options | Close the overlay and resume with a short invulnerability grace |

Items in the backpack:
- **Weapon crate** — unlocks that SMG, shotgun or rifle and equips it with reserve ammo; if you
  already own it, adds reserve ammo instead.
- **Ammo box** — uses one box to add a full magazine to every owned non-pistol gun (requires a gun).
- **Medkit** — restores 35 HP.
- **Food** — restores 15 HP, or gives +20 score when HP is already full.

Dropped items become ground pickups but will not snap back to you immediately: step more than
120 px away to arm them, then return to collect them into the backpack. If the backpack is full,
taking or collecting shows `BACKPACK FULL` and leaves the item where it is.

### Menu navigation (controller, gamepad or keyboard)

On the home, pairing, settings, ready, pause, death and reconnect screens the **D-pad / left stick /
arrow keys / WASD** move a glowing highlight between options, and **✕ / Enter** (Space also works) activates the
highlighted option (or the screen's default — PLAY, CONTINUE, START, RESUME, TRY AGAIN — when
nothing is highlighted). **Options / Esc** goes back (or resumes from pause with nothing selected).
In Settings, left/right adjusts the volume slider and toggles switches; up/down moves between rows.

The top strip shows link state, room code and round-trip latency.

### Keyboard & mouse (on the game screen)

Enter keyboard mode with **PLAY WITH KEYBOARD** under the QR on the pairing screen, then press
Enter or click START. WASD / arrow keys move (and navigate menus) · mouse aim · click fire ·
R reload · Space dash · Tab / 1–4 weapon · **T** next weapon (Triangle) · **F** (or E) hold interact ·
**C** crouch · **M** map · P or Esc pause / back · Enter confirm / start · Q show/hide QR.
In keyboard mode the game never asks for a pairing code and the controller-disconnect pause does not
apply.

With a container open (BACKPACK + CHEST): arrow keys / WASD move the cursor · **Tab / Shift+Tab**
switch bags · **Enter / Space** take, use, place or swap · **T** pick up / cancel a held item ·
**R** drop · **Shift** sorts the active bag · **Esc / P** closes. You can also **click a chest slot
to take it** and click a backpack slot to use it with the mouse; while holding an item, click a
slot to place or swap, and right-click a slot to drop it. Space does not dash while the overlay is open.

With the map open: WASD / arrow keys (or the left stick / D-pad) move the `+`, **Enter / F / click**
places the waypoint, **R** (or `REMOVE WAYPOINT`) removes it, **Esc / M** closes the map.

### Physical gamepad (standard mapping)

Left stick or D-pad move · right stick aim · R2 fire · □ reload · ○ / L2 dash · L1 / R1 / △ weapon ·
✕ confirm / start · Options pause / back · R3 interact (hold) · L3 crouch · touchpad click map.
Menus: D-pad / left stick + ✕, Options back. In the map: left stick / D-pad crosshair, ✕ place,
□ remove, Options close. In a container: D-pad / left stick cursor, L1 / R1 switch bag, ✕ take/use/
place, △ hold item, □ drop, ○ sort, Options close.

## Gameplay

- Random city map (3600×3600): each run generates 8 buildings — houses, garages and stores — in the
  blocks of a street grid around the central **SAFE ZONE plaza**, each with its own door, interior
  layout, furniture, loot containers and a few quiet zombies. Two avenues and two cross streets
  (sidewalks, lane dashes, zebra crossings at the four intersections, faded patches/manholes/cracks)
  are lined with warm streetlamp light pools, and the plaza has four paved paths out to the roads.
  **Abandoned cars** sit in the avenue parking lanes as solid cover (they block movement and bullets
  and are routed around by A*), along with scattered crates, barrels and rocks kept off the roads.
- Endless waves: walkers, fast runners, and heavy brutes from wave 3. Zombies get tougher each wave.
  Waves wait while you are inside a building.
- **Outside zombies stay calm by default**: they idle, look around and drift between random points
  at random intervals instead of walking at you. They wake up only when they see you in their view
  cone (walkers ~300 px, runners ~380 px, brutes ~280 px; crouching shrinks that by ~40% and needs
  line of sight), when you bump into them, when they hear gunfire, or when bullets hit nearby. Alerted
  zombies chase to the last place they saw/heard you and lose interest if you stay out of sight;
  when something is in the way they path around buildings and props on the street grid.
- Kill zombies for score; they drop **ammo**, **medkits (+35 HP)** and **weapon crates** (SMG, shotgun, rifle).
- **Combo chain**: kills (bullets or silent takedowns) within **3.4 s** of each other build a combo worth
  `×min(8, chain)` score on the floating popup and the top HUD badge (`×2` … `×8`) with a draining bar.
  Taking any damage breaks the chain (`COMBO LOST`).
- **Game feel**: kills trigger a short hit-stop (walkers 50 ms, runners 28 ms, brutes 110 ms, takedowns
  70 ms) with camera shake, gib bursts and cyan/amber feedback; brutes pop with extra sparks and shake.
  Bullets eject spinning brass casings, muzzle flashes throw a warm bloom, and getting hit flashes the
  screen red with an arc/arrow pointing toward the attacker.
- **Low health** (≤25 HP): pulsing red edge vignette, a heartbeat sound and a red pulsing frame on the
  phone touchpad.
- **Adaptive music**: a procedural WebAudio score (Dm–Bb–Gm–Am pads, bass pulse, drums, echo arp) runs
  under gameplay, stays quiet while exploring and intensifies with alerted zombies, active waves,
  interior tension and low HP; it fades out in menus/pause/death. Toggle in Settings → `MUSIC`.
- You start with an infinite-reserve pistol; other weapons only work once you've picked one up.
- Clearing a wave heals 18 HP and drops ammo; every second wave clear drops a weapon.
- The bottom-right HUD shows a live side profile of your equipped weapon: it kicks with recoil, flashes
  at the muzzle, dips while reloading, and its magazine bar (and body) turns red when the mag is empty.
- You die at 0 HP — the death screen shows waves survived, kills and score.

### Buildings, stealth and looting

- **Doors**: stand at a door until the prompt appears, then hold **F** / **R3** (gamepad or stick click)
  (0.85 s) — the screen fades to black and you step inside, zoomed in on the interior. Hold the same
  key at the exit (`LEAVE <NAME>`) to step back out. The interact key must be released between
  actions, so holding it through the fade never chains an instant exit.
- **Minimap** (top-left): unexplored cells stay dark; the **street grid is always charted** as dark
  avenues with dashed centre lines, plus the central plaza disc. Walking reveals the surroundings,
  and getting close to a building reveals its footprint, door and name (+15 score). Inside a building
  it switches to the floor plan: walls, unsearched containers in amber, exit in cyan.
- **Stealth**: inside buildings zombies are quiet wanderers. Standing footsteps alert them within
  ~280 px; **crouch-walking is silent**. They also notice you in their forward sight cone (~250 px)
  or if you bump into them. Gunfire wakes everything in the house.
- **Silent takedown**: crouch (badge `CROUCHED · QUIET`) and get behind an unaware zombie — the prompt
  turns into `SILENT TAKEDOWN`; hold interact briefly to kill it silently (+30 base score, ×combo
  if chained, no noise).
- **Clear a house**: kill all its zombies to mark it `CLEARED` (+75 score) and drop a medkit.
- **Search containers**: fridges, drawers, shelves, cabinets and workbenches (hold interact ~0.45 s).
  The screen pauses into the dual **BACKPACK / CHEST** overlay: take stacks from the chest, use
  medkits/food/ammo/weapon crates from your backpack, rearrange by holding items with Triangle,
  swap or stack, sort the active bag, drop items to the floor, and close with Options. The first
  search marks the container and gives +5 score; leave items inside and reopen it later. Loot rolls
  food, ammo boxes, medkits, and rarer weapon crates (garages favour ammo and weapons; houses/stores
  favour food and medkits). Dropped items sit on the ground until you walk more than 120 px away
  and return, then they are collected back into the backpack if there is room.
- **Map overlay** (`M`, phone touchpad tap, gamepad touchpad, or the `OPEN MAP` buttons on
  the home and pause screens): shows explored cells, the always-known street grid and plaza, discovered
  buildings with door dots, your position and an `+` crosshair. Move the crosshair and confirm to drop a **waypoint**.
  A waypoint in an explored area is a yellow diamond on the map/minimap and a pulsing marker with an
  off-screen edge arrow and distance in metres; a waypoint set on an **unexplored** spot is only a grey
  `+` mark labelled `MARK`. The waypoint clears when you get within ~110 px of it (+25 score) or when
  you press **R** / `REMOVE WAYPOINT` in the map. Opening the map mid-run pauses the game and closing
  it resumes; opening it from home/pause returns you to that screen.

## Project layout

```
server.js              Express + ws relay, rooms, QR codes, hot reload
index.html             repo-root entry (redirects to public/index.html) for GitHub Pages
.nojekyll              tells GitHub Pages to serve the files as-is
public/index.html      game screen markup (canvas, HUD, minimap, QR panel, map overlay, menus)
public/controller.html phone pad markup
public/css/style.css   game screen styles
public/css/controller.css  phone pad styles (scales from one CSS unit --u)
public/js/game.js      the whole game + map/interiors/stealth + input merge + net client
public/js/controller.js phone input capture, send loop, haptics, ping
continue.md            working notes: protocol, design constants, status
```

## Troubleshooting

- **Phone can't open the QR link** — the phone and computer must be on the same network; allow
  inbound TCP on port 3000 in the firewall (e.g. `sudo ufw allow 3000/tcp`). The URL printed at
  startup uses the machine's LAN IP; if you have several adapters the first one may not be the right one.
- **Phone says “waiting for the game page…”** — reload the game page; both sides must share the room
  code shown on the pairing screen.
- **Phone says “WRONG CODE”** — the code changes per page session and again every time a controller
  disconnects mid-run; read the 4 characters currently shown on the game screen. After 5 wrong tries
  the phone is locked out for that page load — reload it.
- **Reloaded the game page while playing** — you always return to the home screen, never to a paused
  or running game. The reload starts a fresh pairing session; your phone silently re-verifies with
  its remembered code, so Single Player continues straight to the ready screen.
- **Phone screen turns off** — wake lock is requested on connect in browsers that support it;
  otherwise raise the screen timeout.
- **No vibration on iPhone** — Safari doesn't expose `navigator.vibrate`; everything else works.
