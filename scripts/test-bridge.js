// Automated test of the Chrome -> OBS bridge (bridge.js). No browser needed:
// it starts the server on a spare port and plays the roles of the control page and an OBS overlay.
//   npm run test:bridge
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const WebSocket = require('ws');

const PORT = 18000 + Math.floor(Math.random() * 1000);
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, [path.join(__dirname, '..', 'bridge.js')], {
  env: { ...process.env, PORT: String(PORT), ALLOWED_ORIGINS: 'https://studio.example.app' }, stdio: ['ignore', 'pipe', 'pipe'],
});
let log = '';
server.stdout.on('data', (d) => { log += d; });
server.stderr.on('data', (d) => { log += d; });

function open(role, origin = `http://localhost:${PORT}`, host) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, { headers: { ...(origin ? { Origin: origin } : {}), ...(host ? { Host: host } : {}) } });
    ws.msgs = [];
    ws.on('message', (d) => { try { ws.msgs.push(JSON.parse(d)); } catch { /* ignore */ } });
    ws.on('open', () => { if (role) ws.send(JSON.stringify({ type: 'hello', role })); resolve(ws); });
    ws.on('unexpected-response', (_, res) => reject(Object.assign(new Error('rejected'), { status: res.statusCode })));
    ws.on('error', reject);
  });
}
const last = (ws, type) => [...ws.msgs].reverse().find((m) => m.type === type);
const getJson = (p) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: PORT, path: p }, (r) => { let b = ''; r.on('data', (d) => { b += d; }); r.on('end', () => resolve({ status: r.statusCode, body: b })); }).on('error', reject));

(async () => {
  for (let i = 0; i < 50 && !/WebSocket|ws:\/\//.test(log); i++) await wait(100);
  check('server started', /ws:\/\/127\.0\.0\.1/.test(log), log.includes('EADDRINUSE') ? '(port busy)' : '');

  // Listens on loopback only
  const listening = await new Promise((resolve) => {
    const c = require('net').connect({ host: '127.0.0.1', port: PORT }, () => { c.destroy(); resolve(true); });
    c.on('error', () => resolve(false));
  });
  check('reachable on 127.0.0.1', listening);
  try {
    // Linux: read the kernel's socket table. 0100007F = 127.0.0.1, 00000000 = every interface.
    const hex = PORT.toString(16).toUpperCase().padStart(4, '0');
    const rows = require('fs').readFileSync('/proc/net/tcp', 'utf8').split('\n').map((l) => l.trim().split(/\s+/)).filter((c) => c[3] === '0A' && c[1]?.endsWith(':' + hex));
    check('bound ONLY to 127.0.0.1 (not 0.0.0.0)', rows.length > 0 && rows.every((c) => c[1].startsWith('0100007F')), rows.map((c) => c[1]).join(' '));
  } catch { console.log('SKIP  bind-address check (needs Linux /proc/net/tcp)'); }

  const status = await getJson('/api/bridge');
  check('GET /api/bridge returns status JSON', status.status === 200 && JSON.parse(status.body).protocol === 2);

  // Origin / Host protection
  await open('overlay', 'https://evil.example').then(() => check('rejects foreign Origin', false), (e) => check('rejects foreign Origin', e.status === 401 || e.status === 403 || /rejected|403|401/.test(e.message), `(HTTP ${e.status})`));
  await open('overlay', `http://localhost:${PORT}`, 'attacker.example').then(() => check('rejects non-local Host header (DNS rebinding)', false), (e) => check('rejects non-local Host header (DNS rebinding)', true, `(HTTP ${e.status})`));
  const allowed = await open('overlay', 'https://studio.example.app').then((w) => { w.close(); return true; }, () => false);
  check('ALLOWED_ORIGINS lets a hosted copy connect', allowed);

  // Roles + relay
  const obs = await open('overlay');
  const ctl = await open('control');
  await wait(150);
  check('overlay receives welcome with protocol', last(obs, 'welcome')?.protocol === 2);
  check('control is told how many overlays are connected', last(ctl, 'overlays')?.count === 1, JSON.stringify(last(ctl, 'overlays')));
  check('overlay is told a controller is live', last(obs, 'controllers')?.count === 1);

  const pose = { type: 'pose', v: 2, seq: 1, headYaw: 0.3, headPitch: -0.1, headRoll: 0.05, lean: 0, blinkL: true, blinkR: false, mouthLevel: 1, talk: 1, lost: false, arms: { left: { q: [0, 0, 0, 1], qe: [0, 0, 0, 1], w: 1, seen: true }, right: null } };
  ctl.send(JSON.stringify(pose));
  await wait(150);
  const got = last(obs, 'pose');
  check('pose control -> overlay relayed unchanged', !!got && got.headYaw === 0.3 && got.blinkL === true && got.arms.left.seen === true && got.arms.left.q.length === 4);
  ctl.send(JSON.stringify({ type: 'camera', camera: { pos: [0, 1, 2], target: [0, 1, 0] } }));
  await wait(100);
  check('camera control -> overlay relayed', !!last(obs, 'camera'));

  const before = ctl.msgs.length;
  obs.send(JSON.stringify(pose));
  await wait(150);
  check('overlay cannot inject poses into the control page', ctl.msgs.length === before);
  const obs2 = await open('overlay');
  obs2.send(JSON.stringify({ ...pose, headYaw: 0.9 }));
  await wait(100);
  check('overlay cannot drive other overlays', !last(obs, 'pose') || last(obs, 'pose').headYaw === 0.3);
  obs2.close();

  // Heartbeat + resilience
  const t0 = Date.now();
  ctl.send(JSON.stringify({ type: 'ping', t: 123 }));
  await wait(100);
  check('app-level ping answered with pong (echoes t)', last(ctl, 'pong')?.t === 123, `${Date.now() - t0 - 100} ms`);
  ctl.send('not json'); ctl.send(JSON.stringify({ nope: 1 })); ctl.send(JSON.stringify({ type: 'pose', headYaw: 1 }).slice(0, 10));
  await wait(150);
  ctl.send(JSON.stringify({ type: 'ping', t: 7 }));
  await wait(100);
  check('server survives malformed messages', last(ctl, 'pong')?.t === 7);

  // Controller disappears -> overlays are told
  ctl.close();
  await wait(250);
  check('overlay is told when the control page disconnects', last(obs, 'controllers')?.count === 0);
  obs.close();
  await wait(150);

  server.kill();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR', e); server.kill(); process.exit(2); });
