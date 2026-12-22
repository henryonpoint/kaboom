// Restriction zones: why you cannot just fly the whole map.
// ZoneRules.evaluate(vehicle state) returns the forces and penalties for this tick. It is pure data in, data out, so tests
// can run it without a picture. The physical gates (tunnel, arches, falls, canyon, mud hill) are in the world itself.
const ZONES = [
  { id: 'woods', x0: -200, x1: 478, name: 'Tallpine Woods' }, { id: 'ridge', x0: 478, x1: 612, name: 'Squeeze Ridge' }, { id: 'lake', x0: 612, x1: 1120, name: 'Goose Lake' }, { id: 'lane', x0: 1120, x1: 2178, name: 'The Big Nope', lane: true },
  { id: 'junk', x0: 2178, x1: 2550, name: 'Magnet Mile' }, { id: 'ocean', x0: 2550, x1: 3060, name: 'Bad Mood Ocean' }, { id: 'home', x0: 3060, x1: 9999, name: "Grandma's Island" },
];
// You may fly anywhere you like, except through these. Each one crosses the whole valley and blows planes back the way they came,
// so every leg still needs its own form at least once: tunnel, river, canyon, mud hill, ocean.
const GATES = [
  { id: 'ridge', x0: 466, x1: 608, why: 'That storm on the ridge will not let a plane through. Land, and use the tunnel.', fly: 'STORM AHEAD. Planes, land here. Tunnel only.' },
  { id: 'lake', x0: 928, x1: 1116, why: 'The geese own the river canyon. All of it. Land on the lake and go by boat.', fly: 'GOOSE CANYON. Boats only.' },
  { id: 'junk', x0: 2224, x1: 2426, why: 'The junkyard magnets love wings. Put her down and drive.', fly: 'GIANT MAGNETS. Wings off.' },
  { id: 'ocean', x0: 2690, x1: 2956, why: 'Waterspouts, wall to wall. Nobody flies through that. Boat.', fly: 'WATERSPOUTS OFFSHORE. Boats only.' },
];
const gateAt = (x) => GATES.find((g) => x > g.x0 && x < g.x1) || null, gateAhead = (x, vx) => GATES.find((g) => (vx >= 0 ? x < g.x0 && x > g.x0 - 130 : x > g.x1 && x < g.x1 + 130)) || null;
const LANE = { half: WORLD.z - 40, top: 235 };
const zoneAt = (x) => { for (const z of ZONES) if (x < z.x1) return z; return ZONES[ZONES.length - 1]; };
const ZoneRules = {
  side: -1, // which side of the current gate the plane came from
  // v: {form, x, y, z, airborne, viol}. Returns {push, turn, down, turb, dmg, viol, zone, gate, forbidden}
  evaluate(v, dt) {
    const zone = zoneAt(v.x), gate = gateAt(v.x), r = { thrust: 1, lift: 1, down: 0, turb: 0, dmg: 0, push: 0, zone, gate, engineCut: false, forbidden: false, viol: v.viol };
    if (!gate) { const n = GATES.reduce((a, g) => (Math.abs(v.x - (g.x0 + g.x1) / 2) < Math.abs(v.x - (a.x0 + a.x1) / 2) ? g : a)); this.side = v.x < (n.x0 + n.x1) / 2 ? -1 : 1; }
    // changing shape in mid air does not get you through either, and nor does landing on top and driving over
    const high = gate && ((Math.abs(v.z) > 200 && gate.id !== 'ocean') || v.y - Math.max(0, groundAt(v.x, pathZ(v.x), 0)) > 16); // well above the real route, on the ground or not
    // a plane is caught on the ground and on the water too
    if (v.form !== 'plane' ? !high : !gate && !v.airborne) { r.viol = Math.max(0, v.viol - dt * 0.6); return r; }
    if (gate) { r.forbidden = true; r.viol = Math.min(1.2, v.viol + dt * 0.55); r.push = this.side * (9 + 34 * r.viol); r.turb = 0.35 + r.viol * 0.7; r.down = 2.2 * r.viol; r.dmg = r.viol > 0.5 ? 1.4 : 0; }
    else r.viol = Math.max(0, v.viol - dt * 0.5);
    if (Math.abs(v.z) > LANE.half) r.turb = Math.max(r.turb, 0.4); if (v.y > LANE.top) { r.down = Math.max(r.down, (v.y - LANE.top) * 0.35); r.turb = Math.max(r.turb, 0.35); }
    return r;
  },
  // flying over a hub without landing does not count: you must check in at every hub in order
  skipped(cp, x) { const next = HUBS[cp + 1]; return !!next && x > next.x + 88; },
};
