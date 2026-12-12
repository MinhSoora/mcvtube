// Packs the whole setup (settings, skin, camera name, ...) into the URL hash of the /obs page,
// so a static host (Vercel) needs no server: the OBS Browser Source link IS the saved setup.
// deflate-raw (built into the browser) + base64url keeps it short.

const b64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (str) => Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/** object -> "z.<code>" (compressed) or "j.<code>" (plain, when CompressionStream is missing). */
export async function encodeShare(obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === 'undefined') return 'j.' + b64(raw);
  return 'z.' + b64(await pipe(raw, new CompressionStream('deflate-raw')));
}

/** The reverse. Returns null for anything that is not a valid code. */
export async function decodeShare(code) {
  try {
    const kind = code.slice(0, 2), body = code.slice(2);
    let bytes = unb64(body);
    if (kind === 'z.') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    else if (kind !== 'j.') return null;
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch { return null; }
}

/** "#c=<code>" -> code (or ''). */
export function codeFromHash(hash = location.hash) {
  const m = /[#&]c=([\w.\-]+)/.exec(hash);
  return m ? m[1] : '';
}
