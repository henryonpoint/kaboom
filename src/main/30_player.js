// The first person crew member. Aboard, a player lives in the vehicle's own frame ('v'), so walking around inside a
// rolling, flying or exploding vehicle just works; outside they are in the world frame ('w').
const Keys = new Set();
const P_R = 0.34, P_H = 1.72, EYE = 1.56;
const FURN = ['left', 'rightF', 'rightB', 'front', 'backL', 'backR', 'dash', 'benchF', 'table', 'benchB', 'counter', 'fridge', 'bombs', 'engine', 'bed'].map((k) => CABIN[k]);
const act = (o) => { if (G.isHost()) Sim.cmd('me', o); else G.net.sendCmd(o); };
G.isHost = () => !NET.active || NET.isHost;
const overlap = (p, b, r = P_R) => p.x > b[0] - b[3] - r && p.x < b[0] + b[3] + r && p.z > b[2] - b[5] - r && p.z < b[2] + b[5] + r && p.y < b[1] + b[4] && p.y + P_H > b[1] - b[4];

class Player {
  constructor() { this.f = 'v'; this.pos = V3(0.2, FLOOR, 0.8); this.vel = V3(); this.yaw = 0; this.pitch = -0.05; this.seat = -1; this.bonk = 0; this.air = 0; this.hold = null; this.drive = { x: 0, y: 0, up: 0, brake: 0 }; this.thr = 0; this.move = { x: 0, y: 0 }; this.push = { x: 0, y: 0 }; this.eye = V3(); this.bob = 0; this.roll = 0; this.shake = 0; this.cam = 'first'; this.orbit = { x: 0, y: 0.1 }; this.camPos = V3(); this.target = null; this.holdT = 0; this.tool = ''; this.sprT = 0; this.ret = 0; this.emoT = 0; this.stamT = 0; }
  aboard() { return this.f === 'v'; }
  // ---- frames
  toW() { if (this.f === 'w') return; const V = Vehicle, p = V.toWorld(this.pos, V3()), v = this.vel.clone().applyQuaternion(V.q); v.add(V.vel); this.pos.copy(p); this.vel.copy(v); this.yaw = this.worldYaw(); this.f = 'w'; }
  toV() { if (this.f === 'v') return; const V = Vehicle, d = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).applyQuaternion(V.qi); V.toLocal(this.pos.clone(), this.pos); this.vel.sub(V.vel).applyQuaternion(V.qi); this.yaw = Math.atan2(-d.x, -d.z); this.f = 'v'; }
  worldYaw() { if (this.f === 'w') return this.yaw; const d = V3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).applyQuaternion(Vehicle.q); return Math.atan2(-d.x, -d.z); }
  look(out) { const cp = Math.cos(this.pitch); out.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); return out; }          // in own frame
  lookW(out) { this.look(out); return this.f === 'v' ? out.applyQuaternion(Vehicle.q) : out; }
  worldPos(out) { return this.f === 'v' ? Vehicle.toWorld(this.pos, out) : out.copy(this.pos); }
  poseMsg() { const l = this.look(_v), r = 1.05; return { f: this.f, h: [this.pos.x + l.x * r, this.pos.y + 1.12 + l.y * r * 0.9, this.pos.z + l.z * r] }; }
  climbIn(yaw = 1.2) { this.cart = null; this.toV(); this.pos.set(0.6, FLOOR + 0.05, -1.5); this.vel.set(0, 0, 0); this.yaw = yaw; this.pitch = 0; this.bonk = 0; }
  sit(i) { this.tool = ''; if (this.f !== 'v') this.climbIn(); this.seat = i; this.pos.set(...SEATS[i].slice(0, 3)); this.vel.set(0, 0, 0); this.yaw = SEATS[i][3]; this.pitch = i === 0 ? -0.13 : -0.04; act({ c: 'seat', i }); if (i === 0) this.cam = Settings.seatCam; UI.seatChanged(); }
  takeWheel() { if (this.seat === 0 || this.bonk > 0) return; if (G.seatTaken(0)) { UI.toast('Somebody is already driving.'); return; } if (this.f === 'w' && this.pos.distanceTo(Vehicle.pos) > 9) return; if (this.f === 'w') this.climbIn(); this.sit(0); Snd.play('click'); }
  stand() { if (this.seat < 0) return; const s = this.seat; this.seat = -1; act({ c: 'seat', i: -1 }); this.pos.set(s < 2 ? (s ? 0.3 : -0.2) : -0.3, FLOOR + 0.02, s < 2 ? -2 : -0.86); this.cam = 'first'; UI.seatChanged(); }
  knock(v, t = 1.5, soft) { // v in own frame; soft: horseplay, costs the crew nothing
    if (this.seat >= 0 && v.length() < 9) { this.shake = Math.max(this.shake, 0.6); return; } if (this.seat >= 0) this.stand();
    this.vel.add(v); this.bonk = Math.max(this.bonk, t); this.air = 1; if (!soft) act({ c: 'ouch', n: clamp(v.length() * 0.7, 2, 14) }); Snd.play('bonk'); }
  // ---- one step
  update(dt) {
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1.8);
    this.roll += dt * (this.bonk > 0 ? 9 : 0); if (this.bonk > 0) { this.bonk -= dt; if (this.bonk <= 0) this.roll = 0; }
    this.readInput(dt); this.wrench = Math.max(0, (this.wrench || 0) - dt); this.foam = Math.max(0, (this.foam || 0) - dt); const kf = Keys.has('KeyF') || Touch.fix; if (!kf) this.qT = 0;
    if (this.bonk <= 0 && !UI.blocking() && G.S) { if (this.seat >= 0) { if (kf) this.quickFix(dt); } else if (this.tool === 'ext' && (UI.spraying || kf || ((Keys.has('KeyE') || UI.using) && !(this.target && (this.target.go || this.target.pick))))) this.spray(dt); }
    if (this.tossT > 0) { this.tossT -= dt; for (const r of G.players.values()) if (r.nid !== this.tossBy && r.f === this.f && r.seat < 0 && !(r.bonk > 0) && r.pos.distanceTo(this.pos) < 1.1) { this.tossT = 0; const L = Math.hypot(this.vel.x, this.vel.z) || 1; this.bowl = { c: 'bowl', to: r.nid, x: this.vel.x / L, z: this.vel.z / L }; act(this.bowl); break; } }
    if (this.looseT > 0) this.looseT -= dt; if (this.cart) { Cave.ride(this, dt); return; } if (this.ridden(dt)) return;
    if (this.seat !== 0) this.lastForm = ''; if (this.seat >= 0) { this.pos.set(...SEATS[this.seat].slice(0, 3)); this.vel.set(0, 0, 0); } else if (this.f === 'v') this.stepV(dt); else if (Cave.at(this.pos)) Cave.walk(this, dt); else this.stepW(dt);
    if (Keys.has('KeyR') && this.f === 'w') { this.ret += dt; if (this.ret > 1.1) { this.ret = 0; this.climbIn(); FX.play({ k: 'yoink' }); } } else this.ret = 0;
    if (this.f === 'w' && !Cave.at(this.pos)) { const d = this.pos.distanceTo(Vehicle.pos); if (d > 150 || this.pos.y < -40) { this.climbIn(); FX.play({ k: 'yoink' }); } }
  }
  // somebody is carrying me: hang in their arms until thrown, dropped or wriggled free
  ridden(dt) { if (this.emo && (this.seat >= 0 || this.bonk > 0 || Math.hypot(this.move.x, this.move.y) > 0.3 || Brawl.carriedBy(G.myNid()))) { this.emo = 0; act({ c: 'emote', n: 0 }); }
    const a = this.looseT > 0 || this.seat >= 0 ? 0 : Brawl.carriedBy(G.myNid()), r = a && G.players.get(a); this.rider = r ? a : 0; if (!r) return false;
    if (r.f !== this.f) { if (r.f === 'v') this.toV(); else this.toW(); } this.pos.set(r.pos.x - Math.sin(r.yaw) * 0.55, r.pos.y + 0.12, r.pos.z - Math.cos(r.yaw) * 0.55); this.vel.set(0, 0, 0); this.gr = false; if (this.wantJump) { this.wantJump = false; this.wiggle(); } return true;
  }
  wiggle() { act({ c: 'wiggle' }); this.shake = Math.max(this.shake, 0.25); Snd.play('hop'); }
  readInput(dt) {
    const k = (a) => (Keys.has(a) ? 1 : 0), T = Touch.stick, D = this.drive, on = !UI.blocking();
    let mx = on ? k('KeyD') - k('KeyA') + T.x : 0, my = on ? k('KeyW') - k('KeyS') + T.y : 0; const ax = on ? k('ArrowRight') - k('ArrowLeft') : 0, ay = on ? k('ArrowUp') - k('ArrowDown') : 0;
    this.push.x = mx + ax; this.push.y = my + ay; D.x = D.y = D.up = D.brake = 0; this.move.x = this.move.y = 0;
    if (this.seat === 0) {
      D.x = clamp(mx + ax, -1, 1);
      if (G.S.form === 'plane') { D.up = clamp(-my - ay, -1, 1); if (!Vehicle.airborne && D.up < 0) D.up = 0; /* holding W on the runway must not spoil the takeoff */ const w = on ? k('Space') - Math.max(k('ShiftLeft'), k('ShiftRight')) : 0; if (this.lastForm !== 'plane') this.thr = Vehicle.in.thr; if (w) this.thr = clamp(this.thr + w * dt * 0.7, 0, 1); D.thr = this.thr; D.brake = this.thr < 0.02 && w < 0 ? 1 : 0; } // W pushes the nose down, S pulls it up; Space and Shift move the throttle
      else { D.thr = undefined; D.y = clamp(my + ay, -1, 1); D.brake = on && k('Space') ? 1 : 0; } this.lastForm = G.S.form;
    } else if (this.seat < 0) { mx = clamp(mx + ax, -1, 1); my = clamp(my + ay, -1, 1); const L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; } this.move.x = mx; this.move.y = my; }
  }
  walk(dt, grounded, gx = 0, gz = 0) {
    const run = (Keys.has('ShiftLeft') || Touch.run) && G.S.stam > 4 && Math.hypot(this.move.x, this.move.y) > 0.3, sp = (run ? 6.6 : 3.9) * (this.bonk > 0 ? 0 : 1) * (Brawl.carrying(G.myNid()) ? 0.72 : 1) * (this.f === 'v' ? 0.82 - 0.3 * G.S.water : 1);
    if (run) { this.stamT += dt; if (this.stamT > 0.5) { this.stamT = 0; act({ c: 'stam', n: 2.2 }); } }
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), wx = (this.move.x * c - this.move.y * s) * sp, wz = (-this.move.x * s - this.move.y * c) * sp;
    const k = grounded ? (this.bonk > 0 ? 1.5 : 11) : 2; this.vel.x += (wx + gx - this.vel.x) * (1 - Math.exp(-k * dt)); this.vel.z += (wz + gz - this.vel.z) * (1 - Math.exp(-k * dt));
    if (grounded) this.bob += Math.hypot(wx, wz) * dt * 2.1;
  }
  jump(v) { if (this.wantJump && this.bonk <= 0) { this.vel.y = v; this.wantJump = false; Snd.play('hop'); return true; } this.wantJump = false; return false; }
  stepV(dt) {
    const g = Vehicle.gl, onF = this.gr;
    // tilt and bumps: anything past what shoes can hold makes you slide, a lot of it knocks you over
    const h = Math.hypot(g.x, g.z), grip = 5.2, ex = h > grip ? (h - grip) / h : 0; if (onF && h > 17 && this.bonk <= 0 && !G.S.won) { this.knock(V3(g.x * 0.12, 2, g.z * 0.12), 1.1); }
    this.walk(dt, onF, g.x * ex * 0.55, g.z * ex * 0.55); this.vel.y += g.y * dt; if (!onF && g.y > -3) this.vel.y *= 1 - dt * 0.8;
    if (onF && this.jump(4.6)) this.gr = false;
    this.vel.clampLength(0, 26); const p = this.pos, inside = p.y < ROOF - 0.4, gate = G.S.gate, boxes = FURN;
    const hit = () => { for (const b of boxes) if (overlap(p, b)) return b; if (!gate && overlap(p, GATE_BOX)) return GATE_BOX; if (!G.S.door && overlap(p, DOOR_BOX)) return DOOR_BOX; return null; };
    p.x += this.vel.x * dt; if (inside && hit()) { p.x -= this.vel.x * dt; this.vel.x *= -0.2; }
    p.z += this.vel.z * dt; if (inside && hit()) { p.z -= this.vel.z * dt; this.vel.z *= -0.2; }
    p.y += this.vel.y * dt; this.gr = false; let floor = -1e9; const over = Math.abs(p.x) < 1.85 && Math.abs(p.z) < 4.55;
    if (over && p.y > FLOOR - 0.6) floor = FLOOR; if (over && p.y > ROOF - 0.2) floor = ROOF + 0.18;
    if (over && inside) for (const b of boxes) if (b[4] < 0.32 && overlap({ x: p.x, y: b[1] + b[4] - 0.01, z: p.z }, b, P_R * 0.8) && p.y > b[1] + b[4] - 0.3) floor = Math.max(floor, b[1] + b[4]);
    if (G.S.form === 'plane' && !over && Math.abs(p.x) < 7.2 && Math.abs(p.z + 0.6) < 1.2 && p.y > 0.9) floor = 1.36;
    if (p.y <= floor) { if (this.vel.y < -9) this.knock(V3(0, 3, 0), 0.9); p.y = floor; if (this.vel.y < 0) this.vel.y = 0; this.gr = true; }
    if (inside && over && p.y + P_H > ROOF - 0.02) { p.y = ROOF - P_H - 0.02; if (this.vel.y > 5) this.knock(V3(0, -4, 0), 0.8); this.vel.y = Math.min(0, this.vel.y); }
    if ((!over && floor < -1e8 && (p.y < 0.6 || Math.abs(p.x) > 2.4 || Math.abs(p.z) > 5.2)) || p.y > 9) { this.toW(); this.gr = false; if (this.vel.length() > 9) this.bonk = 1.4; }
  }
  stepW(dt) {
    const p = this.pos, w = waterAt(p.x, p.z, G.time), swim = p.y < w - 0.7; this.walk(dt, this.gr || swim); if (swim) { this.vel.y += (w - 0.75 - p.y) * dt * 30; this.vel.multiplyScalar(1 - dt * 2.2); if (this.wantJump) { this.vel.y = 4; this.wantJump = false; } } else this.vel.y -= 15 * dt;
    if (this.gr) this.jump(6);
    p.x += this.vel.x * dt; p.z += this.vel.z * dt; p.y += this.vel.y * dt;
    const l0 = Vehicle.toLocal(p, _v), step = (l0.y > -2 && l0.y < 0.4 && Vehicle.vel.length() < 5) && ((G.S.door && Math.abs(l0.z + 1.55) < 0.55 && l0.x > 1.5 && l0.x < 2.95) ? (l0.x - 1.75) / 1.1 : (G.S.gate && Math.abs(l0.x) < 0.75 && l0.z > 4.1 && l0.z < 5.6) ? (l0.z - 4.4) / 1.1 : null);
    let g = groundAt(p.x, p.z, p.y + 0.6); if (typeof step === 'number') g = Math.max(g, Vehicle.toWorld(_w.set(l0.x, lerp(FLOOR, -1.8, clamp(step, 0, 1)), l0.z), V3()).y); this.gr = false; if (p.y <= g) { if (this.vel.y < -13) this.knock(V3(0, 3, 0), 1.2); p.y = g; this.vel.y = Math.max(0, this.vel.y); this.gr = true; }
    for (const s of Near.get(SOLIDS, p.x, p.z)) { const dx = p.x - s.x, dz = p.z - s.z; if (Math.abs(dx) > s.rad + 1 || Math.abs(dz) > s.rad + 1) continue; if (s.t === 'box') { if (Math.abs(dx) < s.hx + P_R && Math.abs(dz) < s.hz + P_R && p.y < s.y + s.hy - 0.3 && p.y + P_H > s.y - s.hy) { const ox = s.hx + P_R - Math.abs(dx), oz = s.hz + P_R - Math.abs(dz); if (ox < oz) p.x += Math.sign(dx) * ox; else p.z += Math.sign(dz) * oz; } } else { const d = Math.hypot(dx, dz), r = s.r + P_R; if (d < r && p.y < s.y + (s.h ? s.h / 2 : s.r)) { p.x += dx / (d || 1) * (r - d); p.z += dz / (d || 1) * (r - d); } } }
    // the vehicle itself: land on it, walk in through the back, or get bumped by it
    const V = Vehicle, l = V.toLocal(p, _v).clone(); if (Math.abs(l.x) < 2.15 && Math.abs(l.z) < 4.85 && l.y > -1.7 && l.y < 3.2) {
      if (l.y > ROOF - 0.5 && Math.abs(l.x) < 1.85) { this.toV(); return; } if (G.S.door && l.x > 1.2 && l.x < 1.9 && Math.abs(l.z + 1.55) < 0.55) { this.toV(); this.pos.y = Math.max(this.pos.y, FLOOR + 0.03); return; } if (G.S.door && l.x > 1.2 && Math.abs(l.z + 1.55) < 0.5) return; if (G.S.gate && l.z > 3.6 && Math.abs(l.x) < 0.75) { this.toV(); this.pos.y = Math.max(this.pos.y, FLOOR + 0.05); return; }
      const rel = V3().copy(V.vel).sub(this.vel), ox = 2.15 - Math.abs(l.x), oz = 4.85 - Math.abs(l.z); if (l.y < ROOF - 0.5) { if (ox < oz) l.x += Math.sign(l.x) * ox; else l.z += Math.sign(l.z) * oz; V.toWorld(l, p); if (rel.length() > 7 && this.bonk <= 0) this.knock(rel.multiplyScalar(0.8).add(V3(0, 5, 0)), 1.8); } }
  }
  // ---- what can I use from here?
  interactables() {
    const S = G.S, L = []; if (this.rider) return [{ p: null, label: IS_TOUCH ? 'Tap to wriggle free' : 'Tap to wriggle free, or Space', go: () => this.wiggle() }]; { const v = Brawl.carrying(G.myNid()); if (v) return [{ p: null, label: 'Put ' + Brawl.name(v) + ' down' + (IS_TOUCH ? '' : ', click to throw'), go: () => act({ c: 'toss', drop: 1 }) }]; } if (this.fish) return [{ p: null, label: this.fish.b > 0 ? 'NOW! Pull!' : 'Wait for the float to dip', go: () => Rod.pull(this) }]; const rod = () => { if (!this.fishT || G.time - this.fishT > 0.4 || G.time < this.fishT) { this.fishT = G.time; this.canFish = !!Rod.spot(this); } return this.canFish && !this.holding(); }, cast = { p: null, label: 'Go fishing', go: () => Rod.cast(this) };
    if (this.seat < 0) for (const r of G.players.values()) if (r.f === this.f && r.seat < 0 && r.pos.distanceTo(this.pos) < 2.6) L.push({ p: [r.pos.x, r.pos.y + (r.bonk > 0 ? 0.4 : 1.15), r.pos.z], mate: r.nid, label: 'Pick up ' + r.name + (IS_TOUCH ? '' : ', click to punch'), go: () => act({ c: 'lift', to: r.nid }) }); if (this.f === 'w' && Cave.at(this.pos)) return Cave.targets(this, L); if (this.f === 'w') { Cave.ins.forEach((e, i) => { if (Math.hypot(this.pos.x - e.x - e.fx, this.pos.z - e.z - e.fz) < 3.6) L.push({ p: [e.x + e.fx * 0.4, e.y + 1.2, e.z + e.fz * 0.4], label: 'Go down into the caverns', far: 5, go: () => Cave.down(this, i) }); }); const d = Vehicle.toLocal(this.pos, V3()); if (S.hp < 99.5 && Math.abs(d.x) < 4 && Math.abs(d.z) < 6.8 && Math.abs(d.y) < 4) { const q = Vehicle.toWorld(V3(clamp(d.x, -1.7, 1.7), 0.1, clamp(d.z, -4.4, 4.4)), V3()); if (Math.abs(d.z + 1.55) > 1.1 || d.x < 0) L.push({ p: [q.x, q.y, q.z], far: 3.4, label: 'Repair the ' + FORM_NAME[S.form] + ', ' + Math.round(S.hp) + '% (hold)', hold: () => this.repair() }); } if (Math.abs(d.x) < 4.2 && Math.abs(d.z) < 7 && Math.abs(d.y) < 4) L.push({ p: null, label: 'Climb in', go: () => this.climbIn() }); const P = this.pos, nr = (x, z, r) => Math.abs(P.x - x) < r && Math.abs(P.z - z) < r;
      for (const c of COUNTERS) if (nr(c.x, c.z, 4)) L.push({ p: [c.x, c.y + 1.3, c.z], label: 'Shop', far: 4, go: () => UI.openView('shop') }); for (const f of FIRES) if (nr(f.x, f.z, 4)) L.push({ p: [f.x, f.y + 0.5, f.z], label: 'Toast a marshmallow', far: 4, go: () => act({ c: 'toast' }) }); GNOMES.forEach((g, i) => { if (!(S.gn & (1 << i)) && nr(g[0], g[1], 4)) L.push({ p: [g[0], g[2] + 0.7, g[1]], label: 'Pick up the gnome', far: 4, go: () => act({ c: 'gnome', i }) }); });
      this.cargoTargets(L); if (rod() && !L.some((q) => !q.p)) L.push(cast); return L; }
    if (this.seat >= 0) return [{ p: null, label: 'Stand up', go: () => this.stand() }];
    const it = (x, y, z, label, go, hold) => L.push({ p: [x, y, z], label, go, hold });
    if (this.pos.y > ROOF - 0.3) { it(-0.9, ROOF + 0.2, 1.75, 'Climb down the hatch', () => { this.pos.set(-0.4, FLOOR + 0.3, 1.8); }); if (Vehicle.vel.length() < 4 && rod()) L.push(cast); return L; }
    SEATS.forEach((s, i) => { if (!G.seatTaken(i)) it(s[0], FLOOR + 0.6, s[2], i === 0 ? 'Drive' : i === 1 ? 'Ride up front' : 'Sit at the table', () => this.sit(i)); });
    FORMS.forEach((f, i) => it(-0.24 + i * 0.24, 0.32, -3.25, 'Transform: ' + FORM_NAME[f], () => act({ c: 'form', f })));
    it(1.1, 0.35, 1.5, 'Eat a burger (' + S.burgers + ')', () => act({ c: 'eat' })); it(1.32, 0.3, 0.62, 'Drink coffee (' + S.coffee + ')', () => act({ c: 'drink' }));
    it(-1.38, 0.05, 0.88, 'Take a bomb', () => act({ c: 'bomb' }));
    it(1.42, 0.0, -2.12, this.tool === 'ext' ? 'Hang up the extinguisher' : 'Take the fire extinguisher', () => { this.tool = this.tool === 'ext' ? '' : 'ext'; });
    if (S.hp < 99.5) { it(1.3, -0.1, 2.75, 'Repair the ' + FORM_NAME[S.form] + ', ' + Math.round(S.hp) + '% (hold)', null, () => this.repair()); if (S.kits) it(1.22, 0.12, 2.02, 'Use a repair kit (' + S.kits + ')', () => act({ c: 'fix', p: 'engine', n: 0.01, k: 1 })); }
    if (S.water > 0.03) it(-1.32, -0.4, 1.62, 'Bail water (hold)', null, () => act({ c: 'fix', p: 'bail', n: 0.25 }));
    it(1.5, 0.5, -0.98, S.door ? 'Close the side door' : 'Open the side door', () => act({ c: 'door' })); it(1.0, 0.45, 4.15, S.gate ? 'Close the back door' : 'Open the back door', () => act({ c: 'gate' })); it(-1.4, 0.9, 1.75, 'Climb to the roof', () => { this.pos.set(-0.8, ROOF + 0.2, 1.8); });
    if (S.form === 'boat' && Vehicle.vel.length() < 4 && ((S.door && Math.abs(this.pos.z + 1.55) < 1 && this.pos.x > 0.5) || (S.gate && this.pos.z > 3.2)) && rod()) L.push(cast);
    for (const q of S.probs) { const s = PROB_SPOTS[q.t][q.i]; it(s[0], s[1], s[2], q.t === 'fire' ? (this.tool === 'ext' ? 'Spray it (hold)' : 'Beat out the fire (hold, slow)') : 'Patch the leak (hold)', null, () => { if (q.t === 'fire' && this.tool === 'ext') return; act({ c: 'fix', p: q.id, n: q.t === 'fire' ? 0.14 : 0.25 }); }); }
    this.cargoTargets(L); return L;
  }
  cargoTargets(L) { if (this.holding()) return; for (const c of cargo) if (c.frame === this.f && !c.held && !CARGO_TYPES[c.type].fixed) if (Loot.can(c)) L.push({ p: [c.body.position.x, c.body.position.y, c.body.position.z], label: IS_TOUCH ? 'Hold to pry it open, or grab it' : 'Hold to pry it open, click to grab', grab: c.id, pick: () => act({ c: 'grab', id: c.id }), hold: () => act({ c: 'pry', id: c.id }) }); else L.push({ p: [c.body.position.x, c.body.position.y, c.body.position.z], label: 'Grab ' + (c.type === 'cake' ? '' : 'the ') + (c.type === 'crate' ? 'delivery crate (sealed)' : CARGO_TYPES[c.type].name), grab: c.id, go: () => act({ c: 'grab', id: c.id }) }); }
  holding() { return cargo.find((c) => c.held && c.held === G.myKey()); }
  pickTarget() {
    const L = this.interactables(); if (!L.length) return null; const e = _w.set(this.pos.x, this.pos.y + EYE, this.pos.z).clone(), d = this.look(V3()); let best = null, bs = 0.72;
    for (const i of L) { if (!i.p) { if (bs < 0.86) { best = best && bs > 0.8 ? best : i; } continue; } const v = V3(i.p[0] - e.x, i.p[1] - e.y, i.p[2] - e.z), r = v.length(); if (r > (i.far || 2.5)) continue; const s = v.dot(d) / r + 0.05 * (1 - r / 2.5); if (s > bs) { bs = s; best = i; } }
    return best;
  }
  repair() { if (Vehicle.vel.length() > 6) { UI.toast('Stop first. Hard to weld a moving target.'); return; } this.wrench = 0.5; Snd.play('ratchet'); act({ c: 'fix', p: 'engine', n: 0.25 }); }
  // the extinguisher: foam goes where you look and smothers every fire in the way. From a seat you reach for the nearest one.
  spray(dt, seat) {
    this.foam = 0.2; this.sprT -= dt; if (this.sprT > 0) return; this.sprT = 0.15; const l = this.look(V3()), e = V3(this.pos.x, this.pos.y + (seat ? 1.1 : 1.3), this.pos.z), F = G.S.probs.filter((q) => q.t === 'fire').map((q) => { const s = PROB_SPOTS.fire[q.i], v = V3(s[0], s[1] + 0.3, s[2]).sub(e); return { q, v, r: v.length() }; }); let hit = [];
    if (this.f === 'v') { if (seat) { F.sort((a, b) => a.r - b.r); if (F[0]) { hit = [F[0].q.id]; l.copy(F[0].v).normalize(); } } else hit = F.filter((o) => o.r < 3.6 && (o.r < 0.9 || o.v.dot(l) / o.r > 0.72)).map((o) => o.q.id); }
    const r = (v) => +v.toFixed(2); act({ c: 'spray', f: this.f, p: [r(e.x + l.x * 0.5), r(e.y + l.y * 0.5 - 0.15), r(e.z + l.z * 0.5)], d: [r(l.x), r(l.y), r(l.z)], q: hit });
  }
  quickFix(dt) { const S = G.S; if (S.probs.some((q) => q.t === 'fire')) { this.spray(dt, true); return 'fire'; } if (S.hp < 99.5) { if (Vehicle.vel.length() > 6) { if (!this.qT) { this.qT = 1; UI.toast('Stop first, then hold F to repair.'); } return ''; } this.fxT = (this.fxT || 0) + dt; this.wrench = 0.4; if (this.fxT > 0.25) { this.fxT = 0; Snd.play('ratchet'); act({ c: 'fix', p: 'engine', n: 0.2 }); } return 'fix'; } if (!this.qT) { this.qT = 1; UI.toast('Nothing is broken. Enjoy it while it lasts.'); } return ''; }
  use() { if (this.bonk > 0) return; const t = this.target; if (t && t.go) { t.go(); Snd.play('click'); } }
  primary() { // left click: throw what or who you hold, lob a bomb from a seat, punch, or grab
    if (this.bonk > 0 || !G.S || this.rider) return; if (this.f === 'w' && Cave.at(this.pos) && !Brawl.carrying(G.myNid()) && Cave.click(this)) return; const l = this.look(V3()); if (Brawl.carrying(G.myNid())) { act({ c: 'toss', x: l.x, y: l.y, z: l.z }); FX.play({ k: 'swing' }); return; }
    if (this.tool === 'ext' && this.seat < 0) return;
    if (this.holding()) { act({ c: 'throw', x: l.x, y: l.y, z: l.z, p: 9, v: this.f === 'w' ? this.vel.toArray() : null }); return; }
    if (this.seat >= 0) { const w = this.aimW(); act({ c: 'lob', x: w.x, y: w.y, z: w.z }); return; }
    const t = this.target; if (t && t.grab) (t.go || t.pick)(); else if (t && t.mate) this.punch(t.mate); else this.shove();
  }
  aimW() { if (this.cam === 'chase') return UI.camera.getWorldDirection(V3()).add(V3(0, 0.12, 0)); return this.lookW(V3()); }
  dance() { if (this.seat >= 0 || this.rider || this.bonk > 0) return; this.emo = ((this.emo || 0) % DANCES.length) + 1; this.tool = ''; this.fish = null; UI.toast(DANCES[this.emo - 1]); act({ c: 'emote', n: this.emo }); }
  punch(n) { if (G.time - (this.punT || -9) < 0.32) return; this.punT = G.time; const l = this.look(V3()), L = Math.hypot(l.x, l.z) || 1; FX.play({ k: 'swing' }); act({ c: 'punch', to: n, x: l.x / L, z: l.z / L }); }
  shove() { if (this.rider || this.bonk > 0) return; FX.play({ k: 'swing' }); const l = this.look(V3()); for (const r of G.players.values()) if (r.f === this.f && r.pos.distanceTo(this.pos) < 2 && r.pos.clone().sub(this.pos).normalize().dot(l) > 0.4) { act({ c: 'shove', to: r.nid, x: l.x * 7, z: l.z * 7 }); return; } }
}
