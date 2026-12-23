// What stands at each place. t: thing (drawn in 43b_buildings.js), x and z from the middle of the place, r: quarter turns.
// The same list makes the solid walls, so what you see is what you hit.
const SIZE = { // half width, half height, half depth of the solid part. No entry: you can walk through it
  house: [3.6, 2.6, 3.1], cabin: [3.4, 2.3, 2.9], barn: [6, 4.4, 8], church: [3.6, 4, 6.4], hangar: [9, 4, 7], silo: [2.3, 5.5, 2.3], windmill: [1.6, 6, 1.6], watertower: [2.6, 6, 2.6], screen: [10, 6, 0.6], tower: [1.9, 9, 1.9], light: [2.8, 10, 2.8], dome: [6.4, 4, 6.4],
  saloon: [5, 3.4, 4.4], car: [1, 0.7, 2.2], pump: [0.5, 1, 0.9], stall: [1.7, 1.3, 1.2], table: [0.9, 0.4, 0.8], hay: [1.1, 0.8, 1.1], crates: [1.2, 1, 1.2], booth: [1.4, 1.5, 1.4], fountain: [2.6, 0.7, 2.6], well: [1, 1, 1], hull: [4, 2.6, 10], trailer: [3.4, 1.7, 1.6], gnomeking: [1.6, 3, 1.6], minehead: [2.4, 4, 2.4], chalet: [3.9, 2.8, 3.3], igloo: [2.3, 1.4, 2.3], xtree: [1.6, 6, 1.6], lodge: [8, 3.6, 5], hut: [1.3, 1.4, 1.3], cave: [9, 5, 4], workshop: [5.4, 3, 4], pole: [0.6, 4, 0.6], depot: [6, 2.6, 2.8], tikihut: [2.9, 2.2, 2.9], tikihead: [1.1, 2.6, 1.1], temple: [6.4, 4, 6.4], skullrock: [8, 7, 7], shell: [1.8, 1.4, 1.8],
};
const ITEMS = [], SHACKS = [], FIRES = [], COUNTERS = [], FOLK = [];
(function () {
  const L = {
    town: 'giver -4 9 0,house -22 -26 0,house 0 -30 0,house 24 -27 0,church 47 -30 0,house -46 -22 1,house -50 6 1,house -24 26 2,house 4 30 2,house 30 28 2,shop 52 8 3,house 56 34 3,watertower -52 -52 0,fountain 0 -4 0,gnomeking 24 0 0,lamp -14 -14 0,lamp 14 -14 0,lamp -14 12 0,lamp 14 12 0,lamp 38 -14 0,car -34 -15 1,car 10 17 1,car 40 18 0,table -8 8 0,table 8 -10 0,stall -28 8 0,stall -34 8 0,shack -64 34 0,shack 62 -46 0',
    store: 'shop 0 -19 0,pumps 14 6 0,car -16 2 1,crates -9 -10 0,table 12 -14 0,lamp -8 -6 0,shack -26 -14 0,hay 9 -10 0,watertower 27 -14 0',
    camp: 'fire 0 6 0,tent -12 0 0,tent -14 12 1,tent 12 10 3,tent 4 20 2,table 8 -4 0,table -6 -6 0,car 22 -4 0,booth 24 12 0,logs 0 6 0,shack 24 24 0',
    farm: 'barn -26 -26 0,silo -14 -30 0,silo -9 -31 0,house 26 -28 0,windmill 44 -12 0,hay -30 6 0,hay -26 9 0,hay -33 12 0,hay 20 22 0,hay 24 25 0,fence 14 14 0,well 14 -20 0,car 34 -16 0,shack 46 18 0,shack -48 16 0',
    field: 'hangar 0 -22 0,tower 24 -20 0,windsock 32 0 0,car -20 -14 1,crates 14 -18 0,shop -26 -20 0,shack 34 -20 0,table 16 -6 0',
    drivein: 'screen 0 -36 0,stall 0 22 2,stall -5 22 2,car -14 0 0,car -7 0 0,car 7 0 0,car 14 0 0,car -10 10 0,car 10 10 0,lamp -24 20 0,lamp 24 20 0,shack 32 8 0',
    lookout: 'scope 6 -10 0,scope -6 -10 0,table 10 4 0,flag 0 -13 0,fire -8 6 0', tower: 'tower 0 -6 0,flag 8 -4 0,table -7 5 0',
    mine: 'minehead -10 -20 0,entrance 8 -28 0,cart 8 -14 0,cart 8 -8 0,crates 18 -14 0,crates 21 -10 0,cabin -24 0 1,shack 24 6 0,shack -20 16 0,shack 20 20 0,lamp 0 -12 0',
    bait: 'shop -4 -18 0,crates 9 -12 0,pier 53 0 0,rowboat 62 7 0,rowboat 64 -8 1,car -18 0 1,table 12 8 0,shack -22 -14 0', light: 'light 0 -6 0,cabin 11 6 3,pier 2 26 3,rowboat 10 24 0,fire -10 8 0',
    cabins: 'cabin -20 -16 0,cabin 0 -22 0,cabin 20 -16 0,cabin -24 6 1,fire 4 4 0,logs 4 4 0,table -6 -4 0,car 22 4 0,rowboat 26 -26 1,shack 26 18 0', springs: 'pool 0 -6 0,pool 14 4 0,pool -13 8 0,cabin -20 -16 0,table 10 -14 0,lamp 0 8 0,steam 0 -6 0,steam 14 4 0,steam -13 8 0',
    ghost: 'giver 4 6 0,saloon -18 -20 0,shack -4 -22 0,shack 8 -23 0,shack 20 -21 0,shack -20 20 2,shack -6 22 2,shack 8 21 2,shack 24 20 2,church 42 -6 3,well 0 -4 0,watertower -40 4 0,cart 14 4 0,shack -38 -18 0,shack 40 22 0', diner: 'diner -2 -20 0,pumps 16 4 0,car -14 -4 0,car -9 -4 0,car 20 -14 1,lamp -20 0 0,lamp 10 -8 0,trailer 26 16 1,shack -28 10 0',
    mesa: 'windsock 40 -30 0,tent -30 -40 0,fire -24 -34 0,crates 30 -42 0,flag 0 -60 0', balloon: 'balloon -20 -16 0,balloon 16 -24 0,balloon 28 12 0,balloon -24 22 0,tent 0 -34 0,stall 6 -32 0,table -8 -30 0', dome: 'dome -2 -10 0,scope 12 4 0,scope 14 -2 0,car -14 10 1',
    bones: 'bones 0 -8 0,tent -26 -18 0,tent 26 -20 0,crates -20 10 0,table 22 6 0,trailer -28 4 1,shack 30 16 0', fair: 'wheel 0 -30 0,carousel 24 -8 0,stall -18 -12 0,stall -24 -12 0,stall -30 -12 0,stall -24 14 2,stall -30 14 2,booth 10 16 0,lamp -10 -6 0,lamp 12 -18 0,lamp 30 14 0,car 34 24 0,car 28 26 0,shack 42 -20 0',
    fish: 'giver 10 0 0,cabin -30 -16 0,house -14 -22 0,house 4 -24 0,cabin 22 -20 0,shop -28 14 1,pier 74 0 0,pier 74 18 0,rowboat 84 8 0,rowboat 90 27 0,rowboat 88 -10 1,crates 30 6 0,crates 33 10 0,lamp 24 0 0,shack -6 26 2', wreck: 'hull 0 -4 0,crates 10 8 0,crates -10 6 0,flag 14 -6 0,fire 6 14 0,palm -14 10 0,palm 18 8 0',
    snowtown: 'chalet -24 -28 0,chalet 0 -34 0,chalet 26 -28 0,chalet -48 -2 1,chalet -24 32 2,chalet 6 36 2,shop 48 -4 3,church 46 32 0,xtree 0 -8 0,snowman -14 8 0,snowman 16 10 0,snowman 34 14 0,lamp -13 -16 0,lamp 13 -16 0,lamp -13 16 0,lamp 14 18 0,lamp 34 -14 0,fire -8 -18 0,logs -8 -18 0,car 24 22 1,sled -34 14 1,table 10 -16 0,giver 10 -2 0',
    lodge: 'lodge -4 -15 0,flag 12 -10 0,fire 9 10 0,logs 9 10 0,scope 16 0 0,scope 14 -5 0,snowman -13 4 0,sled -14 9 1,giver 8 2 0', ice: 'hut -40 -34 0,hut -52 14 1,hut -14 52 2,hut 36 40 3,igloo 8 -64 0,igloo 24 -66 0,snowman 0 -56 0,fire 15 -54 0,flag 32 -62 0,giver -6 -74 0',
    den: 'cave -8 -26 0,snowman 14 -20 0,snowman 20 -16 0,crates 16 12 0,fire 10 6 0', pole: 'workshop -14 -26 0,workshop 12 -28 1,chalet 34 -8 3,pole 0 0 0,xtree -28 2 0,igloo -30 20 0,igloo -20 28 0,shop 24 24 2,snowman 8 12 0,snowman -10 14 0,sled 6 -12 0,lamp -8 -10 0,lamp 10 -12 0,lamp 0 22 0,giver -10 4 0',
    station: 'depot 0 -14 0,watertower -20 -14 0,chalet 26 10 3,chalet -26 14 1,crates 12 -10 0,crates -12 -9 0,crates 15 -6 0,lamp -7 -8 0,lamp 7 -8 0,snowman 10 16 0,giver 4 2 0',
    tiki: 'tikihut -24 -26 0,tikihut 0 -30 0,tikihut 24 -24 0,tikihut -44 4 1,tikihut -20 30 2,tikihut 20 32 2,shop 42 14 3,tikihead -12 -14 0,tikihead 12 -14 0,tikihead -10 18 0,fire 0 14 0,logs 0 14 0,stall 26 -4 1,table 8 8 0,palm -30 -12 0,palm 34 -10 0,palm -34 20 0,palm 8 -18 0,palm 32 34 0,pier 40 -60 3,rowboat 50 -80 0,pier -110 0 0,rowboat -120 9 1,giver -6 0 0',
    temple: 'temple -2 -13 0,tikihead -14 2 0,tikihead 14 2 0,tikihead -14 14 0,tikihead 14 14 0,fire -8 8 0,fire 8 8 0,palm 18 -10 0,giver 0 12 0', skull: 'skullrock 2 -26 0,hull -26 18 0,crates 14 -8 0,crates -10 -14 0,palm 24 6 0,palm -22 -10 0,palm 20 26 0,fire 6 10 0,logs 6 10 0,jolly 14 6 0,rowboat -60 0 1',
    cast: 'tikihut 0 -10 0,raft 11 8 1,fire -8 4 0,palm 10 -8 0,palm -12 -6 0,palm -6 12 0,crates -12 4 0', crab: 'shell -12 -12 0,shell 14 -8 0,shell 8 16 0,palm -16 8 0,palm 18 6 0,palm 0 -20 0,crates -6 14 0,giver 4 0 0',
    volcano: 'tent -10 -10 0,scope 6 -16 0,table 8 6 0,palm -22 8 0,palm 20 14 0,palm 24 -4 0,fire -6 4 0,shack 22 -20 0', retire: 'house -30 -30 0,house -6 -34 0,house 18 -32 0,house 42 -18 3,shop 40 12 3,house -44 8 1,house -20 30 2,house 6 32 2,fountain 0 -4 0,table -10 4 0,table 10 4 0,table 0 10 0,palm -18 -14 0,palm 18 -14 0,palm -18 16 0,palm 18 16 0,car -10 -20 1,car 24 24 1',
  };
  let seed = 5; const R = RNG(808);
  PLACES.forEach((p, pi) => {
    for (const s of (L[p.k] || '').split(',')) {
      if (!s) continue; const [t, a, b, c] = s.split(' '), r = +c || 0, rad = t === 'shop' || t === 'diner' ? 7 : SIZE[t] ? Math.max(SIZE[t][0], SIZE[t][2]) : 2.4; let x = p.x + +a, z = p.z + +b; if (!['pier', 'rowboat', 'steam', 'pool', 'lamp', 'pumps', 'fence', 'entrance', 'cart', 'logs', 'windsock', 'wheel', 'hull', 'pole'].includes(t)) { // nothing stands in the road
        const bad = (u, v) => { const q = roadAt(u, v); return (q && q.d < q.r.half + rad + (q.r.strip ? 0 : 0.4)) || ITEMS.some((i) => i.p === pi && Math.hypot(i.x - u, i.z - v) < rad + i.rad); }; for (let k = 0; k < 90 && bad(x, z); k++) { const an = k * 2.4, d = 2 + k * 0.32; x = p.x + +a + Math.cos(an) * d; z = p.z + +b + Math.sin(an) * d; } } else if (t === 'logs') { const f = ITEMS[ITEMS.findIndex((i) => i.p === pi && i.t === 'fire')]; if (f) { x = f.x; z = f.z; } }
      if (t === 'pier' || t === 'rowboat') { const vx = r % 2 && t === 'pier' ? 0 : 1, vz = 1 - vx, L = t === 'pier' ? 5 : 0; for (let k = 0; k < 140 && groundAt(x + vx * L, z + vz * L) > -1; k++) { x += vx; z += vz; } } // out to where the water really starts
      if (t === 'giver') FOLK.push({ x, z, y: groundAt(x, z), yaw: Math.PI, c: (seed * 3) % 7, p: pi, keep: 1 });
      const y = t === 'pier' || t === 'rowboat' ? 0 : groundAt(x, z), it = { t, x, y, z, r, p: pi, v: seed++, rad }; ITEMS.push(it);
      const box = (cx, cy, cz, hx, hy, hz) => { const q = r % 4, u = [[cx, cz], [cz, -cx], [-cx, -cz], [-cz, cx]][q]; solidBox(x + u[0], y + cy, z + u[1], q % 2 ? hz : hx, hy, q % 2 ? hx : hz); return SOLIDS[SOLIDS.length - 1]; };
      const n = SIZE[t]; if (n) box(0, n[1], 0, ...n);
      if (t === 'shop' || t === 'diner') { const w = 6, d = 4.4, h = 2; box(0, h, -d, w, h, 0.2); box(-w, h, 0, 0.2, h, d); box(w, h, 0, 0.2, h, d); box(-3.7, h, d, 2.3, h, 0.2); box(3.7, h, d, 2.3, h, 0.2); box(0, 0.55, -1.7, 3.4, 0.55, 0.45); COUNTERS.push({ x: x + [0, -1.7, 0, 1.7][r], z: z + [-1.7, 0, 1.7, 0][r], y, p: pi }); FOLK.push({ x: x + [0, -2.9, 0, 2.9][r], z: z + [-2.9, 0, 2.9, 0][r], y: y + 0.42, yaw: [Math.PI, -Math.PI / 2, 0, Math.PI / 2][r], c: seed % 7, p: pi, keep: 1 }); PLATFORMS.push({ x0: x - (r % 2 ? d : w), x1: x + (r % 2 ? d : w), z0: z - (r % 2 ? w : d), z1: z + (r % 2 ? w : d), y: y + 0.12 }); }
      if (t === 'shack') { it.i = SHACKS.length; const q = box(0, 1.5, 0, 1.7, 1.5, 1.7); SHACKS.push({ x, y, z, it, solid: q, gone: 0 }); }
      if (t === 'fire') FIRES.push({ x, y, z, p: pi }); if (t === 'entrance') { box(-3.4, 3, 0, 1.6, 3, 3); box(3.4, 3, 0, 1.6, 3, 3); }
      if (t === 'pier') { const v = r % 2; PLATFORMS.push({ x0: x - (v ? 1.6 : 13), x1: x + (v ? 1.6 : 13), z0: z - (v ? 13 : 1.6), z1: z + (v ? 13 : 1.6), y: 1.6 }); }
      if (t === 'pumps') for (const e of [-3, 3]) box(e, 1, 0, 0.45, 1, 0.8); if (t === 'balloon') solidSph(x, y + 13, z, 5);
    }
    const nf = { town: 9, store: 2, camp: 4, farm: 2, field: 2, drivein: 3, lookout: 2, mine: 3, bait: 2, light: 1, cabins: 3, springs: 4, diner: 3, mesa: 2, balloon: 4, dome: 2, bones: 3, fair: 8, fish: 5, wreck: 2, volcano: 2, retire: 9, snowtown: 8, lodge: 3, ice: 3, pole: 6, station: 3, tiki: 8, temple: 1, cast: 1 }[p.k] || 0;
    for (let i = 0, g = 0; i < nf && g < 60; g++) { const a = R() * TAU, r = p.r * (0.12 + R() * 0.5), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, q = roadAt(x, z); if (q && q.d < 6.5 || ITEMS.some((t) => t.p === pi && t.t !== 'pool' && t.t !== 'steam' && Math.hypot(t.x - x, t.z - z) < (SIZE[t.t] ? Math.max(SIZE[t.t][0], SIZE[t.t][2]) + 1 : t.t === 'shop' || t.t === 'diner' ? 7.5 : 1.8))) continue; FOLK.push({ x, z, y: groundAt(x, z), yaw: R() * TAU, c: Math.floor(R() * 7), p: pi }); i++; }
  });
  for (let i = TREES.length; i--;) { const t = TREES[i]; if (ITEMS.some((q) => Math.abs(q.x - t.x) < 12 && Math.abs(q.z - t.z) < 12)) { if (t.solid) SOLIDS.splice(SOLIDS.indexOf(t.solid), 1); TREES.splice(i, 1); } } TREES.forEach((t, i) => { t.i = i; });
  for (const g of GNOMES) g[2] = groundAt(g[0], g[1]);
})();
function dropShack(s) { if (s.gone) return false; s.gone = 1; const i = SOLIDS.indexOf(s.solid); if (_active.has(s.solid)) { phys.removeBody(s.solid.body); _active.delete(s.solid); } if (i >= 0) SOLIDS.splice(i, 1); return true; }
// rings in the sky: fly them in order, as fast as you like
const SKY = [
  { name: 'Grumble Go Round', leg: 0, pts: Array.from({ length: 10 }, (_, i) => { const a = 0.4 + i * 0.62; return [-640 + Math.cos(a) * 200, 118 + 26 * Math.sin(i * 0.8), -700 + Math.sin(a) * 200]; }) },
  { name: 'Lake Loop', leg: 1, pts: [[770, 44, -210], [735, 38, -330], [700, 30, -470], [740, 34, -650], [800, 46, -720], [845, 38, -620], [835, 26, -500], [790, 20, -430]] },
  { name: 'Mesa Slalom', leg: 2, pts: [[1450, 62, 330], [1540, 54, 400], [1600, 48, 520], [1700, 58, 590], [1800, 66, 540], [1850, 58, 420], [1790, 50, 310], [1690, 46, 270]] },
  { name: 'Farm Run', leg: 0, pts: [[-240, 34, 300], [-140, 42, 380], [-40, 36, 460], [-60, 30, 600], [-180, 38, 660], [-320, 44, 610], [-420, 36, 450], [-470, 32, 330]] },
];
