// Everything around the delivery route: mountains, lakes, rivers, side roads, bridges and the places they lead to.
// The route itself (landHeight) is untouched; the wild land is blended in outside it, then roads and rivers are cut through both.
const WORLD = { x0: -2400, x1: 5600, z: 1040 };
// West of the old edge lies snow country (x below SNOW). East of Grandma's island lie the Loose Change Islands (x above ISLES_X).
const SNOW = -1080, ISLES_X = 3900, snowK = (x, z = 0) => smooth(SNOW + 70, SNOW - 70, x + 26 * vnoise(x * 0.02, z * 0.02));
const ISLES = [[4300, 60, 150, 9], [4790, -450, 215, 15], [5190, 340, 100, 8], [4640, 540, 48, 5], [5150, -250, 62, 6], [4930, 760, 56, 5], [4060, -520, 60, 6], [4960, 60, 34, 4]]; // x, z, radius of the dry part, height
// x, z, height, radius. Rounded cones with ridges.
const PEAKS = [[-640, -700, 172, 300], [-860, -260, 120, 240], [-800, 640, 140, 280], [-560, 860, 110, 220], [390, 570, 92, 170], [180, -860, 150, 260], [-240, -900, 120, 220], [120, 850, 105, 220], [860, 800, 130, 230], [690, -900, 120, 200], [1240, 700, 110, 200], [1220, -760, 125, 220], [2110, -470, 74, 190], [2130, 720, 120, 230], [2110, -820, 130, 230], [2520, 760, 90, 200], [2500, -720, 100, 200], [3480, -560, 150, 270], [2850, -820, 46, 120], [2860, 700, 34, 130], [3760, 420, 40, 150],
  [-1850, -640, 210, 360], [-1480, -930, 150, 240], [-2230, -330, 170, 250], [-1290, 800, 140, 250], [-2170, 740, 170, 290], [-1730, 930, 130, 220], [-2280, -860, 160, 260], [4800, -480, 78, 230]];
const LAKES = [[95, 410, 82, 58, 5], [380, -392, 66, 48, 5], [775, -560, 108, 190, 8], [806, 334, 58, 62, 6], [-690, 60, 90, 120, 5]]; // x, z, rx, rz, depth (water level is 0)
// flat topped mesas in the canyon, far out on both sides: x, z, radius, top
const TABLES = [[1660, -470, 84, 34], [1838, -470, 42, 34], [1700, 430, 70, 30], [1480, 620, 40, 44], [1500, -300, 34, 26], [1900, 330, 36, 40], [1860, -760, 60, 52], [1450, -780, 44, 30], [1880, 700, 56, 26]];
// k: what is there. pad: radius of flat ground. leg: which stretch between storm gates it is in.
const PLACES = [
  { x: -80, z: -560, r: 88, name: 'Pickle Creek', k: 'town', job: 1, shop: 1, leg: 0, say: 'Population four hundred, and all of them are nosy.' },
  { x: 96, z: -330, r: 36, name: "Mildred's General Store", k: 'store', job: 1, shop: 1, leg: 0, say: 'Mildred sells everything. Spend your tips. She remembers who does not.' },
  { x: 215, z: 330, r: 36, name: 'Camp Soggy Sock', k: 'camp', job: 1, leg: 0, say: 'A real campsite! Marshmallows are free. Bears are extra.' },
  { x: -110, z: 566, r: 66, name: 'Udder Nonsense Farm', k: 'farm', job: 1, leg: 0, say: 'Mind the cows. They have a union.' },
  { x: -420, z: 226, r: 44, name: 'Crop Duster Field', k: 'field', job: 1, shop: 1, leg: 0, say: 'Runway, hangar, no questions. The ramp at the end is not a mistake.' },
  { x: -380, z: 520, r: 46, name: 'Starlite Drive In', k: 'drivein', leg: 0, say: 'Tonight: the same film as every night.' },
  { x: -640, z: -700, r: 19, y: 158, name: 'Mount Grumble Lookout', k: 'lookout', job: 1, leg: 0, say: 'Top of the world! Well, top of the county.' },
  { x: 370, z: -600, r: 34, name: 'Pickle Jar Mine', k: 'mine', job: 1, leg: 0, say: 'Full of old dynamite. You will love it.' },
  { x: -300, z: -322, r: 30, name: 'Bear Necessities Camp', k: 'camp', job: 1, leg: 0, say: 'Hang your food up high. Higher than that.' },
  { x: 390, z: 570, r: 15, y: 82, name: 'Old Fire Tower', k: 'tower', leg: 0, say: 'No fires so far today. So far.' },
  { x: 700, z: 330, r: 32, name: "Bob's Bait and Regret", k: 'bait', job: 1, shop: 1, leg: 1, say: 'Bob has worms and opinions.' },
  { x: 775, z: -560, r: 25, y: 5, name: 'Little Lighthouse', k: 'light', job: 1, leg: 1, say: 'A lighthouse on a lake. Nobody has the heart to tell him.' },
  { x: 700, z: -292, r: 34, name: 'Cabin Cove', k: 'cabins', job: 1, leg: 1, say: 'Cabins for rent. Slightly haunted, mostly by raccoons.' },
  { x: 800, z: 560, r: 34, name: 'Burp Hot Springs', k: 'springs', leg: 1, say: 'It is warm, it is bubbling, and it is not your fault.' },
  { x: 1240, z: -430, r: 58, name: 'Dusty Gulch', k: 'ghost', job: 1, leg: 2, say: 'A ghost town. The city pays cash for every condemned shack you knock down. With bombs, say.' },
  { x: 1235, z: 320, r: 40, name: 'Big Nope Diner', k: 'diner', job: 1, shop: 1, leg: 2, say: 'Best pie on the edge of a bottomless pit.' },
  { x: 1660, z: -470, r: 74, y: 34, name: 'Mesa Top Airstrip', k: 'mesa', job: 1, leg: 2, say: 'You landed on a rock. On purpose. I am telling everyone.' },
  { x: 1700, z: 430, r: 60, y: 30, name: 'Hot Air Meadow', k: 'balloon', job: 1, leg: 2, say: 'Balloons! Please do not pop the balloons.' },
  { x: 2110, z: -430, r: 28, y: 62, name: 'Squint Observatory', k: 'dome', job: 1, leg: 2, say: 'They look at stars. They saw you coming.' },
  { x: 2115, z: 400, r: 42, name: 'Big Bones Dig', k: 'bones', job: 1, leg: 2, say: 'Sixty million years old. Do not touch it. Do not drive on it.' },
  { x: 2530, z: 330, r: 54, name: 'Barnacle Fun Fair', k: 'fair', job: 1, leg: 3, say: 'The wheel was inspected once.' },
  { x: 2530, z: -360, r: 50, name: 'Fishwick', k: 'fish', job: 1, shop: 1, leg: 3, say: 'A fishing village. You can smell the charm.' },
  { x: 2598, z: 640, r: 26, y: 3.5, name: 'Wreck of the Soggy Biscuit', k: 'wreck', job: 1, leg: 3, say: 'She went down with all hands and a full load of crackers.' },
  { x: 3290, z: -390, r: 34, name: 'Mount Hiccup', k: 'volcano', leg: 4, say: 'A volcano. Small one. It hiccups.' },
  { x: 3330, z: 262, r: 62, name: 'Sunset Flats', k: 'retire', job: 1, shop: 1, leg: 4, say: "Grandma's bridge club lives here. Do not let them deal." },
  { x: -1330, z: 250, r: 70, name: 'Snowglobe Falls', k: 'snowtown', job: 1, shop: 1, home: 1, leg: 0, say: 'Snow! I did not pack for snow. There is a sweater in the bed. It has a stain.' },
  { x: -1850, z: -640, r: 25, y: 192, name: 'Shiver Peak Lodge', k: 'lodge', job: 1, leg: 0, say: 'The lodge at the top of the world. Cocoa is nine dollars. NINE.' },
  { x: -1640, z: 330, r: 95, y: 15, name: 'Slippery Lake', k: 'ice', job: 1, leg: 0, say: 'That is a lake. It is frozen. The brakes are now a suggestion.' },
  { x: -2030, z: -130, r: 36, name: 'A Very Large Cave', k: 'den', leg: 0, say: 'Those footprints are bigger than my car.' },
  { x: -1980, z: 460, r: 46, name: 'Almost the North Pole', k: 'pole', job: 1, shop: 1, home: 1, leg: 0, say: 'The real one was over budget. This one has parking.' },
  { x: -1250, z: -330, r: 46, name: 'Fondue Junction', k: 'station', job: 1, home: 1, leg: 0, say: 'The cheese train stops here. When it stops.' },
  { x: 4300, z: 60, r: 66, name: 'Banana Bay', k: 'tiki', job: 1, shop: 1, home: 1, leg: 4, say: 'Islands! Real ones! I am putting this down as a business trip.' },
  { x: 4800, z: -480, r: 27, y: 72, name: 'Temple of the Big Coconut', k: 'temple', job: 1, leg: 4, say: 'An ancient temple. Touch nothing. You are going to touch something.' },
  { x: 5190, z: 340, r: 46, name: 'Skull Rock', k: 'skull', job: 1, home: 1, leg: 4, say: 'A rock shaped like a skull. Subtle. Pirates never were.' },
  { x: 4640, z: 540, r: 25, name: 'Castaway Cay', k: 'cast', job: 1, leg: 4, say: 'Somebody lives here. He has named the coconuts.' },
  { x: 5150, z: -250, r: 31, name: 'Crab Key', k: 'crab', job: 1, leg: 4, say: 'Nice beach. Why does it have eyes?' },
];
const near = (x, a, b, c, d) => envl(a, b, c, d, x);
function wildH(x, z) {
  const az = Math.abs(z), n = fbm(x * 0.006 + 3, z * 0.006), n2 = fbm(x * 0.021, z * 0.021), rg = 1 - Math.abs(vnoise(x * 0.0052 + 4, z * 0.0052)), rg2 = 1 - Math.abs(vnoise(x * 0.0145, z * 0.0145 + 8));
  const crest = 0.62 * rg * rg + 0.26 * rg2 + 0.12 * (n2 + 1); let h = 12 + n * 13 + n2 * 4.5;
  if (x > 1100) h = lerp(h, 25 + n * 5 + n2 * 2, smooth(1100, 1160, x)); if (x > 2160) h = lerp(h, 11 + n * 6 + n2 * 2, smooth(2160, 2230, x));
  // mountain ranges: one at every storm gate, and one round the edge of the map
  const land = 1 - smooth(2540, 2640, x), gate = Math.max(near(x, 432, 505, 572, 640), 0.84 * near(x, 905, 972, 1078, 1122), 0.74 * near(x, 2206, 2275, 2380, 2442)), edge = Math.max(smooth(860, 1010, az), smooth(-2210, -2370, x)) * land; h += Math.max(gate * 190, edge * 210) * crest;
  // the range between the farm country and the snow, with one pass through it
  { const s = smooth(-960, -1140, x); if (s > 0) h = lerp(h, 22 + n * 13 + n2 * 3, s); h += near(x, -1070, -1005, -940, -865) * 165 * crest * smooth(40, 175, Math.abs(z - 258)); }
  // the canyon runs right across the map
  const can = smooth(1346, 1353, x) * (1 - smooth(2016, 2023, x)); if (can > 0) { const m = vnoise(x * 0.0125 + 9, z * 0.0125), t = smooth(0.26, 0.31, m) * (46 + 34 * vnoise(x * 0.005, z * 0.005 + 2)); h = lerp(h, -60 + n2 * 3 + (az > 240 ? t : 0) + edge * 60 * rg, can); for (const q of TABLES) { const d = Math.hypot(x - q[0], z - q[1]) + n2 * 5; if (d < q[2] + 12) h = lerp(q[3], h, smooth(q[2], q[2] + 9, d)); } }
  // the sea, and the island at the end of it
  const sea = smooth(2556, 2636, x + n * 40), isle = 1 - smooth(0.86, 1.12, Math.hypot((x - 3330) / 330, z / 540) + n * 0.22 + n2 * 0.05); h = lerp(h, -15 + n2 * 4, sea); h = lerp(h, 7 + n * 5 + n2 * 2, isle * sea);
  if (x > ISLES_X - 160) for (const [ix, iz, r, t] of ISLES) { const d = Math.hypot(x - ix, z - iz) + n * 22 + n2 * 5; if (d < r + 120) h = Math.max(h, lerp(t + n2 * 1.5, -15, smooth(r * 0.72, r * 0.72 + 105, d))); }
  for (const [px, pz, ph, pr] of PEAKS) { const d = Math.hypot(x - px, z - pz); if (d < pr) { const k = 1 - d / pr, w = k * k * (3 - 2 * k); h = Math.max(h, lerp(h, (h < 0 ? 0 : h * 0.4) + ph * Math.pow(k, 1.12) * (0.74 + 0.36 * rg * (1 - k * 0.7) + 0.2 * k), smooth(0, 0.16, k))) + w * n2 * 5; } }
  { const d = Math.hypot(x - 3480, z + 560); if (d < 46) h = Math.min(h, 92 + d * 1.1); } // crater
  return h;
}
function rawLand(x, z) {
  const o = Math.max(Math.abs(z) - 224, -120 - x, x - 3264); let h = o >= 106 ? wildH(x, z) : landHeight(x, z); if (o > 0 && o < 106) h = lerp(h, wildH(x, z), smooth(0, 106, o));
  if (o > -10) { for (const [lx, lz, rx, rz, dp] of LAKES) { const d = Math.hypot((x - lx) / rx, (z - lz) / rz) + 0.08 * vnoise(x * 0.03, z * 0.03); if (d < 1.7) h = Math.min(h, lerp(-dp, Math.max(h, 2.5), smooth(0.62, 1.12, d)) + 60 * smooth(1.3, 1.7, d)); } }
  return h;
}
for (const p of PLACES) if (p.y === undefined) p.y = Math.max(4.5, Math.min(rawLand(p.x, p.z), 30));
function padLand(x, z) { let h = rawLand(x, z); for (const p of PLACES) { const dx = x - p.x, dz = z - p.z, R = p.r + 46; if (dx * dx + dz * dz > R * R) continue; const d = Math.hypot(dx, dz), w = p.y > 60 ? 30 : p.k === 'light' || p.k === 'wreck' ? 16 : 42; h = lerp(p.y, h, smooth(p.r + 2, p.r + 2 + w, d)); } return h; }
// ---- side roads and rivers: smooth lines through a few points
const at0 = (x) => [x, pathZ(x)], spiral = (cx, cz, r0, r1, a0, turns, n = Math.ceil(turns * 9)) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = a0 + t * turns * TAU, r = lerp(r0, r1, Math.pow(t, 0.92)); return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; });
const line = (p) => { const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), n = Math.max(2, Math.round(c.getLength() / 7)); return c.getSpacedPoints(n).map((v) => [v.x, v.z]); };
const RIVERS = [ // w: half width of the bed
  { p: [[-1040, -410], [-820, -440], [-600, -440], [-420, -424], [-180, -436], [20, -462], [200, -470], [320, -420], [380, -392]], w: 13, bed: -4 },
  { p: [[806, -120], [818, -250], [800, -390], [780, -440]], w: 14, bed: -5 }, { p: [[806, 120], [818, 220], [806, 320]], w: 14, bed: -5 },
  { p: [[-690, 60], [-752, 190], [-742, 330], [-640, 440], [-690, 560], [-1040, 600]], w: 11, bed: -4 },
].map((r) => ({ ...r, pts: line(r.p) }));
const ROADS = [
  { p: [at0(88), [104, -110], [92, -220], [96, -330], [50, -420], [-10, -500], [-80, -560]] }, { p: [[96, -330], [-40, -346], [-180, -352], [-300, -322]] },
  { p: [[-80, -560], [60, -610], [210, -640], [370, -600]] }, { p: [[-80, -560], [-220, -560], [-350, -600], ...spiral(-640, -700, 262, 12, 0.24, 2.25)] },
  { p: [[-300, -322], [-335, -400], [-345, -480], [-350, -600]] }, { p: [at0(236), [262, 130], [240, 230], [215, 330]] }, { p: [[215, 330], [215, 450], [90, 530], [-110, 566]] },
  { p: [[-110, 566], [-250, 580], [-380, 520]] }, { p: [[-380, 520], [-455, 420], [-440, 320], [-420, 226]] }, { p: [[-420, 226], [-300, 150], [-170, 40], [-70, 0]] },
  { p: [[215, 330], [290, 400], ...spiral(390, 570, 150, 9, -2.2, 2.3)] }, { p: [[-650, 262], [-560, 262], [-420, 262], [-270, 262]], strip: 1, half: 15 },
  { p: [at0(644), [656, 130], [690, 230], [700, 330], [730, 450], [800, 560]] }, { p: [at0(644), [650, -130], [672, -220], [700, -292]] },
  { p: [at0(1196), [1212, 130], [1240, 220], [1235, 320]] }, { p: [at0(1196), [1200, -130], [1225, -280], [1240, -430]] },
  { p: [at0(2130), [2132, -130], [2150, -260], [2150, -360], [2110, -430]] }, { p: [at0(2130), [2132, 150], [2115, 280], [2115, 400]] },
  { p: [at0(2524), [2532, 130], [2526, 230], [2530, 330]] }, { p: [at0(2524), [2532, -130], [2526, -250], [2530, -360]] },
  { p: [[3150, 0], [3190, 110], [3250, 200], [3330, 262]] }, { p: [[3150, 0], [3195, -140], [3250, -270], [3290, -390]] },
  { p: [[-650, 262], [-770, 252], [-880, 258], [-1000, 260], [-1120, 256], [-1230, 250], [-1330, 250]] }, { p: [[-1330, 250], [-1430, 170], [-1450, 50], [-1410, -90], [-1330, -220], [-1250, -330]] },
  { p: [[-1330, 250], [-1440, 300], [-1545, 330]] }, { p: [[-1450, 50], [-1570, -30], [-1720, -80], [-1880, -110], [-2030, -130]] }, { p: [[-1570, -30], [-1570, -160], [-1560, -320], ...spiral(-1850, -640, 340, 14, 0.66, 2.3)] },
  { p: [[-1440, 300], [-1520, 420], [-1640, 490], [-1810, 500], [-1980, 460]] }, { p: [[-1980, 460], [-2070, 330], [-2090, 150], [-2070, 0], [-2030, -130]] },
  { p: [[-1850, -632], [-1838, -560], [-1800, -440], [-1826, -320], [-1772, -215], [-1720, -80]], half: 11, piste: 1 },
  { p: [[-1250, -358], [-1140, -384], [-1096, -500], [-1130, -630], [-1240, -700], [-1370, -650], [-1430, -520], [-1392, -396], [-1250, -358]], half: 2.6, track: 1 },
  { p: [[4300, 60], [4376, 12], [4420, 70], [4384, 140], [4300, 172], [4216, 136], [4196, 50], [4240, -20], [4300, 60]] }, { p: [[4640, -330], [4668, -352], ...spiral(4800, -480, 176, 12, 2.34, 1.7)] },
  { p: [[5110, 330], [5150, 345], [5190, 340]] },
].map((r) => ({ half: 5, ...r, pts: line(r.p) }));
// Bridges, ramps and other tilted boards you can drive on. ux,uz: along it. sl: slope. hl, hw: half length and half width.
const DECKS = [], deck = (x, y, z, ux, uz, hl, hw, o = {}) => { const d = { x, y, z, ux, uz, hl, hw, sl: 0, sag: 0, rr: hl * hl + hw * hw + 1, ...o }; DECKS.push(d); return d; };
const BSOFT = 20;
for (const R of ROADS) { // heights along each road: start from the land, pin the ends and the bridges, then smooth until it can be driven
  const n = R.pts.length, Y = R.y = new Float32Array(n), pin = new Uint8Array(n), P = R.pts; let S = 0; const D = P.map((p, i) => (S += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0));
  P.forEach(([x, z], i) => { Y[i] = padLand(x, z); const m = Math.abs(z - pathZ(x)); if (x > -120 && x < 3264 && Math.abs(z) < 200 && m < 13) { Y[i] = landRow(x)[0]; pin[i] = 1; } for (const q of PLACES) if (Math.hypot(x - q.x, z - q.z) < q.r) { Y[i] = q.y; pin[i] = 1; } });
  if (R.strip) { Y.fill(PLACES[4].y); pin.fill(1); }
  R.cross = []; for (const r of RIVERS) for (let i = 1; i < n; i++) for (let j = 1; j < r.pts.length; j++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], [cx, cz] = r.pts[j - 1], [dx, dz] = r.pts[j], q = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx); if (Math.abs(q) < 1e-6) continue; const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / q, u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / q; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const L = Math.hypot(bx - ax, bz - az), M = Math.hypot(dx - cx, dz - cz), sn = Math.abs(q) / (L * M); R.cross.push({ i, x: ax + (bx - ax) * t, z: az + (bz - az) * t, ux: (bx - ax) / L, uz: (bz - az) / L, hl: (r.w + BSOFT + 3) / Math.max(0.6, sn), at: D[i - 1] + L * t }); }
  if (P[0][0] < -900 || P[0][0] > 4000) for (const i of [0, n - 1]) if (!pin[i]) for (const o of ROADS) { if (o === R) break; if (!o.y) continue; const j = o.pts.findIndex((q) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1]) < 5); if (j >= 0) { Y[i] = o.y[j]; pin[i] = 1; break; } } // a side road starts at the height of the road it leaves
  if (R.piste) for (let i = 1; i < n - 1; i++) if (!pin[i]) for (const o of ROADS) { if (o === R) break; const j = o.pts.findIndex((q) => Math.hypot(q[0] - P[i][0], q[1] - P[i][1]) < 8); if (j >= 0) { Y[i] = o.y[j]; pin[i] = 1; } } // the ski run meets the road at every bend
  const relax = (k) => { const T = new Float32Array(n); for (; k--;) { T.set(Y); for (let i = 1; i < n - 1; i++) if (!pin[i]) Y[i] = Math.max(3.4, T[i - 1] * 0.3 + T[i] * 0.4 + T[i + 1] * 0.3); } }; relax(30);
  for (const c of R.cross) { const y = clamp(Y[c.i], 6, 11); c.y = y; for (let i = 0; i < n; i++) if (Math.abs(D[i] - c.at) < c.hl + 7) { Y[i] = y; pin[i] = 1; } deck(c.x, y + 0.12, c.z, c.ux, c.uz, c.hl, 4.3, { kind: DECKS.length % 2 ? 'covered' : 'truss' }); } relax(1100);
}
// spatial index, so "how far is the nearest road" is cheap
const LINES_AT = (list, reach) => { const M = new Map(), C = 32; list.forEach((r) => r.pts.forEach((p, i) => { if (!i) return; const a = r.pts[i - 1], x0 = Math.floor((Math.min(a[0], p[0]) - reach) / C), x1 = Math.floor((Math.max(a[0], p[0]) + reach) / C), z0 = Math.floor((Math.min(a[1], p[1]) - reach) / C), z1 = Math.floor((Math.max(a[1], p[1]) + reach) / C); for (let u = x0; u <= x1; u++) for (let v = z0; v <= z1; v++) { const k = u * 4096 + v; let L = M.get(k); if (!L) M.set(k, L = []); L.push([r, i]); } })); return (x, z) => { const L = M.get(Math.floor(x / C) * 4096 + Math.floor(z / C)); if (!L) return null; let best = null, bd = reach; for (const [r, i] of L) { const a = r.pts[i - 1], b = r.pts[i], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (d < bd) { bd = d; best = { d, r, i, t, side: ex * (z - a[1]) - ez * (x - a[0]) > 0 ? 1 : -1 }; } } return best; }; };
const roadAt = LINES_AT(ROADS, 46), riverAt = LINES_AT(RIVERS, 40);
function landFull(x, z) {
  let h = Math.abs(z) < 200 && x > -110 && x < 3254 ? landHeight(x, z) : padLand(x, z); const q = roadAt(x, z);
  if (q) { const y = lerp(q.r.y[q.i - 1], q.r.y[q.i], q.t), f = q.r.half + 3.6; h = lerp(y, h, smooth(f, f + clamp(Math.abs(h - y) * 1.15, 9, 32), q.d)); }
  const w = riverAt(x, z); if (w) h = Math.min(h, lerp(w.r.bed, Math.max(h, 1), smooth(w.r.w, w.r.w + BSOFT, w.d))); return h;
}
const placeAt = (x, z, m = 0) => PLACES.find((p) => Math.hypot(x - p.x, z - p.z) < p.r + m) || null;
// stunt ramps, and the rope bridge between two mesas
deck(-262, PLACES[4].y + 1.5, 262, 1, 0, 9, 5, { sl: 0.2, kind: 'ramp' }); deck(-60, PLACES[3].y + 1.1, 610, 1, 0, 7, 4, { sl: 0.18, kind: 'ramp' }); deck(1296, 27, -470, 1, 0, 9, 4.6, { sl: 0.22, kind: 'ramp' }); deck(1296, 27, 344, 1, 0, 9, 4.6, { sl: 0.22, kind: 'ramp' });
deck(1771, 34.3, -470, 1, 0, 34, 3.4, { sag: 2.6, kind: 'rope' });
// hidden gnomes: [x, z]
const GNOMES = [[-60, -610], [-150, -520], [120, -355], [60, 330], [240, 352], [-140, 610], [-60, 520], [-648, -690], [-600, -470], [396, -630], [-320, -300], [398, 562], [-690, 262], [-420, 560], [260, -500], [20, -470], [724, 350], [783, -548], [720, -310], [820, 585], [1260, -468], [1212, 350], [1838, -470], [1700, 470], [2120, -452], [2140, 420], [2552, 366], [2500, -390], [2606, 650], [3344, 290]];
