// Core helpers, settings and seeded noise. Every module shares this scope.
const QS = new URLSearchParams(location.search);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function RNG(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const imul = Math.imul, hash2 = (x, y) => { let h = imul(x, 374761393) + imul(y, 668265263); h = imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), a), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), a), b) * 2 - 1;
}
const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + vnoise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const IS_TOUCH = QS.has('touch') || (typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches);
const Settings = {
  quality: IS_TOUCH ? 'low' : 'high', volume: 0.7, music: true, name: '', hat: 0, color: 0, sens: 1, seatCam: 'first', fight: 'on', meter: 0, sky: 'cycle', rain: 'on', from: 'camp',
  load() { try { Object.assign(this, JSON.parse(localStorage.getItem('kaboom.settings') || '{}')); } catch (e) { /* no storage */ } if (QS.get('q')) this.quality = QS.get('q'); if (!this.name) this.name = pick(['Biscuit', 'Turnip', 'Waffles', 'Noodle', 'Pickle', 'Gravy', 'Dumpling', 'Sprocket']) + (10 + Math.floor(Math.random() * 90)); },
  save() { try { const { quality, volume, music, name, hat, color, sens, seatCam, fight, meter, sky, rain, from } = this; localStorage.setItem('kaboom.settings', JSON.stringify({ quality, volume, music, name, hat, color, sens, seatCam, fight, meter, sky, rain, from })); } catch (e) { /* no storage */ } },
};
Settings.load();
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FORMS = ['rv', 'plane', 'boat'];
const FORM_NAME = { rv: 'RV', plane: 'Plane', boat: 'Boat' };
const G = { mode: 'title', time: 0, S: null, players: new Map(), me: null, events: [], fx: [] };
if (typeof window !== 'undefined') window.G = G;

// whole number used as a row of yes or no marks, good for up to fifty
const bitOn = (n, i) => Math.floor(n / 2 ** i) % 2 === 1, bitCount = (n) => { let q = 0; for (; n >= 1; n = Math.floor(n / 2)) q += n % 2; return q; };
// ---- signed distance shapes: negative inside. Used for sculpting and for the shape of the caverns.
const sdCap = (a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], L = bx * bx + by * by + bz * bz || 1e-9; return (x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2], t = clamp((px * bx + py * by + pz * bz) / L, 0, 1), dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - r0 - (r1 - r0) * t; }; };
const sdEll = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.sqrt(a * a + b * b + d * d), e = a / r[0], f = b / r[1], g = d / r[2], k1 = Math.sqrt(e * e + f * f + g * g); return k1 < 1e-6 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const blend = (L, k) => (x, y, z) => { let d = L[0](x, y, z); for (let i = 1; i < L.length; i++) d = smin(d, L[i](x, y, z), k); return d; };
const CAVE_Z = 5000; // anything beyond this is underground, see 29_caves.js
