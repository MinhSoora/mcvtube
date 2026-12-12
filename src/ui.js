// Settings panel (lil-gui). Every change writes into app.settings and calls back into the app.
// All visible text comes from i18n.js (Vietnamese); hover tooltips come from the "tip.*" keys.
import GUI from 'lil-gui';
import { t, tip } from './i18n.js';

/** Label a controller and attach its tooltip (if the dictionary has one for `key`). */
function named(ctrl, key) {
  ctrl.name(t(key));
  const hint = tip(key);
  if (hint) ctrl.domElement.title = hint;
  return ctrl;
}

// Lights saved by older versions (or created by default) have English names; show them in Vietnamese.
const LIGHT_NAMES = { 'Key light': 'light.key', 'Fill light': 'light.fill', 'Rim light': 'light.rim' };
function lightLabel(name) {
  if (LIGHT_NAMES[name]) return t(LIGHT_NAMES[name]);
  const m = /^(Directional|Point) light (\d+)$/.exec(name);
  return m ? t(m[1] === 'Point' ? 'light.pointName' : 'light.dirName', { n: m[2] }) : name;
}

export function buildGui(app) {
  const s = app.settings;
  const gui = new GUI({ title: t('app.guiTitle'), width: 340 });
  const rebuild = () => { app.rebuildModel(); app.save(); };
  const relight = () => { app.applyLighting(); app.save(); };
  const rescene = () => { app.applyScene(); app.save(); };
  const save = () => app.save();
  const folder = (key, parent = gui) => parent.addFolder(t(key));

  // ---- OBS first: it is the main workflow (Chrome tracks, OBS displays).
  const fObs = folder('f.obs');
  named(fObs.add({ x: () => app.copyObsLink() }, 'x'), 'obs.linkCopy');
  named(fObs.add({ x: () => app.openObsPage() }, 'x'), 'obs.linkOpen');
  const obsInfo = { overlays: t('obs.stOff'), url: app.overlayUrl, bridge: t('obs.stOff'), latency: '–' };
  const overlaysCtrl = named(fObs.add(obsInfo, 'overlays').disable(), 'obs.overlays');
  const bridgeCtrl = named(fObs.add(obsInfo, 'bridge').disable(), 'obs.bridge');
  const latencyCtrl = named(fObs.add(obsInfo, 'latency').disable(), 'obs.latency');
  app.obsStatus = () => {
    const link = app.link;
    if (link?.connected) {
      obsInfo.bridge = t('obs.bridgeOk');
      obsInfo.overlays = app.overlays ? t('obs.stN', { n: app.overlays }) : t('obs.stNone');
    } else if (link?.state === 'reconnecting') {
      obsInfo.bridge = t('obs.bridgeDown');
      obsInfo.overlays = t('obs.stReconnecting', { n: link.attempt });
    } else {
      obsInfo.bridge = t('obs.stConnecting');
      obsInfo.overlays = t('obs.stConnecting');
    }
    obsInfo.latency = link?.connected && link.latency != null ? `${link.latency} ms` : '–';
    overlaysCtrl.updateDisplay(); bridgeCtrl.updateDisplay(); latencyCtrl.updateDisplay();
    // Always-visible pill (bottom right): green = OBS receiving, amber = bridge up but no OBS, red = bridge down.
    const pill = document.getElementById('bridge');
    if (pill) {
      const up = !!link?.connected;
      pill.className = `hud ${up ? (app.overlays ? 'ok' : 'warn') : 'err'}`;
      document.getElementById('bridge-text').textContent = up ? `OBS: ${app.overlays ? t('obs.stN', { n: app.overlays }) : t('obs.stNone')}` : `OBS: ${link?.state === 'reconnecting' ? t('obs.stReconnecting', { n: link.attempt }) : t('obs.stConnecting')}`;
      pill.title = t('tip.obs.bridge');
    }
  };
  named(fObs.add(obsInfo, 'url').disable(), 'obs.url');
  named(fObs.add({ copy: () => app.copyOverlayUrl() }, 'copy'), 'obs.copy');
  named(fObs.add({ guide: () => app.showObsGuide() }, 'guide'), 'obs.guide');
  named(fObs.add(s.obs, 'transparent').onChange(save), 'obs.transparent');

  // ---- Skin
  const fSkin = folder('f.skin');
  named(fSkin.add({ upload: () => app.pickSkinFile() }, 'upload'), 'skin.upload');
  named(fSkin.add(s.skin, 'username'), 'skin.username');
  named(fSkin.add({ fetch: () => app.loadUsername() }, 'fetch'), 'skin.fetch');
  named(fSkin.add(s.skin, 'arms', { [t('skin.armsAuto')]: 'auto', [t('skin.armsClassic')]: 'classic', [t('skin.armsSlim')]: 'slim' }).onChange(rebuild), 'skin.arms');
  named(fSkin.add({ reset: () => app.resetSkin() }, 'reset'), 'skin.reset');

  // ---- Tracking (webcam lives in Chrome only)
  const fTrack = folder('f.track');
  app.camButton = named(fTrack.add({ toggle: () => app.toggleCamera() }, 'toggle'), 'trk.start');
  app.camButton.name(t(app.tracker.running ? 'trk.stop' : 'trk.start'));
  app.deviceCtrl = named(fTrack.add(s.tracking, 'deviceId', { [t('cam.default')]: '' }).onChange(() => { save(); if (app.tracker.running) app.startCamera(); }), 'trk.device');
  named(fTrack.add({ cal: () => app.calibrate() }, 'cal'), 'trk.calibrate');
  const tilt = () => { app.applyTilt(); save(); };
  named(fTrack.add({ cal: () => app.calibrateCamera() }, 'cal'), 'trk.camAuto');
  named(fTrack.add(s.tracking, 'camYaw', -80, 80, 0.5).onChange(tilt), 'trk.camYaw');
  named(fTrack.add(s.tracking, 'camPitch', -60, 60, 0.5).onChange(tilt), 'trk.camPitch');
  named(fTrack.add(s.tracking, 'camRoll', -60, 60, 0.5).onChange(tilt), 'trk.camRoll');
  named(fTrack.add(s.tracking, 'showPreview').onChange(() => { app.applyScene(); save(); }), 'trk.showPreview');
  named(fTrack.add(s.tracking, 'overlay', { [t('trk.ovContours')]: 'contours', [t('trk.ovMesh')]: 'mesh', [t('trk.ovPoints')]: 'points', [t('trk.ovOff')]: 'off' }).onChange(save), 'trk.overlay');
  named(fTrack.add(s.tracking, 'previewSize', { [t('trk.small')]: 'small', [t('trk.medium')]: 'medium', [t('trk.large')]: 'large' }).onChange(() => { app.applyScene(); save(); }), 'trk.previewSize');
  named(fTrack.add(s.tracking, 'previewOnStream').onChange(() => { app.applyScene(); save(); }), 'trk.previewOnStream');
  named(fTrack.add(s.tracking, 'mirror').onChange(save), 'trk.mirror');
  named(fTrack.add(s.tracking, 'smoothing', 0, 0.95, 0.01).onChange(save), 'trk.smoothing');
  named(fTrack.add(s.tracking, 'headSensitivity', 0.2, 2.5, 0.05).onChange(save), 'trk.headSensitivity');
  named(fTrack.add(s.tracking, 'maxSpeed', 1, 20, 0.5).onChange(save), 'trk.maxSpeed');
  named(fTrack.add(s.tracking, 'returnAfter', 0, 30, 0.5).onChange(save), 'trk.returnAfter');
  named(fTrack.add(s.tracking, 'pitchInvert').onChange(save), 'trk.pitchInvert');
  named(fTrack.add(s.tracking, 'bodyFollow', 0, 0.8, 0.01).onChange(save), 'trk.bodyFollow');
  named(fTrack.add(s.tracking, 'lean', 0, 3, 0.05).onChange(save), 'trk.lean');
  named(fTrack.add(s.tracking, 'blinkThreshold', 0.1, 0.9, 0.01).onChange(save), 'trk.blinkThreshold');
  named(fTrack.add(s.tracking, 'winks').onChange(save), 'trk.winks');

  // ---- Arms
  const fArms = folder('f.arms');
  const reArms = () => { save(); app.applyArms(); };
  named(fArms.add(s.arms, 'enabled').onChange(reArms), 'arm.enabled');
  named(fArms.add(s.arms, 'quality', { [t('arm.lite')]: 'lite', [t('arm.full')]: 'full' }).onChange(reArms), 'arm.quality');
  named(fArms.add(s.arms, 'aim', { [t('arm.aimWrist')]: 'wrist', [t('arm.aimElbow')]: 'elbow' }).onChange(save), 'arm.aim');
  named(fArms.add(s.arms, 'handTwist').onChange(save), 'arm.handTwist');
  named(fArms.add(s.arms, 'twistAmount', 0, 1.5, 0.05).onChange(save), 'arm.twistAmount');
  named(fArms.add(s.arms, 'twistOffset', -180, 180, 5).onChange(save), 'arm.twistOffset');
  named(fArms.add(s.arms, 'depth', 0, 1.5, 0.05).onChange(save), 'arm.depth');
  named(fArms.add(s.arms, 'smoothing', 0, 0.95, 0.01).onChange(save), 'arm.smoothing');
  named(fArms.add(s.arms, 'strict').onChange(save), 'arm.strict');
  named(fArms.add(s.arms, 'minVisibility', 0.2, 0.95, 0.01).onChange(save), 'arm.minVisibility');
  fArms.close();

  // ---- Microphone
  const fMic = folder('f.mouth');
  named(fMic.add(s.audio, 'source', {
    [t('mic.srcEither')]: 'either',
    [t('mic.srcBoth')]: 'both',
    [t('mic.srcMic')]: 'mic',
    [t('mic.srcFace')]: 'face',
  }).onChange(save), 'mic.source');
  app.micButton = named(fMic.add({ toggle: () => app.toggleMic() }, 'toggle'), 'mic.start');
  app.micDeviceCtrl = named(fMic.add(s.audio, 'deviceId', { [t('mic.default')]: '' }).onChange(() => { save(); if (app.mic.running) app.startMic(); }), 'mic.device');
  named(fMic.add(s.audio, 'gain', -20, 30, 0.5).onChange(save), 'mic.gain');
  named(fMic.add(s.audio, 'quietDb', -90, -5, 0.5).onChange(save), 'mic.quietDb');
  named(fMic.add(s.audio, 'loudDb', -80, 0, 0.5).onChange(save), 'mic.loudDb');
  named(fMic.add(s.audio, 'faceQuiet', 0.02, 0.9, 0.01).onChange(save), 'mic.faceQuiet');
  named(fMic.add(s.audio, 'faceLoud', 0.05, 1, 0.01).onChange(save), 'mic.faceLoud');
  named(fMic.add(s.audio, 'holdMs', 0, 500, 10).onChange(save), 'mic.holdMs');
  named(fMic.add(s.audio, 'noiseSuppression').onChange(() => { save(); if (app.mic.running) app.startMic(); }), 'mic.noise');
  fMic.close();

  // ---- Model
  const fModel = folder('f.model');
  named(fModel.add(s.model, 'voxelSize', 0.3, 1, 0.01).onFinishChange(rebuild).onChange(() => app.rebuildModel()), 'model.voxelSize');
  named(fModel.add(s.model, 'showOuter').onChange(rebuild), 'model.showOuter');
  named(fModel.add(s.model, 'outerStyle', { [t('model.outerVoxel')]: 'voxel', [t('model.outerFlat')]: 'flat' }).onChange(rebuild), 'model.outerStyle');
  named(fModel.add(s.model, 'outerThickness', 0.25, 2, 0.05).onChange(() => app.rebuildModel()).onFinishChange(rebuild), 'model.outerThickness');
  named(fModel.add(s.model, 'shading', { [t('model.shadingLit')]: 'lit', [t('model.shadingUnlit')]: 'unlit' }).onChange(rebuild), 'model.shading');
  named(fModel.add(s.model, 'roughness', 0, 1, 0.01).onChange(rebuild), 'model.roughness');
  named(fModel.add(s.model, 'showLegs').onChange(rebuild), 'model.showLegs');
  named(fModel.add(s.model, 'elbows').onChange(rebuild), 'model.elbows');
  named(fModel.add(s.model, 'elbowRow', 1, 10, 1).onChange(rebuild), 'model.elbowRow');
  named(fModel.add(s.model, 'scale', 0.3, 3, 0.01).onChange(rebuild), 'model.scale');
  fModel.close();

  // ---- Faces
  const fFace = folder('f.faces');
  named(fFace.add({ open: () => app.editor.toggle(true) }, 'open'), 'faces.open');
  const mouth = () => app.applyMouth();
  named(fFace.add(s.face.mouth, 'width', 30, 250, 1).onChange(mouth), 'mouth.width');
  named(fFace.add(s.face.mouth, 'height', 30, 250, 1).onChange(mouth), 'mouth.height');
  named(fFace.add(s.face.mouth, 'offsetY', -3, 3, 0.05).onChange(mouth), 'mouth.offsetY');
  named(fFace.add(s.face.mouth, 'offsetX', -3, 3, 0.05).onChange(mouth), 'mouth.offsetX');
  named(fFace.add(s.face.mouth, 'layer', { [t('mouth.layerTop')]: 'top', [t('mouth.layerAuto')]: 'auto', [t('mouth.layerInner')]: 'inner', [t('mouth.layerOuter')]: 'outer' }).onChange(mouth), 'mouth.layer');
  named(fFace.add({ reset: () => { Object.assign(s.face.mouth, { width: 100, height: 100, offsetX: 0, offsetY: 0, layer: 'top' }); fFace.controllersRecursive().forEach((c) => c.updateDisplay()); mouth(); } }, 'reset'), 'mouth.reset');

  // ---- Nametag
  const fTag = folder('f.nametag');
  named(fTag.add(s.nametag, 'enabled').onChange(save), 'tag.enabled');
  named(fTag.add(s.nametag, 'text').onChange(save), 'tag.text');
  named(fTag.add(s.nametag, 'mode', {
    [t('tag.modeStatic')]: 'static',
    [t('tag.modeRotate')]: 'rotate',
    [t('tag.modeFlat')]: 'flat3d',
  }).onChange(save), 'tag.mode');
  named(fTag.add(s.nametag, 'font', { [t('tag.fontMc')]: 'minecraft', [t('tag.fontClean')]: 'clean' }).onChange(save), 'tag.font');
  named(fTag.add(s.nametag, 'scale', 0.3, 3, 0.05).onChange(save), 'tag.scale');
  named(fTag.add(s.nametag, 'offsetY', 0, 24, 0.5).onChange(save), 'tag.offsetY');
  named(fTag.add(s.nametag, 'fontSize', 16, 128, 1).onChange(save), 'tag.fontSize');
  named(fTag.addColor(s.nametag, 'color').onChange(save), 'tag.color');
  named(fTag.addColor(s.nametag, 'bgColor').onChange(save), 'tag.bgColor');
  named(fTag.add(s.nametag, 'bgAlpha', 0, 1, 0.01).onChange(save), 'tag.bgAlpha');
  named(fTag.add(s.nametag, 'shadow').onChange(save), 'tag.shadow');
  fTag.close();

  // ---- Animation
  const fAnim = folder('f.idle');
  named(fAnim.add(s.animation, 'breathing', 0, 3, 0.05).onChange(save), 'idle.breathing');
  named(fAnim.add(s.animation, 'idleSway', 0, 3, 0.05).onChange(save), 'idle.idleSway');
  named(fAnim.add(s.animation, 'talkBob', 0, 3, 0.05).onChange(save), 'idle.talkBob');
  named(fAnim.add(s.animation, 'elbowBend', 0, 120, 1).onChange(save), 'idle.elbowBend');
  fAnim.close();

  // ---- Lighting
  const fLight = folder('f.light');
  named(fLight.add(s.lighting, 'exposure', 0.2, 2.5, 0.01).onChange(relight), 'light.exposure');
  named(fLight.addColor(s.lighting, 'ambientColor').onChange(relight), 'light.ambientColor');
  named(fLight.add(s.lighting, 'ambientIntensity', 0, 3, 0.01).onChange(relight), 'light.ambientIntensity');
  named(fLight.addColor(s.lighting, 'skyColor').onChange(relight), 'light.skyColor');
  named(fLight.addColor(s.lighting, 'groundColor').onChange(relight), 'light.groundColor');
  named(fLight.add(s.lighting, 'hemiIntensity', 0, 3, 0.01).onChange(relight), 'light.hemiIntensity');
  named(fLight.add(s.lighting, 'shadows').onChange(relight), 'light.shadows');
  named(fLight.add(s.lighting, 'showHelpers').onChange(relight), 'light.showHelpers');
  named(fLight.add({ add: () => addLight('directional') }, 'add'), 'light.addDir');
  named(fLight.add({ add: () => addLight('point') }, 'add'), 'light.addPoint');
  const lightFolders = [];
  function addLight(type) {
    const n = s.lighting.lights.length + 1;
    s.lighting.lights.push({ name: t(type === 'point' ? 'light.pointName' : 'light.dirName', { n }), type, color: '#ffffff', intensity: type === 'point' ? 1.5 : 1, x: 20, y: 30, z: 30, castShadow: false, range: 0 });
    relight(); renderLights();
  }
  function renderLights() {
    while (lightFolders.length) lightFolders.pop().destroy();
    s.lighting.lights.forEach((l, i) => {
      if (l.enabled === undefined) l.enabled = true;
      const f = fLight.addFolder(`💡 ${lightLabel(l.name)}`);
      lightFolders.push(f);
      named(f.add(l, 'enabled').onChange(relight), 'light.on');
      named(f.addColor(l, 'color').onChange(relight), 'light.color');
      named(f.add(l, 'intensity', 0, 6, 0.01).onChange(relight), 'light.intensity');
      named(f.add(l, 'x', -100, 100, 0.5).onChange(relight), 'light.x');
      named(f.add(l, 'y', -20, 120, 0.5).onChange(relight), 'light.y');
      named(f.add(l, 'z', -100, 100, 0.5).onChange(relight), 'light.z');
      named(f.add(l, 'castShadow').onChange(relight), 'light.castShadow');
      if (l.type === 'point') named(f.add(l, 'range', 0, 200, 1).onChange(relight), 'light.range');
      named(f.add({ rm: () => { s.lighting.lights.splice(i, 1); relight(); renderLights(); } }, 'rm'), 'light.remove');
      f.close();
    });
  }
  app.renderLights = renderLights;
  renderLights();
  fLight.close();

  // ---- Scene
  const fScene = folder('f.scene');
  named(fScene.add(s.scene, 'background', { [t('scene.bgColorOpt')]: 'color', [t('scene.bgImageOpt')]: 'image', [t('scene.bgGreen')]: 'green', [t('scene.bgTransparent')]: 'transparent' }).onChange((v) => { rescene(); if (v === 'image' && !app.bg.hasSource(s.scene)) app.pickBackgroundFile(); }), 'scene.background');
  const CHROMA = { green: '#00ff00', blue: '#0000ff', red: '#ff0000', magenta: '#ff00ff' };
  const chromaPreset = named(fScene.add(s.scene, 'chromaPreset', { [t('scene.chromaGreen')]: 'green', [t('scene.chromaBlue')]: 'blue', [t('scene.chromaRed')]: 'red', [t('scene.chromaMagenta')]: 'magenta', [t('scene.chromaCustom')]: 'custom' }).onChange((v) => {
    if (CHROMA[v]) { s.scene.chromaColor = CHROMA[v]; chromaColor.updateDisplay(); }
    rescene();
  }), 'scene.chromaPreset');
  const chromaColor = named(fScene.addColor(s.scene, 'chromaColor').onChange(() => { s.scene.chromaPreset = 'custom'; chromaPreset.updateDisplay(); rescene(); }), 'scene.chromaColor');
  named(fScene.addColor(s.scene, 'bgColor').onChange(rescene), 'scene.bgColor');
  named(fScene.add({ up: () => app.pickBackgroundFile() }, 'up'), 'scene.upload');
  named(fScene.add(s.scene, 'bgUrl').onFinishChange(save), 'scene.url');
  named(fScene.add({ go: () => app.useBackgroundUrl() }, 'go'), 'scene.useUrl');
  named(fScene.add(s.scene, 'bgFit', { [t('scene.fitCover')]: 'cover', [t('scene.fitContain')]: 'contain', [t('scene.fitStretch')]: 'stretch', [t('scene.fitCenter')]: 'center', [t('scene.fitTile')]: 'tile' }).onChange(rescene), 'scene.fit');
  named(fScene.add(s.scene, 'bgBlur', 0, 30, 0.5).onChange(rescene), 'scene.blur');
  named(fScene.add(s.scene, 'bgDim', 0, 0.9, 0.01).onChange(rescene), 'scene.dim');
  named(fScene.add({ rm: () => app.removeBackground() }, 'rm'), 'scene.remove');
  named(fScene.add(s.scene, 'floor').onChange(rescene), 'scene.floor');
  named(fScene.add(s.scene, 'fov', 10, 70, 1).onChange(rescene), 'scene.fov');
  named(fScene.add({ v: () => app.setView('head') }, 'v'), 'scene.viewHead');
  named(fScene.add({ v: () => app.setView('upper') }, 'v'), 'scene.viewUpper');
  named(fScene.add({ v: () => app.setView('full') }, 'v'), 'scene.viewFull');
  named(fScene.add(s.scene, 'lockCamera').onChange(() => { if (s.scene.lockCamera) s.scene.camera = app.stage.getCamera(); rescene(); }), 'scene.lock');
  fScene.close();

  // ---- Performance
  const fPerf = folder('f.perf');
  const restartCam = () => { save(); if (app.tracker.running) app.startCamera(); };
  const perf = () => { app.applyPerf(); save(); };
  named(fPerf.add(s.perf, 'showFps').onChange(perf), 'perf.showFps');
  named(fPerf.add({ go: () => app.fastPreset() }, 'go'), 'perf.fast');
  named(fPerf.add(s.perf, 'cameraFps', { '30 fps': 30, [t('perf.fps60')]: 60 }).onChange(restartCam), 'perf.cameraFps');
  named(fPerf.add(s.perf, 'cameraRes', { [t('perf.res480')]: '480p', [t('perf.res720')]: '720p' }).onChange(restartCam), 'perf.cameraRes');
  named(fPerf.add(s.perf, 'bodyEvery', { [t('perf.every1')]: 1, [t('perf.every2')]: 2, [t('perf.every3')]: 3 }).onChange(perf), 'perf.bodyEvery');
  named(fPerf.add(s.perf, 'renderScale', 0.25, 1, 0.05).onChange(perf), 'perf.renderScale');
  named(fPerf.add(s.perf, 'maxFps', { [t('perf.matchDisplay')]: 0, '60 fps': 60, '30 fps': 30 }).onChange(perf), 'perf.maxFps');
  named(fPerf.add(s.perf, 'shadowSize', { [t('perf.shLow')]: 512, [t('perf.shMed')]: 1024, [t('perf.shHigh')]: 2048, [t('perf.shUltra')]: 4096 }).onChange(relight), 'perf.shadowSize');
  fPerf.close();

  // ---- Presets
  const fPre = folder('f.presets');
  named(fPre.add({ x: () => app.exportSettings() }, 'x'), 'preset.export');
  named(fPre.add({ x: () => app.importSettings() }, 'x'), 'preset.import');
  named(fPre.add({ x: () => app.resetAll() }, 'x'), 'preset.reset');
  fPre.close();

  // Order: OBS bridge, skin, tracking and arms are the main workflow and stay open.
  fMic.close();
  return gui;
}
