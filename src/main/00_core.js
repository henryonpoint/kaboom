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
