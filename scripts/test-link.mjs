// Tests the browser-side Link class (src/sync.js) under Node 22 (which has a global WebSocket):
// connect, heartbeat latency, reconnect after the server dies, recycling a silent (half-open) socket.
//   npm run test:link
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';

const PORT = 19000 + Math.floor(Math.random() * 900);
globalThis.location = new URL(`http://localhost:${PORT}/`);
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// The project is CommonJS (bridge.js) but src/ is browser ESM: load copies of the two modules we need as ESM.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcvt-link-'));
fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}');
for (const f of ['sync.js', 'i18n.js']) fs.copyFileSync(path.join(root, 'src', f), path.join(tmp, f));
const { Link, packPose } = await import(pathToFileURL(path.join(tmp, 'sync.js')).href);

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const start = () => { const p = spawn(process.execPath, [path.join(root, 'bridge.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' }); return p; };
async function until(fn, ms = 8000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(50); } return false; }

let srv = start();
await wait(600);
const events = [];
const ctl = new Link('control', (m) => events.push(m.type + (m.state ? ':' + m.state : '')));
const obs = new Link('overlay', (m) => { if (m.type === 'pose') obs.lastPose = m; });
check('Link connects', await until(() => ctl.connected && obs.connected));
check('welcome received (status events)', events.includes('status:open') && events.includes('welcome'));
await until(() => events.includes('overlays'));
check('control learns an overlay is connected', events.includes('overlays'));

ctl.beat();
check('heartbeat returns a latency', await until(() => ctl.latency != null, 2000), `${ctl.latency} ms`);

const arm = (s) => ({ q: { toArray: () => [0, 0, 0, 1] }, qe: { toArray: () => [0, 0, 0, 1] }, w: 1, seen: s });
ctl.send(packPose({ headYaw: 0.5, headPitch: 0, headRoll: 0, lean: 0, blinkL: false, blinkR: true, mouthLevel: 2, talk: 1, lost: false, arms: { left: arm(true), right: arm(false) } }));
check('pose travels Link(control) -> server -> Link(overlay)', await until(() => obs.lastPose?.headYaw === 0.5) && obs.lastPose.v === 2 && obs.lastPose.arms.left.seen);

// Server dies and comes back: both links must reconnect on their own.
srv.kill(); 
check('Link notices the server went away', await until(() => !ctl.connected && !obs.connected, 4000));
check('Link reports "reconnecting"', ctl.state === 'reconnecting' && ctl.attempt >= 1);
srv = start();
check('Link reconnects automatically after server restart', await until(() => ctl.connected && obs.connected, 12000), `attempts reset -> ${ctl.attempt}`);
ctl.send(packPose({ headYaw: -0.25, headPitch: 0, headRoll: 0, lean: 0, blinkL: false, blinkR: false, mouthLevel: 0, talk: 0, lost: false, arms: null }));
check('data flows again after reconnect', await until(() => obs.lastPose?.headYaw === -0.25));

// Half-open socket: the server stops answering pings; the client must give up and reconnect.
const real = ctl.ws.send.bind(ctl.ws);
const closed = new Promise((r) => { const prev = ctl.ws.onclose; ctl.ws.onclose = (e) => { prev(e); r(true); }; });
ctl.ws.send = (d) => { if (!String(d).includes('"ping"')) real(d); };      // swallow pings => no pong ever arrives
ctl.pending = performance.now() - 11000;                                    // pretend the last ping is already 11 s old
ctl.beat();
check('unanswered heartbeat recycles the socket', await Promise.race([closed, wait(3000).then(() => false)]));
check('...and it reconnects', await until(() => ctl.connected, 8000));

ctl.close(); obs.close(); srv.kill();
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
