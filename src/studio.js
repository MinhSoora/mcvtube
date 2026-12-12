import * as THREE from 'three';
import { Stage, CAMERA_PRESETS } from './scene.js';
import { Avatar } from './model.js';
import { FaceTracker, PoseFilter } from './tracking.js';
import { defaultSkin, skinFromFile, skinFromUsername, storeSkin, storedSkin, clearStoredSkin } from './skin.js';
import { loadSettings, saveSettings, mergeImported, DEFAULTS } from './settings.js';
import { buildGui } from './ui.js';
import { Mic, MouthGate, FaceMouthGate } from './audio.js';
import { FaceEditor } from './editor.js';
import { autoPatches } from './faces.js';
import { drawOverlay, drawBody } from './overlay.js';
import { ArmFilter } from './arms.js';
import { Background, loadBackgroundFile, saveBackgroundFile } from './background.js';
import { fetchState, fetchBackground, uploadBackground, deleteBackground, Link, packPose, BRIDGE_ORIGIN, ROOM } from './sync.js';
import { prepareSkin, loadImage } from './skin.js';
import { t, translatePage } from './i18n.js';
import { camQuat } from './camtilt.js';
import { Dropdown, field, el } from './widgets.js';
import { encodeShare, decodeShare, codeFromHash } from './share.js';

const $ = (id) => document.getElementById(id);
// /overlay = the OBS Browser Source: no UI, no webcam, just the model driven by the control page.
const OVERLAY = location.pathname.startsWith('/overlay') || new URLSearchParams(location.search).has('overlay');
// /obs = a standalone OBS Browser Source: no UI, transparent, runs its own webcam tracking and takes
// its whole setup (skin, settings, locked camera) from the link's #c=… part. Works on static hosting.
const OBS = !OVERLAY && (location.pathname.startsWith('/obs') || new URLSearchParams(location.search).has('obs'));
const HEADLESS = OVERLAY || OBS;   // no settings panel, transparent page
const CHROMA = { green: '#00ff00', blue: '#0000ff', red: '#ff0000', magenta: '#ff00ff' };

class App {
  async init() {
    this.overlay = OVERLAY; this.obs = OBS; this.headless = HEADLESS;
    translatePage();
    if (HEADLESS) document.body.classList.add('overlay-mode');
    this.shared = OBS ? (await decodeShare(codeFromHash())) : null;
    // The server holds the shared state so the OBS overlay sees the same setup.
    // After an import/reset the local copy is newer, so it wins once.
    const preferLocal = sessionStorage.getItem('mcvt.preferLocal') === '1';
    sessionStorage.removeItem('mcvt.preferLocal');
    const server = (preferLocal || OBS) ? null : await fetchState();
    this.settings = OBS ? mergeImported(this.shared?.settings || {})
      : server?.settings ? mergeImported(server.settings) : (OVERLAY ? DEFAULTS() : loadSettings());
    if (OBS) {   // the link's camera/mic ids belong to another browser: pick devices here instead
      this.settings.tracking.deviceId = ''; this.settings.audio.deviceId = '';
      this.settings.scene.lockCamera = true;
    }
    if (server?.settings && !HEADLESS) saveSettings(this.settings);
    // ?greenscreen=1 (or ?gs=1): ready-to-capture preset for OBS Window Capture + Chroma Key —
    // solid green background, UI hidden. Lets a public link (e.g. hosted on Vercel) go straight
    // into OBS without the viewer touching any settings first. Not saved, so it only applies
    // while the parameter is present and never overwrites the viewer's own saved settings.
    const gs = !HEADLESS && /[?&](?:greenscreen|gs)(?:=([^&]*))?(?:&|$)/.exec(location.search);
    if (gs) {   // ?gs  ?gs=blue  ?gs=red  ?gs=magenta  ?gs=ff00aa
      const v = decodeURIComponent(gs[1] || '').toLowerCase().replace(/^#/, '');
      const color = CHROMA[v] || (/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(v) ? '#' + v : CHROMA.green);
      this.settings = { ...this.settings, scene: { ...this.settings.scene, background: 'green', chromaColor: color, chromaPreset: 'custom' } };
      document.body.classList.add('hide-ui');
    }

    this.stage = new Stage($('stage'));
    this.avatar = new Avatar();
    this.stage.scene.add(this.avatar.root);
    this.stage.scene.add(this.avatar.nametag.group);
    this.tracker = new FaceTracker($('video'));
    this.applyTilt();
    this.tracker.onEnded = () => this.reconnectCamera();
    this.filter = new PoseFilter();
    this.armFilter = new ArmFilter();
    this.mic = new Mic();
    this.gate = new MouthGate();
    this.faceGate = new FaceMouthGate();
    this.overlays = 0;

    // Background: server copy first; otherwise the browser's own copy (and share it).
    this.bg = new Background($('bg'));
    const serverBg = (preferLocal || OBS) ? null : await fetchBackground();
    if (serverBg) await this.bg.setFile(serverBg, !OVERLAY).catch(() => {});
    else if (!HEADLESS) {
      const local = await loadBackgroundFile();
      if (local) { await this.bg.setFile(local, false).catch(() => {}); uploadBackground(local).catch(() => {}); }
    }
    // Skin: same idea.
    const skinSrc = OBS ? this.shared?.skin : server?.skin;
    if (skinSrc) {
      try { this.skin = prepareSkin(await loadImage(skinSrc)); if (!HEADLESS) storeSkin(skinSrc); } catch { this.skin = null; }
    }
    this.skin ||= (HEADLESS ? null : await storedSkin()) || defaultSkin();
    if (!this.settings.face.patches) this.regenerateFaces(true);
    if (!HEADLESS) this.editor = new FaceEditor(this);
    this.rebuildModel();
    this.applyLighting();
    this.applyScene();
    this.stage.setCamera(this.settings.scene.camera || CAMERA_PRESETS.upper);

    this.link = OBS ? null : new Link(OVERLAY ? 'overlay' : 'control', (m) => this.onLink(m));
    this.last = this.lastRender = this.lastPoseSent = performance.now();
    this.renderCount = 0; this.renderFps = 0; this.fpsT = this.last;
    this.applyPerf();
    this.stage.renderer.setAnimationLoop(() => this.frame());
    if (OVERLAY) return;   // the overlay only draws what the control page sends
    if (OBS) return this.initObs();

    this.stage.controls.addEventListener('end', () => { this.settings.scene.camera = this.stage.getCamera(); this.save(); });
    this.stage.controls.addEventListener('change', () => {
      const now = performance.now();
      if (this.overlays && now - (this._camSent || 0) > 40) { this._camSent = now; this.link.send({ type: 'camera', camera: this.stage.getCamera() }); }
    });
    this.gui = buildGui(this);
    $('bridge').onclick = () => this.showObsGuide();
    $('lock').onclick = () => this.toggleLock();
    $('ui-toggle').onclick = () => this.toggleUi();
    this.toggleUi(document.body.classList.contains('hide-ui'));
    $('cam-alert-retry').onclick = () => this.ensureCamera();
    this.updateLockUi();
    this.setupInput();
    this.setupBackgroundTicks();
    this.status(t('status.ready'), 'warn');
    this.obsStatus();
    if (preferLocal) this.pushState();

    // Load the tracking model in the background so the page appears immediately.
    this.trackerReady = this.tracker.init().then(() => this.applyArms()).catch((e) => { console.error(e); this.status(t('status.trackLoadFail', { msg: e.message }), 'err'); throw e; });
    // Turn the webcam/mic back on if they were on last time.
    this.ensureCamera();   // ask for the webcam right away and keep warning until it works
    if (this.settings.audio.autoStart) this.startMic();
  }

  /** Hide / show the settings panel, webcam preview and other panels (button bottom left, or key H). */
  toggleUi(hide) {
    const on = document.body.classList.toggle('hide-ui', hide);
    const b = $('ui-toggle');
    b.textContent = t(on ? 'ui.show' : 'ui.hide');
    b.title = t('tip.ui');
  }

  // ---------------------------------------------------------------- lock POV
  /** Freeze the view: the camera can no longer be orbited, panned or zoomed (and the OBS link keeps it). */
  toggleLock(force) {
    const sc = this.settings.scene;
    sc.lockCamera = force ?? !sc.lockCamera;
    if (sc.lockCamera) sc.camera = this.stage.getCamera();   // remember exactly this view
    this.applyScene(); this.save();
    this.gui?.controllersRecursive().forEach((c) => c.updateDisplay());
    this.toast(t(sc.lockCamera ? 'toast.lockOn' : 'toast.lockOff'));
  }
  updateLockUi() {
    document.body.classList.toggle('transparent-bg', this.settings.scene.background === 'transparent');
    const b = $('lock'), on = this.settings.scene.lockCamera;
    if (!b) return;
    b.classList.toggle('locked', on);
    b.textContent = t(on ? 'lock.on' : 'lock.off');
    b.title = t('tip.lock');
  }

  // ---------------------------------------------------------------- standalone OBS page (/obs)
  /** The link for an OBS Browser Source: this site's /obs page + the whole setup in the #c= part. */
  async buildObsUrl() {
    const s = JSON.parse(JSON.stringify(this.settings));
    s.scene.camera = this.stage.getCamera();
    s.tracking.deviceId = ''; s.audio.deviceId = '';
    s.tracking.autoStart = s.audio.autoStart = false;
    s.scene.background = 'transparent'; s.obs.transparent = true;   // the OBS page needs no background / chroma key
    const cam = this.tracker.stream?.getVideoTracks()[0]?.label || '';
    const code = await encodeShare({ v: 1, settings: s, skin: this.skin.dataURL, cam, mic: this.mic.running || this.settings.audio.autoStart });
    return `${location.origin}/obs#c=${code}`;
  }
  async copyObsLink() {
    try {
      const url = await this.buildObsUrl();
      try { await navigator.clipboard.writeText(url); this.toast(t('toast.obsLinkCopied', { n: Math.ceil(url.length / 1000) })); }
      catch { prompt(t('toast.copyPrompt'), url); }
    } catch (e) { this.toast(t('toast.obsLinkFail', { msg: e.message }), true); }
  }
  async openObsPage() { window.open(await this.buildObsUrl(), '_blank'); }

  /** Per-source settings made in OBS's Interact window; kept in this browser source's own storage, over the link's setup. */
  get obsPrefs() {
    if (!this._obsPrefs) { try { this._obsPrefs = JSON.parse(localStorage.getItem('mcvt.obsPrefs') || '{}'); } catch { this._obsPrefs = {}; } }
    return this._obsPrefs;
  }
  setObsPref(patch) {
    Object.assign(this.obsPrefs, patch);
    try { localStorage.setItem('mcvt.obsPrefs', JSON.stringify(this.obsPrefs)); } catch { /* storage blocked */ }
    this.applyObsPrefs();
  }
  applyObsPrefs() {
    const p = this.obsPrefs, s = this.settings, tr = s.tracking;
    if (p.mirror != null) tr.mirror = p.mirror;
    for (const k of ['camYaw', 'camPitch', 'camRoll']) if (p[k] != null) tr[k] = p[k];
    this.applyTilt();
    if (p.scale != null && s.model.scale !== p.scale) { s.model.scale = p.scale; if (this.avatar) this.rebuildModel(); }
    s.obs.transparent = true;            // the OBS page is always transparent: no background, no chroma key
    s.scene.background = 'transparent';
    if (this.stage) this.applyScene();
  }

  /** The /obs settings panel. Self-drawn widgets, because OBS Interact cannot open native dropdowns or colour pickers. */
  buildObsPanel() {
    const panel = $('obs-panel'), gear = $('obs-gear'), inObs = !!window.obsstudio, p = this.obsPrefs;
    panel.innerHTML = '';
    const status = el('div', 'w-status'); status.id = 'obs-status';
    const close = el('button', 'w-close', '✕'); close.type = 'button'; close.onclick = () => { panel.hidden = true; this._obsPanelShown = false; };
    panel.append(el('div', 'w-title', t('obs.panelTitle')), close, status);

    // camera
    this.obsCamDd = new Dropdown({ options: [{ value: '', label: t('cam.default') }], value: p.cam || '', onChange: (v) => { this.setObsPref({ cam: v }); this.settings.tracking.deviceId = v; this.startCamera(); } });
    const retry = el('button', 'w-btn', t('obs.retry')); retry.type = 'button'; retry.onclick = () => this.ensureCamera();
    const camRow = el('div', 'w-row'); camRow.append(this.obsCamDd.root, retry);
    panel.append(field(t('obs.camera'), camRow));

    // mirror + sliders (native range / checkbox inputs do work in Interact)
    const mir = el('input'); mir.type = 'checkbox'; mir.checked = this.settings.tracking.mirror;
    mir.onchange = () => this.setObsPref({ mirror: mir.checked });
    const mirLab = el('label', 'w-check'); mirLab.append(mir, ' ' + t('trk.mirror'));
    panel.append(mirLab);
    const slider = (label, key, min, max, step, get, fmt = (v) => v) => {
      const r = el('input'); r.type = 'range'; r.min = min; r.max = max; r.step = step; r.value = get();
      const val = el('span', 'w-val', fmt(get()));
      r.oninput = () => { val.textContent = fmt(+r.value); this.setObsPref({ [key]: +r.value }); };
      const row = el('div', 'w-row'); row.append(r, val);
      panel.append(field(label, row));
      return r;
    };
    const tr = this.settings.tracking;
    this._obsSliders = [
      slider(t('trk.camYaw'), 'camYaw', -80, 80, 0.5, () => tr.camYaw),
      slider(t('trk.camPitch'), 'camPitch', -60, 60, 0.5, () => tr.camPitch),
      slider(t('trk.camRoll'), 'camRoll', -60, 60, 0.5, () => tr.camRoll),
    ];
    slider(t('model.scale'), 'scale', 0.3, 3, 0.05, () => this.settings.model.scale, (v) => (+v).toFixed(2));
    const auto = el('button', 'w-btn', t('trk.camAuto')); auto.type = 'button';
    auto.onclick = () => {
      this.calibrateCamera();
      ['camYaw', 'camPitch', 'camRoll'].forEach((k, i) => { this._obsSliders[i].value = tr[k]; this._obsSliders[i].nextSibling.textContent = tr[k]; this.setObsPref({ [k]: tr[k] }); });
    };
    panel.append(auto, el('div', 'w-hint', t('obs.panelHint')));

    this.obsPanelUpdate = async (cams) => {
      try { cams ||= await FaceTracker.cameras(); } catch { cams = []; }
      this.obsCamDd.set([{ value: '', label: t('cam.default') }, ...cams.map((c, i) => ({ value: c.deviceId, label: c.label || t('cam.n', { n: i + 1 }) }))], p.cam || '');
      if (inObs && this.tracker.running && !this._obsPanelShown) panel.hidden = true;   // stay out of the way once it works
    };
    // Inside OBS the panel is opened from an invisible gear in the top-left corner (only reachable via Interact).
    gear.hidden = false;
    gear.onclick = () => { panel.hidden = !panel.hidden; this._obsPanelShown = !panel.hidden; if (!panel.hidden) this.obsPanelUpdate(); };
    panel.hidden = false;
  }

  /** /obs: own webcam tracking, no UI. Camera/mic permission is granted automatically inside OBS. */
  async initObs() {
    this.setupBackgroundTicks();
    this.buildObsPanel();
    this.settings.tracking.deviceId = this.obsPrefs.cam || '';
    this.applyObsPrefs();

    this.trackerReady = this.tracker.init().then(() => this.applyArms()).catch((e) => { console.error(e); this.status(t('status.trackLoadFail', { msg: e.message }), 'err'); throw e; });
    this.status(t('status.starting'), 'warn');
    if (this.shared?.mic) this.startMic();
    await this.ensureCamera();
    let ok = this.tracker.running;
    // First run: pick the camera the link was made with (device ids differ between browsers, names do not).
    const want = (this.shared?.cam || '').toLowerCase();
    if (ok && want && !this.obsPrefs.cam) {
      const cams = await FaceTracker.cameras();
      const hit = cams.find((c) => c.label.toLowerCase() === want);
      const cur = this.tracker.stream?.getVideoTracks()[0]?.getSettings().deviceId;
      if (hit && hit.deviceId !== cur) { this.settings.tracking.deviceId = hit.deviceId; ok = await this.startCamera(); }
    }
    this.obsPanelUpdate?.();
  }

  // ---------------------------------------------------------------- OBS link
  onLink(m) {
    if (!this.overlay) {
      switch (m.type) {
        case 'open': this.pushState(true); if (this._bridgeLost) { this._bridgeLost = false; this.toast(t('obs.bridgeBackToast')); } break;   // (re)connected: make sure the server is current
        case 'overlays': this.overlays = m.count; break;
        case 'closed': this.overlays = 0; if (!this._bridgeLost) { this._bridgeLost = true; this.toast(t('obs.bridgeLostToast'), true); } break;
        case 'protocol-mismatch': this.toast(t('obs.protocolMismatch', { server: m.server }), true); break;
      }
      this.obsStatus?.();
      return;
    }
    switch (m.type) {
      case 'open':
        // Catch up on anything that changed while disconnected.
        this.queue(async () => { const st = await fetchState(); if (st) await this.applyRemoteState(st); await this.refreshRemoteBackground(); });
        break;
      case 'state': this.queue(() => this.applyRemoteState(m.state)); break;
      case 'background': this.queue(() => this.refreshRemoteBackground()); break;
      case 'camera': this.stage.setCamera(m.camera); break;
      case 'pose': this.remotePose = m; this.remotePoseAt = performance.now(); break;
      // No Chrome control page connected (closed tab, or the bridge dropped): fall back to the idle pose.
      case 'controllers': if (!m.count) this.remotePose = null; break;
      case 'closed': this.remotePose = null; break;
    }
  }
  queue(fn) { this._q = (this._q || Promise.resolve()).then(fn).catch((e) => console.warn(e)); }

  async applyRemoteState(state) {
    if (!state?.settings) return;
    const next = mergeImported(state.settings);
    let skinChanged = false;
    if (state.skin && state.skin !== this.skin?.dataURL) {
      this.skin = prepareSkin(await loadImage(state.skin));
      skinChanged = true;
    }
    const key = (s) => JSON.stringify([s.model, s.face, s.skin.arms]);
    const rebuild = skinChanged || key(next) !== key(this.settings);
    const camChanged = JSON.stringify(next.scene.camera) !== JSON.stringify(this.settings.scene.camera);
    this.settings = next;
    if (rebuild) this.rebuildModel(); else this.avatar.settings = next;
    this.applyLighting(); this.applyScene(); this.applyPerf();
    if (camChanged && next.scene.camera) this.stage.setCamera(next.scene.camera);
  }

  async refreshRemoteBackground() {
    const blob = await fetchBackground();
    if (blob) await this.bg.setFile(blob, false); else await this.bg.clearFile();
    this.applyScene();
  }

  /** Send settings + skin to the server (saved there and passed to OBS overlays). */
  pushState(now = false) {
    if (this.overlay || !this.link) return;
    clearTimeout(this._pushT);
    const go = () => this.link.send({ type: 'state', state: { settings: this.settings, skin: this.skin.dataURL } });
    if (now) go(); else this._pushT = setTimeout(go, 250);
  }

  /** The OBS overlay URL, and copying it. */
  get overlayUrl() { return `${BRIDGE_ORIGIN}/overlay?room=${ROOM}`; }
  async copyOverlayUrl() {
    try { await navigator.clipboard.writeText(this.overlayUrl); this.toast(t('toast.copiedUrl', { url: this.overlayUrl })); }
    catch { prompt(t('toast.copyPrompt'), this.overlayUrl); }
  }
  showObsGuide() { alert(t('obs.guideText', { url: this.overlayUrl, page: BRIDGE_ORIGIN })); }

  /**
   * Browsers stop animation frames when the window is minimised or covered (e.g. by OBS).
   * A worker timer keeps tracking and sending poses to OBS while the page is hidden.
   */
  setupBackgroundTicks() {
    const src = 'let t=null;onmessage=(e)=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data);};';
    this.ticker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    this.ticker.onmessage = () => { if (document.hidden) this.frame(); };
    const update = () => this.ticker.postMessage(document.hidden ? 1000 / 30 : 0);
    document.addEventListener('visibilitychange', update);
    update();
  }

  frame() {
    const now = performance.now();
    if (this.overlay) return this.overlayFrame(now);
    const hidden = document.hidden;
    // Tracking runs every display frame, so no webcam frames are missed even when rendering is capped.
    if (this.tracker.running && this.tracker.poll()) this.freshTrack = true;
    const cap = this.settings.perf.maxFps;
    if (cap) {
      const interval = 1000 / cap, elapsed = now - this.lastRender;
      if (elapsed < interval - 0.5) return;
      this.lastRender = now - (elapsed % interval);   // keeps an even cadence on 120/144 Hz screens
    }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const fresh = this.freshTrack;
    this.freshTrack = false;
    let pose = this.filter.update(this.tracker.running ? this.tracker.raw : null, this.settings, dt, now, this.tracker.seq);
    pose.arms = this.armFilter.update(this.tracker.running ? this.tracker.poseImage : null, this.tracker.poseWorld, this.settings, dt);
    if (this.tracker.running) {
      const seen = !!this.tracker.raw;
      const sides = [pose.arms.left.seen && t('side.left'), pose.arms.right.seen && t('side.right')].filter(Boolean).join(' ');
      const armsTxt = this.settings.arms.enabled ? (sides ? t('status.armsSome', { sides }) : t('status.armsNone')) : '';
      const msg = seen ? t('status.tracking', { fps: this.tracker.fps.toFixed(0), arms: armsTxt })
        : pose.lost ? t('status.faceLost') : t('status.noFace');
      this.status(msg, seen ? 'ok' : 'warn', true);
      if (fresh && !hidden && !this.obs) this.drawPreview(pose);
    }
    this.updateMouth(pose, now, dt);
    const forced = this.editor?.previewState();
    if (forced) pose = { ...pose, blinkR: forced.eyeR, blinkL: forced.eyeL, mouthLevel: forced.mouth, talk: 0 };
    // Stream the pose to OBS overlays (at most ~60 times a second).
    if (this.overlays && now - this.lastPoseSent > 15) { this.lastPoseSent = now; this.link.send(packPose(pose)); }
    if (hidden) return;   // nobody can see this window: skip drawing, keep tracking
    this.avatar.update(pose, this.settings);
    this.avatar.updateNametag(this.stage.camera, this.settings);
    this.stage.render();
    this.countFps(now);
  }

  /** OBS overlay: animate the model from the latest pose the control page sent. */
  overlayFrame(now) {
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const r = this.remotePose;
    const p = (this._rp ||= {
      headYaw: 0, headPitch: 0, headRoll: 0, lean: 0, blinkL: false, blinkR: false, mouthLevel: 0, talk: 0, t: 0,
      arms: { left: { q: new THREE.Quaternion(), qe: new THREE.Quaternion(), w: 0, seen: false }, right: { q: new THREE.Quaternion(), qe: new THREE.Quaternion(), w: 0, seen: false } },
    });
    p.t += dt;
    if (r) {
      for (const k of ['headYaw', 'headPitch', 'headRoll', 'lean', 'blinkL', 'blinkR', 'mouthLevel', 'talk']) p[k] = r[k];
      for (const side of ['left', 'right']) {
        const src = r.arms?.[side], dst = p.arms[side];
        if (!src) { dst.w = 0; continue; }
        dst.q.fromArray(src.q); dst.qe.fromArray(src.qe); dst.w = src.w; dst.seen = src.seen;
      }
    } else {
      // Nothing is driving the model (Chrome closed, or the bridge dropped): relax to the idle pose
      // instead of freezing mid-gesture. The first pose that arrives takes over again.
      const k = Math.min(1, dt * 4);
      for (const key of ['headYaw', 'headPitch', 'headRoll', 'lean', 'mouthLevel']) p[key] *= 1 - k;
      p.blinkL = p.blinkR = false; p.talk = 0;
      for (const side of ['left', 'right']) { const a = p.arms[side]; a.w *= 1 - k; a.seen = false; }
    }
    this.avatar.update(p, this.settings);
    this.avatar.updateNametag(this.stage.camera, this.settings);
    this.stage.render();
  }

  countFps(now) {
    this.renderCount++;
    if (now - this.fpsT < 500) return;
    this.renderFps = (this.renderCount * 1000) / (now - this.fpsT);
    this.renderCount = 0; this.fpsT = now;
    const el = $('fps');
    if (!this.settings.perf.showFps) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const trk = this.tracker, cam = trk.cameraInfo;
    const parts = [t('fps.render', { n: this.renderFps.toFixed(0) })];
    if (trk.running) {
      parts.push(t('fps.tracking', { n: trk.fps.toFixed(0) }));
      if (cam) parts.push(t('fps.webcam', { w: cam.width, h: cam.height, fps: Math.round(cam.fps) }));
      parts.push(t('fps.face', { ms: trk.faceMs.toFixed(1) }) + (trk.pose ? t('fps.body', { ms: trk.poseMs.toFixed(1) }) : ''));
    }
    el.innerHTML = parts.join('<span class="sep">|</span>');
  }

  /** Apply the Performance settings that don't need a restart. */
  applyPerf() {
    const p = this.settings.perf;
    this.stage.setRenderScale(p.renderScale);
    this.tracker.bodyEvery = Math.max(1, p.bodyEvery | 0);
    if (!p.showFps) $('fps').style.display = 'none';
  }

  /** One click: the cheap options for slower PCs. */
  fastPreset() {
    const s = this.settings;
    Object.assign(s.perf, { bodyEvery: 2, renderScale: 0.75, shadowSize: 1024, showFps: true });
    s.arms.quality = 'lite';
    s.lighting.shadows = false;
    s.tracking.overlay = s.tracking.overlay === 'mesh' ? 'contours' : s.tracking.overlay;
    this.applyPerf(); this.applyLighting(); this.applyArms(); this.save();
    for (const c of this.gui.controllersRecursive()) c.updateDisplay();
    this.toast(t('toast.fastPreset'));
  }

  // ---------------------------------------------------------------- model / scene
  rebuildModel() {
    this.avatar.build(this.skin, this.settings);
    this.editor?.refresh();
  }
  /** Re-guess the expression faces from the skin (unless the user has painted their own). */
  regenerateFaces(force = false) {
    const f = this.settings.face;
    if (!force && !f.autoGenerated) return false;
    f.patches = autoPatches(this.skin, this.settings.model.showOuter);
    f.autoGenerated = true;
    this.avatar.invalidateFaces();   // head is rebuilt on the next frame
    this.save();
    return true;
  }
  /** Mouth size / position / layer changed: rebuild the heads and the editor preview. */
  applyMouth() { this.avatar.invalidateFaces(); this.save(); }
  applyLighting() { this.stage.applyLighting(this.settings); }
  applyScene() {
    // In OBS the background is usually transparent so the model sits on top of your scene.
    const s = this.settings;
    const eff = this.headless && s.obs.transparent ? { ...s, scene: { ...s.scene, background: 'transparent' } } : s;
    this.stage.applyScene(eff);
    this.bg?.apply(eff.scene);
    if (this.headless) { this.stage.controls.enabled = false; return; }
    this.updateLockUi();
    const tr = this.settings.tracking, pv = $('preview');
    pv.style.display = this.tracker?.running && tr.showPreview ? 'block' : 'none';
    pv.classList.toggle('mirror', tr.mirror);
    pv.classList.toggle('keep', tr.previewOnStream);
    pv.style.width = { small: '220px', medium: '320px', large: '440px' }[tr.previewSize] || '320px';
    if (this.tracker && !tr.showPreview) $('overlay').getContext('2d').clearRect(0, 0, 1e4, 1e4);
  }
  setView(name) {
    this.stage.setCamera(CAMERA_PRESETS[name]);
    this.settings.scene.camera = this.stage.getCamera();
    this.save();
  }
  save() {
    if (this.headless) return;
    saveSettings(this.settings);
    this.pushState();
    $('preview').classList.toggle('mirror', this.settings.tracking.mirror);
  }

  // ---------------------------------------------------------------- skins
  setSkin(skin, label) {
    this.skin = skin;
    storeSkin(skin.dataURL);
    const regenerated = this.regenerateFaces();
    this.rebuildModel();
    this.save();
    this.toast(t('toast.skinLoaded', { label, slim: skin.slim ? t('toast.slim') : '', faces: regenerated ? '' : t('toast.facesKept') }));
  }
  pickSkinFile() { $('file-skin').click(); }

  // ---------------------------------------------------------------- background image
  pickBackgroundFile() { $('file-bg').click(); }
  async setBackgroundFile(file) {
    try {
      await this.bg.setFile(file);
      uploadBackground(file).catch((e) => this.toast(t('toast.obsBgFail', { msg: e.message }), true));
      this.settings.scene.background = 'image';
      this.applyScene(); this.save(); this.refreshGui();
      this.toast(t('toast.bgSet', { name: file.name || t('toast.bgImage') }));
    } catch (e) { this.toast(t('toast.bgFail', { msg: e.message }), true); }
  }
  useBackgroundUrl() {
    const url = this.settings.scene.bgUrl.trim();
    if (!/^https?:\/\//i.test(url) && !url.startsWith('data:image')) return this.toast(t('toast.bgUrlInvalid'), true);
    // A URL only takes effect when there's no uploaded file, so drop the file.
    deleteBackground();
    this.bg.clearFile().then(() => {
      this.settings.scene.background = 'image';
      this.applyScene(); this.save(); this.refreshGui();
      this.toast(t('toast.bgFromLink'));
    });
  }
  async removeBackground() {
    await this.bg.clearFile();
    await deleteBackground();
    this.settings.scene.bgUrl = '';
    this.settings.scene.background = 'color';
    this.applyScene(); this.save(); this.refreshGui();
    this.toast(t('toast.bgRemoved'));
  }
  refreshGui() { for (const c of this.gui?.controllersRecursive() ?? []) c.updateDisplay(); }

  /** Dropped/picked image: a skin if it has skin dimensions, otherwise a background. */
  async loadImageFile(file) {
    if (file.name.endsWith('.json')) return this.applyImported(file);
    if (file.type.startsWith('video/')) return this.setBackgroundFile(file);
    try { this.setSkin(await skinFromFile(file), file.name); }
    catch (e) {
      if (e.notSkin) return this.setBackgroundFile(file);
      this.toast(e.message, true);
    }
  }
  async loadSkinFile(file) {
    try { this.setSkin(await skinFromFile(file), file.name); } catch (e) { this.toast(e.message, true); }
  }
  async loadUsername() {
    const name = this.settings.skin.username;
    if (!name) return this.toast(t('toast.typeUsername'), true);
    try { this.setSkin(await skinFromUsername(name), t('toast.skinName', { name })); this.save(); } catch (e) { this.toast(e.message, true); }
  }
  resetSkin() { clearStoredSkin(); this.skin = defaultSkin(); this.regenerateFaces(); this.rebuildModel(); this.save(); this.toast(t('toast.builtinSkin')); }

  // ---------------------------------------------------------------- webcam
  async toggleCamera() { if (this.tracker.running) this.stopCamera(); else this.ensureCamera(); }
  /** Keep trying to open the webcam (every 3 s) and show a banner until it works or the user switches it off. */
  async ensureCamera() {
    this.camWanted = true;
    if (this._ensuring) return;
    this._ensuring = true;
    try {
      while (this.camWanted && !this.tracker.running) {
        if (await this.startCamera()) break;
        await new Promise((r) => setTimeout(r, 3000));
      }
    } finally { this._ensuring = false; }
  }
  /** Persistent camera warning (null hides it). */
  camAlert(msg) {
    const el = $('cam-alert');
    if (!el) return;
    el.hidden = !msg;
    if (msg) $('cam-alert-text').textContent = t('cam.alert') + msg;
  }
  async startCamera() {
    try {
      this.status(t('status.starting'), 'warn');
      await this.trackerReady;
      const p = this.settings.perf;
      await this.tracker.start(this.settings.tracking.deviceId, { fps: p.cameraFps, res: p.cameraRes });
      const cam = this.tracker.cameraInfo;
      if (cam && p.cameraFps > 30 && cam.fps && cam.fps < p.cameraFps - 1) {
        this.toast(t('toast.camSlow', { fps: Math.round(cam.fps), want: p.cameraFps }));
      }
      this.camButton?.name(t('trk.stop'));
      this.settings.tracking.autoStart = true; this.save();
      this.camAlert(null);
      this.applyScene();
      const cams = await FaceTracker.cameras();
      const opts = { [t('cam.default')]: '' };
      cams.forEach((c, i) => { opts[c.label || t('cam.n', { n: i + 1 })] = c.deviceId; });
      this.deviceCtrl?.options(opts);
      this.obsPanelUpdate?.(cams);
      return true;
    } catch (e) {
      console.error(e);
      const msg = e.name === 'NotAllowedError' ? t('status.camDenied')
        : e.name === 'NotFoundError' ? t('status.camNone')
        : e.name === 'NotReadableError' ? t('status.camBusy')
        : t('status.camError', { msg: e.message });
      this.status(msg, 'err');
      this.camAlert(msg);
      this.obsPanelUpdate?.();
      return false;
    }
  }
  /** The camera was switched off from outside (Windows, another app): keep trying to get it back. */
  async reconnectCamera() {
    if (this.reconnecting) return;
    this.reconnecting = true;
    this.tracker.stop();
    this.toast(t('toast.camLost'), true);
    while (this.settings.tracking.autoStart && !this.tracker.running) {
      await new Promise((r) => setTimeout(r, 2000));
      if (!this.settings.tracking.autoStart || this.tracker.running) break;   // stopped or restarted by hand
      if (await this.startCamera()) { this.toast(t('toast.camBack')); break; }
    }
    this.reconnecting = false;
  }
  stopCamera() {
    this.camWanted = false;
    this.camAlert(null);
    this.tracker.stop();
    this.filter.reset();
    this.armFilter.reset();
    this.settings.tracking.autoStart = false; this.save();
    this.camButton.name(t('trk.start'));
    this.applyScene();
    this.status(t('status.camStopped'), 'warn');
  }
  // ---------------------------------------------------------------- microphone
  toggleMic() { if (this.mic.running) this.stopMic(); else this.startMic(); }
  async startMic() {
    try {
      const a = this.settings.audio;
      await this.mic.start(a.deviceId, a.noiseSuppression);
      a.autoStart = true; this.save();
      this.micButton?.name(t('mic.stop'));
      this.applyScene();
      const mics = await Mic.devices();
      const opts = { [t('mic.default')]: '' };
      mics.forEach((m, i) => { opts[m.label || t('mic.n', { n: i + 1 })] = m.deviceId; });
      this.micDeviceCtrl?.options(opts);
      if (this.mic.suspended) this.toast(t('toast.micClick'));
    } catch (e) {
      console.error(e);
      this.toast(e.name === 'NotAllowedError' ? t('toast.micDenied') : t('toast.micError', { msg: e.message }), true);
    }
  }
  stopMic() {
    this.mic.stop();
    this.settings.audio.autoStart = false; this.save();
    this.micButton.name(t('mic.start'));
    this.applyScene();
  }
  /** Mouth level from the mic, the face tracker, or a combination of the two. */
  updateMouth(pose, now, dt) {
    const a = this.settings.audio;
    const micOn = this.mic.running && !this.mic.suspended;
    const faceOn = this.tracker.running && !!this.tracker.raw;   // a face is actually visible
    const mic = micOn ? this.gate.update(this.mic.levelDb(), a, now, dt) : 0;
    const face = faceOn ? this.faceGate.update(this.tracker.raw.jaw, a, now, dt) : 0;
    const micT = micOn ? this.gate.talk : 0, faceT = faceOn ? this.faceGate.talk : 0;
    let level = 0, talk = 0;
    if (a.source === 'mic') { level = mic; talk = micT; }
    else if (a.source === 'face') { level = face; talk = faceT; }
    else if (a.source === 'either') { level = Math.max(mic, face); talk = Math.max(micT, faceT); }
    else if (micOn && faceOn) { level = Math.min(mic, face); talk = Math.min(micT, faceT); }   // both must agree
    else { level = micOn ? mic : face; talk = micOn ? micT : faceT; }   // only one available: use it
    pose.mouthLevel = level;
    pose.talk = talk;
    this.drawMouthMeter(level, this.mic.running, this.tracker.running);
  }
  drawMouthMeter(level, micRunning, faceRunning) {
    const a = this.settings.audio, el = $('mic');
    const showMic = micRunning && a.source !== 'face', showFace = faceRunning && a.source !== 'mic';
    el.style.display = showMic || showFace ? 'block' : 'none';
    if (!showMic && !showFace) return;
    const clamp = (v) => `${Math.max(0, Math.min(100, v))}%`;
    const set = (name, show, value, quiet, loud) => {
      const row = el.querySelector(`[data-m="${name}"]`);
      row.style.display = show ? 'flex' : 'none';
      if (!show) return;
      row.querySelector('.fill').style.width = clamp(value);
      row.querySelector('.tick.quiet').style.left = clamp(quiet);
      row.querySelector('.tick.loud').style.left = clamp(loud);
    };
    const db = (v) => ((v + 80) / 80) * 100;
    set('mic', showMic, db(this.gate.db), db(a.quietDb), db(a.loudDb));
    set('face', showFace, this.faceGate.jaw * 100, a.faceQuiet * 100, a.faceLoud * 100);
    const label = this.mic.suspended && showMic ? t('mouth.clickMic') : [t('mouth.closed'), t('mouth.talking'), t('mouth.loud')][level];
    if (label !== this._micLabel) { $('mic-state').textContent = label; this._micLabel = label; }
  }

  /** Load / unload the body tracker to match the arm settings. */
  async applyArms() {
    const a = this.settings.arms;
    try {
      if (a.enabled) this.status(t('status.armsLoading', { quality: a.quality }), 'warn');
      await this.tracker.setPose(a.enabled ? a.quality : null);
      if (!a.enabled) this.armFilter.reset();
      if (a.enabled && !this.tracker.running) this.status(t('status.ready'), 'warn');
    } catch (e) {
      console.error(e);
      this.toast(t('toast.armsFail', { msg: e.message }), true);
    }
  }

  drawPreview(pose) {
    const tr = this.settings.tracking;
    if (!tr.showPreview) return;
    const trk = this.tracker;
    const lost = !trk.landmarks;
    drawOverlay($('overlay'), trk.video, lost ? trk.lastLandmarks : trk.landmarks, { style: tr.overlay, lost });
    if (this.settings.arms.enabled && tr.overlay !== 'off') {
      drawBody($('overlay'), trk.poseImage, { minVisibility: this.settings.arms.minVisibility, arms: pose.arms, mirror: tr.mirror });
    }
    const deg = (r) => `${Math.round((r * 180) / Math.PI)}°`;
    const tag = $('preview-tag');
    const text = !lost
      ? t('preview.tracking', { yaw: deg(pose.headYaw), pitch: deg(pose.headPitch), roll: deg(pose.headRoll) }) + (pose.blinkL || pose.blinkR ? t('preview.blink') : '')
      : pose.lost ? t('preview.lostHold') : t('preview.noFace');
    if (tag.textContent !== text) tag.textContent = text;
    tag.classList.toggle('lost', lost);
  }

  /** Push the camera-placement angles into the tracker. */
  applyTilt() { camQuat(this.settings.tracking, this.tracker.camQ); }
  /** Work out the camera angles from the current pose: "I am looking straight at the screen right now". */
  calibrateCamera() {
    const r = this.tracker.raw;
    if (!r?.rawQ) return this.toast(t('toast.calibrateFirst'), true);
    const tr = this.settings.tracking, D = THREE.MathUtils.radToDeg;
    const e = new THREE.Euler().setFromQuaternion(r.rawQ.clone().invert(), 'YXZ');
    tr.camPitch = +D(e.x).toFixed(1); tr.camYaw = +D(e.y).toFixed(1); tr.camRoll = +D(e.z).toFixed(1);
    this.applyTilt();
    const p = r.rawP.clone().applyQuaternion(this.tracker.camQ);
    tr.neutral = { yaw: 0, pitch: 0, roll: 0, x: p.x, y: p.y };
    this.gui?.controllersRecursive().forEach((c) => c.updateDisplay());
    this.save();
    this.toast(t('toast.camCalibrated', { yaw: tr.camYaw, pitch: tr.camPitch, roll: tr.camRoll }));
  }

  calibrate() {
    const r = this.tracker.raw;
    if (!r) return this.toast(t('toast.calibrateFirst'), true);
    this.settings.tracking.neutral = { yaw: r.yaw, pitch: r.pitch, roll: r.roll, x: r.x, y: r.y };
    this.save();
    this.toast(t('toast.calibrated'));
  }

  // ---------------------------------------------------------------- settings files
  async exportSettings() {
    const out = { settings: this.settings, skin: this.skin.dataURL };
    // Include an uploaded background if it's a reasonable size.
    if (this.bg.blob && this.bg.blob.size <= 20e6) {
      out.background = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(this.bg.blob); });
    }
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'minecraft-vtuber-settings.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  importSettings() { $('file-settings').click(); }
  async applyImported(file) {
    try {
      const json = JSON.parse(await file.text());
      const imported = mergeImported(json.settings ?? json);
      Object.assign(this.settings, imported);
      if (json.skin) {
        const { loadImage, prepareSkin } = await import('./skin.js');
        this.skin = prepareSkin(await loadImage(json.skin));
        storeSkin(this.skin.dataURL);
      }
      if (json.background) {
        const blob = await (await fetch(json.background)).blob();
        await saveBackgroundFile(blob);
        await uploadBackground(blob).catch(() => {});
      }
      this.saveAndReload();
    } catch (e) { this.toast(t('toast.importFail', { msg: e.message }), true); }
  }
  resetAll() {
    if (!confirm(t('confirm.resetAll'))) return;
    this.settings = DEFAULTS();
    this.saveAndReload();
  }
  saveAndReload() {
    localStorage.setItem('mcvt.settings.v1', JSON.stringify(this.settings));
    sessionStorage.setItem('mcvt.preferLocal', '1');   // this copy is newer than the server's
    location.reload();
  }

  // ---------------------------------------------------------------- input & HUD
  setupInput() {
    $('file-skin').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.loadSkinFile(f); e.target.value = ''; });
    $('file-settings').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.applyImported(f); e.target.value = ''; });
    $('file-bg').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.setBackgroundFile(f); e.target.value = ''; });
    let depth = 0;
    window.addEventListener('dragenter', (e) => { e.preventDefault(); depth++; $('drop').classList.add('show'); });
    window.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('drop').classList.remove('show'); } });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault(); depth = 0; $('drop').classList.remove('show');
      const f = e.dataTransfer.files[0];
      if (f) this.loadImageFile(f);
    });
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'h' || e.key === 'H') this.toggleUi();
      if (e.key === 'c' || e.key === 'C') this.calibrate();
      if (e.key === 'l' || e.key === 'L') this.toggleLock();
    });
  }
  status(text, level = 'ok', quiet = false) {
    if (quiet && this._statusText === text) return;
    this._statusText = text;
    $('status-text').textContent = text;
    const os = $('obs-status'); if (os) os.textContent = text;
    $('status').className = `hud ${level}`;
  }
  toast(text, error = false) {
    const el = $('toast');
    el.textContent = text;
    el.classList.toggle('error', error);
    el.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => el.classList.remove('show'), error ? 4200 : 2800);
  }
}

const app = new App();
window.app = app;
app.init().catch((e) => { console.error(e); document.getElementById('status-text').textContent = t('app.error', { msg: e.message }); });
