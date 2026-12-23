// The game layer over the BlockfrontX style room network. The host runs Sim for everyone and sends snapshots 15 times a
// second; clients move their own character, send what they press, and draw everybody else about 120 ms behind.
const NM = { SNAP: 21, POSE: 22, CMD: 23, STATE: 24, FX: 25, START: 26, WORLD: 27, SAY: 28 };
const CARGO_KEYS = Object.keys(CARGO_TYPES);
const wq = (w, q) => { for (const k of ['x', 'y', 'z', 'w']) w.u16(Math.round((q[k] * 0.5 + 0.5) * 65535)); }, rq = (r) => { const q = new THREE.Quaternion((r.u16() / 65535) * 2 - 1, (r.u16() / 65535) * 2 - 1, (r.u16() / 65535) * 2 - 1, (r.u16() / 65535) * 2 - 1); return q.normalize(); };
const w3 = (w, v) => w.f32(v.x).f32(v.y).f32(v.z), r3 = (r) => V3(r.f32(), r.f32(), r.f32());
G.seats = [0, 0, 0, 0];
G.myNid = () => (NET.active ? (NET.peers.get(NET.myId) || {}).netId || NET.joinOrder || 1 : 1);
G.myKey = () => (G.isHost() ? 'me' : 'n' + G.myNid());
G.seatTaken = (i) => { const n = G.seats[i]; return !!n && n !== G.myNid(); };
const _nv = V3(), okNum = (n) => (Number.isFinite(n) ? n : 0), ok3 = (v, was) => (Number.isFinite(v.x + v.y + v.z) ? v : was.clone()); // a broken number from one player must never reach the physics
class Remote {
  constructor(nid, id, name) { this.nid = nid; this.id = id; this.name = name; this.f = 'v'; this.pos = V3(0, FLOOR, 1); this.to = V3(0, FLOOR, 1); this.yaw = 0; this.yawTo = 0; this.pitch = 0; this.pitchTo = 0; this.v = V3(); this.sv = V3(); this.age = 0; this.seat = -1; this.bonk = 0; this.hat = 0; this.color = 0; this.move = 0; this.drive = { x: 0, y: 0, up: 0, brake: 0 }; this.hold = [0, 0, 0]; this.seen = 0; this.bubble = null; }
  // positions arrive about fifteen times a second: glide between them on a soft spring, looking slightly ahead, so nobody stutters
  update(dt) {
    if (this.pos.distanceTo(this.to) > 6) { this.pos.copy(this.to); this.v.set(0, 0, 0); this.sv.set(0, 0, 0); } this.age += dt; const w = 20, e = Math.exp(-w * dt), b = this.pos.clone(), ahead = Math.min(this.age, 0.12); if (this.age > 0.2) this.sv.multiplyScalar(Math.exp(-12 * dt));
    for (const a of ['x', 'y', 'z']) { const goal = this.to[a] + (a === 'y' ? 0 : this.sv[a] * ahead), d = this.pos[a] - goal, j = this.v[a] + w * d; this.pos[a] = goal + (d + j * dt) * e; this.v[a] = (this.v[a] - w * j * dt) * e; }
    this.yaw += angDiff(this.yaw, this.yawTo) * (1 - Math.exp(-13 * dt)); this.pitch += (this.pitchTo - this.pitch) * (1 - Math.exp(-13 * dt)); if (this.move > 1) this.emo = 0; this.move = damp(this.move, this.pos.distanceTo(b) / Math.max(dt, 0.001), 10, dt);
  }
}
G.net = {
  t: 0, st: 0, lastState: '', buf: [], clock: 0, started: false,
  peerKey(id) { return id; },
  keyNid(k) { if (!k) return 0; if (k === 'me') return G.myNid(); const p = NET.peers.get(k); return p ? p.netId : 0; },
  init() {
    NET.on('msg:' + NM.SNAP, (from, r) => { if (!NET.isHost && from === NET.hostId) this.readSnap(r); });
    NET.on('msg:' + NM.POSE, (from, r) => { if (NET.isHost) this.readPose(from, r); });
    NET.on('msg:' + NM.CMD, (from, r) => { if (NET.isHost && G.mode === 'play') { const o = r.json(); if (o.c === 'lob' && !Number.isFinite(o.x + o.y + o.z)) return; Sim.cmd(from, o); } });
    NET.on('msg:' + NM.STATE, (from, r) => { if (!NET.isHost && from === NET.hostId) { G.S = r.json(); if (G.mode !== 'play') Game.begin(false); } });
    NET.on('msg:' + NM.FX, (from, r) => { if (!NET.isHost && from === NET.hostId) FX.play(r.json()); });
    NET.on('msg:' + NM.WORLD, (from, r) => { if (!NET.isHost && from === NET.hostId) { const o = r.json(); o.b.forEach((i) => { if (BARRELS[i]) BARRELS[i].gone = 1; }); Art.refreshBroken(o.t, o.k); (o.s || []).forEach((i) => Wild.shack(i)); } });
    NET.on('msg:' + NM.START, () => { if (!NET.isHost) { Art.resetBroken(); Game.begin(false); } });
    NET.on('msg:' + NM.SAY, (from, r) => { const nid = r.u8(), t = r.str(); this.heard(nid, t); });
    NET.on('chat', (m) => { const p = NET.peers.get(m.id); if (p && m.id !== NET.myId) this.heard(p.netId, m.text); });
    NET.on('peerjoin', (p) => { if (NET.isHost && G.mode === 'play') { setTimeout(() => this.welcome(p.id), 300); Sim.fx('join', { n: p.name }); } });
    NET.on('peerleave', (p) => { if (!p) return; G.players.delete(p.netId); if (NET.isHost) { Sim.seatOf.delete(p.id); for (const c of cargo) if (c.held === p.id) c.held = 0; } UI.toast(p.name + ' left the crew'); });
    NET.on('host', (is) => { if (is && G.mode === 'play' && !this.hosting) this.takeOver(); });
    NET.on('left', () => { G.players.clear(); });
    NET.on('roster', () => UI.renderRoom());
  },
  welcome(id) { const o = { to: id, reliable: true }; NET.send(NM.START, new NetW().u8(1), o); NET.send(NM.STATE, new NetW().json(G.S), o); NET.send(NM.WORLD, new NetW().json({ b: BARRELS.map((b, i) => (b.gone ? i : -1)).filter((i) => i >= 0), t: TREES.filter((t) => t.down).map((t) => t.i).slice(-900), k: ROCKS.filter((t) => t.down).map((t) => t.i), s: SHACKS.map((t, i) => (t.gone ? i : -1)).filter((i) => i >= 0) }), o); },
  // the old host left: carry on from the last snapshot
  takeOver() { this.hosting = true; const b = Vehicle.body; b.position.set(Vehicle.pos.x, Vehicle.pos.y, Vehicle.pos.z); b.quaternion.set(Vehicle.q.x, Vehicle.q.y, Vehicle.q.z, Vehicle.q.w); b.velocity.set(Vehicle.vel.x, Vehicle.vel.y, Vehicle.vel.z); b.angularVelocity.set(0, 0, 0); Vehicle.setWing(G.S.form === 'plane'); Sim.seatOf.clear(); if (G.me.seat >= 0) Sim.seatOf.set('me', G.me.seat); for (const c of cargo) { c.held = 0; c.body.velocity.set(0, 0, 0); } nextCargo = Math.max(1, ...cargo.map((c) => c.id + 1)); UI.toast('You are the host now. Keep driving!'); },
  sendCmd(o) { NET.send(NM.CMD, new NetW().json(o), { to: 'host', reliable: true }); },
  sendFx(e) { if (NET.active && NET.isHost && G.mode === 'play') NET.send(NM.FX, new NetW().json(e), { reliable: true }); },
  say(text) { if (NET.active) NET.chat(text); this.heard(G.myNid(), text); },
  // talking works by distance: the further away somebody is, the more of it the wind eats
  heard(nid, text) {
    const r = G.players.get(nid); text = String(text).slice(0, 90);
    if (!r) { if (nid === G.myNid()) UI.said('You', text); return; }
    const d = r.f === 'v' && G.me.f === 'v' ? 0 : this.wpos(r).distanceTo(G.me.worldPos(V3())), k = clamp((d - 14) / 45, 0, 0.92); const t = [...text].map((c) => (c !== ' ' && Math.random() < k ? '.' : c)).join(''); r.bubble = { t, until: performance.now() + 4200 }; UI.said(r.name, t); Snd.play('blab', clamp(1 - d / 60, 0.05, 1), nid);
  },
  wpos(r) { return r.f === 'v' ? Vehicle.toWorld(r.pos, V3()) : r.pos.clone(); },
  drive(id) { for (const r of G.players.values()) if (r.id === id) return r.drive; return null; },
  pose(id) { if (id === 'me') return G.me.poseMsg(); for (const r of G.players.values()) if (r.id === id) return { f: r.f, h: r.hold }; return null; },
  ensure(nid, id) { let r = G.players.get(nid); if (!r) { const p = [...NET.peers.values()].find((q) => q.netId === nid); r = new Remote(nid, id || (p && p.id), p ? p.name : 'Crew'); G.players.set(nid, r); } const p = NET.peers.get(r.id); if (p) r.name = p.name; return r; },
  writePose(w) { const m = G.me, h = m.poseMsg().h, D = m.drive; w.u8(m.f === 'v' ? 1 : 0).f32(m.pos.x).f32(m.pos.y).f32(m.pos.z).u8(Math.round(((m.yaw % TAU) + TAU) % TAU / TAU * 255)).u8(Math.round((m.pitch / 3.2 + 0.5) * 255)).u8(m.seat + 1).u8(m.bonk > 0 ? 1 : 0).u8(Settings.hat).u8(Settings.color).f32(h[0]).f32(h[1]).f32(h[2]).u8(Math.round(D.x * 100 + 100)).u8(Math.round(D.y * 100 + 100)).u8(Math.round(D.up * 100 + 100)).u8(D.brake).u8(D.thr === undefined ? 255 : Math.round(D.thr * 250)); },
  readPoseInto(x, r) { x.f = r.u8() ? 'v' : 'w'; const f0 = x.lastF, was = x.to; x.to = ok3(r3(r), x.pos); if (f0 !== x.f) { x.pos.copy(x.to); x.v.set(0, 0, 0); x.sv.set(0, 0, 0); } else if (x.age > 0.02) { _nv.copy(x.to).sub(was).divideScalar(Math.max(x.age, 0.04)); if (_nv.length() < 12) x.sv.lerp(_nv, 0.6); else x.sv.set(0, 0, 0); } x.age = 0; x.lastF = x.f; x.yawTo = r.u8() / 255 * TAU; x.pitchTo = (r.u8() / 255 - 0.5) * 3.2; x.seat = r.u8() - 1; x.bonk = r.u8(); x.hat = r.u8(); x.color = r.u8(); x.hold = [okNum(r.f32()), okNum(r.f32()), okNum(r.f32())]; x.drive = { x: r.u8() / 100 - 1, y: r.u8() / 100 - 1, up: r.u8() / 100 - 1, brake: r.u8() }; const th = r.u8(); x.drive.thr = th === 255 ? undefined : th / 250; x.seen = performance.now(); },
  readPose(from, r) { const p = NET.peers.get(from); if (!p) return; const x = this.ensure(p.netId, from); this.readPoseInto(x, r); const l = r.left(); if (l) x.raw = 0; },
  packRemote(w, x) { w.u8(x.f === 'v' ? 1 : 0).f32(x.to.x).f32(x.to.y).f32(x.to.z).u8(Math.round(((x.yawTo % TAU) + TAU) % TAU / TAU * 255)).u8(Math.round((x.pitch / 3.2 + 0.5) * 255)).u8(x.seat + 1).u8(x.bonk ? 1 : 0).u8(x.hat).u8(x.color).f32(x.hold[0]).f32(x.hold[1]).f32(x.hold[2]).u8(100).u8(100).u8(100).u8(0).u8(255); },
  update(dt) {
    if (NET.isHost || !NET.active) { this.hosting = true; G.seats = [0, 0, 0, 0]; for (const [k, i] of Sim.seatOf) G.seats[i] = this.keyNid(k); if (G.S) G.S.crew = Math.max(1, NET.active ? NET.peers.size : 1); }
    for (const r of G.players.values()) r.update(dt);
    if (!NET.active || G.mode !== 'play') return; this.t += dt; this.st += dt;
    if (NET.isHost) {
      if (this.t > 1 / 15) { this.t = 0; NET.send(NM.SNAP, this.snap(), {}); }
      if (this.st > 0.15) { this.st = 0; const s = JSON.stringify(G.S); if (s !== this.lastState) { this.lastState = s; NET.send(NM.STATE, new NetW().str(s), { reliable: true }); } }
    } else { this.hosting = false; if (this.t > 1 / 20) { this.t = 0; const w = new NetW(); this.writePose(w); NET.send(NM.POSE, w, { to: 'host' }); } this.interp(); }
  },
  snap() {
    const V = Vehicle, w = new NetW(900), b = V.body; w.f64(G.time); w3(w, V.pos); wq(w, V.q); w3(w, V.vel); w3(w, V.gl); w.f32(b.angularVelocity.y);
    for (let i = 0; i < 4; i++) w.u8(V.wheelC[i] * 200); w.u8(V.steer * 100 + 128).f32(V.spin).u8(V.in.thr * 255).u8((V.airborne ? 1 : 0) | (Sim.dead ? 2 : 0)); for (let i = 0; i < 4; i++) w.u8(G.seats[i]);
    w.u8(cargo.length); for (const c of cargo) { w.u16(c.id).u8(CARGO_KEYS.indexOf(c.type)).u8((c.frame === 'v' ? 1 : 0) | (c.fuse > 0 ? 2 : 0)).u8(this.keyNid(c.held)); w3(w, c.body.position); wq(w, c.body.quaternion); }
    const L = [...G.players.values()].filter((x) => NET.peers.has(x.id)); w.u8(L.length + 1).u8(G.myNid()); this.writePose(w); for (const x of L) { w.u8(x.nid); this.packRemote(w, x); } return w;
  },
  readSnap(r) {
    if (!G.S || !Vehicle.body) return; const s = { t: r.f64(), p: r3(r), q: rq(r), v: r3(r), g: r3(r), w: r.f32(), wc: [0, 0, 0, 0].map(() => r.u8() / 200), st: (r.u8() - 128) / 100, sp: r.f32(), thr: r.u8() / 255 }; const fl = r.u8(); s.air = fl & 1; Sim.dead = fl & 2 ? 1 : 0; G.seats = [r.u8(), r.u8(), r.u8(), r.u8()];
    if (this.buf.length && s.t < this.buf[this.buf.length - 1].t) return; s.c = new Map(); const seen = new Set();
    for (let n = r.u8(); n > 0; n--) { const id = r.u16(), type = CARGO_KEYS[r.u8()], f = r.u8(), held = r.u8(), p = r3(r), q = rq(r); let c = cargo.find((x) => x.id === id); const fr = f & 1 ? 'v' : 'w'; if (!c) { c = makeCargo(type, fr, p.x, p.y, p.z); c.id = id; } if (c.frame !== fr) { (c.frame === 'v' ? cabin : phys).removeBody(c.body); (fr === 'v' ? cabin : phys).addBody(c.body); c.frame = fr; } c.fuse = f & 2 ? 1 : 0; c.held = held ? 'n' + held : 0; seen.add(id); s.c.set(id, { p, q, fr }); }
    for (const c of cargo.slice()) if (!seen.has(c.id)) dropCargo(c);
    const here = new Set(); for (let n = r.u8(); n > 0; n--) { const nid = r.u8(); if (nid === G.myNid()) { this.readPoseInto(new Remote(0), r); continue; } here.add(nid); this.readPoseInto(this.ensure(nid), r); } for (const nid of [...G.players.keys()]) if (!here.has(nid)) G.players.delete(nid);
    this.buf.push(s); if (this.buf.length > 30) this.buf.shift(); const off = s.t - performance.now() / 1000; this.clock = this.buf.length < 3 ? off : Math.max(off - 0.25, Math.min(off + 0.25, lerp(this.clock, off, 0.06)));
  },
  interp() {
    const B = this.buf; if (!B.length) return; const T = performance.now() / 1000 + this.clock - 0.12; G.time = T; let i = B.length - 1; while (i > 0 && B[i].t > T) i--; const a = B[i], b = B[Math.min(i + 1, B.length - 1)], k = b.t > a.t ? clamp((T - a.t) / (b.t - a.t), 0, 1.4) : 0, V = Vehicle;
    V.pos.lerpVectors(a.p, b.p, k); if (a === b) V.pos.addScaledVector(a.v, clamp(T - a.t, 0, 0.3)); V.q.slerpQuaternions(a.q, b.q, Math.min(1, k)); V.qi.copy(V.q).invert(); V.vel.lerpVectors(a.v, b.v, Math.min(1, k)); V.gl.lerpVectors(a.g, b.g, Math.min(1, k)); V.fwd.set(0, 0, -1).applyQuaternion(V.q); V.up.set(0, 1, 0).applyQuaternion(V.q); V.right.set(1, 0, 0).applyQuaternion(V.q); V.speed = V.vel.dot(V.fwd); for (let j = 0; j < 4; j++) V.wheelC[j] = lerp(a.wc[j], b.wc[j], k); V.steer = lerp(a.st, b.st, k); V.spin = lerp(a.sp, b.sp, k); V.in.thr = b.thr; V.airborne = !!b.air;
    for (const c of cargo) { const x = a.c.get(c.id), y = b.c.get(c.id); if (!y) continue; const p = x && x.fr === y.fr ? _v.lerpVectors(x.p, y.p, Math.min(1, k)) : y.p; c.body.position.set(p.x, p.y, p.z); const q = x ? _q.slerpQuaternions(x.q, y.q, Math.min(1, k)) : y.q; c.body.quaternion.set(q.x, q.y, q.z, q.w); }
  },
};
const _q = new THREE.Quaternion();
