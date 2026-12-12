// Talks to the bridge helper (bridge.js): shared state (settings + skin), the shared
// background file, and a WebSocket that streams live tracking from the control page (Chrome,
// owns the webcam) to OBS overlays. Only the control page tracks; overlays just receive.
//
// By default the bridge is the page's own origin (http://localhost:8417). If the page is hosted
// somewhere else (static hosting), point it at the local helper with ?bridge=127.0.0.1:8417
// (remembered in localStorage), or clear it with ?bridge=off.
//
// Rooms: when the server is public (anyone can open it), every visitor needs their own private
// setup, not one shared by everybody. Each browser picks a random room id the first time it
// opens the page (remembered in localStorage, or set it explicitly with ?room=<id> — useful for
// sharing the same room between a control page and an OBS overlay on different machines). All
// state, the background file and the live pose link are scoped to that room on the server.

import { t } from './i18n.js';

export const PROTOCOL = 2;                  // must match bridge.js

function resolveRoom() {
  try {
    const q = new URLSearchParams(location.search).get('room');
    if (q && /^[A-Za-z0-9_-]{1,64}$/.test(q)) { localStorage.setItem('mcvt.room', q); return q; }
    let r = localStorage.getItem('mcvt.room');
    if (!r || !/^[A-Za-z0-9_-]{1,64}$/.test(r)) {
      r = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '');
      localStorage.setItem('mcvt.room', r);
    }
    return r;
  } catch {
    return 'default';
  }
}
/** This browser's room id. Shared with an OBS overlay by copying the overlay URL (it carries ?room=). */
export const ROOM = resolveRoom();

function resolveBridge() {
  try {
    const q = new URLSearchParams(location.search).get('bridge');
    if (q === 'off') localStorage.removeItem('mcvt.bridge');
    else if (q) localStorage.setItem('mcvt.bridge', q);
    const v = q && q !== 'off' ? q : localStorage.getItem('mcvt.bridge');
    if (v) {
      const host = v.replace(/^(wss?|https?):\/\//, '').replace(/\/.*$/, '');
      // The helper only listens on the loopback interface, so only accept loopback hosts.
      if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return host;
    }
  } catch { /* storage blocked: use same origin */ }
  return null;
}
const BRIDGE_HOST = resolveBridge();
/** HTTP base of the helper ('' = same origin) and its WebSocket URL. */
export const HTTP_BASE = BRIDGE_HOST ? `http://${BRIDGE_HOST}` : '';
export const WS_URL = BRIDGE_HOST ? `ws://${BRIDGE_HOST}/ws` : `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
export const BRIDGE_ORIGIN = BRIDGE_HOST ? `http://${BRIDGE_HOST}` : location.origin;

export async function fetchState() {
  try {
    const r = await fetch(`${HTTP_BASE}/api/state?room=${ROOM}`, { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

export async function fetchBackground() {
  try {
    const r = await fetch(`${HTTP_BASE}/api/background?room=${ROOM}`, { cache: 'no-store' });
    return r.ok ? await r.blob() : null;
  } catch { return null; }
}

export async function uploadBackground(blob) {
  const r = await fetch(`${HTTP_BASE}/api/background?room=${ROOM}`, { method: 'PUT', headers: { 'Content-Type': blob.type }, body: blob });
  if (!r.ok) throw new Error(t('err.serverBg', { status: r.status }));
}

export async function deleteBackground() {
  await fetch(`${HTTP_BASE}/api/background?room=${ROOM}`, { method: 'DELETE' }).catch(() => {});
}

/**
 * Auto-reconnecting WebSocket link. role: 'control' | 'overlay'.
 * Events passed to onMessage (besides the server's own messages):
 *   {type:'open'} {type:'closed'} {type:'status', state, attempt} {type:'latency', ms}
 *   {type:'protocol-mismatch', server}
 * Health: an app-level ping every PING_MS; if a ping goes unanswered for DEAD_MS the socket is
 * recycled (covers a sleeping PC or a half-open connection that never fires onclose).
 */
const PING_MS = 4000, DEAD_MS = 10000;

export class Link {
  constructor(role, onMessage) {
    this.role = role;
    this.onMessage = onMessage;
    this.ws = null;
    this.connected = false;
    this.attempt = 0;
    this.latency = null;
    this.lastError = '';
    this.closing = false;
    this.connect();
  }

  setState(state) {
    this.state = state;
    this.onMessage({ type: 'status', state, attempt: this.attempt });
  }

  connect() {
    if (this.closing) return;
    this.setState(this.attempt ? 'reconnecting' : 'connecting');
    let ws;
    try { ws = new WebSocket(WS_URL); }
    catch (e) { this.lastError = e.message; return this.scheduleReconnect(); }
    this.ws = ws;
    ws.onopen = () => {
      this.connected = true; this.attempt = 0; this.lastError = '';
      this.pending = 0;
      ws.send(JSON.stringify({ type: 'hello', role: this.role, protocol: PROTOCOL, room: ROOM }));
      this.setState('open');
      this.onMessage({ type: 'open' });
      clearInterval(this.hb);
      this.hb = setInterval(() => this.beat(), PING_MS);
    };
    ws.onmessage = (e) => {
      let m;
      try { m = JSON.parse(e.data); } catch (err) { console.warn('Bridge: bad message', err); return; }
      if (m.type === 'pong') {
        this.pending = 0;
        if (typeof m.t === 'number') { this.latency = Math.round(performance.now() - m.t); this.onMessage({ type: 'latency', ms: this.latency }); }
        return;
      }
      if (m.type === 'welcome' && m.protocol !== PROTOCOL) this.onMessage({ type: 'protocol-mismatch', server: m.protocol });
      this.onMessage(m);
    };
    ws.onerror = () => { this.lastError = 'connection error'; };
    ws.onclose = () => {
      if (this.ws !== ws) return;           // an older socket we already replaced
      clearInterval(this.hb);
      this.connected = false;
      this.latency = null;
      this.onMessage({ type: 'closed' });
      this.scheduleReconnect();
    };
  }

  /** Heartbeat tick: ping, and recycle the socket if the last ping was never answered. */
  beat() {
    const ws = this.ws;
    if (!ws || ws.readyState !== 1) return;
    const now = performance.now();
    if (this.pending && now - this.pending > DEAD_MS) { this.lastError = 'no heartbeat reply'; this.pending = 0; ws.close(); return; }
    if (!this.pending) this.pending = now;
    ws.send(JSON.stringify({ type: 'ping', t: now }));
  }

  scheduleReconnect() {
    if (this.closing) return;
    this.attempt++;
    // 0.5 s, 1 s, 2 s, 4 s, then every ~5 s, with a little jitter.
    const wait = Math.min(5000, 500 * 2 ** Math.min(this.attempt - 1, 4)) + Math.random() * 250;
    this.setState('reconnecting');
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.connect(), wait);
  }

  /** Send one message; false if not connected, or (for live poses) dropped because the socket is backed up. */
  send(msg) {
    const ws = this.ws;
    if (ws?.readyState !== 1) return false;
    if (typeof msg !== 'string' && (msg.type === 'pose' || msg.type === 'camera') && ws.bufferedAmount > 262144) return false;
    ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
    return true;
  }

  close() {
    this.closing = true;
    clearInterval(this.hb); clearTimeout(this.retry);
    this.ws?.close();
  }
}

let poseSeq = 0;
/** Pose -> compact JSON-able object (quaternions as arrays). Everything the overlay needs to animate. */
export function packPose(p) {
  const arm = (a) => a && { q: a.q.toArray(), qe: a.qe.toArray(), w: +a.w.toFixed(3), seen: a.seen };
  return {
    type: 'pose', v: PROTOCOL, seq: ++poseSeq,
    headYaw: p.headYaw, headPitch: p.headPitch, headRoll: p.headRoll, lean: p.lean,
    blinkL: p.blinkL, blinkR: p.blinkR, mouthLevel: p.mouthLevel, talk: p.talk, lost: !!p.lost,
    arms: p.arms && { left: arm(p.arms.left), right: arm(p.arms.right) },
  };
}
