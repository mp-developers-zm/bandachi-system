/* core/crypto */
(()=>{
/* All of the system's own cryptography goes through here, so a method can be swapped in one place.
   Only the browser's built-in Web Crypto is used; nothing is hand-made.
   - PINs: PBKDF2-SHA-256 with a random salt per person (format "p2$iterations$salt$hash").
     Older PINs (one round of SHA-256) still unlock once and are upgraded on the spot.
   - Backups: AES-256-GCM under a key made from a passphrase with PBKDF2-SHA-256.
     AES-256 keeps a safe margin against quantum computers.
   - Random ids and codes: the browser's secure random numbers.
   Connections to the database and the website use the browser's TLS, which the browser and the host decide. */
const te = { encode: s => new TextEncoder().encode(s) }, td = { decode: b => new TextDecoder().decode(b) };
const toB64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const PIN = { id: 'p2', iter: 310000 }, SEAL = { id: 'bandachi-sealed-v1', cipher: 'AES-256-GCM', kdf: 'PBKDF2-SHA-256', iter: 600000 };
const subtle = () => { if (!globalThis.crypto?.subtle) throw new Error('This browser has no secure crypto. Use a current browser.'); return crypto.subtle; };
const stretch = async (secret, salt, iter) => subtle().importKey('raw', te.encode(secret), 'PBKDF2', false, ['deriveBits', 'deriveKey']).then(base => ({ base, salt, iter }));
const bits = async ({ base, salt, iter }) => new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, 256));
const aesKey = async ({ base, salt, iter }) => subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
// compares two strings in the same time whatever they hold
const same = (a, b) => { a = String(a); b = String(b); let r = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i++) r |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0); return r === 0; };

const K = B.crypto = {
  rand: n => crypto.getRandomValues(new Uint8Array(n)),
  // sign-in key for the server: PBKDF2-SHA-256 of the PIN, the same on every device for the same person
  async loginKey(uid, pin) { const salt = te.encode(`bandachi-login-v1|${uid}`); return Array.from(await bits(await stretch(`bandachi-login|${uid}|${pin}`, salt, 200000)), x => x.toString(16).padStart(2, '0')).join(''); },
  async pinMake(uid, pin) { const salt = K.rand(16); return `${PIN.id}$${PIN.iter}$${toB64(salt)}$${toB64(await bits(await stretch(`bandachi|${uid}|${pin}`, salt, PIN.iter)))}`; },
  // { ok, upgrade }: upgrade is true when the stored PIN uses an older method and should be made again
  async pinCheck(uid, pin, stored) {
    if (!stored) return { ok: false };
    const p = String(stored).split('$');
    if (p[0] === PIN.id && p.length === 4) { const it = +p[1]; if (!(it >= 100000)) return { ok: false }; const got = toB64(await bits(await stretch(`bandachi|${uid}|${pin}`, fromB64(p[2]), it))); return { ok: same(got, p[3]), upgrade: it < PIN.iter }; }
    if (/^[0-9a-f]{64}$/.test(stored)) return { ok: same(B.sha256('bandachi|' + uid + '|' + pin), stored), upgrade: true }; // the old format, read only
    return { ok: false };
  },
  // SHA-256 of a text, as hex: used to tell whether a document changed after the admin approved it
  async digest(text) { const h = new Uint8Array(await subtle().digest('SHA-256', te.encode(String(text)))); return Array.from(h, x => x.toString(16).padStart(2, '0')).join(''); },
  isSealed: o => o?.bandachi === SEAL.id,
  async seal(obj, pass) {
    const salt = K.rand(16), iv = K.rand(12), key = await aesKey(await stretch(pass, salt, SEAL.iter));
    const data = new Uint8Array(await subtle().encrypt({ name: 'AES-GCM', iv }, key, te.encode(JSON.stringify(obj))));
    return { bandachi: SEAL.id, cipher: SEAL.cipher, kdf: SEAL.kdf, iter: SEAL.iter, salt: toB64(salt), iv: toB64(iv), data: toB64(data) };
  },
  // throws if the passphrase is wrong or the file was changed
  async open(env, pass) {
    if (!K.isSealed(env) || env.cipher !== SEAL.cipher || env.kdf !== SEAL.kdf || !(env.iter >= 100000)) throw new Error('Not a sealed Bandachi file');
    const key = await aesKey(await stretch(pass, fromB64(env.salt), env.iter));
    return JSON.parse(td.decode(await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, key, fromB64(env.data))));
  }
};
})();
