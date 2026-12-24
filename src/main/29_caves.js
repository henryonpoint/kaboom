// The caverns under the map: one cave world that every surface entrance leads to, with a game in each side cavern.
// It sits far off the map (z above CAVE_Z), so nothing on the surface can touch it. Shape, floor and walls all come from one formula
// (Cave.air), so what you see is what you bump into. The host keeps score in S.cv; cart and soup runs are played on your own machine.
const CZ = 6000, SOUP_Y = -0.9;
const CART = { R: 112, L: TAU * 112, lane: 1.7, v: 15.5 };
const BOWL = { x0: 49, pin: 70, end: 78.5, hw: 4.1, frames: 5 };
const MOLES = { x: 28, z: 48, holes: Array.from({ length: 9 }, (_, i) => (i < 6 ? [28 + Math.cos(i / 6 * TAU + 0.3) * 6.6, 48 + Math.sin(i / 6 * TAU + 0.3) * 6.6] : [28 + Math.cos((i - 6) / 3 * TAU + 0.9) * 2.9, 48 + Math.sin((i - 6) / 3 * TAU + 0.9) * 2.9])), time: 45, btn: [21.6, 38.6] };
const CHOIR = { x: -28, z: 48, at: Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + 0.52; return [-28 + Math.cos(a) * 5.6, 48 + Math.sin(a) * 5.6]; }), note: [0, 3, 5, 7, 10, 12], max: 12 };
// what floats in the soup. m: how it moves. Everybody works it out from the clock.
const SOUP = [
  { k: 'cracker', x: -54, z: 0, r: 1.8 }, { k: 'carrot', x: -58.2, z: 0, r: 1.75, m: 'z', a: 3.2, w: 0.8 }, { k: 'carrot', x: -62.4, z: 0, r: 1.75, m: 'z', a: 3.4, w: -0.9, p: 1 },
  { k: 'dumpling', x: -66.3, z: -2.2, r: 1.6, m: 'y', w: 1.0, p: 0 }, { k: 'dumpling', x: -66.3, z: 2.2, r: 1.6, m: 'y', w: 1.0, p: 3.1 }, { k: 'cracker', x: -70.4, z: 0, r: 1.7, m: 'z', a: 4.2, w: 1.05 },
  { k: 'pea', x: -74, z: -1.3, r: 1.25 }, { k: 'pea', x: -76.6, z: 1.2, r: 1.25, m: 'y', w: 1.3, p: 2 }, { k: 'carrot', x: -80.2, z: 0, r: 1.75, m: 'z', a: 3.4, w: 1.2 },
];
const CAVE_GAMES = { bowl: 'KaBowl', mole: 'Mole Patrol', sing: 'Crystal Choir', soup: 'The Floor Is Soup', cart: 'Rickety Rails' };
const Cave = {
  solids: [], ins: [], balls: [], moles: new Map(), spawnT: 0, idle: 0,
  at(p) { return p.z > CAVE_Z; },
  fresh: () => ({ bowl: { f: 1, r: 0, dn: 0, sc: 0 }, mole: { e: 0, sc: 0 }, sing: { ph: 0, n: 0, i: 0, seq: [], t: 0 } }),
  // ---- the shape. Here x and z are cave coordinates (z without CZ).
  rr(a) { return CART.R + 5 * Math.sin(5 * a); },
  ry(s) { return 6 * (Math.cos(6 * Math.PI * s / CART.L) - 1); },
  sOf(x, z) { let a = Math.atan2(z, x) + Math.PI / 2; if (a < 0) a += TAU; return a * CART.R; },
  gapAt(s) { let k = 0; for (const q of (this.gaps ||= this.course.filter((c) => c.k === 'g'))) if (Math.abs(s - q.s - q.w / 2) < 4) k = Math.max(k, smooth(-0.6, 0.6, s - q.s) * (1 - smooth(q.w - 0.6, q.w + 0.6, s - q.s))); return k; },
  wide(s) { const u = s / CART.L; return 4.7 + 6 * Math.max(envl(0.25, 0.28, 0.33, 0.36, u), envl(0.58, 0.61, 0.66, 0.69, u), envl(0.83, 0.85, 0.89, 0.91, u)); },
  floor0(x, z) {
    const r = Math.hypot(x, z); let h = r < 42 ? 0.3 * vnoise(x * 0.12 + 5, z * 0.12) * smooth(40, 32, r) : 0; if (x < -50 && x > -84.5 && Math.abs(z) < 16) h = lerp(h, -4, smooth(-50.6, -51.5, x) * smooth(-84.2, -83.3, x));
    if (r > 99) { const s = this.sOf(x, z), g = r > 103 ? this.gapAt(s) : 0; h = lerp(h, this.ry(s) - g * 4.5, smooth(99, 102.5, r)); } return h;
  },
  air: (() => {
    const L = [sdEll([0, 1, 0], [23, 13, 23]), sdEll([67, 1, 0], [27, 9.5, 11]), sdEll([28, 1, 48], [16.5, 10, 16.5]), sdEll([-28, 1, 48], [14.5, 12, 14.5]), sdEll([-67, 1, 0], [28, 12, 13.5]), sdEll([0, 1, -51], [11, 9, 13]), sdEll([0, 1, -93], [16, 9, 12.5]),
      sdCap([15, 1.7, 0], [48, 1.7, 0], 3.3, 3.6), sdCap([-15, 1.7, 0], [-46, 1.7, 0], 3.3, 3.6), sdCap([9, 1.7, 16], [22, 1.7, 38], 3.2, 3.4), sdCap([-9, 1.7, 16], [-22, 1.7, 38], 3.2, 3.4), sdCap([0, 1.7, -15], [0, 1.7, -88], 3.2, 3.4)];
    const f = blend(L, 4); return function (x, y, z) {
      const r = Math.hypot(x, z); let d = r < 114 ? f(x, y, z) : 1e3; if (r > 86) { const a = Math.atan2(z, x), s = this.sOf(x, z); d = smin(d, Math.hypot(r - this.rr(a), y - this.ry(s) - 1.7) - this.wide(s), 3); }
      return d + (0.75 * vnoise(x * 0.23 + y * 0.13, z * 0.23 - y * 0.17) + 0.32 * vnoise(x * 0.62 + 9, z * 0.62 + y * 0.5));
    };
  })(),
  roof(x, z) { const f = this.floor0(x, z); for (let y = f + 2; y < f + 18; y += 0.4) if (this.air(x, y, z) > 0) return y; return f + 18; },
  // called by groundAt for anything down here
  floor(x, z, y = 1e9) { const g = this.floor0(x, z - CZ), i = this.on(x, z, y); return i < 0 ? g : Math.max(g, this.plat(i)[1]); },
  plat(i, t = G.time) { const q = SOUP[i], w = Math.sin(t * (q.w || 1) + (q.p || 0)); return [q.x, -0.16 + 0.05 * Math.sin(t * 1.7 + i) - (q.m === 'y' ? 2.1 * smooth(0.35, 0.8, w) : 0), q.z + (q.m === 'z' ? q.a * w : 0)]; },
  on(x, z, y) { if (x > -51 || x < -84) return -1; for (let i = 0; i < SOUP.length; i++) { const q = SOUP[i], p = this.plat(i), dx = x - p[0], dz = z - CZ - p[2]; if ((q.k === 'cracker' ? Math.max(Math.abs(dx), Math.abs(dz)) : Math.hypot(dx, dz)) < q.r + 0.12 && y > p[1] - 0.5) return i; } return -1; },
  // ---- one step of somebody on foot down here
  walk(m, dt) {
    const p = m.pos, t = G.time; if (m.gr && m.pl >= 0) { const a = this.plat(m.pl, t), b = this.plat(m.pl, m.plT); p.x += a[0] - b[0]; p.z += a[2] - b[2]; p.y += Math.min(0, a[1] - b[1]); }
    m.walk(dt, m.gr); m.vel.y -= 15 * dt; if (m.gr) m.jump(6.2); p.x += m.vel.x * dt; p.z += m.vel.z * dt; p.y += m.vel.y * dt;
    for (let k = 0; k < 3; k++) { const x = p.x, z = p.z - CZ, y = Math.max(p.y, this.floor0(x, z)) + 1.1, d = this.air(x, y, z) + 0.6; if (d <= 0) break; const e = 0.3, gx = this.air(x + e, y, z) - this.air(x - e, y, z), gz = this.air(x, y, z + e) - this.air(x, y, z - e), l = Math.hypot(gx, gz) || 1; p.x -= gx / l * d; p.z -= gz / l * d; }
    if (p.z - CZ < -103.2 && p.z - CZ > -112) p.z = CZ - 103.2; // the platform edge: rails are for carts
    for (const s of this.solids) { const dx = p.x - s.x, dz = p.z - CZ - s.z, r = s.r + P_R; if (Math.abs(dx) > r || Math.abs(dz) > r || p.y > (s.h || 9)) continue; const d = Math.hypot(dx, dz); if (d < r) { p.x += dx / (d || 1) * (r - d); p.z += dz / (d || 1) * (r - d); } }
    const x = p.x, z = p.z - CZ; m.pl = this.on(p.x, p.z, p.y); m.plT = t; const g = m.pl >= 0 ? this.plat(m.pl)[1] : this.floor0(x, z); m.gr = false; if (p.y <= g) { p.y = g; m.vel.y = Math.max(0, m.vel.y); m.gr = true; }
    if (x < -50 && x > -85) { const bank = m.gr && m.pl < 0; if (p.y < SOUP_Y - 0.35 && x < -51 && x > -83.8) { FX.play({ k: 'cv', w: 'dunk', x: p.x, z: p.z }); p.set(-47.5, 0.6, CZ); m.vel.set(0, 3, 0); m.bonk = 0.6; m.pl = -1; m.soup = 0; m.shake = 0.6; } else if (x < -51.6 && !m.soup && x > -56) m.soup = t; else if (bank && x < -83.4 && m.soup) { act({ c: 'cave', g: 'soup', n: +(t - m.soup).toFixed(1) }); m.soup = 0; } } else if (x > -50) m.soup = 0;
  },
  // ---- mine cart. The course is the same for everybody, every time.
  course: (() => { // k: r rock on a lane, g gap in the track, d gem. s: metres along, l: lane -1 0 1
    const R = RNG(20261224), C = []; let s = 46; while (s < CART.L - 46) { const u = R(), free = Math.floor(R() * 3) - 1; if (u < 0.27) { C.push({ k: 'g', s, w: 4.2 }); for (let i = 0; i < 3; i++) C.push({ k: 'd', s: s - 3 + i * 4, l: free, y: i === 1 ? 1.75 : 1.2 }); } else { for (const l of [-1, 0, 1]) if (l !== free && (u < 0.72 || R() < 0.5)) C.push({ k: 'r', s, l }); for (let i = 0; i < 4; i++) C.push({ k: 'd', s: s - 4.5 + i * 3, l: free, y: 0 }); } s += 19 + R() * 5; }
    return C;
  })(),
  rail(s, o, out) { const a = -Math.PI / 2 + s / CART.R, r = this.rr(a) + o; return out.set(Math.cos(a) * r, this.ry(((s % CART.L) + CART.L) % CART.L), CZ + Math.sin(a) * r); },
  heading(s) { const a = this.rail(s - 0.5, 0, _v), x = a.x, z = a.z, b = this.rail(s + 0.5, 0, _w); return Math.atan2(-(b.x - x), -(b.z - z)); },
  riding(p) { return this.at(p) && Math.hypot(p.x, p.z - CZ) > 103.6; },
  board(m) { m.cart = { s: 0, l: 0, o: 0, y: 0, vy: 0, v: 2, n: 0, got: new Set(), side: 0, t: 0, h: this.heading(0), safe: 0 }; m.yaw = m.cart.h; m.pitch = -0.08; m.vel.set(0, 0, 0); m.bonk = 0; m.emo = 0; FX.play({ k: 'cv', w: 'go' }); },
  ride(m, dt) {
    const c = m.cart, W = c.s; c.t += dt; c.safe -= dt; const x = m.move.x > 0.5 ? 1 : m.move.x < -0.5 ? -1 : 0; if (x && x !== c.side && c.y < 0.8) { const l = clamp(c.l + x, -1, 1); if (l !== c.l) { c.l = l; Snd.play('clunk', 0.6); } } c.side = x; const o0 = c.o; c.o = damp(c.o, c.l * CART.lane, 11, dt);
    if (m.wantJump && c.y <= 0) { c.vy = 6.4; Snd.play('hop'); } m.wantJump = false; c.vy -= 15 * dt; c.y += c.vy * dt; if (c.y < 0) { if (c.vy < -3) Snd.play('thud', 0.35); c.y = 0; c.vy = 0; }
    const slope = this.ry(Math.min(c.s + 1, CART.L)) - this.ry(c.s), end = c.s > CART.L - 26; c.v = damp(c.v, end ? 5 : CART.v - slope * 26, end ? 1.6 : 1.1, dt); c.s += c.v * dt;
    const lose = (n, why) => { const k = Math.min(n, c.n); c.n -= k; c.v = 6; c.safe = 1; m.shake = 1; FX.play({ k: 'cv', w: why, n: k }); };
    this.course.forEach((q, i) => { const d = q.s - c.s; if (d > 3 || d < -7) return; if (q.k === 'd') { if (!c.got.has(i) && Math.abs(d) < 0.9 && Math.abs(c.o - q.l * CART.lane) < 0.8 && Math.abs(c.y - q.y) < 1.35) { c.got.add(i); c.n++; FX.play({ k: 'cv', w: 'gem', n: c.n }); } } else if (q.k === 'r') { if (c.safe <= 0 && Math.abs(d) < 0.8 && Math.abs(c.o - q.l * CART.lane) < 0.95 && c.y < 0.85) { c.got.add(i); lose(3, 'crash'); } } else if (c.safe <= 0 && W >= q.s && c.s < q.s + q.w && c.y <= 0.02) { c.s = q.s + q.w + 0.4; c.y = 0.5; c.vy = 3; lose(5, 'drop'); } });
    this.rail(c.s, c.o, m.pos); m.pos.y += c.y + 0.34; const h = this.heading(c.s); m.yaw += angDiff(c.h, h); c.h = h; m.tilt = (c.o - o0) / Math.max(dt, 0.001) * 0.02; m.gr = false; m.pl = -1;
    if (c.s >= CART.L - 1) { m.cart = null; act({ c: 'cave', g: 'cart', n: c.n }); m.pos.set(3, 0.1, CZ - 101); m.vel.set(0, 0, 0); }
  },
  gems() { return this.course.filter((q) => q.k === 'd').length; },
  // ---- what can be used from here
  targets(m, L) {
    const p = m.pos, x = p.x, z = p.z - CZ, S = G.S.cv, nr = (a, b, r) => Math.hypot(x - a, z - b) < r, it = (a, y, b, label, go, far = 4) => L.push({ p: [a, y, CZ + b], label, go, far });
    if (m.cart) return L; if (nr(0, 17, 5)) it(0, 1.3, 17.6, 'Ride the lift back up', () => this.up(m), 5);
    if (x > 43 && x < 50.4 && Math.abs(z) < 5.5 && !this.rolling()) L.push({ p: null, label: 'Roll a bomb where you look', go: () => this.bowl(m) });
    if (nr(...MOLES.btn, 3.6) && G.time > S.mole.e) it(MOLES.btn[0], 1.1, MOLES.btn[1], 'Start Mole Patrol', () => act({ c: 'cave', g: 'mole', go: 1 }));
    if (nr(CHOIR.x, CHOIR.z, 5)) { if (!S.sing.ph) L.push({ p: null, label: 'Ask the crystals to sing', go: () => act({ c: 'cave', g: 'sing', go: 1 }) }); if (S.sing.ph === 2) CHOIR.at.forEach((a, i) => it(a[0], 1.5, a[1], 'Tap this crystal', () => this.tap(i), 9)); }
    if (x < -83 && nr(-88, 0, 6)) it(-88.4, 1.2, 0, 'Ring the bell and ride the pepper geyser home', () => { FX.play({ k: 'cv', w: 'geyser', x: p.x, z: p.z }); p.set(-46.5, 3.5, CZ); m.vel.set(4, 3, 0); }, 6);
    if (nr(0, -101, 5)) it(0, 0.9, -105, 'Ride the mine cart', () => this.board(m), 6); return L;
  },
  tap(i) { if (G.time - (this.tapT || -9) < 0.16) return; this.tapT = G.time; act({ c: 'cave', g: 'sing', i }); },
  rolling() { return this.balls.length > 0; },
  bowl(m) { const l = m.lookW(V3()), a = clamp(Math.atan2(l.z, l.x), -0.42, 0.42); act({ c: 'cave', g: 'bowl', z: +(m.pos.z - CZ).toFixed(2), a: +a.toFixed(3) }); },
  // click or tap: whack the nearest mole in front of you, tap the crystal you are looking at, or roll
  click(m) {
    if (m.cart) return true; const x = m.pos.x, z = m.pos.z - CZ, l = m.look(V3()); if (Math.hypot(x - MOLES.x, z - MOLES.z) < 14) { FX.play({ k: 'swing' }); let b = -1, bd = 3.3; for (const [i, q] of this.moles) { if (q.t1 < G.time || q.hit) continue; const h = MOLES.holes[i], dx = h[0] - x, dz = h[1] - z, d = Math.hypot(dx, dz), f = (dx * l.x + dz * l.z) / ((d || 1) * (Math.hypot(l.x, l.z) || 1)); if (d < bd && (f > 0.35 || d < 1.2)) { bd = d; b = i; } } if (b >= 0) { act({ c: 'cave', g: 'mole', i: b }); return true; } return !G.players.size; }
    const t = m.target; if (t && t.go && !t.mate && (t.label === 'Tap this crystal' || t.label.startsWith('Roll a bomb'))) { t.go(); return true; } return false;
  },
  text(m) {
    const S = G.S.cv, x = m.pos.x, z = m.pos.z - CZ, T = G.time; if (m.cart) return 'Gems ' + m.cart.n + ' of ' + this.gems() + (m.cart.s < 60 ? (IS_TOUCH ? '. Stick left and right, Jump over gaps' : '. A and D change track, Space jumps the gaps') : '');
    if (x > 40 && Math.abs(z) < 12) return 'KaBowl, frame ' + S.bowl.f + ' of ' + BOWL.frames + ', roll ' + (S.bowl.r + 1) + ' of 2, score ' + S.bowl.sc; if (Math.hypot(x - 28, z - 48) < 18) return S.mole.e > T ? 'Moles ' + S.mole.sc + ', ' + Math.ceil(S.mole.e - T) + ' s' : 'Mole Patrol. Press the red button, then ' + (IS_TOUCH ? 'tap Whack' : 'click') + ' to bonk moles';
    if (Math.hypot(x + 28, z - 48) < 16) return S.sing.ph === 1 ? 'Listen. Song of ' + S.sing.seq.length : S.sing.ph === 2 ? 'Your turn. ' + S.sing.i + ' of ' + S.sing.seq.length : 'Crystal Choir. Stand in the middle and repeat the song'; if (x < -44 && Math.abs(z) < 15) return m.soup ? 'Soup time ' + (T - m.soup).toFixed(1) + ' s' : 'The Floor Is Soup. Jump across without falling in';
    return '';
  },
  // ---- getting in and out. Where you are is just your position, so nothing has to be sent.
  down(m, i) { if (m.holding()) { UI.toast('Put that down first. The lift is fussy.'); return; } this.from = i; const go = () => { if (G.me !== m) return; m.toW(); m.tool = ''; m.fish = null; m.emo = 0; m.cart = null; m.soup = 0; m.pl = -1; m.pos.set((Math.random() - 0.5) * 3, 0.4, CZ + 13.4); m.vel.set(0, 0, 0); m.yaw = 0; m.pitch = 0.04; act({ c: 'cave', g: 'hi' }); }; if (typeof CaveArt === 'undefined') go(); else CaveArt.fade(go); },
  up(m) { const e = this.ins[this.from || 0]; CaveArt.fade(() => { if (G.me !== m) return; m.cart = null; if (Math.hypot(e.x - Vehicle.pos.x, e.z - Vehicle.pos.z) > 110) { m.climbIn(); return; } m.pos.set(e.x + e.fx * 4, e.y + 0.4, e.z + e.fz * 4); m.pos.y = groundAt(m.pos.x, m.pos.z) + 0.2; m.vel.set(0, 0, 0); m.yaw = Math.atan2(-e.fx, -e.fz); m.pitch = 0; }); },
  // ---------------------------------------------------------------- the host's side
  who(from) { const n = G.net ? G.net.keyNid(from) : 1, r = G.players.get(n); return { by: n, nm: r ? r.name : Settings.name }; },
  done(g, n, pay, from) { if (pay > 0) Side.pay(Math.round(pay), CAVE_GAMES[g]); Sim.fx('cv', { w: 'done', g, n, ...(from === undefined ? { by: 0 } : this.who(from)) }); },
  cmd(from, o) {
    const S = G.S; if (!S.cv) S.cv = this.fresh(); const C = S.cv, T = G.time;
    if (o.g === 'hi') { if (!C.hi) { C.hi = 1; Sim.say('You are WHERE? Under the ground? I am not putting that on the insurance form. There is a bowling alley? Fine. Ten minutes.', 'cave', 1); } return; }
    if (o.g === 'cart') { const n = clamp(o.n | 0, 0, this.gems()); this.done('cart', n, n * 2 + 5, from); }
    if (o.g === 'soup') { const n = +o.n; if (!(n > 3)) return; this.done('soup', n, clamp(140 - n * 2, 30, 110), from); }
    if (o.g === 'bowl') { if (this.rolling() || !Number.isFinite(o.z + o.a)) return; const b = { x: BOWL.x0, z: clamp(o.z, -3.4, 3.4), a: clamp(o.a, -0.42, 0.42), t: 0 }; this.addBall(b); Sim.fx('cv', { w: 'roll', x: b.x, z: b.z, a: b.a }); }
    if (o.g === 'mole') { if (o.go) { if (T < C.mole.e) return; C.mole = { e: +(T + MOLES.time).toFixed(2), sc: 0 }; this.moles.clear(); this.spawnT = 1; Sim.fx('cv', { w: 'mstart' }); return; } const q = this.moles.get(o.i | 0); if (T > C.mole.e || !q || q.hit || q.t1 < T - 0.25) return; q.hit = 1; const n = [1, 3, -3][q.kd]; C.mole.sc = Math.max(0, C.mole.sc + n); Sim.fx('cv', { w: 'whack', i: o.i | 0, n }); }
    if (o.g === 'sing') { const q = C.sing; if (o.go) { if (q.ph) return; C.sing = { ph: 1, n: 0, i: 0, seq: [], t: 1.2 }; for (let i = 0; i < 3; i++) this.grow(C.sing); Sim.fx('cv', { w: 'listen' }); return; } if (q.ph !== 2) return; const i = clamp(o.i | 0, 0, 5); Sim.fx('cv', { w: 'note', i, ok: i === q.seq[q.i] ? 1 : 0 }); if (i !== q.seq[q.i]) { this.endSong(C); return; } q.i++; q.t = 9; if (q.i >= q.seq.length) { q.n++; if (q.n >= CHOIR.max) { this.endSong(C); return; } q.ph = 1; q.i = 0; q.t = 1.3; this.grow(q); Sim.fx('cv', { w: 'round', n: q.n }); } }
  },
  grow(q) { let i; do i = Math.floor(Math.random() * 6); while (q.seq.length && q.seq[q.seq.length - 1] === i); q.seq.push(i); },
  endSong(C) { const n = C.sing.n; C.sing = { ph: 0, n: 0, i: 0, seq: [], t: 0 }; this.done('sing', n, n * 12); },
  // the rack slides from side to side in the later frames
  rack(f, t = G.time) { return f < 3 ? 0 : Math.sin(t * (f < 5 ? 0.9 : 1.5)) * (f < 5 ? 1.4 : 1.9); },
  pins: [[0, 0], [1, -1], [1, 1], [2, -2], [2, 0], [2, 2], [3, -3], [3, -1], [3, 1], [3, 3]].map(([a, b]) => [BOWL.pin + a * 1.3, b * 0.72]),
  addBall(b) { b.vx = Math.cos(b.a) * 17; b.vz = Math.sin(b.a) * 17; b.t = 0; b.fuse = -1; this.balls = [b]; return b; },
  // everybody rolls the ball themselves; only the host says what it did
  stepBalls(dt, host) {
    for (const b of this.balls.slice()) { b.t += dt; b.x += b.vx * dt; b.z += b.vz * dt; if (Math.abs(b.z) > BOWL.hw - 0.4) { b.z = Math.sign(b.z) * (BOWL.hw - 0.4); b.vz *= -0.85; if (b.cb) b.cb(); } if (!host) { if (b.t > 4) this.balls.length = 0; continue; }
      const C = G.S.cv, off = this.rack(C.bowl.f); if (b.fuse > 0) b.fuse -= dt; else if (this.pins.some((p, i) => !(C.bowl.dn & (1 << i)) && Math.hypot(p[0] - b.x, p[1] + off - b.z) < 0.85)) { b.fuse = 0.11; continue; }
      if ((b.fuse !== -1 && b.fuse <= 0) || b.x > BOWL.end - 1) { this.balls.length = 0; this.bang(C.bowl, b, off); } }
  },
  bang(B, b, off) {
    let hit = 0; this.pins.forEach((p, i) => { if (B.dn & (1 << i)) return; const d = Math.hypot(p[0] - b.x, p[1] + off - b.z); if (d < 2.5 || Math.random() < 1 - (d - 2.5) / 1.9) hit |= 1 << i; }); B.dn |= hit; const n = bitCount(hit), all = B.dn === 1023, strike = all && B.r === 0; B.sc += n + (strike ? 5 : 0); Sim.fx('cv', { w: 'bang', x: +b.x.toFixed(2), z: +b.z.toFixed(2), hit, n, s: strike ? 2 : all ? 1 : 0 }); G.S.booms++;
    if (all || B.r) { B.f++; B.r = 0; this.rackT = 1.6; } else B.r = 1; if (B.f > BOWL.frames) { const sc = B.sc; G.S.cv.bowl = { f: 1, r: 0, dn: 1023, sc: 0 }; this.rackT = 2.6; this.done('bowl', sc, sc * 3); }
  },
  step(dt) {
    const S = G.S; if (!S.cv) S.cv = this.fresh(); const C = S.cv, T = G.time; this.stepBalls(dt, true); if (this.rackT > 0 && (this.rackT -= dt) <= 0) { C.bowl.dn = 0; Sim.fx('cv', { w: 'rack' }); }
    if (C.mole.e) { if (T > C.mole.e) { const n = C.mole.sc; C.mole = { e: 0, sc: 0 }; this.moles.clear(); this.done('mole', n, n * 3); } else if ((this.spawnT -= dt) < 0) { const k = 1 - (C.mole.e - T) / MOLES.time, crew = clamp(S.crew || 1, 1, 4); this.spawnT = lerp(0.95, 0.5, k) / (0.6 + crew * 0.4); const free = MOLES.holes.map((_, i) => i).filter((i) => { const q = this.moles.get(i); return !q || q.t1 < T - 0.4; }); if (free.length) { const i = pick(free), u = Math.random(), kd = u < 0.14 ? 1 : u < 0.32 ? 2 : 0, d = lerp(1.9, 1.15, k) * (kd === 1 ? 0.75 : kd === 2 ? 1.2 : 1); this.up_(i, kd, d); Sim.fx('cv', { w: 'mole', i, kd, d: +d.toFixed(2) }); } } }
    const q = C.sing; if (q.ph === 1 && (q.t -= dt) <= 0) { if (q.i < q.seq.length) { Sim.fx('cv', { w: 'note', i: q.seq[q.i], ok: 2 }); q.i++; q.t = lerp(0.62, 0.36, Math.min(1, q.n / 8)); } else { q.ph = 2; q.i = 0; q.t = 10; Sim.fx('cv', { w: 'turn' }); } } else if (q.ph === 2) { q.t = +(q.t - dt).toFixed(4); if (q.t < 0) this.endSong(C); }
  },
  up_(i, kd, d) { this.moles.set(i, { kd, t0: G.time, t1: G.time + d, hit: 0 }); },
};
// ---- surface entrances: a clear, level spot close to each of these places, turned to face the way in
{
  const want = [[HUBS[0].x + 34, HUBS[0].z - 20, 'Campground Hole'], [370, -600, 'Pickle Jar Mine'], [-80, -560, 'Pickle Creek'], [1240, -430, 'Dusty Gulch'], [HUBS[3].x - 6, HUBS[3].z + 40, 'Bargain Runway'], [2530, -360, 'Fishwick'], [-1330, 250, 'Snowglobe Falls'], [4300, 60, 'Banana Bay']];
  const clear = (x, z, y) => { for (let a = 0; a < 8; a++) for (const r of [2.4, 5]) if (Math.abs(groundAt(x + Math.cos(a / 8 * TAU) * r, z + Math.sin(a / 8 * TAU) * r) - y) > (r > 3 ? 1.1 : 0.5)) return false; if (y < 1.5 && hasWater(x, z)) return false; const q = roadAt(x, z); if (q && q.d < q.r.half + 6.5) return false; if (inCore(x, z) && Math.abs(z - pathZ(x)) < 11) return false; const busy = (L, m) => L.some((s) => Math.hypot(s.x - x, s.z - z) < (s.rad || s.r || 1) + m); return !busy(SOLIDS, 4.6) && !busy(TREES.filter((t) => Math.abs(t.x - x) < 9), 4.2) && !busy(ITEMS, 4.6) && !BARRELS.some((b) => Math.hypot(b.x - x, b.z - z) < 8) && !PLATFORMS.some((q) => x > q.x0 - 5 && x < q.x1 + 5 && z > q.z0 - 5 && z < q.z1 + 5); };
  for (const [cx, cz, n] of want) { let got = null; for (let r = 0; r < 90 && !got; r += 2.5) for (let k = 0, N = Math.max(1, Math.round(r * 1.6)); k < N && !got; k++) { const a = k / N * TAU + 0.4, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = groundAt(x, z); if (clear(x, z, y)) got = [x, z, y]; } if (!got) continue; const [x, z, y] = got, near = roadAt(x, z), tx = inCore(x, z) ? x : cx, tz = inCore(x, z) ? pathZ(x) : cz, l = Math.hypot(tx - x, tz - z) || 1; Cave.ins.push({ x, z, y, n, fx: (tx - x) / l, fz: (tz - z) / l, near: !!near }); }
  for (const e of Cave.ins) SOLIDS.push({ t: 'cyl', x: e.x - e.fx * 0.9, z: e.z - e.fz * 0.9, y: e.y + 1.4, r: 1.9, h: 3.4, rad: 1.9 });
}
