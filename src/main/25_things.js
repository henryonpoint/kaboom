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

// Mystery crates: hold E to pry one open, or set a bomb off beside it. Side job crates stay sealed. The host rolls the surprise.
const LOOT = [['cash', 24], ['kits', 14], ['food', 14], ['chickens', 16], ['fireworks', 16], ['bomb', 16]];
const Loot = {
  last: '', next: '',
  can(c) { return c.type === 'crate' && !(G.S.job && G.S.job.id === c.id); },
  roll() { if (this.next) { const n = this.next; this.next = ''; return n; } const L = LOOT.filter((q) => q[0] !== this.last); let r = Math.random() * L.reduce((a, q) => a + q[1], 0); for (const q of L) if ((r -= q[1]) < 0) return q[0]; return 'cash'; },
  open(c) {
    const S = G.S, k = this.last = this.roll(), at = Sim.spot(c), p = c.body.position, f = c.frame, x = p.x, y = p.y, z = p.z, v = c.body.velocity; c.held = 0; dropCargo(c); Sim.fx('unbox', { ...at, t: k });
    const put = (t, i) => { const q = makeCargo(t, f, x + (i ? 0.3 : -0.1), y + 0.15, z + (i ? 0.2 : 0)); q.body.velocity.set(v.x * 0.5 + (i ? 1.2 : -1), v.y * 0.5 + 3, v.z * 0.5 + 0.6); return q; };
    if (k === 'cash') { const n = 40 + Math.floor(Math.random() * 12) * 10; Side.pay(n, 'mystery crate'); Sim.say('Cash! Nobody saw that. Finders keepers.'); }
    if (k === 'kits') { S.kits = Math.min(4, S.kits + 2); S.hp = Math.min(100, S.hp + 15); Sim.say('Repair kits! Somebody packed something useful for once.'); }
    if (k === 'food') { S.burgers = Math.min(6, S.burgers + 3); S.coffee = Math.min(6, S.coffee + 3); S.health = Math.min(100, S.health + 20); Sim.say('Lunch! Burgers and coffee. Still warm, somehow. Do not think about it.'); }
    if (k === 'chickens') { put('chicken', 0); put('chicken', 1); Sim.say('Chickens. They have been in there a while and they are furious.'); }
    if (k === 'fireworks') Sim.say('Fireworks! Happy birthday, Grandma!');
    if (k === 'bomb') { put('bomb', 0).fuse = 5; Sim.say('That is a lit bomb. Throw it! Throw it now!'); }
  },
};

// Horseplay between crew mates: punch, pick up, throw. The host decides who is holding whom (S.carry holds pairs of player
// numbers). It never costs crew health, and anybody in a seat is safe, so nobody can yank the driver out.
const Brawl = {
  car: new Map(), combo: new Map(),
  on() { return Settings.fight !== 'off'; },
  who(n) { return n === G.myNid() ? G.me : G.players.get(n); },
  carriedBy(n) { const q = ((G.S && G.S.carry) || []).find((c) => c[1] === n); return q ? q[0] : 0; },
  carrying(n) { const q = ((G.S && G.S.carry) || []).find((c) => c[0] === n); return q ? q[1] : 0; },
  name(n) { const r = G.players.get(n); return r ? r.name : 'your friend'; },
  free(a) { const S = G.S, i = S.carry.findIndex((c) => c[0] === a); if (i < 0) return 0; const v = S.carry[i][1]; S.carry.splice(i, 1); this.car.delete(a); return v; },
  cmd(from, o) {
    if (!G.net || !G.me || !this.on() || Sim.dead) return; const S = G.S, n = G.net.keyNid(from), A = this.who(n), num = (q) => clamp(+q || 0, -1, 1); if (!A) return; if (!S.carry) S.carry = [];
    if (o.c === 'toss') { const v = this.free(n); if (!v) return; const p = o.drop ? 0 : 11, y = o.drop ? 0.5 : num(o.y) * p + 3; Sim.fx('tossed', { by: n, to: v, x: +(num(o.x) * p).toFixed(2), y: +(A.f === 'v' ? Math.min(y, 4.4) : y).toFixed(2), z: +(num(o.z) * p).toFixed(2), d: o.drop ? 1 : 0 }); return; }
    if (o.c === 'wiggle') { const a = this.carriedBy(n), q = this.car.get(a); if (q && ++q.w >= 6) { this.free(a); Sim.fx('tossed', { by: a, to: n, x: 0, y: 2.5, z: 0, d: 1, s: 1 }); } return; }
    const to = o.to | 0, B = this.who(to); if (!B || to === n || B.f !== A.f || B.seat >= 0 || A.seat >= 0 || A.bonk > 0 || this.carriedBy(n)) return; const d = Math.hypot(A.pos.x - B.pos.x, A.pos.y - B.pos.y, A.pos.z - B.pos.z); if (d > 3.2) return;
    if (o.c === 'lift') { if (this.carrying(n) || this.carrying(to) || this.carriedBy(to)) return; for (const c of cargo) if (c.held === from) c.held = 0; S.carry.push([n, to]); this.car.set(n, { t: 0, w: 0 }); Sim.fx('lifted', { by: n, to }); return; }
    if (B.bonk > 0 && o.c !== 'bowl') return;
    if (o.c === 'bowl') { Sim.fx('punched', { by: n, to, x: num(o.x) * 5, z: num(o.z) * 5, ko: 1 }); return; }
    const k = this.combo.get(to) || { n: 0, t: -9 }; k.n = G.time - k.t < 2.2 ? k.n + 1 : 1; k.t = G.time; const ko = k.n >= 3; if (ko) k.n = 0; this.combo.set(to, k); Sim.fx('punched', { by: n, to, x: +(num(o.x) * (ko ? 8 : 2.6)).toFixed(2), z: +(num(o.z) * (ko ? 8 : 2.6)).toFixed(2), ko: ko ? 1 : 0 });
  },
  step(dt) {
    const S = G.S; if (!G.net || !G.me || !S) return; if (!S.carry) S.carry = [];
    for (const [a, b] of S.carry.slice()) { const A = this.who(a), B = this.who(b), q = this.car.get(a) || { t: 0, w: 0 }; this.car.set(a, q); q.t += dt; if (!A || !B || A.seat >= 0 || B.seat >= 0 || A.bonk > 0 || Sim.dead || q.t > 7) { this.free(a); if (B) Sim.fx('tossed', { by: a, to: b, x: 0, y: 1, z: 0, d: 1, s: q.t > 7 ? 1 : 0 }); } }
    if (!G.players.size || !this.on()) return;
    for (const c of cargo) { if (c.held || !c.thrT || G.time - c.thrT > 1.5) continue; const v = c.body.velocity, p = c.body.position; if (Math.hypot(v.x, v.y, v.z) < 4) continue; for (const [n, r] of [[G.myNid(), G.me], ...G.players]) { if (n === c.thrBy || r.f !== c.frame || r.bonk > 0 || r.seat >= 0 || Math.hypot(r.pos.x - p.x, r.pos.z - p.z) > 0.7 || p.y < r.pos.y - 0.1 || p.y > r.pos.y + 1.9) continue; const L = Math.hypot(v.x, v.z) || 1; Sim.fx('punched', { by: c.thrBy, to: n, x: +(v.x / L * 4).toFixed(2), z: +(v.z / L * 4).toFixed(2), ko: 1, w: c.type }); c.thrT = 0; v.x *= -0.3; v.z *= -0.3; break; } }
  },
};
