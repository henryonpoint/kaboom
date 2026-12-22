// Things to do besides the big delivery: side jobs, places to find, gnomes, sky courses, stunts, demolition and spending the tips.
const SHOP = {
  eng: { name: 'Bigger engine', note: 'More push in every form', cost: [90, 190, 340], max: 3 }, tank: { name: 'Bigger fuel tank', note: 'Fly much further', cost: [70, 150, 260], max: 3 }, arm: { name: 'Extra bumpers', note: 'Crashes hurt less', cost: [80, 170, 300], max: 3 }, boom: { name: 'Spicier bombs', note: 'Larger explosions', cost: [80, 180, 320], max: 3 },
  fill: { name: 'Full tank and a wash', note: 'Fuel, body and water sorted', cost: [15] }, snack: { name: 'Snacks', note: 'Burgers, coffee and a repair kit', cost: [15] },
};
const GOODS = ['a jar of angry bees', 'forty pickles', 'a slightly used piano', 'a box of left shoes', 'the good scissors', 'somebody\'s uncle\'s trombone', 'hot soup, uncovered', 'a very old cheese', 'nine garden gnomes', 'a mystery box that hums', 'wedding invitations, late', 'emergency pudding', 'a crate of whistles', 'the mayor\'s wig', 'fresh eggs, good luck', 'a box marked DO NOT SHAKE'];
const Side = {
  still: 0, cool: 0, air: 0, ax: 0, az: 0, at: -1,
  pay(n, why) { G.S.tips += n; Sim.fx('cash', { n, w: why }); },
  edge(dt) { const V = Vehicle, b = V.body.velocity, k = dt * 22; let e = 0; if (Math.abs(V.pos.z) > WORLD.z - 25) { b.z -= Math.sign(V.pos.z) * k; e = 1; } if (V.pos.x < WORLD.x0 + 25) { b.x += k; e = 1; } if (V.pos.x > WORLD.x1 - 60) { b.x -= k; e = 1; } if (e) Sim.say('That is the edge of our delivery area. Turn around, please.', 'edge', 10); },
  leg(x) { return GATES.reduce((n, g) => n + (x > (g.x0 + g.x1) / 2 ? 1 : 0), 0); },
  step(dt) {
    const S = G.S, V = Vehicle, p = V.pos, sp = V.vel.length(); this.cool -= dt; const here = placeAt(p.x, p.z, 14), i = here ? PLACES.indexOf(here) : -1;
    if (here && p.y < here.y + 45 && !(S.found & (1 << i))) { S.found |= 1 << i; this.pay(20, 'discovery'); Sim.fx('found', { i }); Sim.say(here.say, 'found' + i, 60); }
    // a side job: stop at a place that has one, take it to another
    this.still = here && sp < 2 && !V.airborne ? this.still + dt : 0;
    if (S.job && here && S.job.to === i && sp < 5 && !V.airborne) { const j = S.job; S.job = null; S.done++; this.cool = 9; const c = cargo.find((q) => q.id === j.id); if (c) { c.held = 0; dropCargo(c); } const quick = Math.max(0, Math.round((j.t1 - G.time) * 0.5)), n = j.pay + quick; this.pay(n, quick ? 'fast delivery' : 'delivery'); Sim.fx('jobdone', { w: j.w }); Sim.say('Delivered: ' + j.w + '. They seem pleased. Mostly.', 'jobd', 1); }
    else if (!S.job && here && here.job && this.still > 1.2 && this.cool < 0 && !S.tf) { const L = PLACES.filter((q) => q !== here && q.leg === here.leg && q.job); if (L.length) { const q = L[Math.floor(Math.random() * L.length)], d = Math.hypot(q.x - here.x, q.z - here.z), w = GOODS[Math.floor(Math.random() * GOODS.length)], c = makeCargo('crate', 'v', 0.1, 0.4, 2.7); S.job = { to: PLACES.indexOf(q), w, pay: Math.round(25 + d * 0.09), id: c.id, t1: G.time + 25 + d / 11 }; Sim.fx('job', { i: S.job.to }); Sim.say('Side job! Take ' + w + ' to ' + q.name + '. Hurry and they tip extra.', 'job', 1); } this.cool = 6; }
    // big air: drive off something
    if (S.form === 'rv' && V.airborne && !S.tf) { if (!this.air) { this.ax = p.x; this.az = p.z; } this.air += dt; } else { if (this.air > 1.1 && S.form === 'rv' && !Sim.dead) { const d = Math.hypot(p.x - this.ax, p.z - this.az); if (d > 14) { this.pay(Math.min(120, Math.round(d * 0.8)), 'big air'); Sim.fx('air', { d: Math.round(d) }); } } this.air = 0; }
    GNOMES.forEach((g, n) => { if (!(S.gn & (1 << n)) && Math.abs(p.x - g[0]) < 5 && Math.abs(p.z - g[1]) < 5 && Math.abs(p.y - g[2]) < 5) this.gnome(n); });
    this.sky(dt, S, V, p);
  },
  gnome(n) { const S = G.S; if (!GNOMES[n] || S.gn & (1 << n)) return; S.gn |= 1 << n; const k = GNOMES.filter((_, i) => S.gn & (1 << i)).length; this.pay(k === GNOMES.length ? 1000 : 15, 'gnome'); Sim.fx('gnome', { i: n, k }); if (k === GNOMES.length) Sim.say('ALL of the gnomes? Every one? The gnome king will hear of this.', 'gk', 1); else if (k === 1) Sim.say('A garden gnome! Somebody hid thirty of them. Bring them home for cash.', 'g1', 1); },
  sky(dt, S, V, p) {
    const q = S.sky; if (S.form !== 'plane') { if (q) S.sky = null; return; }
    if (!q) { SKY.forEach((c, i) => { const r = c.pts[0]; if (Math.hypot(p.x - r[0], p.y - r[1], p.z - r[2]) < 13) { S.sky = { c: i, n: 1, t: 0 }; Sim.fx('ring', { i: 0, s: 1 }); Sim.say(c.name + '! Follow the gold rings.', 'sky' + i, 5); } }); return; }
    q.t += dt; const c = SKY[q.c], r = c.pts[q.n]; if (Math.hypot(p.x - r[0], p.y - r[1], p.z - r[2]) < 15) { q.n++; S.fuel = Math.min(100, S.fuel + 5); Sim.fx('ring', { i: q.n, s: 1 }); if (q.n >= c.pts.length) { const T = q.t; S.sky = null; const first = !(S.skyWon & (1 << q.c)); S.skyWon |= 1 << q.c; this.pay(Math.max(20, Math.round((first ? 170 : 90) - T)), c.name); Sim.fx('skywin', { n: c.name, t: +T.toFixed(1) }); } } else if (q.t > 150) { S.sky = null; Sim.say('The rings got bored and left. Try again.', 'skyx', 5); }
  },
  blast(x, y, z, R) { SHACKS.forEach((s, i) => { if (!s.gone && Math.hypot(s.x - x, s.z - z) < R * 0.75 && Math.abs(s.y + 1.5 - y) < 9 && dropShack(s)) { G.S.shacks++; Sim.fx('shack', { i }); this.pay(12, 'demolition'); } }); },
  cmd(o) {
    const S = G.S; if (o.c === 'gnome') this.gnome(o.i | 0); if (o.c === 'drop' && S.job) { const c = cargo.find((q) => q.id === S.job.id); if (c) dropCargo(c); S.job = null; this.cool = 8; }
    if (o.c === 'toast') { S.health = Math.min(100, S.health + 40); S.stam = 100; Sim.fx('toast', {}); }
    if (o.c === 'buy') { const it = SHOP[o.k]; if (!it) return; const n = it.max ? S.up[o.k] : 0, cost = it.cost[Math.min(n, it.cost.length - 1)]; if ((it.max && n >= it.max) || S.tips < cost) { Sim.fx('nope', {}); return; } S.tips -= cost; if (it.max) S.up[o.k]++; else if (o.k === 'fill') { S.fuel = 100; S.hp = 100; S.water = 0; } else { S.burgers = 6; S.coffee = 6; S.kits = Math.min(4, S.kits + 1); } Sim.fx('bought', { k: o.k }); }
  },
};
