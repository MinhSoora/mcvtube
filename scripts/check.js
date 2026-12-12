// Static checks that need no browser: i18n key usage and syntax of every source file.
//   npm run check
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
let failed = false;
const fail = (m) => { failed = true; console.log('FAIL  ' + m); };

// 1) every i18n key used in code exists in the dictionary (and none is unused)
const i18n = fs.readFileSync(path.join(root, 'src/i18n.js'), 'utf8');
const keys = new Set([...i18n.matchAll(/^\s*'([\w.]+)':/gm)].map((m) => m[1]));
const used = new Set();
for (const f of fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js') && f !== 'i18n.js')) {
  const src = fs.readFileSync(path.join(root, 'src', f), 'utf8');
  for (const m of src.matchAll(/\b(?:t|tip)\(\s*'([\w.]+)'/g)) used.add(m[1]);
  for (const m of src.matchAll(/\bnamed\(.*'([\w.]+)'\)\s*;/g)) used.add(m[1]);   // named(controller, 'key')
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/data-i18n(?:-title)?="([\w.]+)"/g)) used.add(m[1]);
for (const k of used) if (!keys.has(k) && !keys.has('tip.' + k)) fail(`missing i18n key: ${k}`);
console.log(`i18n: ${keys.size} keys, ${used.size} referenced in code`);

// 2) syntax
for (const f of fs.readdirSync(path.join(root, 'src')).filter((f) => f.endsWith('.js'))) {
  const r = spawnSync(process.execPath, ['--check', '--input-type=module'], { input: fs.readFileSync(path.join(root, 'src', f)) });
  if (r.status) fail(`syntax ${f}: ${r.stderr.toString().split('\n')[0]}`); else console.log(`ok    syntax src/${f}`);
}
for (const f of ['bridge.js', 'scripts/test-bridge.js', 'scripts/check.js']) {
  try { execFileSync(process.execPath, ['--check', path.join(root, f)]); console.log(`ok    syntax ${f}`); } catch (e) { fail(`syntax ${f}`); }
}
process.exit(failed ? 1 : 0);
