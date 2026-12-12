// Copies only the browser files into dist/ so Vercel serves a pure static site
// (no server entry point for it to turn into a serverless function).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'dist');
fs.rmSync(out, { recursive: true, force: true });
const copy = (rel) => {
  const from = path.join(root, rel);
  if (!fs.existsSync(from)) { console.error('missing: ' + rel); process.exit(1); }
  fs.mkdirSync(path.dirname(path.join(out, rel)), { recursive: true });
  fs.cpSync(from, path.join(out, rel), { recursive: true });
};
['index.html', 'src', 'assets',
 'node_modules/three/build', 'node_modules/three/examples/jsm',
 'node_modules/lil-gui/dist',
 'node_modules/@mediapipe/tasks-vision'].forEach(copy);
console.log('static site written to dist/');
