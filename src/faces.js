// Expression faces. Each expression is an 8×8 "patch" over the front of the head:
// null = keep the skin's pixel, '#rrggbb' = paint this colour there.
// Patches are applied to whichever layer is visible at that pixel (outer layer wins),
// then the head is rebuilt from the patched skin, so they work in every render style.

import { t } from './i18n.js';

export const FACE_STATES = [
  { id: 'neutral',    label: t('fe.neutral'),    help: t('fe.neutralHelp') },
  { id: 'blink',      label: t('fe.blink'),      help: t('fe.blinkHelp') },
  { id: 'mouthQuiet', label: t('fe.mouthQuiet'), help: t('fe.mouthQuietHelp') },
  { id: 'mouthLoud',  label: t('fe.mouthLoud'),  help: t('fe.mouthLoudHelp') },
];

export const emptyPatch = () => Array(64).fill(null);
export const isEmpty = (p) => !p || p.every((v) => !v);

const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const rgbToHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

function texel(data, x, y) {
  const k = (y * data.width + x) * 4;
  return [data.data[k], data.data[k + 1], data.data[k + 2], data.data[k + 3]];
}

/** Is the outer (hat) layer covering face pixel (c, r)? */
function outerCovers(data, s, c, r, showOuter) {
  return showOuter && texel(data, (40 + c) * s, (8 + r) * s)[3] >= 128;
}

const MOUTH_DEFAULT = { width: 100, height: 100, offsetX: 0, offsetY: 0, layer: 'top' };
const mouthCfg = (settings) => ({ ...MOUTH_DEFAULT, ...(settings.face.mouth || {}) });
const mouthMoved = (m) => m.width !== 100 || m.height !== 100 || m.offsetX !== 0 || m.offsetY !== 0;

/** Texels per Minecraft pixel of the composed head texture (up-sampled when the mouth is resized/moved so it can sit between pixels). */
export function composeScale(skin, settings) {
  return mouthMoved(mouthCfg(settings)) ? skin.scale * Math.max(1, Math.ceil(16 / skin.scale)) : skin.scale;
}

function upscale(img, k) {
  if (k === 1) return img;
  const out = new ImageData(img.width * k, img.height * k), W = out.width;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < W; x++) {
    const a = (((y / k) | 0) * img.width + ((x / k) | 0)) * 4, b = (y * W + x) * 4;
    out.data[b] = img.data[a]; out.data[b + 1] = img.data[a + 1]; out.data[b + 2] = img.data[a + 2]; out.data[b + 3] = img.data[a + 3];
  }
  return out;
}

/**
 * Paint a mouth patch with the user's size / position / layer settings.
 * The patch is a grid of 1-pixel squares; each square is scaled and moved around the mouth's centre
 * (the middle of everything painted in the quiet + loud mouths) and drawn as a rectangle of texels.
 * S = texels per Minecraft pixel of `out`; `orig` is the un-upscaled-or-not source used to see where the hat layer is.
 */
function applyMouth(out, orig, S, patch, P, showOuter, cfg) {
  if (!patch) return;
  const cells = [...(P.mouthQuiet || []).keys(), ...(P.mouthLoud || []).keys()].filter((i) => P.mouthQuiet?.[i] || P.mouthLoud?.[i]);
  if (!cells.length) return;
  let c0 = 8, c1 = 0, r0 = 8, r1 = 0;
  for (const i of cells) { const c = i % 8, r = i >> 3; c0 = Math.min(c0, c); c1 = Math.max(c1, c + 1); r0 = Math.min(r0, r); r1 = Math.max(r1, r + 1); }
  const cx = (c0 + c1) / 2, cy = (r0 + r1) / 2, w = cfg.width / 100, h = cfg.height / 100;
  const fill = (u0, v0, x0, y0, x1, y1, rgb) => {   // rectangle in face coordinates (0..8) on the layer at (u0, v0)
    const X0 = Math.max(0, Math.round((u0 + x0) * S)), X1 = Math.min(out.width, Math.round((u0 + x1) * S));
    const Y0 = Math.max(0, Math.round((v0 + y0) * S)), Y1 = Math.min(out.height, Math.round((v0 + y1) * S));
    const minX = Math.round(u0 * S), maxX = Math.round((u0 + 8) * S), minY = Math.round(v0 * S), maxY = Math.round((v0 + 8) * S);
    for (let y = Math.max(Y0, minY); y < Math.min(Y1, maxY); y++) for (let x = Math.max(X0, minX); x < Math.min(X1, maxX); x++) {
      const k = (y * out.width + x) * 4;
      out.data[k] = rgb[0]; out.data[k + 1] = rgb[1]; out.data[k + 2] = rgb[2]; out.data[k + 3] = 255;
    }
  };
  for (let i = 0; i < 64; i++) {
    if (!patch[i]) continue;
    const c = i % 8, r = i >> 3, rgb = hexToRgb(patch[i]);
    const x0 = cx + (c - cx) * w + cfg.offsetX, x1 = cx + (c + 1 - cx) * w + cfg.offsetX;
    const y0 = cy + (r - cy) * h + cfg.offsetY, y1 = cy + (r + 1 - cy) * h + cfg.offsetY;
    // Which layer(s): 'top' paints both, so a translucent or patterned hat layer can never hide the mouth.
    let inner = true, outer = false;
    if (cfg.layer === 'top') outer = showOuter;
    else if (cfg.layer === 'outer') { outer = showOuter; inner = !showOuter; }
    else if (cfg.layer === 'auto') { outer = showOuter && texel(orig, Math.round((40 + c) * orig.width / 64), Math.round((8 + r) * orig.width / 64))[3] >= 128; inner = !outer; }
    if (inner) fill(8, 8, x0, y0, x1, y1, rgb);
    if (outer) fill(40, 8, x0, y0, x1, y1, rgb);
  }
}

/** Paint a patch into a copy of the skin. colFilter limits which columns are applied. */
function applyPatch(data, orig, s, patch, showOuter, colFilter) {
  if (!patch) return;
  for (let i = 0; i < 64; i++) {
    const col = patch[i];
    if (!col) continue;
    const c = i % 8, r = i >> 3;
    if (colFilter && !colFilter(c)) continue;
    const u = (outerCovers(orig, s, c, r, showOuter) ? 40 : 8) + c, v = 8 + r;
    const [R, G, B] = hexToRgb(col);
    for (let y = v * s; y < (v + 1) * s; y++) for (let x = u * s; x < (u + 1) * s; x++) {
      const k = (y * data.width + x) * 4;
      data.data[k] = R; data.data[k + 1] = G; data.data[k + 2] = B; data.data[k + 3] = 255;
    }
  }
}

/**
 * Skin pixels for one expression state.
 * state: { eyeR: bool (character's right eye = left half of grid), eyeL: bool, mouth: 0|1|2 }
 */
export function composeState(skin, settings, state, plain = false) {
  const src = skin.data, s = skin.scale, showOuter = settings.model.showOuter;
  let out = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const P = settings.face.patches || {};
  applyPatch(out, src, s, P.neutral, showOuter);
  if (state.eyeR) applyPatch(out, src, s, P.blink, showOuter, (c) => c < 4);
  if (state.eyeL) applyPatch(out, src, s, P.blink, showOuter, (c) => c >= 4);
  if (state.mouth) {
    const p = state.mouth === 2 && !isEmpty(P.mouthLoud) ? P.mouthLoud : P.mouthQuiet;
    if (plain) applyPatch(out, src, s, p, showOuter);   // the pixel editor shows the raw painted grid
    else {
      const S = composeScale(skin, settings);
      out = upscale(out, S / s);
      applyMouth(out, src, S, p, P, showOuter, mouthCfg(settings));
      return out;
    }
  }
  return plain ? out : upscale(out, composeScale(skin, settings) / s);
}

/** The visible front face (8s × 8s texels) of composed skin data, as ImageData. */
export function visibleFace(data, s, showOuter) {
  const n = 8 * s;
  const img = new ImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = texel(data, 40 * s + x, 8 * s + y);
    const px = showOuter && o[3] >= 128 ? o : texel(data, 8 * s + x, 8 * s + y);
    const k = (y * n + x) * 4;
    img.data[k] = px[0]; img.data[k + 1] = px[1]; img.data[k + 2] = px[2]; img.data[k + 3] = 255;
  }
  return img;
}

/** 8×8 grid of visible face colours as [r,g,b] (top-left texel of each pixel). */
function faceGrid(skin, showOuter) {
  const s = skin.scale, g = [];
  for (let r = 0; r < 8; r++) {
    g.push([]);
    for (let c = 0; c < 8; c++) {
      const o = texel(skin.data, (40 + c) * s, (8 + r) * s);
      g[r].push((showOuter && o[3] >= 128 ? o : texel(skin.data, (8 + c) * s, (8 + r) * s)).slice(0, 3));
    }
  }
  return g;
}

/** Distinct colours on the face, most common first (for the editor palette). */
export function facePalette(skin, showOuter) {
  const counts = new Map();
  for (const row of faceGrid(skin, showOuter)) for (const rgb of row) {
    const h = rgbToHex(...rgb);
    counts.set(h, (counts.get(h) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
}

/** Guess where the eyes and mouth are and make starter expression faces. */
export function autoPatches(skin, showOuter) {
  const g = faceGrid(skin, showOuter);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Skin tone = most common colour in the lower 6 rows.
  const counts = new Map();
  for (let r = 2; r < 8; r++) for (let c = 0; c < 8; c++) {
    const k = g[r][c].join(',');
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const skinTone = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  const isSkin = (rgb) => dist(rgb, skinTone) < 45;
  const whiteish = (rgb) => Math.min(...rgb) > 170 && Math.max(...rgb) - Math.min(...rgb) < 60;

  // Eye row: has white-ish pixels and/or features on both halves; prefer row 4.
  let eyeRow = 4, best = -Infinity;
  for (let r = 2; r <= 5; r++) {
    const feats = [1, 2, 3, 4, 5, 6].filter((c) => !isSkin(g[r][c]));
    const whites = feats.filter((c) => whiteish(g[r][c])).length;
    const both = feats.some((c) => c < 4) && feats.some((c) => c >= 4);
    const score = whites * 3 + (both ? 2 : 0) - Math.abs(r - 4) * 0.75;
    if (feats.length && score > best) { best = score; eyeRow = r; }
  }
  let eyeCols = [1, 2, 3, 4, 5, 6].filter((c) => !isSkin(g[eyeRow][c]));
  if (!eyeCols.length) eyeCols = [1, 2, 5, 6];

  // Mouth row: features in the middle columns below the eyes; prefer row 6.
  let mouthRow = 6, mBest = -Infinity;
  for (let r = eyeRow + 1; r <= 7; r++) {
    const n = [2, 3, 4, 5].filter((c) => !isSkin(g[r][c])).length;
    const score = n + (r === 6 ? 1.5 : 0);
    if (n && score > mBest) { mBest = score; mouthRow = r; }
  }
  let mouthCols = [2, 3, 4, 5].filter((c) => !isSkin(g[mouthRow][c]));
  if (mouthCols.length < 2) mouthCols = [3, 4];
  const row2 = mouthRow < 7 ? mouthRow + 1 : mouthRow - 1;

  const lid = rgbToHex(...skinTone.map((v) => v * 0.82));
  const blink = emptyPatch(), quiet = emptyPatch(), loud = emptyPatch();
  for (const c of eyeCols) blink[eyeRow * 8 + c] = lid;
  for (const c of mouthCols) { quiet[mouthRow * 8 + c] = '#3a1418'; loud[mouthRow * 8 + c] = '#3a1418'; loud[row2 * 8 + c] = '#7a2530'; }
  return { neutral: emptyPatch(), blink, mouthQuiet: quiet, mouthLoud: loud };
}
