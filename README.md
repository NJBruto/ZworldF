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

1. You land on the **home screen**: `PLAY SINGLE PLAYER`, `MULTIPLAYER` (coming soon) and `SETTINGS`.
   Opening or reloading the page always brings you back here.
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

## Home screen & settings

- **Play Single Player** → pairing (QR + 4-char code) → verified device → ready screen → run.
- **Multiplayer** is shown as `COMING SOON` and disabled.
- **Settings**: master volume, screen shake on/off, FPS counter on/off, best score with reset.
  Settings and best score are saved in the browser (`localStorage`).
- **Pause** (Options ≡ / P / Esc) only works while a run is in progress. On the home, pairing and
  settings screens it is ignored.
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
| **L1** / **R1**, △ | Previous / next weapon you own |
| ✕ | Start · restart · resume |
| Options ≡ | Pause / resume |
| Create ⧉ | Toggle haptics (remembered on the phone) |
| PS | Fullscreen toggle |
| Touchpad | Live mirror of HP, ammo, wave, score |

The top strip shows link state, room code, round-trip latency and haptics state.

### Keyboard & mouse (on the game screen)

Enter keyboard mode with **PLAY WITH KEYBOARD** under the QR on the pairing screen, then press
Enter or click START. WASD move · mouse aim · click fire · R reload · Space dash · Tab / 1–4 weapon ·
P or Esc pause · Enter start · Q show/hide QR. In keyboard mode the game never asks for a pairing code
and the controller-disconnect pause does not apply.

### Physical gamepad (standard mapping)

Left stick or D-pad move · right stick aim · R2 fire · □ reload · ○ / L2 dash · L1 / R1 weapon · ✕ start · Options pause.

## Gameplay

- Endless waves: walkers, fast runners, and heavy brutes from wave 3. Zombies get tougher each wave.
- Kill zombies for score; they drop **ammo**, **medkits (+35 HP)** and **weapon crates** (SMG, shotgun, rifle).
- You start with an infinite-reserve pistol; other weapons only work once you've picked one up.
- Clearing a wave heals 18 HP and drops ammo; every second wave clear drops a weapon.
- The bottom-right HUD shows a live side profile of your equipped weapon: it kicks with recoil, flashes
  at the muzzle, dips while reloading, and its magazine bar (and body) turns red when the mag is empty.
- You die at 0 HP — the death screen shows waves survived, kills and score.

## Project layout

```
server.js              Express + ws relay, rooms, QR codes, hot reload
public/game.html       game screen markup (canvas, HUD, QR panel, overlays)
public/controller.html phone pad markup
public/css/style.css   game screen styles
public/css/controller.css  phone pad styles (scales from one CSS unit --u)
public/js/game.js      the whole game + input merge + net client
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
