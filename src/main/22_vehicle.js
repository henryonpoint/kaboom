// The one shared vehicle. `Vehicle` owns the rigid body, the hull contact and the damage;
// each form is a controller object in CONTROLLERS that is swapped in when the transformation lands.
// Vehicle space: forward is -z, up is +y, right is +x, the origin is the centre of mass.
const MASS = 1400, GRAV = 9.82;
const _v = V3(), _w = V3(), _n = V3(), _f = V3(), _r = V3(), _u = V3();
const cv = (v) => new CANNON.Vec3(v.x, v.y, v.z);
const HULL = []; for (const x of [-1.65, 1.65]) for (const z of [-4.5, -1.5, 1.5, 4.4]) { HULL.push([x, -1.05, z]); HULL.push([x * 0.95, 1.7, z]); }
const WING = [[-7.2, 1.2, -0.6], [7.2, 1.2, -0.6], [0, -0.4, -5.6]];
const WHEELS = [[-1.42, -0.72, -2.9, 1], [1.42, -0.72, -2.9, 1], [-1.42, -0.72, 2.75, 0], [1.42, -0.72, 2.75, 0]];
const WHEEL_R = 0.62, SUS = 0.55;

const Vehicle = {
  body: null, q: new THREE.Quaternion(), qi: new THREE.Quaternion(), pos: V3(), vel: V3(), gl: V3(0, -GRAV, 0), acc: V3(),
  airborne: false, inWater: 0, wheelC: [0, 0, 0, 0], wheelOn: [0, 0, 0, 0], steer: 0, spin: 0, in: { x: 0, y: 0, thr: 0, brake: 0, up: 0 }, speed: 0, flip: 0, jam: 0, bumpT: 0, wing: null, shift: 0,
  init() {
    const b = this.body = new CANNON.Body({ mass: MASS, linearDamping: 0.01, angularDamping: 0.12 });
    b.addShape(new CANNON.Box(new CANNON.Vec3(1.65, 1.3, 4.45)), new CANNON.Vec3(0, 0.35, 0));
    this.wing = new CANNON.Box(new CANNON.Vec3(7.2, 0.15, 0.95)); this.fixInertia(); phys.addBody(b);
    b.addEventListener('collide', (e) => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()), t = e.body && SOLIDS.find((s) => s.body === e.body); if (t && t.tree && (v > 9 || G.S.form === 'plane')) Sim.toFell.push(t.tree); if (v > 3) this.impact(v, 'thing'); });
  },
  fixInertia() { const b = this.body; b.inertia.set(MASS * 7.2, MASS * 7.8, MASS * 1.7); b.invInertia.set(1 / b.inertia.x, 1 / b.inertia.y, 1 / b.inertia.z); b.updateInertiaWorld(true); },
  setWing(on) { const b = this.body, has = b.shapes.includes(this.wing); if (on && !has) b.addShape(this.wing, new CANNON.Vec3(0, 1.2, -0.6)); if (!on && has) b.removeShape(this.wing); this.fixInertia(); },
  place(x, y, z, yaw) {
    const b = this.body; b.position.set(x, y, z); b.quaternion.setFromEuler(0, yaw, 0); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.force.set(0, 0, 0); b.torque.set(0, 0, 0);
    this.gl.set(0, -GRAV, 0); this.acc.set(0, 0, 0); this.sync(); this.steer = 0; streamSolids(b.position, true);
  },
  fwd: V3(0, 0, -1), up: V3(0, 1, 0), right: V3(1, 0, 0), zone: null,
  sync() { const b = this.body; this.q.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); this.qi.copy(this.q).invert(); this.pos.set(b.position.x, b.position.y, b.position.z); this.vel.set(b.velocity.x, b.velocity.y, b.velocity.z); },
  toWorld(l, out) { return out.copy(l).applyQuaternion(this.q).add(this.pos); },
  toLocal(w, out) { return out.copy(w).sub(this.pos).applyQuaternion(this.qi); },
  velAt(rel, out) { const w = this.body.angularVelocity, v = this.body.velocity; return out.set(v.x + w.y * rel.z - w.z * rel.y, v.y + w.z * rel.x - w.x * rel.z, v.z + w.x * rel.y - w.y * rel.x); },
  force(fx, fy, fz, rel) { this.body.applyForce(new CANNON.Vec3(fx, fy, fz), new CANNON.Vec3(rel.x, rel.y, rel.z)); },

  impact(v, what) {
    const now = G.time; if (now - this.bumpT < 0.35) return; this.bumpT = now;
    Sim.fx('bump', { v: +v.toFixed(1) });
    if (v > 5.5) { Sim.damage((v - 5) * 1.7, what); if (v > 9 && Math.random() < (v - 8) * 0.06 * Sim.crewScale()) Sim.addProblem(G.S.form === 'boat' || Math.random() < 0.5 ? 'leak' : 'fire'); }
  },
  // springy contact between the hull points and the ground
  hullContact(points, k, d, mu) {
    let deep = 0;
    for (const p of points) {
      _r.set(p[0], p[1], p[2]).applyQuaternion(this.q); const wx = this.pos.x + _r.x, wy = this.pos.y + _r.y, wz = this.pos.z + _r.z, g = groundAt(wx, wz, wy + 1), pen = g - wy;
      if (pen <= 0) continue; deep++;
      groundNormal(wx, wz, wy + 1, _n); this.velAt(_r, _v); const vn = _v.dot(_n);
      if (vn < -4) this.impact(-vn, 'ground');
      const N = clamp(Math.min(pen, 0.8) * k - vn * d, 0, MASS * 60); _w.copy(_v).addScaledVector(_n, -vn); const vt = _w.length(), F = vt > 0.05 ? Math.min(mu * N, vt * 2600) / vt : 0;
      this.force(_n.x * N - _w.x * F, _n.y * N - _w.y * F, _n.z * N - _w.z * F, _r);
      if (pen > 1.2) { this.body.position.y += (pen - 1.2) * 0.3; }
    }
    return deep;
  },
  buoyancy(floaty, keel = 1.1) {
    let wet = 0;
    for (const x of [-1.45, 1.45]) for (const z of [-4, -1.4, 1.4, 4]) {
      _r.set(x, -keel, z).applyQuaternion(this.q); const wx = this.pos.x + _r.x, wy = this.pos.y + _r.y, wz = this.pos.z + _r.z, d = waterAt(wx, wz, G.time) - wy;
      if (d <= 0) continue; wet++; this.velAt(_r, _v);
      const F = (MASS * GRAV / 8) * clamp(d / 0.6, 0, 2.6) * floaty; this.force(-_v.x * 12, F - _v.y * 420, -_v.z * 12, _r);
    }
    this.inWater = wet / 8;
    if (wet) { const w = this.body.angularVelocity, k = 1 - 0.022 * this.inWater; w.x *= k; w.z *= k; w.y *= 1 - 0.012 * this.inWater; }
    return this.inWater;
  },
  power() { const S = G.S; return (0.4 + 0.6 * S.hp / 100) * (S.fuel > 0 ? 1 : 0.22) * (S.hp <= 0 ? 0.3 : 1) * (S.stall > 0 ? 0 : 1) * (1 + 0.13 * S.up.eng); },

  step(dt) {
    const S = G.S, b = this.body; this.sync();
    _f.set(0, 0, -1).applyQuaternion(this.q); _u.set(0, 1, 0).applyQuaternion(this.q);
    this.speed = this.vel.dot(_f);
    const form = S.tf && S.tf.t > S.tf.dur * 0.5 ? 'none' : S.form, C = CONTROLLERS[form] || CONTROLLERS.none;
    this.fwd = _f.clone(); this.up = _u.clone(); this.right = V3().crossVectors(this.fwd, this.up);
    (this.was ||= { v: V3(), w: V3() }).v.copy(this.body.velocity); this.was.w.copy(this.body.angularVelocity);
    const Z = this.zone = ZoneRules.evaluate({ form: S.form, x: this.pos.x, y: this.pos.y, z: this.pos.z, airborne: this.airborne, viol: S.viol }, dt); S.viol = Z.viol; if (Z.push && S.form !== 'plane') this.force(MASS * Z.push * 1.3, -MASS * Z.down, 0, V3());
    C.step(this, S, dt, Z);
    const hull = this.hullContact(HULL, form === 'boat' ? 52000 : 46000, 2600, form === 'boat' ? 0.55 : 0.5) + (S.form === 'plane' ? this.hullContact(WING, 16000, 1200, 0.3) : 0);
    this.airborne = !this.wheelOn.some(Boolean) && !hull && !this.inWater;
    this.winches(dt, S);
    // nobody stays upside down for long: the crew heaves it back over
    if (this.up.y < 0.35 && this.vel.length() < 4 && !this.airborne) { this.flip += dt; if (this.flip > 2.2) this.righten(); } else this.flip = 0;
    if (b.velocity.length() > 60) b.velocity.scale(60 / b.velocity.length(), b.velocity);
    const w = b.angularVelocity.length(); if (w > 5) b.angularVelocity.scale(5 / w, b.angularVelocity);
  },
  righten() { const yaw = Math.atan2(-this.fwd.x, -this.fwd.z); this.flip = 0; const p = this.pos; this.place(p.x, Math.max(groundAt(p.x, p.z, p.y + 2), waterAt(p.x, p.z, G.time)) + 2.2, p.z, yaw); Sim.fx('heave', {}); Sim.damage(3, 'flip'); },
  // rope from the front or rear hook to a post: reels in while the driver pulls, holds like an anchor otherwise
  winches(dt, S) {
    for (const end of ['f', 'r']) {
      const w = S.winch[end]; if (!w) continue;
      _r.set(0, -0.5, end === 'f' ? -4.7 : 4.6).applyQuaternion(this.q); _v.set(w[0] - this.pos.x - _r.x, w[1] - this.pos.y - _r.y, w[2] - this.pos.z - _r.z);
      const L = _v.length(), pull = end === 'f' ? this.in.y > 0.1 || this.in.crank : this.in.y < -0.1;
      if (pull) { w[3] = Math.max(1.6, Math.min(w[3], L + 0.4) - 3.4 * dt); }
      if (L < 4.2 && end === 'f') { S.winch[end] = null; Sim.fx('unhook', {}); continue; }
      if (L > w[3]) { _v.multiplyScalar(1 / L); this.velAt(_r, _w); const T = clamp((L - w[3]) * 16000 - _w.dot(_v) * 2600, 0, 26000); this.force(_v.x * T, _v.y * T, _v.z * T, _r); if (L > w[3] + 9) { S.winch[end] = null; Sim.fx('snap', {}); } }
    }
  },
  // felt gravity inside the cabin: tilts, bumps and free fall all come from here
  after(dt, v0) {
    this.sync(); const b = this.body.velocity;
    _v.set((b.x - v0.x) / dt, (b.y - v0.y) / dt, (b.z - v0.z) / dt); if (_v.length() > 60) _v.setLength(60);
    this.acc.lerp(_v, 0.35); this.gl.set(-this.acc.x, -GRAV - this.acc.y, -this.acc.z).applyQuaternion(this.qi);
    if (this.gl.length() > 45) this.gl.setLength(45);
  },
};

// ---------------------------------------------------------------- form controllers
const CONTROLLERS = {
  none: { step(V) { V.wheelOn.fill(0); V.buoyancy(0.8); } },
  // RV: top heavy, rear wheel drive, four clunky gears
  rv: {
    top: [7, 13, 20, 27],
    step(V, S, dt, Z) {
      const I = V.in, wet = V.buoyancy(0.72 * (1 - S.water * 0.55)); V.shift = Math.max(0, V.shift - dt);
      V.steer = damp(V.steer, I.x * lerp(0.55, 0.17, clamp(Math.abs(V.speed) / 24, 0, 1)), 7, dt);
      const s = Math.abs(V.speed), top = this.top[S.gear - 1];
      if (S.auto) { if (S.gear < 4 && s > top * 0.86 && I.y > 0) Sim.shift(1, true); else if (S.gear > 1 && s < this.top[S.gear - 2] * 0.55) Sim.shift(-1, true); }
      V.wheels(dt, S, I.y >= 0 || V.speed < 1 ? I.y : 0, Math.max(I.brake, I.y < 0 && V.speed > 1 ? 0.8 : 0), wet > 0.5 ? 0.1 : 1, (V.shift > 0 ? 0 : 1) * (s > top ? 0.05 : 1) * [9.2, 6.6, 4.9, 3.6][S.gear - 1] * V.power());
      if (Math.abs(I.y) > 0.1) S.fuel = Math.max(0, S.fuel - dt * 0.12);
      if (wet > 0.15) { // wading: the wheels churn, and near a shore they find the bottom and haul it out
        const d = V.fwd, deep = V.pos.y - 1.5 - groundAt(V.pos.x, V.pos.z, -50), shore = 1 - smooth(1.5, 5, deep), ahead = groundAt(V.pos.x + d.x * 9, V.pos.z + d.z * 9, -50) - groundAt(V.pos.x, V.pos.z, -50), v = V.speed; if (wet > 0.4) S.water = Math.min(1, S.water + dt * lerp(0.03, 0.008, shore));
        const a = I.y * (3.4 + 5.5 * shore) * clamp(1 - Math.abs(v) / 8, 0, 1) * (S.fuel > 0 ? 1 : 0.6); V.body.velocity.x += d.x * a * dt; V.body.velocity.z += d.z * a * dt; if (I.y > 0.1 && ahead > 0.4 && shore > 0.3 && v < 5) V.body.velocity.y += dt * Math.min(5, ahead * 1.6); V.body.angularVelocity.y += (-I.x * 0.8 * (I.y < 0 ? -1 : 1) - V.body.angularVelocity.y) * dt * 2 * Math.min(1, wet);
      }
    },
  },
  // Plane: forgiving angles, stingy fuel, one engine stronger than the other
  plane: {
    step(V, S, dt, Z) {
      const I = V.in, b = V.body, vf = Math.max(0, V.speed), wet = V.buoyancy(0.85 * (1 - S.water * 0.5)), g = MASS * GRAV;
      V.steer = damp(V.steer, I.x * 0.4, 6, dt); const thr = clamp(I.thr, 0, 1); let pw = Math.min(1, V.power() + (S.fuel > 0 && S.stall <= 0 ? (100 - S.hp) * 0.003 : 0)) * Z.thrust * (Z.engineCut ? 0 : 1);
      if (S.cough > 0) pw *= 0.35;
      const alt = V.pos.y - 1.7 - Math.max(groundAt(V.pos.x, V.pos.z, V.pos.y), waterAt(V.pos.x, V.pos.z, G.time)), low = Z.push || Z.gate ? 0 : 1 - smooth(5, 16, alt), go = low * smooth(0.6, 0.85, thr) * (I.up < -0.1 ? 0 : 1);
      const T = MASS * (10.4 + 6.5 * go * (1 - smooth(14, 26, vf))) * thr * pw * (1 - vf / 64) * (wet ? 0.95 : 1); V.force(V.fwd.x * T, V.fwd.y * T, V.fwd.z * T, V3());
      if (thr > 0.05) S.fuel = Math.max(0, S.fuel - dt * (0.12 + 0.5 * thr) * (1 - 0.22 * S.up.tank));
      V.wheels(dt, S, 0, I.brake || (thr < 0.05 ? 0.35 : 0), 1, 0);
      // wings
      const aoa = Math.atan2(-V.vel.dot(V.up), Math.max(1, vf)); let CL = clamp(0.5 + 4.2 * aoa, -0.5, 1.35); if (aoa > 0.38) CL = 0.55;
      const lift = Math.min(g * 2.4, g * (vf * vf) / (16 * 16) * (CL + 0.45 * go)) * Z.lift; V.force(V.up.x * lift, V.up.y * lift, V.up.z * lift, V3());
      const drag = MASS * (0.0042 * vf * vf + 0.02 * vf + Math.abs(CL) * vf * 0.012), side = V.vel.dot(V.right) * MASS * 0.9 * clamp(vf / 12, 0, 1);
      V.force(-V.fwd.x * drag - V.right.x * side, -V.fwd.y * drag - V.right.y * side, -V.fwd.z * drag - V.right.z * side, V3());
      if (Z.down) V.force(0, -MASS * Z.down, 0, V3()); if (thr < 0.12 && V.airborne) { const fl = -MASS * vf * 0.17 * (1 - thr / 0.12); V.force(V.fwd.x * fl, V.fwd.y * fl, V.fwd.z * fl, V3()); } /* throttle closed: flaps out */ if (Z.push) V.force(MASS * Z.push, 0, 0, V3());
      // attitude: aim for a bank and a pitch rather than raw torque, so anybody can fly it badly
      const auth = Z.push ? 1 : clamp((vf - 5) / 7, 0, 1), air = V.airborne || vf > 9;
      if (air && wet < 0.6) {
        const w = b.angularVelocity, pitch = Math.asin(clamp(V.fwd.y, -1, 1)), bank = Math.atan2(V.right.y, Math.max(0.05, V.up.y)), t = G.time, tb = Z.turb + S.gust;
        const wantBank = -I.x * 0.8 + 0.05 + Math.sin(t * 2.3) * 0.1 * tb, wantPitch = 0.045 + 0.2 * go * smooth(9, 14, vf) * (1 - Math.abs(I.up)) + I.up * 0.42 * (I.up > 0 ? clamp((vf - 9) / 7, 0, 1) : 1) + Math.sin(t * 1.7 + 1) * 0.12 * tb - (vf < 11 && !Z.push ? 0.35 * (1 - vf / 11) : 0);
        const rr = clamp((bank - wantBank) * 2.4, -1.6, 1.6), pr = clamp((wantPitch - pitch) * 2.2, -1.1, 1.1), yr = clamp(GRAV * Math.tan(clamp(bank, -1, 1)) / Math.max(12, vf), -0.9, 0.9);
        const yaw = Math.atan2(-V.fwd.x, -V.fwd.z), yt = Z.push ? clamp(angDiff(yaw, Z.push < 0 ? Math.PI / 2 : -Math.PI / 2) * 1.8, -2, 2) : yr; // the wind also turns you round
        // bank > 0 means right wing high, which turns left (positive yaw)
        const k = 1 - Math.exp(-6 * auth * dt); _w.set(0, yt, 0).addScaledVector(V.right, pr).addScaledVector(V.fwd, rr);
        w.x += (_w.x - w.x) * k; w.y += (_w.y - w.y) * k; w.z += (_w.z - w.z) * k;
      } else if (!air) { b.angularVelocity.y += (-I.x * 0.9 * clamp(vf / 5, 0, 1) - b.angularVelocity.y) * dt * 3; }
      if (wet > 0.4) { S.water = Math.min(1, S.water + dt * 0.014); const dr = dt * lerp(0.5, 0.1, thr); b.velocity.x *= 1 - dr; b.velocity.z *= 1 - dr; }
      if (Z.dmg) Sim.damage(Z.dmg * dt, 'zone');
    },
  },
  // Boat: always leaking a little, steers like a bathtub
  boat: {
    step(V, S, dt) {
      const I = V.in, b = V.body, wet = V.buoyancy(1.12 - S.water * 0.62, 1.62); V.wheelOn.fill(0); V.steer = damp(V.steer, I.x * 0.5, 4, dt);
      const vr = V.vel.dot(V.right), vf = V.speed;
      if (wet > 0.2) {
        const T = MASS * (I.y > 0 ? 6.4 : 3.2) * I.y * V.power(); V.force(V.fwd.x * T, 0, V.fwd.z * T, V3().copy(V.fwd).multiplyScalar(-3).setY(0));
        const df = MASS * (0.22 * vf + 0.021 * vf * Math.abs(vf)), ds = MASS * 1.1 * vr; V.force(-V.fwd.x * df - V.right.x * ds, 0, -V.fwd.z * df - V.right.z * ds, V3());
        b.angularVelocity.y += (-I.x * clamp(vf / 6 + I.y * 0.35, -1, 1) * 0.75 - b.angularVelocity.y) * dt * 2.2;
        if (S.anchor) { b.velocity.x *= 1 - dt * 2.5; b.velocity.z *= 1 - dt * 2.5; }
        const x = V.pos.x; if (x > 930 && x < 1115) { const dx = x + 6, dz = pathZ(dx) - pathZ(x); b.velocity.x += dt * 1.1; b.velocity.z += dt * 1.1 * dz / 6; } // river current
        if (Math.abs(I.y) > 0.1) S.fuel = Math.max(0, S.fuel - dt * 0.16);
      }
      // running aground: the hull has rollers under it, so it slides up a beach and off again
      const deepB = V.pos.y - 1.6 - groundAt(V.pos.x, V.pos.z, -50); if (deepB < 1.2 && wet > 0.02 && Math.abs(I.y) > 0.1 && Math.abs(vf) < 5) { const a = I.y * 9 * dt; b.velocity.x += V.fwd.x * a; b.velocity.z += V.fwd.z * a; if (groundAt(V.pos.x + V.fwd.x * 8 * Math.sign(I.y), V.pos.z + V.fwd.z * 8 * Math.sign(I.y), -50) > groundAt(V.pos.x, V.pos.z, -50) + 0.3) b.velocity.y += dt * 5; }
      if (wet <= 0.2 && !V.airborne) { // beached: it flops along like a sad seal
        const hop = Math.sin(G.time * 7) > 0.6 && Math.abs(I.y) > 0.2 ? 1 : 0; if (hop) { b.velocity.x += V.fwd.x * I.y * dt * 9; b.velocity.z += V.fwd.z * I.y * dt * 9; b.velocity.y += dt * 9; } b.angularVelocity.y += -I.x * dt * 2 * hop;
      }
      S.water = clamp(S.water + dt * (wet > 0.2 ? 0.0028 + 0.011 * S.probs.filter((p) => p.t === 'leak').length * Sim.crewScale() : -0.03), 0, 1);
    },
  },
};
Vehicle.wheels = function (dt, S, drive, brake, gripK, accel) { const wet = 1 - 0.3 * rainAt(G.time) * smooth(6, 12, Math.abs(this.speed)); // rain makes fast corners slide. It must never take away climbing grip
  const b = this.body; let on = 0;
  for (let i = 0; i < 4; i++) {
    const W = WHEELS[i]; _r.set(W[0], W[1], W[2]).applyQuaternion(this.q); const ax = this.pos.x + _r.x, ay = this.pos.y + _r.y, az = this.pos.z + _r.z;
    const uy = Math.max(0.35, this.up.y), g = groundAt(ax, az, ay + 0.5), dist = (ay - g) / uy, reach = SUS + WHEEL_R, c = reach - dist;
    if (c <= 0 || this.up.y < 0.2) { this.wheelC[i] = damp(this.wheelC[i], 0, 10, dt); this.wheelOn[i] = 0; continue; }
    this.wheelOn[i] = 1; on++; this.wheelC[i] = Math.min(c, SUS); this.velAt(_r, _v); groundNormal(ax, az, ay + 0.5, _n);
    const vn = _v.dot(_n), N = clamp(c * 30000 - vn * 3000 + (c > SUS ? (c - SUS) * 60000 : 0), 0, MASS * 26); if (vn < -6.5) this.impact(-vn, 'ground');
    // wheel directions along the ground
    const a = W[3] ? this.steer : 0, fx = V3().copy(this.fwd).multiplyScalar(Math.cos(a)).addScaledVector(this.right, Math.sin(a)); fx.addScaledVector(_n, -fx.dot(_n)).normalize(); const sx = V3().crossVectors(fx, _n);
    const vf = _v.dot(fx), vs = _v.dot(sx), mu = gripAt(ax, az) * gripK * (_n.y < 0.8 ? 0.35 : 1);
    let Ff = -vf * 26, Fs = -vs * MASS * 2.1; if (!W[3]) Ff += drive * accel * MASS * 0.5;
    if (brake) Ff -= clamp(vf * 900, -1, 1) * brake * MASS * 2.2; else if (!drive && Math.abs(vf) < 0.6) Ff -= vf * 1500;
    const maxF = mu * N * (W[3] ? 1.0 : brake > 0.9 ? 0.55 : 0.95), len = Math.hypot(Ff, Fs); if (len > maxF) { Ff *= maxF / len; Fs *= maxF / len; } Fs = clamp(Fs, -maxF * wet, maxF * wet);
    _r.y += -0.35; b.applyForce(new CANNON.Vec3(_n.x * N, _n.y * N, _n.z * N), cv(_r)); _r.y += 0.7; b.applyForce(new CANNON.Vec3(fx.x * Ff + sx.x * Fs, fx.y * Ff + sx.y * Fs, fx.z * Ff + sx.z * Fs), cv(_r));
  }
  this.spin += (this.speed / WHEEL_R + (drive && gripAt(this.pos.x, this.pos.z) < 0.5 && this.speed < 5 ? drive * 14 : 0)) * dt; return on;
};
