// Restriction zones: why you cannot just fly the whole map.
// ZoneRules.evaluate(vehicle state) returns the forces and penalties for this tick. It is pure data in, data out, so tests
// can run it without a picture. The physical gates (tunnel, arches, falls, canyon, mud hill) are in the world itself.
const ZONES = [
  { id: 'woods', x0: -200, x1: 478, name: 'Tallpine Woods', thrust: 0.42, why: 'Pollen in the propellers. Nothing takes off in these woods.', fly: 'NO FLY: the trees have a union' },
  { id: 'ridge', x0: 478, x1: 612, name: 'Squeeze Ridge', thrust: 0.42, why: 'The storm on the ridge slaps planes out of the sky. Use the tunnel.', fly: 'NO FLY: grumpy thunderstorm' },
  { id: 'lake', x0: 612, x1: 1120, name: 'Goose Lake', thrust: 0.72, why: 'This airspace belongs to the geese. They have lawyers.', fly: 'NO FLY: goose airspace' },
  { id: 'lane', x0: 1120, x1: 2178, name: 'The Big Nope Sky Lane', thrust: 1, lane: true, why: 'You left the sky lane. The wind out here has opinions.', fly: 'SKY LANE: planes only past this cliff' },
  { id: 'junk', x0: 2178, x1: 2550, name: 'Magnet Mile', thrust: 0.4, why: 'Junkyard magnets love wings. Stay on the ground.', fly: 'NO FLY: giant magnets' },
  { id: 'ocean', x0: 2550, x1: 3060, name: 'Bad Mood Ocean', thrust: 0.7, why: 'Waterspouts. So many waterspouts. Use a boat.', fly: 'NO FLY: waterspouts' },
  { id: 'home', x0: 3060, x1: 9999, name: "Grandma's Island", thrust: 0.7, why: 'Grandma said no planes on the lawn.', fly: '' },
];
const LANE = { half: 105, top: 82 };
const zoneAt = (x) => { for (const z of ZONES) if (x < z.x1) return z; return ZONES[ZONES.length - 1]; };
const ZoneRules = {
  // v: {form, x, y, z, airborne, viol}. Returns {thrust, lift, down, turb, dmg, viol, engineCut, zone, forbidden}
  evaluate(v, dt) {
    const zone = zoneAt(v.x), r = { thrust: 1, lift: 1, down: 0, turb: 0, dmg: 0, engineCut: false, zone, forbidden: false, viol: v.viol };
    if (v.form !== 'plane') { r.viol = Math.max(0, v.viol - dt * 0.5); return r; }
    r.thrust = zone.thrust;
    if (v.airborne) {
      const out = zone.lane ? Math.abs(v.z) > LANE.half || v.y > LANE.top : true;
      if (out) { r.forbidden = true; r.viol = Math.min(1.2, v.viol + dt * (zone.lane ? 0.16 : 0.26)); } else r.viol = Math.max(0, v.viol - dt * 0.4);
    } else r.viol = Math.max(0, v.viol - dt * 0.35);
    const k = r.viol;
    if (r.forbidden) { r.turb = 0.3 + k * 1.1; r.down = k * k * 7; r.dmg = k > 0.45 ? k * 3 : 0; r.lift = 1 - 0.75 * clamp((k - 0.4) / 0.6, 0, 1); r.engineCut = k >= 0.95; }
    return r;
  },
  // flying over a hub without landing does not count: you must check in at every hub in order
  skipped(cp, x) { const next = HUBS[cp + 1]; return !!next && x > next.x + 88; },
};
