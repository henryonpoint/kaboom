// The host's game rules: shared crew state, transformation, damage, cargo, checkpoints and disasters.
// G.S is the whole shared state. It is plain JSON, so it can be sent as is and a new host can carry on from it.
const SEATS = [[-0.8, FLOOR, -2.85, 0], [0.8, FLOOR, -2.85, 0], [-1.1, FLOOR, -0.02, 0], [-1.1, FLOOR, -1.74, Math.PI]];
const PROB_SPOTS = { fire: [[1.33, -0.1, 2.75], [1.36, 0.2, -0.35], [-1.5, 0.5, 0.95], [0.2, 1.1, 3.2], [-1.2, -0.2, 3.3]], leak: [[0.5, FLOOR, -1.9], [0.1, FLOOR, -0.5], [0.5, FLOOR, 0.9], [0.2, FLOOR, 2.2], [0.3, FLOOR, 3.6]] };
const TF_TIME = 2.2;
const newState = () => ({ form: 'rv', tf: null, hp: 100, fuel: 100, water: 0, health: 100, stam: 100, cp: 0, burgers: 3, coffee: 3, kits: 2, gate: 0, door: 1, probs: [], cake: 100, tips: 0, winch: { f: null, r: null }, anchor: false, gear: 1, auto: true, viol: 0, cruise: false, stall: 0, cough: 0, gust: 0, won: 0, t0: 0, rings: 0, octo: null, crew: 1, falls: 0, booms: 0, rub: 0, up: { eng: 0, tank: 0, arm: 0, boom: 0 }, found: 0, gn: 0, shacks: 0, job: null, done: 0, sky: null, skyWon: 0, octoRan: 0, carry: [], paint: 0, fish: 0, hitch: null, riders: 0, ufo: null, ufos: 0, radio: 1, home: -1, q: null, qDone: 0, cv: Cave.fresh() });
const LINES = {
  start: "KaBoom Moving and Storage, this is Doreen. One cake. One grandma. She turns one hundred today. Do not drop it.",
  hub1: 'Tunnel cleared! That is Goose Lake ahead. Try the boat button before you get wet. Or after. I am not your mother.',
  hub2: 'Nice paddling. Runway ahead, then the Big Nope. No bridge, no road, no refunds. You will need wings. I loaded some bowling balls.',
  hub3: 'You landed! On purpose! Magnet Mile is next, so pack the wings away. I put chickens in the back. Do not ask.',
  hub4: 'Barnacle Harbor! Last stretch is ocean. Something big lives out there and it hates honking. Also: spicy barrel. Be gentle.',
  win: 'You made it! Grandma is crying. Happy crying, I think. The cake is... well, it is technically still a cake.',
};
const Sim = {
  acc: 0, pend: [], inputs: null, seatOf: new Map(), horn: 0, warn: {}, skipT: 0, spawnT: 0, hornN: 0, toFell: [], blasts: [], lobT: 0,
  crewScale() { return [0.45, 0.45, 0.7, 0.9, 1][clamp(G.S.crew, 0, 4)]; },
  fx(k, d = {}, local) { const e = { k, ...d }; FX.play(e); if (!local && G.net) G.net.sendFx(e); },
  say(text, tag, gap = 14) { const now = G.time; if (tag) { if (now - (this.warn[tag] || -99) < gap) return; this.warn[tag] = now; } this.fx('say', { s: text }); },
  start(cp = 0, spot = -1) {
    G.S = newState(); this.blasts = []; this.dead = 0; for (const b of BARRELS) b.gone = 0; for (const c of cargo.slice()) dropCargo(c); this.warn = {}; this.fireT = G.time - 25; G.S.t0 = G.time;
    Hitch.cool = 20; Hitch.talk = 0; Ufo.cool = 25; if (!Vehicle.body) Vehicle.init();
    makeCargo('cake', 'v', ...CAKE_AT); makeCargo('duck', 'v', 0.6, -0.2, 3.2); makeCargo('crate', 'v', 0.1, -0.2, 3.4);
    G.S.cp = cp; for (let i = 1; i <= cp; i++) this.loadout(i); if (spot >= 0) { G.S.home = spot; if (cp > 4) G.S.won = 1; } Quest.reset(); this.respawn(true, spot >= 0);
  },
  respawn(quiet, away) {
    const S = G.S, vx = Vehicle.pos ? Vehicle.pos.x : 0, far = S.home >= 0 && (away || vx < -950 || vx > 3700) && PLACES[S.home], sp = far && Quest.spot(far), h = sp ? { x: sp[0], z: sp[1], form: 'rv' } : HUBS[S.cp]; S.form = h.form; S.tf = null; S.hp = Math.max(60, S.hp); S.fuel = 100; S.water = 0; S.viol = 0; S.stall = 0; S.probs = []; S.winch = { f: null, r: null }; S.anchor = false; S.health = 100; S.gear = 1; S.octo = null; S.cruise = false;
    Vehicle.setWing(h.form === 'plane'); Vehicle.place(h.x, groundAt(h.x, h.z, sp ? undefined : 60) + 1.9, h.z, sp ? sp[2] : -Math.PI / 2); this.skipT = 0; Vehicle.in.thr = 0;
    for (const c of cargo) { c.held = 0; if (c.type === 'rock') continue; if (c.type === 'bomb' || c.type === 'snow') { c.gone = 1; continue; } this.toCabin(c, c.type === 'cake' ? CAKE_AT[0] : (Math.random() - 0.3) * 0.9, c.type === 'cake' ? 0.3 : 0, c.type === 'cake' ? CAKE_AT[2] : 2.3 + Math.random() * 1.5); }
    if (!quiet) { S.falls++; this.fx('respawn', {}); } else this.fx('respawn', { q: 1 });
  },
  // ---------------------------------------------------------------- explosions
  // One function moves everything: the vehicle (off centre, so it tumbles), loose cargo, boulders, trees, barrels and crew.
  explode(x, y, z, pow = 1, why = 'bomb') {
    const S = G.S, V = Vehicle; if (why === 'bomb') pow *= 1 + 0.28 * S.up.boom; const R = 11 * Math.sqrt(pow); S.booms++; Side.blast(x, y, z, R); Ufo.blast(x, y, z, R); Quest.blast(x, y, z, R); if (why !== 'fire' && Math.hypot(x - V.pos.x, z - V.pos.z) < 70) Hitch.shock('boom', 1);
    const push = (px, py, pz, k) => { _v.set(px - x, py - y, pz - z); const d = _v.length(), f = clamp(1 - d / R, 0, 1); if (f <= 0) return 0; _v.y += 1.6 + d * 0.25; _v.normalize().multiplyScalar(k * pow * f); return f; };
    let f = push(V.pos.x, V.pos.y, V.pos.z, 11);
    if (f) { const b = V.body; b.velocity.x += _v.x; b.velocity.y += _v.y; b.velocity.z += _v.z; _w.set(x - V.pos.x, 0, z - V.pos.z).normalize(); b.angularVelocity.x += -_w.z * f * pow * 1.5 + (Math.random() - 0.5) * f; b.angularVelocity.z += _w.x * f * pow * 1.5; b.angularVelocity.y += (Math.random() - 0.5) * 2 * f; this.damage(f * f * 20 * pow, 'blast'); if (f > 0.7 && Math.random() < 0.2 * this.crewScale()) this.addProblem('fire'); }
    for (const c of cargo) { const b = c.body; if (c.type === 'bomb') { if (c.fuse > 0.15 && Math.hypot(b.position.x - x, b.position.z - z) < R && c.frame === 'w') c.fuse = 0.15; continue; }
      if (c.type === 'rock' && Math.hypot(b.position.x - x, b.position.y - y, b.position.z - z) < 4.6 * Math.sqrt(pow)) { c.gone = 1; this.fx('shatter', { x: +b.position.x.toFixed(1), y: +b.position.y.toFixed(1), z: +b.position.z.toFixed(1) }); continue; }
      if (c.frame === 'w') { if (push(b.position.x, b.position.y, b.position.z, c.type === 'rock' ? 19 : 15)) { b.velocity.x += _v.x; b.velocity.y += _v.y; b.velocity.z += _v.z; b.angularVelocity.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); if (c.type === 'cake') c.bump = 7; } }
      else if (f > 0.2) { b.velocity.y += 5 * f * pow; b.velocity.x += (Math.random() - 0.5) * 6 * f; b.velocity.z += (Math.random() - 0.5) * 6 * f; } }
    for (const c of cargo) if (Loot.can(c)) { const q = this.spot(c); if (Math.hypot(q.x - x, q.y - y, q.z - z) < R * (c.frame === 'v' ? 0.32 : 0.5)) c.pry = 1; } // a close bang is one way to open a crate
    const trees = []; for (const t of TREES) if (!t.down && Math.hypot(t.x - x, t.z - z) < R * 0.72 && Math.abs(t.y - y) < 12) { fellTree(t); trees.push(t.i); if (trees.length > 24) break; }
    const rocks = []; for (const r of ROCKS) if (!r.down && Math.hypot(r.x - x, r.z - z) < R * 0.5 + r.r * 0.6 && Math.abs(r.y - y) < 8) { fellTree(r); rocks.push(r.i); }
    BARRELS.forEach((b, i) => { if (!b.gone && Math.hypot(b.x - x, barrelY(b) - y, b.z - z) < R * 0.85) this.popBarrel(i, 0.1 + Math.random() * 0.22); });
    COWS.forEach((c, i) => { if (!c.hit && Math.hypot(cowX(c) - x, cowZ(c) - z) < R) this.fx('cow', { i }); });
    if (S.octo && Math.hypot(S.octo.x - x, S.octo.z - z) < 20) S.octo.h -= 2;
    this.fx('boom', { x: +x.toFixed(1), y: +y.toFixed(1), z: +z.toFixed(1), p: +pow.toFixed(2), tr: trees, rk: rocks, w: why });
  },
  popBarrel(i, delay) { const b = BARRELS[i]; if (b.gone) return; b.gone = 1; this.fx('barrel', { i }); this.blasts.push({ t: delay, x: b.x, y: barrelY(b), z: b.z, p: b.sea ? 0.8 : 1 }); },
  lob(from, o) { // the roof launcher: anybody in a seat can fire it
    if (this.dead || G.time - this.lobT < 0.55) return; this.lobT = G.time; const V = Vehicle, L = Math.hypot(o.x, o.y, o.z) || 1, p = V.toWorld(V3(0, 2.75, -1.2), V3()), c = makeCargo('bomb', 'w', p.x, p.y, p.z); c.fuse = 3.2; c.hot = 1; c.by = from;
    c.body.velocity.set(V.vel.x + o.x / L * 27, V.vel.y + o.y / L * 27 + 1.5, V.vel.z + o.z / L * 27); V.body.velocity.x -= o.x / L * 0.5; V.body.velocity.z -= o.z / L * 0.5; this.fx('lob', {});
  },
  stepBlasts(dt) {
    const V = Vehicle, S = G.S;
    for (const b of this.blasts.slice()) { b.t -= dt; if (b.t <= 0) { this.blasts.splice(this.blasts.indexOf(b), 1); this.explode(b.x, b.y, b.z, b.p, 'barrel'); } }
    BARRELS.forEach((b, i) => { if (!b.gone && Math.abs(b.x - V.pos.x) < 7 && Math.abs(b.z - V.pos.z) < 7) { V.toLocal(_v.set(b.x, barrelY(b), b.z), _w); if (Math.abs(_w.x) < 2.3 && Math.abs(_w.z) < 5.2 && Math.abs(_w.y) < 2.6 && (V.vel.length() > 2.5 || b.sea)) this.popBarrel(i, 0.04); } });
    if (this.toFell.length) { const tr = []; for (const t of this.toFell) if (fellTree(t)) tr.push(t.i); this.toFell.length = 0; if (tr.length) { this.fx('timber', { tr }); if (S.form === 'plane' && V.was) { V.body.velocity.set(V.was.v.x * 0.86, V.was.v.y * 0.86, V.was.v.z * 0.86); V.body.angularVelocity.set(V.was.w.x, V.was.w.y, V.was.w.z); } } } // wings go straight through trees
    for (const c of cargo.slice()) if (c.type === 'bomb' && c.fuse > 0 && !c.gone) {
      c.fuse -= dt; const b = c.body, p = b.position; let hit = c.fuse <= 0;
      if (c.hot && c.frame === 'w' && c.t > 0.12) { const g = groundAt(p.x, p.z, p.y + 1), w = waterAt(p.x, p.z, G.time); if (p.y < g + 0.45 || p.y < w + 0.2 || (c.bump > 1.5 && c.t > 0.2)) hit = true; for (const q of BARRELS) if (!q.gone && Math.hypot(q.x - p.x, barrelY(q) - p.y, q.z - p.z) < 1.6) hit = true; }
      if (hit) { c.gone = 1; const at = c.frame === 'v' ? V.toWorld(_v.set(p.x, p.y, p.z), V3()) : V3(p.x, p.y, p.z); dropCargo(c); this.explode(at.x, at.y, at.z, c.frame === 'v' ? 1.15 : 1); if (c.frame === 'v') this.say('Inside?! You set one off INSIDE?', 'inside', 12); }
    }
    RUBBLE.forEach((r, i) => { if (!(S.rub & (1 << i)) && Math.abs(V.pos.x - r.x) < 75) { S.rub |= 1 << i; for (let k = 0; k < 7; k++) { const row = k < 4 ? 0 : 1, z = r.z + (row ? (k - 5) * 2.8 : (k - 1.5) * 2.75), x = r.x + (k % 2) * 0.8; makeCargo('rock', 'w', x, groundAt(x, z) + 1.4 + row * 2.4, z); } this.say('Rockslide on the road. Good news: you have bombs. Company policy is to use them.', 'rub' + i, 30); } });
  },
  wreck(why) { if (this.dead) return; this.dead = 2.4; const P = Vehicle.pos; this.explode(P.x, P.y - 0.5, P.z, 1.6, 'wreck'); G.S.cake = Math.max(5, G.S.cake - 6); this.fx('wreck', { s: why }); },
  damage(n, why) { const S = G.S; if (S.won && Math.abs(Vehicle.pos.x - 3300) < 420) return; const was = S.hp; S.hp = clamp(S.hp - n * (S.crew <= 1 ? 0.6 : 0.85) * (1 - 0.2 * S.up.arm), 0, 100); if (was > 0 && S.hp <= 0) this.say('Engine is toast. Somebody fix the engine box in the back!', 'dead', 10); else if (was > 35 && S.hp <= 35) this.say('It is making the bad noise. Engine box, back right.', 'low', 20); },
  addProblem(t) { if (t === 'fire') { if (G.time - (this.fireT || -99) < 40) return; this.fireT = G.time; } const S = G.S, free = PROB_SPOTS[t].map((_, i) => i).filter((i) => !S.probs.some((p) => p.t === t && p.i === i)); if (!free.length || S.probs.length > 5) return; S.probs.push({ id: Math.random().toString(36).slice(2, 7), t, i: pick(free), v: 1 }); this.fx(t, {}); },
  // ---------------------------------------------------------------- transformation
  canFit(form) { // wings need elbow room
    if (form !== 'plane') return true; const p = Vehicle.pos;
    if (p.x > TUN.x0 - 5 && p.x < TUN.x1 + 5 && p.y < 16) return false;
    for (const s of _active) if (s.t !== 'sph' && Math.hypot(s.x - p.x, s.z - p.z) < (s.r || Math.min(s.hx, s.hz)) + 5.4 && Math.abs(s.y - p.y) < (s.h ? s.h / 2 : s.hy) + 1) return false;
    return true;
  },
  transform(form) {
    const S = G.S; if (!FORMS.includes(form) || this.dead) return;
    if (S.tf) { if (S.tf.to === form) return; S.tf = null; S.stall = 1; this.fx('jam', { s: 'Two buttons at once. It jammed.' }); return; } // interrupted by a crewmate
    if (S.form === form) { this.fx('nope', {}); return; }
    if (S.form === 'boat' && form === 'rv') S.water = Math.min(S.water, 0.15); S.tf = { to: form, t: 0, dur: TF_TIME * (S.water > 0.5 ? 1.4 : 1), bad: 0 };
    const V = Vehicle, risk = clamp((55 - S.hp) / 130, 0, 0.4) + (S.water > 0.6 ? 0.2 : 0) + (V.up && V.up.y < 0.6 ? 0.35 : 0) + (S.viol > 0.6 ? 0.3 : 0);
    if (!this.canFit(form)) S.tf.bad = 2; else if (Math.random() < risk) S.tf.bad = 1;
    this.fx('morph', { f: form });
  },
  stepTransform(dt) {
    const S = G.S, tf = S.tf; if (!tf) return; const was = tf.t; tf.t += dt;
    if (tf.bad && was < tf.dur * 0.55 && tf.t >= tf.dur * 0.55) { S.tf = null; S.stall = 1.2; this.damage(4); if (tf.bad === 1) this.addProblem('fire'); this.fx('jam', { s: tf.bad === 2 ? 'Not enough elbow room for wings here.' : 'Transformation failed. Something fell off.' }); return; }
    if (tf.t >= tf.dur) {
      const V = Vehicle; S.form = tf.to; S.tf = null; V.setWing(S.form === 'plane'); S.gear = 1; S.anchor = false; S.winch = { f: null, r: null };
      if (S.form === 'plane') V.in.thr = V.airborne ? 0.8 : 0; if (!V.airborne) V.body.velocity.y += 2.2; this.fx('morphed', { f: S.form });
      const z = gateAt(V.pos.x); if (S.form === 'plane') { if (z) this.say(z.why, 'plane' + z.id, 25); else if (!V.airborne) this.say('Wings out! Full throttle and a clear stretch. She lifts off by herself.', 'takeoff', 60); }
    }
  },
  shift(d, auto) { const S = G.S, g = clamp(S.gear + d, 1, 4); if (!auto) S.auto = false; if (g === S.gear) return; S.gear = g; Vehicle.shift = 0.32; this.fx('gear', {}); },
  // ---------------------------------------------------------------- crew commands (from this machine or over the network)
  cmd(from, o) {
    const S = G.S, V = Vehicle; if (!S || !o) return;
    const seat = this.seatOf.get(from);
    switch (o.c) {
      case 'seat': { if (o.i === -1) { this.seatOf.delete(from); break; } if (!SEATS[o.i]) break; for (const [k, v] of this.seatOf) if (v === o.i && k !== from) { this.fx('nope', {}); return; } this.seatOf.set(from, o.i); if (o.i === 0 && S.door) { S.door = 0; this.fx('gate', { o: 0 }); } break; }
      case 'form': this.transform(o.f); break;
      case 'gate': S.gate = S.gate ? 0 : 1; this.fx('gate', { o: S.gate }); break;
      case 'door': S.door = S.door ? 0 : 1; this.fx('gate', { o: 0 }); break;
      case 'horn': this.horn = 0.5; this.hornN++; Quest.honks++; this.fx('horn', {}); break;
      case 'gear': this.shift(o.d > 0 ? 1 : -1); break;
      case 'cruise': S.cruise = !S.cruise; this.fx('cruise', { o: S.cruise }); break;
      case 'anchor': S.anchor = !S.anchor; this.fx('anchor', { o: S.anchor }); break;
      case 'winch': this.winch(o.e === 'r' ? 'r' : 'f'); break;
      case 'fix': { const n = clamp(+o.n || 0, 0, 0.5) * (S.stam > 3 ? 1 : 0.4); S.stam = Math.max(0, S.stam - n * 3);
        if (o.p === 'bail') { S.water = Math.max(0, S.water - n * 0.16); this.fx('bail', {}); } else if (o.p === 'engine') { const kit = S.kits > 0 && S.hp < 97 && o.k; if (kit) { S.kits--; S.hp = Math.min(100, S.hp + 40); this.fx('fixed', {}); } else { if (Vehicle.vel.length() > 6 && !o.b) break; S.hp = Math.min(100, S.hp + n * 13); if (S.hp >= 100) this.fx('fixed', { d: 1 }); } } else { const p = S.probs.find((q) => q.id === o.p); if (p) { p.v -= n * 0.95; if (p.v <= 0) { S.probs.splice(S.probs.indexOf(p), 1); this.fx('fixed', {}); } } } break; }
      case 'spray': { this.fx('foam', { f: o.f, p: o.p, d: o.d, by: from }); if (!Array.isArray(o.q)) break; for (const id of o.q.slice(0, 6)) { const p = S.probs.find((q) => q.id === id && q.t === 'fire'); if (p && (p.v -= 0.34) <= 0) { S.probs.splice(S.probs.indexOf(p), 1); this.fx('fixed', { e: 1 }); } } break; }
      case 'eat': if (S.burgers > 0) { S.burgers--; S.health = Math.min(100, S.health + 35); this.fx('eat', { by: from }); } else this.fx('nope', {}); break;
      case 'drink': if (S.coffee > 0) { S.coffee--; S.stam = 100; this.fx('drink', { by: from }); } else this.fx('nope', {}); break;
      case 'stam': S.stam = clamp(S.stam - clamp(+o.n || 0, 0, 4), 0, 100); break;
      case 'ouch': S.health = Math.max(0, S.health - clamp(+o.n || 0, 0, 25)); if (S.health <= 0) this.wreck('The whole crew is seeing stars.'); break;
      case 'grab': { const c = cargo.find((q) => q.id === o.id); if (c && !c.held && !CARGO_TYPES[c.type].fixed) { for (const q of cargo) if (q.held === from) q.held = 0; c.held = from; this.fx('grab', { t: c.type }); } break; }
      case 'pry': { const c = cargo.find((q) => q.id === o.id); if (c && Loot.can(c) && G.time - (c.pt || -9) > 0.12) { c.pt = G.time; c.pry = (c.pry || 0) + 0.17; this.fx('pry', this.spot(c)); } break; }
      case 'throw': if (!Number.isFinite(o.x + o.y + o.z) || (o.v && !(o.v.length === 3 && Number.isFinite(o.v[0] + o.v[1] + o.v[2])))) break; for (const c of cargo) if (c.held === from) { c.held = 0; c.thrT = G.time; c.thrBy = G.net ? G.net.keyNid(from) : 0; const p = clamp(+o.p || 0, 0, 12), L = Math.hypot(o.x, o.y, o.z) || 1; c.body.velocity.set(o.x / L * p, o.y / L * p + (p > 1 ? 1.5 : 0), o.z / L * p); if (c.frame === 'w' && o.v) c.body.velocity.vadd(new CANNON.Vec3(...o.v), c.body.velocity); if (c.type === 'bomb' && !c.fuse) c.fuse = 2.4; this.fx('throw', { b: c.type === 'bomb' ? 1 : 0 }); } break;
      case 'punch': case 'lift': case 'toss': case 'wiggle': case 'bowl': Brawl.cmd(from, o); break;
      case 'shove': if (Brawl.on()) this.fx('shove', { to: o.to, x: +o.x || 0, z: +o.z || 0 }); break;
      case 'cow': this.fx('cow', { i: o.i }); break;
      case 'lob': if (seat !== undefined || from === 'me' && this.bot) this.lob(from, o); break;
      case 'bomb': { if (cargo.filter((q) => q.type === 'bomb').length > 9) break; const P = this.holder(from); if (!P) break; for (const q of cargo) if (q.held === from) q.held = 0; const c = makeCargo('bomb', P.f, P.h[0], P.h[1], P.h[2]); c.held = from; this.fx('grab', { t: 'bomb' }); break; }
      case 'fish': Fishing.cmd(from, o); break; case 'cave': Cave.cmd(from, o); break;
      case 'emote': this.fx('emote', { by: G.net ? G.net.keyNid(from) : 1, n: clamp(o.n | 0, 0, DANCES.length) }); break; case 'tune': S.radio = (S.radio + 1) % STATIONS.length; this.fx('tune', { n: S.radio }); break; case 'kick': if (S.hitch && S.hitch.on) { S.hitch = null; Hitch.cool = 20; this.fx('hopoff', {}); } break;
      case 'quit': if (S.q) { S.q = null; Quest.cool = 6; this.say('Fine. Adventure cancelled. I will tell them you had a cold.', 'quit', 1); } break; case 'buy': case 'toast': case 'gnome': case 'drop': Side.cmd(o); break;
      case 'reset': if (from === 'me' || seat === 0) this.wreck('Doreen is towing you back.'); break;
    }
  },
  winch(end) {
    const S = G.S; if (S.winch[end]) { S.winch[end] = null; this.fx('unhook', {}); return; }
    if (S.form !== 'rv' && end === 'f') { this.say('The winch only works in RV mode.', 'winch', 6); return; }
    const o = Vehicle.toWorld(V3(0, -0.5, end === 'f' ? -4.7 : 4.6), V3()), f = Vehicle.fwd.clone().multiplyScalar(end === 'f' ? 1 : -1); let best = null, bd = 34;
    for (const a of ANCHORS) { const d = Math.hypot(a[0] - o.x, a[1] - o.y, a[2] - o.z), dot = ((a[0] - o.x) * f.x + (a[2] - o.z) * f.z) / (d || 1); if (d > 4.5 && d < bd && dot > 0.2) { bd = d; best = a; } }
    if (!best) for (const s of _active) if (s.t === 'cyl') { const d = Math.hypot(s.x - o.x, s.z - o.z), dot = ((s.x - o.x) * f.x + (s.z - o.z) * f.z) / (d || 1); if (d > 5 && d < Math.min(bd, 22) && dot > 0.55) { bd = d; best = [s.x, groundAt(s.x, s.z) + 1.3, s.z]; } }
    if (best) { S.winch[end] = [best[0], best[1], best[2], bd + 0.3]; this.fx('hook', {}); } else this.fx('nope', { s: 'Nothing to hook. Look for the red winch posts.' });
  },
  // ---------------------------------------------------------------- cargo
  toCabin(c, x, y, z) { if (c.frame === 'w') { phys.removeBody(c.body); cabin.addBody(c.body); c.frame = 'v'; } c.body.position.set(x, y, z); c.body.velocity.set(0, 0, 0); c.body.angularVelocity.set(0, 0, 0); c.body.quaternion.set(0, 0, 0, 1); c.t = 0; },
  toWorldFrame(c) {
    const b = c.body, V = Vehicle; cabin.removeBody(b); c.frame = 'w'; c.t = 0; const p = V.toWorld(_v.set(b.position.x, b.position.y, b.position.z), V3()), rel = p.clone().sub(V.pos), v = V.velAt(rel, V3()); _w.set(b.velocity.x, b.velocity.y, b.velocity.z).applyQuaternion(V.q).add(v);
    b.position.set(p.x, p.y, p.z); b.velocity.set(_w.x, _w.y, _w.z); const q = V.q.clone().multiply(new THREE.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w)); b.quaternion.set(q.x, q.y, q.z, q.w); phys.addBody(b);
  },
  stepCargo(dt) {
    const S = G.S; if (cabin.bodies.includes(gateBody) === !!S.gate) { if (S.gate) cabin.removeBody(gateBody); else cabin.addBody(gateBody); } if (cabin.bodies.includes(doorBody) === !!S.door) { if (S.door) cabin.removeBody(doorBody); else cabin.addBody(doorBody); }
    for (const c of cargo) {
      const b = c.body, T = CARGO_TYPES[c.type]; c.cool -= dt; c.t += dt;
      if (c.held) { const P = this.holder(c.held); if (!P) { c.held = 0; continue; } if (P.f !== c.frame) { if (c.frame === 'v') this.toWorldFrame(c); else this.toCabin(c, P.h[0], P.h[1], P.h[2]); }
        b.velocity.set((P.h[0] - b.position.x) * 14, (P.h[1] - b.position.y) * 14, (P.h[2] - b.position.z) * 14); const L = b.velocity.length(); if (L > 14) b.velocity.scale(14 / L, b.velocity); b.angularVelocity.scale(0.85, b.angularVelocity); if (c.frame === 'v') b.velocity.y -= cabin.gravity.y * dt; }
      else if (c.type === 'chicken' && c.frame === 'v' && Math.random() < dt * 1.3) { b.velocity.x += (Math.random() - 0.5) * 3.5; b.velocity.z += (Math.random() - 0.5) * 3.5; b.velocity.y += 2.4; }
      if (c.frame === 'v') { const p = b.position; if (Math.abs(p.x) > 2.4 || p.y < -1.7 || p.y > 2.6 || Math.abs(p.z) > 4.9) { if (p.z > 4.3 || S.gate || (S.door && p.x > 1.8)) { this.toWorldFrame(c); if (c.type === 'cake') this.say('THE CAKE! The cake is outside! Go get it!', 'cakeout', 8); } else this.toCabin(c, 0, 0.2, 2.6); } }
      else {
        const p = b.position, r = T.half[1], g = groundAt(p.x, p.z, p.y + 1) + r, w = waterAt(p.x, p.z, G.time) + r * 0.4;
        if (p.y < g) { if (b.velocity.y < -c.bump) c.bump = -b.velocity.y; p.y = g; if (b.velocity.y < 0) b.velocity.y *= -0.3; b.velocity.x *= 1 - dt * 3; b.velocity.z *= 1 - dt * 3; b.angularVelocity.scale(1 - dt * 3, b.angularVelocity); }
        if (p.y < w) { b.velocity.y += dt * 22; b.velocity.scale(1 - dt * 1.4, b.velocity); }
        const far = Math.hypot(p.x - Vehicle.pos.x, p.z - Vehicle.pos.z); if (c.type === 'rock' || c.type === 'bomb' || c.type === 'snow') { if (p.y < -70 || far > 170) c.gone = 1; } else if (!c.held && (p.y < -45 || far > 90 || c.t > 45)) { this.toCabin(c, c.type === 'cake' ? CAKE_AT[0] : 0, 0.3, c.type === 'cake' ? CAKE_AT[2] : 2.8); if (c.type === 'cake') { S.cake = Math.max(5, S.cake - 12); this.say('A pigeon brought the cake back. It took a tip.', 'pigeon', 5); } }
      }
      if (c.bump > 3.4 && c.cool <= 0) { c.cool = 0.4; const v = c.bump; this.fx('thud', { v: +v.toFixed(1), t: c.type }); if (c.type === 'cake') S.cake = Math.max(5, S.cake - (v - 3) * 1.1); if (c.type === 'barrel' && v > 6.2 && c.frame === 'v' && Math.random() < 0.6) { c.gone = 1; const q = Vehicle.toWorld(_v.set(b.position.x, b.position.y, b.position.z), V3()); this.blasts.push({ t: 0.05, x: q.x, y: q.y, z: q.z, p: 1.1 }); this.say('That was the spicy barrel.', 'spicy', 8); } }
      if (c.type !== 'bomb') c.bump = 0;
    }
    for (const c of cargo.slice()) if (c.pry >= 1 && !c.gone && Loot.can(c)) Loot.open(c);
    for (const c of cargo.slice()) if (c.gone && cargo.includes(c)) dropCargo(c);
  },
  spot(c) { const p = c.body.position, q = c.frame === 'v' ? Vehicle.toWorld(_v.set(p.x, p.y, p.z), V3()) : p; return { x: +q.x.toFixed(1), y: +q.y.toFixed(1), z: +q.z.toFixed(1) }; },
  holder(id) { return G.net ? G.net.pose(id) : G.me && G.me.poseMsg(); },
  loadout(i) { const S = G.S, add = { 1: ['crate'], 2: ['ball', 'ball', 'crate'], 3: ['chicken', 'chicken', 'crate'], 4: ['barrel', 'crate'] }[i] || []; for (const t of add) makeCargo(t, 'v', (Math.random() - 0.3) * 0.8, 0.3 + Math.random() * 0.4, 2.5 + Math.random()); S.burgers = Math.min(6, S.burgers + 2); S.coffee = Math.min(6, S.coffee + 2); S.kits = Math.min(4, S.kits + 1); S.fuel = 100; S.hp = Math.min(100, S.hp + 45); S.health = 100; S.stam = 100; },
  // ---------------------------------------------------------------- checkpoints and the anti skip rule
  stepProgress(dt) {
    Side.edge(dt);
    const S = G.S, V = Vehicle, n = S.cp + 1, h = HUBS[n]; if (S.won) return;
    if (h && Math.abs(V.pos.x - h.x) < (h.r || 24) && Math.abs(V.pos.z - h.z) < 70 && !V.airborne && V.vel.length() < 30) {
      S.cp = n; this.loadout(n); this.fx('checkpoint', { i: n }); S.tips += Math.round(20 + S.cake * 0.8 + S.hp * 0.3);
      if (n === HUBS.length - 1) { S.won = G.time - S.t0; this.say(LINES.win); this.fx('win', {}); } else this.say(LINES['hub' + n]);
    }
    if (ZoneRules.skipped(S.cp, V.pos.x)) { this.skipT += dt; this.say('You flew past a stop! Every stop, in order. Turn around and land there.', 'skip', 9); if (this.skipT > 25) this.wreck('Skipped a delivery stop'); } else this.skipT = 0;
    if (V.pos.x > 314 && V.pos.x < 350 && V.pos.y < -2) this.wreck('That is why it is called Regret Ravine');
    if (V.pos.y < -24 && !hasWater(V.pos.x, V.pos.z)) this.wreck('You found the bottom of the Big Nope');
    if (S.water >= 1) { if (S.form === 'boat') this.wreck('Sunk! Bail faster next time.'); else if (!S.tf) { S.water = 0.55; this.transform('boat'); if (S.tf) S.tf.bad = 0; this.say('Glub. I pressed the boat button for you.', 'glub', 8); } }
    
  },
  stepHazards(dt) {
    const S = G.S, V = Vehicle, cs = this.crewScale(), x = V.pos.x; S.gust = damp(S.gust, 0, 0.5, dt); S.stall = Math.max(0, S.stall - dt); S.cough = Math.max(0, S.cough - dt); this.horn = Math.max(0, this.horn - dt);
    const fires = S.probs.filter((p) => p.t === 'fire').length; if (fires) { S.hp = Math.max(0, S.hp - dt * 0.7 * fires * cs); S.health = Math.max(12, S.health - dt * 0.8 * fires * cs); if (S.water > 0.5) S.probs = S.probs.filter((p) => p.t !== 'fire' || Math.random() > dt); }
    if (S.form !== 'boat' && !V.inWater) S.water = Math.max(0, S.water - dt * 0.05); // it all runs out of the door
    if (S.form === 'boat' && !S.tf && V.inWater < 0.75 && V.pos.y - 1.6 - groundAt(x, V.pos.z, -50) < 0.9) this.say('You are at the shore. Switch to RV and drive right out.', 'shore', 40);
    S.stam = Math.min(100, S.stam + dt * 2.2); if (!V.airborne && V.vel.length() < 3) S.fuel = Math.min(100, S.fuel + dt * 2.5); // parked: the generator tops up the tank
    if (S.form === 'plane' && V.airborne) {
      if (Math.random() < dt * 0.05) { S.cough = 1.1; this.fx('cough', {}); } if (S.hp < 45 && Math.random() < dt * 0.02 * cs) this.addProblem('fire'); /* only a badly beaten up plane smoulders */ if (Math.random() < dt * 0.14) { S.gust = 0.5 + Math.random() * 0.8; V.body.velocity.y += (Math.random() - 0.6) * 4; this.fx('gust', {}); }
      const ga = !V.zone.gate && gateAhead(x, V.vel.x); if (ga) this.say(ga.why, 'ahead' + ga.id, 30);
      if (V.zone.forbidden) { this.say(V.zone.gate.why, 'zone', 9); if (S.viol > 0.4 && Math.random() < dt * 1.6) { this.fx('strike', { z: V.zone.gate.id }); if (Math.random() < 0.15 * cs) this.addProblem('fire'); } }
      RINGS.forEach((r, i) => { if (!(S.rings & (1 << i)) && Math.hypot(x - r[0], V.pos.y - r[1], V.pos.z - r[2]) < 10) { S.rings |= 1 << i; S.fuel = Math.min(100, S.fuel + 7); this.fx('ring', { i }); } });
      if (S.fuel <= 0) this.say('Out of fuel. This is now a glider. Badly.', 'fuel', 12);
    } else if (S.cp < 3 && S.form !== 'plane' && x < 1300) S.rings = 0;
    if (Math.abs(x - FALLS_X) < 5 && V.pos.y < 14) { S.water = Math.min(0.92, S.water + dt * 0.1); if (S.form === 'plane') S.stall = 1.5; S.probs = S.probs.filter((p) => p.t !== 'fire'); if (Math.random() < dt * 5) this.fx('splash', {}); }
    if (S.form === 'boat' && V.inWater && Math.random() < dt * 0.045 * cs * (waterAmp(x) > 0.8 ? 2 : 1)) this.addProblem('leak');
    LOGS.forEach((l) => { if (!V.airborne && Math.abs(x - l.x) < 3.4 && Math.abs(V.pos.z - l.z) < 4.6 && Math.abs(V.speed) > 3 && G.time - (l.t || 0) > 2) { l.t = G.time; V.body.velocity.y += 2 + Math.abs(V.speed) * 0.09; V.body.angularVelocity.z += (Math.random() - 0.5) * 0.7; this.fx('log', {}); } });
    COWS.forEach((c, i) => { if (!c.hit && Math.hypot(cowX(c) - x, cowZ(c) - V.pos.z) < 3.6 && Math.abs(V.speed) > 2 && V.pos.y < groundAt(x, V.pos.z) + 4) { this.fx('cow', { i }); V.body.velocity.scale(0.75, V.body.velocity); } });
    this.octopus(dt, x, V, S);
    // wedged somewhere off the road with the pedal down: friendly locals push it back to the nearest road
    if (S.form === 'rv' && !S.tf && !S.winch.f && !S.winch.r && Math.abs(V.in.y) > 0.5 && Math.abs(V.speed) < 0.7 && V.vel.length() < 1) { if ((this.wedge = (this.wedge || 0) + dt) > 7) { this.wedge = 0; const z = V.pos.z, q = roadAt(x, z), core = inCore(x, z) && Math.abs(z - pathZ(x)) < 150; let to = null; if (core && Math.abs(z - pathZ(x)) > 8 && !(q && q.d < 8)) to = [x, pathZ(x), -Math.PI / 2]; else if (!core && !(q && q.d < 8)) { let b = 1e9; for (const r of ROADS) for (let i = 1; i < r.pts.length; i++) { const p = r.pts[i], d = Math.hypot(p[0] - x, p[1] - z); if (d < b) { b = d; to = [p[0], p[1], Math.atan2(-(p[0] - r.pts[i - 1][0]), -(p[1] - r.pts[i - 1][1]))]; } } } if (to) { V.place(to[0], groundAt(to[0], to[1], 60) + 1.9, to[1], to[2]); this.fx('heave', {}); this.say('Stuck? Some cows pushed you back to the road. Say thank you.', 'wedge', 5); } } } else this.wedge = Math.max(0, (this.wedge || 0) - dt * 2);
  },
  // the thing in the ocean: grabs the boat until somebody honks at it enough
  octopus(dt, x, V, S) {
    if (S.octo) { const o = S.octo; o.t += dt; if (this.hornN) { o.h -= this.hornN; this.hornN = 0; if (o.h > 0) this.fx('octohurt', { h: Math.ceil(o.h) }); } o.x = V.pos.x; o.z = V.pos.z; const hg = Math.max(0, 1.7 - o.t * 0.06); V.body.velocity.x *= 1 - dt * hg; V.body.velocity.z *= 1 - dt * hg; V.body.angularVelocity.y += dt * Math.sin(o.t * 1.3) * 1.5; if (o.t > 2 && Math.random() < dt * 0.3 * this.crewScale()) { this.addProblem('leak'); this.fx('slam', {}); V.body.velocity.y += 2.5; }
      if (o.h <= 0 || o.t > 18 || S.form !== 'boat') { S.octo = null; this.fx('octogone', {}); this.say('Ha! It went to tell its manager.', 'octo2', 5); } }
    else { this.hornN = 0; if (S.form === 'boat' && x > 2790 && x < 2850 && !S.octoRan) { S.octoRan = 1; S.octo = { t: 0, h: 3, x, z: V.pos.z }; this.fx('octo', {}); this.say('It has you! Honk three times! It hates that!', 'octo', 5); } }
  },
  // ---------------------------------------------------------------- one frame of authority
  driverInput(dt) {
    let who = null; for (const [k, v] of this.seatOf) if (v === 0) who = k; const I = Vehicle.in, S = G.S, src = this.bot || (who && (who === 'me' ? G.me && G.me.drive : G.net && G.net.drive(who)));
    if (src) { I.x = clamp(src.x || 0, -1, 1); I.y = clamp(src.y || 0, -1, 1); I.up = clamp(src.up || 0, -1, 1); I.brake = src.brake ? 1 : 0; if (S.form === 'plane' && src.thr === undefined) I.thr = clamp(I.thr + I.y * dt * 0.9, 0, 1); if (src.thr !== undefined && S.form === 'plane') I.thr = clamp(+src.thr || 0, 0, 1); }
    else { I.x = 0; I.up = 0; I.y = S.cruise ? 0.55 : 0; I.brake = S.cruise ? 0 : 1; } // a brick on the pedal
    I.crank = S.winch.f && Math.abs(I.y) > 0.1;
  },
  update(dt) {
    if (!G.S || G.paused) return;
    this.acc = Math.min(this.acc + dt, 0.12); const h = 1 / 60;
    while (this.acc >= h) { this.acc -= h; this.tick(h); }
  },
  tick(h) {
    const b = Vehicle.body; G.time += h; if (this.dead) { this.dead -= h; if (this.dead <= 0) { this.dead = 0; this.respawn(); } } this.driverInput(h); this.stepTransform(h); streamSolids(b.position);
    const v0 = { x: b.velocity.x, y: b.velocity.y, z: b.velocity.z }; Vehicle.step(h); phys.step(h); Vehicle.after(h, v0);
    const g = Vehicle.gl; cabin.gravity.set(g.x, g.y, g.z); this.stepCargo(h); cabin.step(h); this.stepBlasts(h); for (const c of cargo) if (c.type === 'bomb') c.bump = 0; this.stepHazards(h); this.stepProgress(h); Side.step(h); Hitch.step(h); Ufo.step(h); Train.step(h); Quest.step(h); Brawl.step(h); Cave.step(h);
  },
};
const cowX = (c) => c.x + Math.sin(G.time * 0.16 + c.ph) * 3, cowZ = (c) => c.z + Math.sin(G.time * 0.23 + c.ph * 2) * 5;
