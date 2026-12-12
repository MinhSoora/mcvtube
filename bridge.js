// Bridge server: serves the app, stores each visitor's state in their own "room", and relays
// live tracking from a control page (Chrome, owns the webcam) to that room's OBS overlay pages.
//
//   http://localhost:8417/          control page (webcam, mic, settings)
//   http://localhost:8417/overlay   OBS Browser Source (just the model, transparent)
//   ws://127.0.0.1:8417/ws          the bridge (loopback only, unless HOST is set — see README)
//   http://localhost:8417/api/bridge  JSON bridge status
//
// The webcam API only works on https:// or http://localhost, so the page has to be
// served, not opened as a file.
//
// Rooms: every browser that opens the page picks its own random room id (see src/sync.js) so
// strangers opening a public copy of this app don't see or overwrite each other's skin,
// settings or background. A room's state only lives as long as it's used (see ROOM_TTL_MS).
//
// Static hosting (e.g. Vercel) cannot run this process. If the app is hosted elsewhere, run this
// helper on the same PC and allow that site with ALLOWED_ORIGINS="https://your-site.example"
// (comma separated); the pages then connect to ws://127.0.0.1:8417/ws (see README).
//
// Public hosting (anyone on the internet): bind a public IP/domain (see README's VPS section).
// The simplest, safest setup keeps this process listening on 127.0.0.1 and puts a reverse proxy
// (Caddy, nginx…) in front of it for TLS, rewriting the Host header back to 127.0.0.1:<port> so
// the checks below don't need to change; set ALLOWED_ORIGINS to your public https:// origin.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 8417;
const HOST = process.env.HOST || '127.0.0.1';   // only change if you know what you're doing (see README)
const ROOT = __dirname;
const DATA = path.join(ROOT, 'data');
const ROOMS = path.join(DATA, 'rooms');
const DEFAULT_ROOM = 'default';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.map': 'application/json',
};
const MAX_BACKGROUND = Number(process.env.MAX_BACKGROUND_BYTES) || 60e6;   // per room
const MAX_ROOMS = Number(process.env.MAX_ROOMS) || 500;                   // disk-use ceiling for a public server
const ROOM_TTL_MS = (Number(process.env.ROOM_TTL_HOURS) || 72) * 3600e3;  // delete idle rooms after this long
const PROTOCOL = 2;                       // bump when the pose message format changes
const HEARTBEAT_MS = 10000;               // protocol-level ping to every socket
const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);

fs.mkdirSync(ROOMS, { recursive: true });

// ---- Rooms: one visitor's state lives in its own folder, named after a sanitised room id ----
const ROOM_RE = /^[A-Za-z0-9_-]{1,64}$/;
const lastSeen = new Map();   // room -> ms timestamp of last activity (http or ws), for the TTL sweep

function roomId(raw) {
  const r = String(raw || '');
  return ROOM_RE.test(r) ? r : DEFAULT_ROOM;
}
function roomDir(room) { return path.join(ROOMS, room); }
function touch(room) { lastSeen.set(room, Date.now()); }
function roomPaths(room) {
  const dir = roomDir(room);
  return { dir, state: path.join(dir, 'state.json'), bgFile: path.join(dir, 'background.bin'), bgMeta: path.join(dir, 'background.json') };
}

// Delete rooms nobody has touched in a while, so a public server's disk doesn't fill up with
// drive-by visitors' old skins and backgrounds forever.
function sweepRooms() {
  let names;
  try { names = fs.readdirSync(ROOMS); } catch { return; }
  const now = Date.now();
  for (const name of names) {
    if (!ROOM_RE.test(name) || name === DEFAULT_ROOM) continue;
    if (hasLiveClients(name)) { touch(name); continue; }
    const seen = lastSeen.get(name);
    let idleFor;
    if (seen != null) idleFor = now - seen;
    else {
      // Not seen since this process started (e.g. after a restart): fall back to the state
      // file's mtime, or delete it if there's nothing to judge it by.
      try { idleFor = now - fs.statSync(path.join(roomDir(name), 'state.json')).mtimeMs; }
      catch { idleFor = Infinity; }
    }
    if (idleFor > ROOM_TTL_MS) {
      fs.rm(roomDir(name), { recursive: true, force: true }, () => {});
      lastSeen.delete(name);
    }
  }
}
setInterval(sweepRooms, 3600e3).unref();

// CORS only for our own origins, so a hosted copy of the app can talk to this local helper.
function corsHeaders(req) {
  const o = req?.headers?.origin;
  if (!o || !allowedOrigin(o)) return {};
  return { 'Access-Control-Allow-Origin': o, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'GET, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
}

function send(res, code, body = '', type = 'text/plain') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', ...corsHeaders(res.req) });
  res.end(body);
}

function serveFile(res, file, type) {
  fs.stat(file, (err, stat) => {
    if (err || !stat.isFile()) return send(res, 404, 'Not found');
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Cache-Control': 'no-cache', ...corsHeaders(res.req) });
    fs.createReadStream(file).pipe(res);
  });
}

// ---- Per-room background image/video (raw bytes + content type) -----------------
function handleBackground(req, res, room) {
  const { dir, bgFile, bgMeta } = roomPaths(room);
  if (req.method === 'GET') {
    let meta;
    try { meta = JSON.parse(fs.readFileSync(bgMeta, 'utf8')); } catch { return send(res, 404, 'No background'); }
    return serveFile(res, bgFile, meta.type);
  }
  if (req.method === 'PUT') {
    const type = String(req.headers['content-type'] || '');
    if (!/^(image|video)\/[\w.+-]+$/.test(type)) return send(res, 415, 'Only images and videos');
    // Cap how many distinct rooms a public server will create state for.
    if (!fs.existsSync(dir)) {
      let count = 0;
      try { count = fs.readdirSync(ROOMS).length; } catch { /* ignore */ }
      if (count >= MAX_ROOMS) return send(res, 503, 'Server is at capacity, try again later');
    }
    fs.mkdirSync(dir, { recursive: true });
    const tmp = bgFile + '.tmp';
    const out = fs.createWriteStream(tmp);
    let size = 0, aborted = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BACKGROUND && !aborted) { aborted = true; req.unpipe(out); out.destroy(); fs.rm(tmp, () => {}); send(res, 413, 'Too large'); req.destroy(); }
    });
    req.pipe(out);
    out.on('finish', () => {
      if (aborted) return;
      fs.renameSync(tmp, bgFile);
      fs.writeFileSync(bgMeta, JSON.stringify({ type, size, updated: Date.now() }));
      touch(room);
      broadcast({ type: 'background' }, null, null, room);
      send(res, 204);
    });
    return;
  }
  if (req.method === 'DELETE') {
    fs.rmSync(bgFile, { force: true });
    fs.rmSync(bgMeta, { force: true });
    touch(room);
    broadcast({ type: 'background' }, null, null, room);
    return send(res, 204);
  }
  send(res, 405, 'Method not allowed');
}

const server = http.createServer((req, res) => {
  let urlPath, room;
  try {
    const u = new URL(req.url, 'http://x');
    urlPath = decodeURIComponent(u.pathname);
    room = roomId(u.searchParams.get('room'));
  } catch { return send(res, 400, 'Bad request'); }
  if (!hostAllowed(req.headers.host)) return send(res, 403, 'Forbidden');   // blocks DNS-rebinding
  if (req.method === 'OPTIONS') return send(res, 204);
  // Writes only from our own pages (blocks other websites from changing your setup).
  if (req.method !== 'GET' && req.method !== 'HEAD' && !allowedOrigin(req.headers.origin, true)) return send(res, 403, 'Forbidden');
  if (urlPath === '/api/state') {
    if (req.method !== 'GET') return send(res, 405);
    touch(room);
    return serveFile(res, roomPaths(room).state, 'application/json');
  }
  if (urlPath === '/api/bridge') return send(res, 200, JSON.stringify(bridgeStatus(room)), 'application/json');
  if (urlPath === '/api/background') return handleBackground(req, res, room);
  if (urlPath === '/' || urlPath === '/overlay' || urlPath === '/overlay/' || urlPath === '/obs' || urlPath === '/obs/') urlPath = '/index.html';
  if (urlPath.startsWith('/data/')) return send(res, 404, 'Not found');
  const file = path.normalize(path.join(ROOT, urlPath));
  if (!file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden');
  serveFile(res, file, TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream');
});

// Host-header allowlist: always trusts loopback names, plus whatever ALLOWED_HOSTS names (set
// this to your public domain, e.g. "studio.example.com", when running behind a reverse proxy
// that doesn't rewrite the Host header back to loopback — see README).
const ALLOWED_HOSTS = (process.env.ALLOWED_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
function hostAllowed(host) {
  const h = String(host || '').toLowerCase();
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(h)) return true;
  return ALLOWED_HOSTS.includes(h) || ALLOWED_HOSTS.includes(h.replace(/:\d+$/, ''));
}

// ---- Live relay ------------------------------------------------------------------
function allowedOrigin(origin, requirePresent = false) {
  if (!origin) return !requirePresent;   // OBS and same-page requests may omit it
  try {
    if (EXTRA_ORIGINS.includes(origin.replace(/\/$/, ''))) return true;
    const u = new URL(origin);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return Number(u.port || 80) === PORT;
    return hostAllowed(u.port ? `${u.hostname}:${u.port}` : u.hostname) || hostAllowed(u.hostname);
  } catch { return false; }
}

const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 32e6,
  verifyClient: ({ origin, req }) => hostAllowed(req.headers.host) && allowedOrigin(origin),
});

function broadcast(msg, except, role, room) {
  const data = typeof msg === 'string' ? msg : JSON.stringify(msg);
  for (const c of wss.clients) {
    if (c !== except && c.readyState === 1 && (!role || c.role === role) && (!room || c.room === room)) c.send(data);
  }
}
function count(role, room) {
  let n = 0;
  for (const c of wss.clients) if (c.role === role && c.readyState === 1 && (!room || c.room === room)) n++;
  return n;
}
function hasLiveClients(room) {
  for (const c of wss.clients) if (c.room === room && c.readyState === 1) return true;
  return false;
}
function bridgeStatus(room) { return { ok: true, protocol: PROTOCOL, controllers: count('control', room), overlays: count('overlay', room) }; }
// Tell the control page how many OBS overlays in its room listen, and those overlays whether a
// control page in the same room is live.
function announce(room) {
  const st = bridgeStatus(room);
  broadcast({ type: 'overlays', count: st.overlays }, null, 'control', room);
  broadcast({ type: 'controllers', count: st.controllers }, null, 'overlay', room);
}

wss.on('error', (e) => console.error('[bridge] server error:', e.message));

wss.on('connection', (ws) => {
  ws.role = 'unknown';
  ws.room = DEFAULT_ROOM;
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', (e) => console.warn('[bridge] socket error:', e.message));
  ws.on('message', (raw, isBinary) => {
    ws.isAlive = true;
    if (isBinary) return;
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;
    switch (msg.type) {
      case 'hello':
        ws.role = msg.role === 'overlay' ? 'overlay' : 'control';
        ws.room = roomId(msg.room);
        touch(ws.room);
        ws.send(JSON.stringify({ type: 'welcome', protocol: PROTOCOL, role: ws.role, ...bridgeStatus(ws.room) }));
        announce(ws.room);
        break;
      case 'ping':            // app-level heartbeat (browsers can't see protocol pings)
        ws.send(JSON.stringify({ type: 'pong', t: msg.t }));
        break;
      case 'state': {          // full settings + skin from the control page: save and pass on
        if (ws.role !== 'control' || !msg.state) return;
        const { dir, state } = roomPaths(ws.room);
        if (!fs.existsSync(dir)) {
          let roomCount = 0;
          try { roomCount = fs.readdirSync(ROOMS).length; } catch { /* ignore */ }
          if (roomCount >= MAX_ROOMS) return;   // server is at capacity; drop silently, relay still works without saved state
        }
        fs.mkdirSync(dir, { recursive: true });
        touch(ws.room);
        fs.writeFile(state + '.tmp', JSON.stringify(msg.state), (err) => {
          if (!err) fs.rename(state + '.tmp', state, () => {});
        });
        broadcast(raw.toString(), ws, 'overlay', ws.room);
        break;
      }
      case 'pose':            // live tracking, many times a second: just pass on
      case 'camera':
        if (ws.role === 'control') broadcast(raw.toString(), ws, 'overlay', ws.room);
        break;
    }
  });
  ws.on('close', () => announce(ws.room));
});

// Drop sockets that stopped answering (sleeping PC, crashed tab) so counts stay truthful.
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch { /* socket already closing */ }
  }
}, HEARTBEAT_MS);
wss.on('close', () => clearInterval(heartbeat));
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `\n  Port ${PORT} is already in use. Close the other copy, or run with PORT=9000.\n` : `\n  Server error: ${e.message}\n`);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`\n  Minecraft VTuber Studio đang chạy`);
  console.log(`    Trang điều khiển:                      http://${HOST}:${PORT}`);
  console.log(`    URL Browser Source cho OBS:            http://${HOST}:${PORT}/overlay`);
  console.log(`    Cầu nối WebSocket:                     ws://${HOST}:${PORT}/ws`);
  if (EXTRA_ORIGINS.length) console.log(`    Origin được phép thêm:                 ${EXTRA_ORIGINS.join(', ')}`);
  if (ALLOWED_HOSTS.length) console.log(`    Host được phép thêm:                   ${ALLOWED_HOSTS.join(', ')}`);
  console.log(`  (Nhấn Ctrl+C để dừng)\n`);
});
