'use strict';

/**
 * ZworldF server
 * - serves the game + phone controller pages
 * - pairs a game page with one or more phone controllers through a room code
 * - relays controller input over WebSocket (push, not polling) for low latency
 * - emits a QR code pointing at the controller URL on the LAN
 * - live-reloads browsers when files under /public change
 */

const express = require('express');
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { WebSocketServer } = require('ws');

const PUBLIC = path.join(__dirname, 'public');
const BASE_PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

const app = express();
app.disable('x-powered-by');

app.use(
  express.static(PUBLIC, {
    etag: false,
    lastModified: false,
    maxAge: 0,
    setHeaders(res) {
      res.setHeader('Cache-Control', 'no-store, max-age=0');
    },
  })
);

// ---------------------------------------------------------------- rooms

// Unambiguous alphabet for the 4-character pairing code shown on the game screen
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_VERIFY_TRIES = 5;

function makePairCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < 4; i++) s += CODE_ALPHA[crypto.randomInt(CODE_ALPHA.length)];
    // "letters+digits": always mix at least one of each
    if (/[A-Z]/.test(s) && /[0-9]/.test(s)) return s;
  }
}

/** @type {Map<string, {id:string, code:string, game:any, controllers:Set<any>, verified:Set<any>, createdAt:number}>} */
const rooms = new Map();
const ROOM_TTL = 1000 * 60 * 10; // keep a room around 10 min after the game tab dies

function newRoom(id) {
  return { id, code: makePairCode(), game: null, controllers: new Set(), verified: new Set(), createdAt: Date.now() };
}

function createRoom() {
  let id;
  do {
    id = crypto.randomBytes(3).toString('hex').toUpperCase();
  } while (rooms.has(id));
  const room = newRoom(id);
  rooms.set(id, room);
  return room;
}

function getRoom(id) {
  if (!id) return null;
  const key = String(id).toUpperCase();
  return rooms.get(key) || null;
}

/**
 * Rooms are addressed by the code printed in the QR. A device that arrives with a
 * code we have never seen (server restarted, room reaped) still gets that exact
 * room, so the other half of the pair can attach to it later instead of silently
 * landing in a different one.
 */
function ensureRoom(id) {
  if (!id) return createRoom();
  const key = String(id).toUpperCase().slice(0, 12);
  if (!/^[A-Z0-9]{3,12}$/.test(key)) return createRoom();
  let room = rooms.get(key);
  if (!room) {
    room = newRoom(key);
    rooms.set(key, room);
  }
  return room;
}

// ---------------------------------------------------------------- network helpers

function lanAddresses() {
  const out = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (/^(docker|br-|veth|virbr|tun|tap|zt|wg|lo)/i.test(name)) continue;
      out.push({ name, address: a.address });
    }
  }
  const rank = (ip) =>
    ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : ip.startsWith('172.') ? 2 : 3;
  out.sort((x, y) => rank(x.address) - rank(y.address));
  return out;
}

function currentPort() {
  const addr = server.address();
  return addr && typeof addr === 'object' ? addr.port : BASE_PORT;
}

function controllerUrl(roomId) {
  const addrs = lanAddresses();
  const ip = addrs.length ? addrs[0].address : '127.0.0.1';
  return `http://${ip}:${currentPort()}/c/${roomId}`;
}

// ---------------------------------------------------------------- routes

app.get(['/', '/game'], (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC, 'index.html'));
});

app.get('/c/:room', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(PUBLIC, 'controller.html'));
});

app.get('/api/session', async (req, res) => {
  const wanted = req.query.room ? getRoom(req.query.room) : null;
  const room = wanted || createRoom();
  const url = controllerUrl(room.id);
  let qr = null;
  try {
    qr = await QRCode.toDataURL(url, {
      margin: 1,
      width: 420,
      errorCorrectionLevel: 'M',
      color: { dark: '#0b0f0bff', light: '#b8ffb0ff' },
    });
  } catch (err) {
    console.error('qr failed:', err.message);
  }
  res.json({
    room: room.id,
    code: room.code,
    url,
    qr,
    controllers: room.controllers.size,
    verified: room.verified.size,
    gameConnected: !!(room.game && room.game.readyState === 1),
  });
});

app.get('/api/rooms', (_req, res) => {
  res.json(
    [...rooms.values()].map((r) => ({
      room: r.id,
      controllers: r.controllers.size,
      verified: r.verified.size,
      gameConnected: !!(r.game && r.game.readyState === 1),
      age: Date.now() - r.createdAt,
    }))
  );
});

// ---------------------------------------------------------------- live reload (dev)

const lrClients = new Set();

app.get('/__lr', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 1000\n\n');
  lrClients.add(res);
  const keep = setInterval(() => {
    try {
      res.write(': keep\n\n');
    } catch {
      /* ignore */
    }
  }, 25000);
  req.on('close', () => {
    clearInterval(keep);
    lrClients.delete(res);
  });
});

app.get('/__lr.js', (_req, res) => {
  res.type('application/javascript').send(
    "(()=>{try{const es=new EventSource('/__lr');es.onmessage=e=>{if(e.data==='reload')location.reload();};}catch(_){}})();"
  );
});

function broadcastReload() {
  for (const res of lrClients) {
    try {
      res.write('data: reload\n\n');
    } catch {
      lrClients.delete(res);
    }
  }
}

let watchTimer = null;
try {
  fs.watch(PUBLIC, { recursive: true }, (_evt, file) => {
    if (file && /(^|[\\/])\./.test(String(file))) return;
    clearTimeout(watchTimer);
    watchTimer = setTimeout(broadcastReload, 220);
  });
} catch (err) {
  console.warn('live reload disabled:', err.message);
}

// ---------------------------------------------------------------- http + ws

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function send(ws, obj) {
  if (ws && ws.readyState === 1) {
    try {
      ws.send(typeof obj === 'string' ? obj : JSON.stringify(obj));
    } catch {
      /* ignore */
    }
  }
}

wss.on('connection', (ws, req) => {
  ws.meta = { room: null, role: null };
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  // pre-seed the room from the URL so a page that reloads mid-session re-attaches instantly
  try {
    const u = new URL(req.url, 'http://x');
    const roomParam = u.searchParams.get('room');
    if (roomParam) ws.meta.room = String(roomParam).toUpperCase();
  } catch {
    /* ignore */
  }

  const joinTimeout = setTimeout(() => {
    if (!ws.meta.role) ws.close();
  }, 8000);

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    if (msg.t === 'join') {
      const role = msg.role === 'game' ? 'game' : 'controller';
      const room = ensureRoom(msg.room || ws.meta.room);
      clearTimeout(joinTimeout);

      ws.meta.room = room.id;
      ws.meta.role = role;

      if (role === 'game') {
        if (room.game && room.game !== ws) {
          try {
            room.game.close(4001, 'replaced');
          } catch {
            /* ignore */
          }
        }
        room.game = ws;
        // every game page load/reload is a fresh session: devices must re-verify
        // (phones that already know the code re-send it automatically)
        room.verified.clear();
        send(ws, {
          t: 'joined',
          room: room.id,
          role,
          code: room.code,
          peers: room.controllers.size,
          verified: 0,
        });
        for (const c of room.controllers) send(c, { t: 'peer', game: true, n: 1, verified: false });
      } else {
        room.controllers.add(ws);
        send(ws, { t: 'joined', room: room.id, role, game: !!(room.game && room.game.readyState === 1) });
        send(room.game, { t: 'peer', n: room.controllers.size, verified: room.verified.size, joined: true });
      }
      console.log(`[${room.id}] ${role} connected (${room.controllers.size} controller/s)`);
      return;
    }

    const room = getRoom(ws.meta.room);
    if (!room) return;

    if (ws.meta.role === 'controller') {
      if (msg.t === 'ping') {
        send(ws, { t: 'pong', ts: msg.ts, srv: Date.now() });
        return;
      }
      if (msg.t === 'verify') {
        if (room.verified.has(ws)) {
          send(ws, { t: 'verified', ok: true });
          return;
        }
        const code = String(msg.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (code === room.code) {
          room.verified.add(ws);
          ws.verifyFails = 0;
          send(ws, { t: 'verified', ok: true });
          send(room.game, { t: 'peer', n: room.controllers.size, verified: room.verified.size });
          console.log(`[${room.id}] controller verified (${room.verified.size}/${room.controllers.size})`);
        } else {
          ws.verifyFails = (ws.verifyFails || 0) + 1;
          const left = Math.max(0, MAX_VERIFY_TRIES - ws.verifyFails);
          send(ws, { t: 'verified', ok: false, left });
          console.log(`[${room.id}] wrong pairing code (${ws.verifyFails}/${MAX_VERIFY_TRIES})`);
          if (left <= 0) {
            try {
              ws.close(4003, 'too many attempts');
            } catch {
              /* ignore */
            }
          }
        }
        return;
      }
      // input only from verified devices — anything else is dropped
      if (msg.t === 'in') {
        if (!room.verified.has(ws)) return;
        if (room.game && room.game.readyState === 1) send(room.game, raw.toString());
      }
      return;
    } else if (ws.meta.role === 'game') {
      if (msg.t === 'newcode') {
        // controller dropped: rotate the pairing code, never forward it to controllers
        room.code = makePairCode();
        send(ws, { t: 'code', code: room.code });
        console.log(`[${room.id}] pairing code rotated`);
        return;
      }
      // state snapshots / haptics -> every controller in the room
      for (const c of room.controllers) send(c, raw.toString());
    }
  });

  ws.on('close', () => {
    const room = getRoom(ws.meta.room);
    if (!room) return;
    if (ws.meta.role === 'game' && room.game === ws) {
      room.game = null;
      for (const c of room.controllers) send(c, { t: 'peer', game: false, n: 0 });
      console.log(`[${room.id}] game disconnected`);
    } else if (ws.meta.role === 'controller') {
      room.controllers.delete(ws);
      room.verified.delete(ws);
      send(room.game, { t: 'peer', n: room.controllers.size, verified: room.verified.size, joined: false });
      console.log(`[${room.id}] controller left (${room.controllers.size} left, ${room.verified.size} verified)`);
    }
  });

  ws.on('error', () => {});
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {
      /* ignore */
    }
  }
}, 4000);

const janitor = setInterval(() => {
  const now = Date.now();
  for (const [id, room] of rooms) {
    const empty = !room.game && room.controllers.size === 0;
    if (empty && now - room.createdAt > ROOM_TTL) rooms.delete(id);
  }
}, 60000);

// ---------------------------------------------------------------- listen (auto free port)

let port = BASE_PORT;
let attempts = 0;

function listen() {
  server.listen(port, HOST);
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE' && attempts < 30) {
    attempts++;
    port++;
    setTimeout(listen, 30);
    return;
  }
  console.error('server error:', err);
  process.exit(1);
});

server.on('listening', async () => {
  const p = currentPort();
  const addrs = lanAddresses();
  console.log('');
  console.log('  ZWORLDF  —  zombie survival');
  console.log('  ─────────────────────────────────────────────');
  console.log(`  local      http://localhost:${p}/`);
  for (const a of addrs) console.log(`  network    http://${a.address}:${p}/   (${a.name})`);
  console.log('  ─────────────────────────────────────────────');

  const sample = createRoom();
  const url = controllerUrl(sample.id);
  rooms.delete(sample.id);
  try {
    const qr = await QRCode.toString(url, { type: 'terminal', small: true });
    console.log(`  Controller URL (open game, then scan its QR):\n  ${url}`);
    console.log(qr);
  } catch {
    /* ignore */
  }
  console.log('  Hot reload: on (edit files in /public and the browser refreshes)');
  console.log('');
});

listen();

function shutdown() {
  clearInterval(heartbeat);
  clearInterval(janitor);
  for (const ws of wss.clients) {
    try {
      ws.close(1001, 'server shutdown');
    } catch {
      /* ignore */
    }
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500).unref();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
