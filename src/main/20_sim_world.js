// Physics world (cannon-es). The vehicle, and anything that has fallen out of it, live in `phys`.
// Solid scenery is listed in SOLIDS and streamed in around the vehicle so the solver stays small.
const phys = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
phys.broadphase = new CANNON.SAPBroadphase(phys); phys.allowSleep = false; phys.solver.iterations = 8;
phys.defaultContactMaterial.friction = 0.25; phys.defaultContactMaterial.restitution = 0.12;
const SOLIDS = []; // {t:'cyl'|'box'|'sph', x,y,z, r,h | hx,hy,hz, body}
const solidCyl = (x, y, z, r, h) => SOLIDS.push({ t: 'cyl', x, y: y + h / 2, z, r, h, rad: Math.max(r, h / 2) });
const solidBox = (x, y, z, hx, hy, hz) => SOLIDS.push({ t: 'box', x, y, z, hx, hy, hz, rad: Math.hypot(hx, hz) });
const solidSph = (x, y, z, r) => SOLIDS.push({ t: 'sph', x, y, z, r, rad: r });
function solidBody(s) {
  if (s.body) return s.body;
  const shape = s.t === 'box' ? new CANNON.Box(new CANNON.Vec3(s.hx, s.hy, s.hz)) : s.t === 'cyl' ? new CANNON.Cylinder(s.r, s.r, s.h, 8) : new CANNON.Sphere(s.r);
  return (s.body = new CANNON.Body({ mass: 0, shape, position: new CANNON.Vec3(s.x, s.y, s.z) }));
}
let _solidsAt = null; const _active = new Set();
function streamSolids(p, force) {
  if (!force && _solidsAt && Math.hypot(p.x - _solidsAt.x, p.z - _solidsAt.z) < 8) return;
  _solidsAt = { x: p.x, z: p.z };
  for (const s of SOLIDS) {
    const near = Math.hypot(Math.max(0, Math.abs(s.x - p.x) - (s.hx || 0)), Math.max(0, Math.abs(s.z - p.z) - (s.hz || 0))) < 26 + (s.r || 0);
    if (near && !_active.has(s)) { phys.addBody(solidBody(s)); _active.add(s); } else if (!near && _active.has(s)) { phys.removeBody(s.body); _active.delete(s); }
  }
}
// ---- scenery that matters to physics (the art module draws the same lists)
const ROCK_SEED = 5;
const TREES = [], ROCKS = [], COWS = [], ARCHES = [];
(function scatter() {
  let R = RNG(77);
  for (let i = 0; i < 1900; i++) {
    const x = -112 + R() * 712, z = (R() * 2 - 1) * 175, d = Math.abs(z - pathZ(x)), y = groundAt(x, z);
    if (d < 9.5 || (x > -22 && x < 62 && d < 34) || (x > 484 && Math.abs(z) < 20) || (x > 311 && x < 353 && y < 5)) continue;
    if (d > 45 && R() < 0.35) continue;
    TREES.push({ x, y, z, s: 0.85 + R() * 0.75, k: R() < 0.72 ? 0 : 1, r: R() * TAU });
  }
  for (let i = 0; i < 420; i++) { // greenery everywhere else
    const x = 610 + R() * 2620, z = (R() * 2 - 1) * 190, y = groundAt(x, z), d = Math.abs(z - pathZ(x));
    if (y < 1.4 || (x > 1200 && x < 2160 && (Math.abs(z) < 34 || y < 10)) || d < 12) continue;
    TREES.push({ x, y, z, s: 0.7 + R() * 0.7, k: x > 3040 ? 1 : x > 2160 && x < 2540 ? 3 : R() < 0.5 ? 1 : 0, r: R() * TAU });
  }
  for (let i = TREES.length; i--;) { const t = TREES[i], q = roadAt(t.x, t.z); if (q && q.d < 11) TREES.splice(i, 1); }
  for (let i = 0; i < 66000 && TREES.length < 15500; i++) { // the wild country: thick in patches, none on roads, rock or snow
    const x = WORLD.x0 + R() * (WORLD.x1 - 100 - WORLD.x0), z = (R() * 2 - 1) * (WORLD.z - 10), t = R(); if (inCore(x, z) || (x > 2640 && x < 3000 && t > 0.5)) continue; const y = groundAt(x, z); if (y < 1.6 || y > (x < SNOW ? 170 : 118) + R() * 20 || R() > 0.6 + 0.95 * vnoise(x * 0.009, z * 0.009 + 5)) continue;
    const q = roadAt(x, z); if ((q && q.d < q.r.half + 6) || placeAt(x, z, -2) || (x > 1340 && x < 2026 && (y < 10 || R() < 0.75)) || Math.hypot(groundAt(x + 4, z) - groundAt(x - 4, z), groundAt(x, z + 4) - groundAt(x, z - 4)) > 8.4) continue;
    TREES.push({ x, y, z, s: 0.8 + R() * 0.85, k: x > 3700 ? (R() < 0.8 ? 4 : 1) : x < SNOW ? 5 : x > 3000 || (y < 8 && R() < 0.5) ? 1 : x > 1160 && x < 2200 ? (R() < 0.5 ? 3 : 0) : R() < 0.74 || y > 45 ? 0 : 1, r: R() * TAU });
  }
  for (const t of TREES) if (Math.abs(t.z - pathZ(t.x)) < 60 || !inCore(t.x, t.z) || (roadAt(t.x, t.z) || { d: 99 }).d < 40) { solidCyl(t.x, t.y - 1, t.z, 0.5 * t.s, 9 * t.s); t.solid = SOLIDS[SOLIDS.length - 1]; t.solid.tree = t; }
  R = RNG(ROCK_SEED); // the rocks on the delivery route keep their own dice, so growing the map elsewhere never moves them
  for (let i = 0; i < 60; i++) { // lake and river rocks
    const x = 720 + R() * 380, w = landRow(x)[1], z = pathZ(x) + (R() * 2 - 1) * (w - 4); if (Math.abs(z - pathZ(x)) < (w > 60 ? 13 : 8)) continue;
    ROCKS.push({ x, y: -0.6, z, r: 1.4 + R() * 2.4, k: 0 });
  }
  for (let i = 0; i < 26; i++) { const x = 2660 + R() * 330, z = (R() * 2 - 1) * 90; if (Math.abs(z) > 14) ROCKS.push({ x, y: -0.8, z, r: 2 + R() * 3.4, k: 1 }); }
  for (let i = 0; i < 46; i++) { const x = 90 + R() * 380, s = R() < 0.5 ? -1 : 1, z = pathZ(x) + s * (7.5 + R() * 9); ROCKS.push({ x, y: groundAt(x, z), z, r: 0.6 + R() * 1.1, k: 0 }); }
  for (let i = 0; i < 330; i++) { // sandstone boulders along the valley sides
    const x = -100 + R() * 3330, w = landRow(x)[1], r = 1.6 + R() * R() * 6.5, s = R() < 0.5 ? -1 : 1, z = pathZ(x) + s * (r + 8 + R() * (w + 12)), y = groundAt(x, z); if (Math.abs(z) > 200 || y < 0.5 || (x > 478 && x < 612) || (x > 1210 && x < 2170) || (x > -20 && x < 60 && Math.abs(z) < 30) || (x > 308 && x < 354) || Math.hypot(groundAt(x + 3, z) - groundAt(x - 3, z), groundAt(x, z + 3) - groundAt(x, z - 3)) > 4.4) continue; ROCKS.push({ x, y: y - r * 0.2, z, r, k: 2 }); }
  for (let i = ROCKS.length; i--;) { const r = ROCKS[i], q = roadAt(r.x, r.z); if (q && q.d < 6 + r.r) ROCKS.splice(i, 1); }
  for (let i = 0; i < 760; i++) { const x = WORLD.x0 + 20 + R() * 7600, z = (R() * 2 - 1) * (WORLD.z - 20), r = 1.4 + R() * R() * 7, y = groundAt(x, z), q = roadAt(x, z); if (inCore(x, z) || y < 1 || (x > 1340 && x < 2026 && y < 0) || (q && q.d < q.r.half + r + 4) || placeAt(x, z, r) || Math.hypot(groundAt(x + 4, z) - groundAt(x - 4, z), groundAt(x, z + 4) - groundAt(x, z - 4)) > 9) continue; ROCKS.push({ x, y: y - r * 0.2, z, r, k: 2 }); }
  for (const r of ROCKS) { solidSph(r.x, r.y, r.z, r.r * 0.92); r.solid = SOLIDS[SOLIDS.length - 1]; }
  for (const x of [150, 196, 286, 372, 428]) COWS.push({ x, z: pathZ(x) + (R() * 2 - 1) * 3, ph: R() * TAU, hit: 0 });
})();
// fallen logs to bump over
const LOGS = [[118, 1], [214, -1], [300, 1], [355, -1], [2222, 1]].map(([x, s]) => ({ x, z: pathZ(x) + s * 1.5, y: groundAt(x, pathZ(x)) + 0.1, len: 7 }));
// the tunnel: two walls and a roof. Wings do not fit.
{ const L = (TUN.x1 - TUN.x0) / 2, cx = (TUN.x0 + TUN.x1) / 2; solidBox(cx, TUN.base + 4, TUN.half + 1.5, L, 5.5, 1.5); solidBox(cx, TUN.base + 4, -TUN.half - 1.5, L, 5.5, 1.5); solidBox(cx, TUN.base + TUN.top + 1.2, 0, L, 1.2, TUN.half + 3);
  for (const x of [TUN.x0 + 1, TUN.x1 - 1]) for (const s of [-1, 1]) solidBox(x, TUN.base + 6, s * 12.4, 2, 8, 8); }
// river arches: low enough to scrape anything that is not a boat
for (const x of [972, 1004, 1070]) { const z = pathZ(x); ARCHES.push({ x, z }); solidBox(x, 15.5, z, 3.2, 3.2, 26); solidBox(x, 4, z + 23, 3.4, 14, 5.5); solidBox(x, 4, z - 23, 3.4, 14, 5.5); }
{ const z = pathZ(FALLS_X); solidBox(FALLS_X + 3, 17, z, 3, 3, 26); }
// junkyard overpass, and the crates of junk beside the road
{ const x = 2306, z = pathZ(x), y = groundAt(x, z); solidBox(x, y + 7, z, 5, 1, 26); for (const s of [-1, 1]) solidBox(x, y + 2, z + s * 9, 3.6, 4.4, 2); }
const JUNK = []; { const R = RNG(9); for (let i = 0; i < 60; i++) { const x = 2196 + R() * 300, s = R() < 0.5 ? -1 : 1, z = pathZ(x) + s * (11 + R() * 14), y = groundAt(x, z); if (x > 2340 && x < 2425) continue; const h = 1 + R() * 2.4; JUNK.push({ x, y, z, hx: 1.2 + R(), hy: h, hz: 1.2 + R(), c: R() }); solidBox(x, y + h * 0.9, z, 1.6, h, 1.6); } }
// mesas in the canyon: scenery you can absolutely fly into
const MESAS = []; { const R = RNG(31); for (let i = 0; i < 22; i++) { const x = 1385 + i * 28 + R() * 14, lane = 34 * Math.sin(((x - 1405) / 62) * 0.75), side = i % 2 ? 1 : -1, z = lane + side * (36 + R() * 50), r = 8 + R() * 9, top = -6 + R() * 62; MESAS.push({ x, z, r, top }); solidCyl(x, -62, z, r * 0.92, top + 62); } }
// the old plank bridge over Regret Ravine: every plank is walkable and drivable, and there are no railings
const BRIDGE = { x0: 312, x1: 352, half: 3.9, planks: [] }; { const n = 46, y = 8.42; for (let i = 0; i < n; i++) { const w = (BRIDGE.x1 - BRIDGE.x0) / n, x = BRIDGE.x0 + w * (i + 0.5), z = pathZ(x), sag = -0.5 * Math.sin(Math.PI * (i + 0.5) / n); PLATFORMS.push({ x0: x - w / 2 - 0.02, x1: x + w / 2 + 0.02, z0: z - BRIDGE.half, z1: z + BRIDGE.half, y: y + sag }); BRIDGE.planks.push({ x, z, y: y + sag, w }); } }
// docks (walkable)
for (const [x0, x1, z0, z1] of [[672, 716, 12, 17], [2572, 2622, 12, 17], [3036, 3066, 12, 17]]) { PLATFORMS.push({ x0, x1, z0, z1, y: 1.5 }); solidBox((x0 + x1) / 2, 0.9, (z0 + z1) / 2, (x1 - x0) / 2, 0.55, (z1 - z0) / 2); }

// ---- things that can be carried. They live in one of two worlds: 'v' (inside the vehicle, simulated in the
// vehicle's own frame so nothing jitters however fast it moves) or 'w' (loose in the real world).
const cabin = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
cabin.broadphase = new CANNON.NaiveBroadphase(); cabin.solver.iterations = 10; cabin.defaultContactMaterial.friction = 0.35; cabin.defaultContactMaterial.restitution = 0.25;
const FLOOR = -0.75, ROOF = 1.55;
// boxes of the cabin in vehicle space [cx,cy,cz,hx,hy,hz]
const CABIN = {
  floor: [0, FLOOR - 0.25, 0, 1.75, 0.25, 4.4], left: [-1.72, 0.4, 0, 0.12, 1.2, 4.4], rightF: [1.72, 0.4, -3.2, 0.12, 1.2, 1.2], rightB: [1.72, 0.4, 1.65, 0.12, 1.2, 2.75], front: [0, 0.4, -4.32, 1.75, 1.2, 0.12],
  roof: [0, ROOF + 0.09, 0, 1.75, 0.09, 4.4], backL: [-1.2, 0.4, 4.32, 0.5, 1.2, 0.12], backR: [1.2, 0.4, 4.32, 0.5, 1.2, 0.12],
  dash: [0, -0.35, -3.95, 1.7, 0.4, 0.32], benchF: [-1.15, -0.5, -1.78, 0.45, 0.25, 0.24], table: [-1.14, -0.4, -0.86, 0.44, 0.36, 0.36], benchB: [-1.15, -0.5, 0.02, 0.45, 0.25, 0.26], counter: [1.36, -0.3, 0.1, 0.26, 0.45, 0.95], fridge: [1.33, 0, 1.5, 0.3, 0.75, 0.38], bombs: [-1.38, -0.42, 0.88, 0.24, 0.32, 0.36], engine: [1.33, -0.45, 2.75, 0.32, 0.3, 0.6], bed: [-1.2, -0.5, 3.25, 0.42, 0.25, 0.98],
};
const GATE_BOX = [0, 0.4, 4.32, 0.72, 1.2, 0.12], DOOR_BOX = [1.72, 0.4, -1.55, 0.12, 1.2, 0.46], CAKE_AT = [-1.14, 0.3, -0.86];
for (const k in CABIN) { const [x, y, z, a, b, c] = CABIN[k]; cabin.addBody(new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(a, b, c)), position: new CANNON.Vec3(x, y, z) })); }
const gateBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.72, 1.2, 0.12)), position: new CANNON.Vec3(0, 0.4, 4.32) }); cabin.addBody(gateBody);
const doorBody = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(0.12, 1.2, 0.46)), position: new CANNON.Vec3(1.72, 0.4, -1.55) }); cabin.addBody(doorBody);
const CARGO_TYPES = {
  cake: { half: [0.34, 0.3, 0.34], mass: 6, name: "Grandma's cake" }, crate: { half: [0.32, 0.32, 0.32], mass: 14, name: 'mystery crate' },
  ball: { half: [0.24, 0.24, 0.24], mass: 24, name: 'bowling ball', sphere: true }, chicken: { half: [0.22, 0.26, 0.26], mass: 3, name: 'chicken' },
  barrel: { half: [0.28, 0.36, 0.28], mass: 18, name: 'spicy barrel' }, duck: { half: [0.36, 0.34, 0.4], mass: 2, name: 'emergency duck' },
  bomb: { half: [0.3, 0.3, 0.3], mass: 5, name: 'bomb', sphere: true }, rock: { half: [1.35, 1.35, 1.35], mass: 620, name: 'boulder', sphere: true, fixed: true },
  snow: { half: [0.55, 0.55, 0.55], mass: 6, name: 'snowball', sphere: true, fixed: true },
};
const cargo = []; let nextCargo = 1;
function makeCargo(type, frame, x, y, z) {
  const T = CARGO_TYPES[type], shape = T.sphere ? new CANNON.Sphere(T.half[0]) : new CANNON.Box(new CANNON.Vec3(...T.half));
  const body = new CANNON.Body({ mass: T.mass, shape, position: new CANNON.Vec3(x, y, z), linearDamping: 0.08, angularDamping: 0.25 });
  const c = { id: nextCargo++, type, frame, body, held: 0, hx: 0, hy: 0, hz: 0, bump: 0, cool: 0, t: 0, fuse: 0 };
  body.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > c.bump) c.bump = v; });
  (frame === 'v' ? cabin : phys).addBody(body); cargo.push(c); return c;
}
function dropCargo(c) { (c.frame === 'v' ? cabin : phys).removeBody(c.body); const i = cargo.indexOf(c); if (i >= 0) cargo.splice(i, 1); }

// ---- things that blow up. Red barrels by the roads, mines on the water: [x, y, z]
const BARRELS = []; (function () {
  const R = RNG(4242), add = (x, z, y) => BARRELS.push({ x, y, z, gone: 0, sea: y !== undefined });
  for (let i = 0; i < 22; i++) { const x = 96 + R() * 370, z = pathZ(x) + (R() < 0.5 ? -1 : 1) * (4.6 + R() * 5); add(x, z); if (R() < 0.5) add(x + 1.5, z + 1); }
  for (let i = 0; i < 26; i++) { const x = 2196 + R() * 330, z = pathZ(x) + (R() < 0.5 ? -1 : 1) * (4.8 + R() * 6); if (x > 2350 && x < 2400) continue; add(x, z); if (R() < 0.7) add(x + 1.4, z - 1.1); }
  for (let i = 0; i < 9; i++) { const x = 745 + R() * 170; add(x, (R() * 2 - 1) * 46, 0); } for (const x of [957, 1020, 1052, 1088]) add(x, pathZ(x) + (R() * 2 - 1) * 9, 0);
  for (let i = 0; i < 26; i++) { const x = 2670 + R() * 330; add(x, (R() * 2 - 1) * 48, 0); }
  for (const [k, n, r0] of [['mine', 9, 0.55], ['ghost', 10, 0.3], ['field', 6, 0.7], ['farm', 5, 0.75], ['diner', 4, 0.8], ['bones', 5, 0.8], ['wreck', 5, 0.5], ['fair', 4, 0.85], ['volcano', 5, 0.7], ['store', 3, 0.85], ['camp', 2, 0.9]]) for (const p of PLACES.filter((q) => q.k === k)) for (let i = 0; i < n; i++) { const a = R() * TAU, r = p.r * (r0 + R() * (0.98 - r0)), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, q = roadAt(x, z); if (q && q.d < 6) continue; add(x, z); if (R() < 0.4) add(x + 1.4, z + 0.9); }
  for (const b of BARRELS) if (!b.sea) b.y = groundAt(b.x, b.z);
})();
const barrelY = (b) => (b.sea ? waterAt(b.x, b.z, G.time) - 0.1 : b.y + 0.7);
// ---- rockslides across the road: bomb them (or be very patient)
const RUBBLE = [{ x: 484, z: 0 }, { x: 2322, z: pathZ(2322) }];
TREES.forEach((t, i) => { t.i = i; });
ROCKS.forEach((r, i) => { r.i = i; });
// trees and rocks both: take the solid out of the world, once
function fellTree(t) { if (t.down) return false; t.down = 1; const s = t.solid; if (s) { if (_active.has(s)) { phys.removeBody(s.body); _active.delete(s); } const i = SOLIDS.indexOf(s); if (i >= 0) SOLIDS.splice(i, 1); } return true; }
