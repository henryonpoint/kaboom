// Hitchhikers, weather, the night visitor, dances and the cabin radio: the rules. Pictures are in 49_fun_art.js.
// Rain comes and goes on a schedule worked out from the shared clock, so everybody has the same weather without sending it.
// it never rains in snow country: it snows there, all the time
function rainAt(t) { const S = G.S; if (!S || G.mode === 'title') return 0; const k = t - S.t0; if (k < 100 || (Vehicle.body && Vehicle.pos.x < SNOW)) return 0; return smooth(0.3, 0.6, vnoise(k / 95 + 3.7, 8.2)); }
const nightAt = (t) => { const S = G.S; if (!S) return 0; const p = ((t - S.t0) / 900 + 0.06) % 1; return smooth(0.46, 0.55, p) * (1 - smooth(0.86, 0.95, p)); };
// name, outfit, hat, what they care about, what they say when it goes well, and badly
const RIDERS = [
  { n: 'Gus', c: 2, h: 5, q: 'air', ask: 'I do not do airplanes.', good: 'Nice and grounded. I like it.', bad: 'WE ARE FLYING. I SAID NO FLYING.' }, { n: 'Marla', c: 5, h: 0, q: 'fast', ask: 'I am very late. Floor it.', good: 'YES! Faster!', bad: 'My grandmother walks faster than this.' },
  { n: 'Professor Pim', c: 0, h: 7, q: 'boom', ask: 'No explosions please. I have a condition.', good: 'So peaceful in here.', bad: 'WHAT DID I JUST SAY ABOUT EXPLOSIONS?' }, { n: 'Captain Flo', c: 1, h: 1, q: 'sea', ask: 'I only trust boats. Get me on the water.', good: 'Now this is living!', bad: 'Too much land. I feel ill.' },
  { n: 'Dizzy', c: 3, h: 2, q: 'jump', ask: 'Can this thing jump? Please jump.', good: 'WOOOO! AGAIN!', bad: 'Booooring. Where are the ramps?' }, { n: 'Aunt Bev', c: 6, h: 6, q: 'smooth', ask: 'Drive carefully, dear. I have soup.', good: 'Lovely driving, dear.', bad: 'MY SOUP!' },
];
const Hitch = {
  cool: 20, still: 0, t: 0, talk: 0, force: -1,
  say(h, s, gap = 0) { if (gap && this.talk > 0) return; this.talk = gap || 4; Sim.fx('rider', { n: RIDERS[h.i].n, s }); },
  step(dt) {
    const S = G.S, V = Vehicle, p = V.pos; this.talk -= dt; const h = S.hitch;
    if (!h) { if ((this.cool -= dt) > 0 || S.won || S.tf || Sim.dead) return; this.cool = 4; const leg = Side.leg(p.x), R = pick(ROADS.filter((q) => !q.track && !q.piste)), side = Math.random() < 0.5 ? 1 : -1; let x, z; if (Math.random() < 0.55) { x = p.x + (60 + Math.random() * 170); z = pathZ(x) + side * 6.3; } else { const i = 1 + Math.floor(Math.random() * (R.pts.length - 2)), a = R.pts[i - 1], b = R.pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; x = b[0] - (b[1] - a[1]) / L * side * 6; z = b[1] + (b[0] - a[0]) / L * side * 6; }
      const d = Math.hypot(x - p.x, z - p.z), y = groundAt(x, z); if (d < 55 || d > 420 || Side.leg(x) !== leg || y < 1.2 || (x > TUN.x0 - 20 && x < TUN.x1 + 20 && Math.abs(z) < 30) || Math.abs(groundAt(x + 1.5, z) - y) > 0.9 || Math.abs(groundAt(x, z + 1.5) - y) > 0.9 || GATES.some((g) => x > g.x0 - 15 && x < g.x1 + 15)) return;
      const L = PLACES.filter((q) => q.leg === leg && q.job && Math.hypot(q.x - x, q.z - z) > 130 && Math.hypot(q.x - x, q.z - z) < 1500); if (!L.length) return; const q = L[Math.floor(Math.random() * L.length)]; let i = this.force; if (i < 0) do i = Math.floor(Math.random() * RIDERS.length); while (i === S.lastH); const road = Math.hypot(x - p.x, z - p.z); S.lastH = i; S.hitch = { i, x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), to: PLACES.indexOf(q), on: 0, m: 60, t: 0, d: Math.round(Math.hypot(q.x - x, q.z - z) + road * 0.2) }; Sim.say('There is somebody thumbing a ride nearby. Stop next to them if you like company.', 'hitch', 90); return; }
    if (!h.on) { const d = Math.hypot(h.x - p.x, h.z - p.z); this.still = d < 11 && V.vel.length() < 2.2 && !V.airborne && !Sim.dead ? this.still + dt : 0; if (this.still > 0.7) { h.on = 1; h.t = 0; this.still = 0; Sim.fx('board', { i: h.i }); this.say(h, 'Take me to ' + PLACES[h.to].name + '. ' + RIDERS[h.i].ask); } else if (d > 520) { S.hitch = null; this.cool = 8; } return; }
    h.t += dt; const r = RIDERS[h.i], sp = V.vel.length(), q = PLACES[h.to]; let k = 0; if (r.q === 'air') k = S.form === 'plane' && V.airborne ? -7 : sp > 4 ? 0.8 : 0; if (r.q === 'fast') k = sp > 17 ? 4 : sp < 7 ? -1.1 : 0; if (r.q === 'boom') k = sp > 3 ? 0.9 : 0; if (r.q === 'sea') k = S.form === 'boat' && hasWater(p.x, p.z) ? 5 : -0.35; if (r.q === 'jump') k = S.form === 'rv' && V.airborne && Side.air > 0.45 ? 26 : -0.3; if (r.q === 'smooth') k = sp > 3 ? 1 : 0;
    const before = h.m; h.m = clamp(h.m + k * dt, 0, 100); if (this.t !== Math.floor(h.m / 20)) { this.t = Math.floor(h.m / 20); if (h.t > 3) this.say(h, h.m > before ? r.good : r.bad, 9); } else if (k < -5) this.say(h, r.bad, 8); else if (k > 3) this.say(h, r.good, 14);
    if (Math.hypot(q.x - p.x, q.z - p.z) < q.r + 14 && sp < 5 && !V.airborne) { const n = clamp(Math.round(h.m / 20), 1, 5), pay = Math.round((18 + h.d * 0.08) * (0.4 + n * 0.25)); S.hitch = null; S.riders++; this.cool = 25; Side.pay(pay, 'fare'); Sim.fx('fare', { n: r.n, s: n }); Sim.say(['One star. They left it on the seat.', 'Two stars. Harsh but fair.', 'Three stars. I have seen worse. From you.', 'Four stars! Look at you, a real business.', 'FIVE STARS! I am framing this one.'][n - 1], 'fare', 1); }
    else if (Side.leg(p.x) !== q.leg) { S.hitch = null; this.cool = 25; Side.pay(10, 'fare'); this.say(h, 'You drove right past my stop! I will walk from here.'); Sim.fx('hopoff', {}); }
  },
  // bangs, bumps and wrecks
  shock(kind, amt) { const h = G.S && G.S.hitch; if (!h || !h.on) return; const q = RIDERS[h.i].q, k = kind === 'boom' ? (q === 'boom' ? 24 : 3) : q === 'smooth' ? 5 + amt * 2.2 : amt * 0.6; h.m = clamp(h.m - k, 0, 100); if (k > 4) this.say(h, RIDERS[h.i].bad, 3); },
};
// Something hovers over the valley at night. It likes campers. It does not like bombs.
const Ufo = {
  cool: 25, force: 0,
  step(dt) {
    const S = G.S, V = Vehicle, p = V.pos, u = S.ufo, n = Math.max(nightAt(G.time), this.force);
    if (!u) { if (n < 0.9 || S.won || S.tf || Sim.dead || S.octo) return; if ((this.cool -= dt) > 0) return; const a = Math.random() * TAU; S.ufo = { x: +(p.x + Math.cos(a) * 150).toFixed(1), y: +(p.y + 90).toFixed(1), z: +(p.z + Math.sin(a) * 150).toFixed(1), hp: 3, t: 0, m: 'come', b: 0 }; Sim.fx('ufo', { w: 'come' }); Sim.say('What is that light? That is not one of our trucks. Bomb it. Bomb it politely.', 'ufo', 200); return; }
    u.t += dt; const over = Math.hypot(u.x - p.x, u.z - p.z), go = (x, y, z, v) => { const dx = x - u.x, dy = y - u.y, dz = z - u.z, L = Math.hypot(dx, dy, dz) || 1, k = Math.min(1, v * dt / L); u.x = +(u.x + dx * k).toFixed(2); u.y = +(u.y + dy * k).toFixed(2); u.z = +(u.z + dz * k).toFixed(2); }, top = Math.max(p.y, groundAt(p.x, p.z)) + 15;
    if (u.m === 'leave' || n < 0.5 || Sim.dead || S.won) { u.m = 'leave'; go(u.x + 60, u.y + 90, u.z, 60); u.b = 0; if ((u.o = (u.o || 0) + dt) > 4) { S.ufo = null; this.cool = 150; } return; }
    if (u.m === 'come') { go(p.x, top, p.z, 15 + V.vel.length() * 0.8); u.b = 0; if (over < 4 && Math.abs(u.y - top) < 6 && u.t > 5) { u.m = 'beam'; u.t = 0; Sim.fx('ufo', { w: 'beam' }); } if (u.t > 60) u.m = 'leave'; }
    else if (u.m === 'beam') { go(p.x, Math.max(u.y, p.y + 9), p.z, 14); u.b = 1; const b = V.body, hi = p.y - groundAt(p.x, p.z); if (over < 7 && hi < 9 && b) { b.velocity.y += (3.2 - b.velocity.y) * Math.min(1, dt * 5) + 9.8 * dt; b.velocity.x *= 1 - dt * 1.4; b.velocity.z *= 1 - dt * 1.4; b.angularVelocity.y += dt * 1.1; } if (u.t > 3.4) { u.m = 'rest'; u.t = 0; Sim.fx('ufo', { w: 'drop' }); u.n = (u.n || 0) + 1; } }
    else { u.b = 0; go(p.x + Math.cos(u.t) * 26, top + 5, p.z + Math.sin(u.t) * 26, 16); if (u.t > 11) { u.m = u.n >= 3 ? 'leave' : 'come'; u.t = 4; } }
    for (const c of cargo) if (c.type === 'bomb' && c.frame === 'w' && !c.held && c.fuse > 0.02 && Math.hypot(c.body.position.x - u.x, c.body.position.y - u.y, c.body.position.z - u.z) < 5.5) c.fuse = 0.01;
  },
  blast(x, y, z, R) { const u = G.S.ufo; if (!u || u.m === 'leave' || Math.hypot(u.x - x, u.y - y, u.z - z) > Math.max(9, R * 0.8) || G.time - (u.h || -9) < 0.7) return; u.h = G.time; u.hp--; Sim.fx('ufo', { w: 'hit' }); if (u.m === 'beam') { u.m = 'rest'; u.t = 3; } if (u.hp > 0) return; Sim.fx('ufo', { w: 'crash', x: u.x, y: u.y, z: u.z }); for (let i = 0; i < 2; i++) { const c = makeCargo('crate', 'w', u.x + i * 2 - 1, u.y - 1, u.z); c.body.velocity.set((Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6); } G.S.ufo = null; G.S.ufos++; this.cool = 400; Side.pay(250, 'space debris'); Sim.say('You shot down a flying saucer. I am putting that on the business cards.', 'ufox', 1); },
};
const STATIONS = ['Off', 'Oom-pah FM', 'Dusty Trails', 'Surf 99', 'Moonlight', 'Disco Barn'];
const DANCES = ['The Sprinkler', 'The Chicken', 'The Robot'];
