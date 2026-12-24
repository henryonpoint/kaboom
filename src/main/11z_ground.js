// Two grids: a fine one along the delivery route, a coarser one for everything around it. They share their border points.
const TER = { x0: -120, z0: -224, cell: 4, nx: 847, nz: 113, h: null }, OUT = { x0: WORLD.x0, z0: -WORLD.z, cell: 8, nx: (WORLD.x1 - WORLD.x0) / 8 + 1, nz: WORLD.z / 4 + 1, h: null };
const inCore = (x, z) => x >= -120 && x <= 3264 && z >= -224 && z <= 224;
function buildHeights() {
  const { nx, nz, x0, z0, cell } = TER, h = TER.h = new Float32Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) h[i * nz + j] = landFull(x0 + i * cell, z0 + j * cell);
  for (let i = 1; i < nx - 1; i += 2) for (const j of [0, nz - 1]) h[i * nz + j] = (h[(i - 1) * nz + j] + h[(i + 1) * nz + j]) / 2; for (let j = 1; j < nz - 1; j += 2) for (const i of [0, nx - 1]) h[i * nz + j] = (h[i * nz + j - 1] + h[i * nz + j + 1]) / 2;
  const o = OUT.h = new Float32Array(OUT.nx * OUT.nz); for (let i = 0; i < OUT.nx; i++) for (let j = 0; j < OUT.nz; j++) { const x = OUT.x0 + i * 8, z = OUT.z0 + j * 8; o[i * OUT.nz + j] = x > -116 && x < 3260 && z > -220 && z < 220 ? 0 : landFull(x, z); }
}
buildHeights();
const PLATFORMS = []; // walkable box tops: {x0,x1,z0,z1,y}
function groundAt(x, z, y = 1e9) {
  if (z > CAVE_Z) return Cave.floor(x, z, y);
  const { nx, nz, x0, z0, cell, h } = inCore(x, z) ? TER : OUT;
  const fx = clamp((x - x0) / cell, 0, nx - 1.001), fz = clamp((z - z0) / cell, 0, nz - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = i * nz + j;
  // same triangle split as the mesh
  let g = u + v <= 1 ? h[k] + (h[k + nz] - h[k]) * u + (h[k + 1] - h[k]) * v : h[k + nz + 1] + (h[k + 1] - h[k + nz + 1]) * (1 - u) + (h[k + nz] - h[k + nz + 1]) * (1 - v);
  if (x > TUN.x0 && x < TUN.x1 && Math.abs(z) < 16 && y > TUN.base + TUN.top + 1) g = Math.max(g, landHeight(x, z, false), TUN.base + TUN.top + 2);
  for (const p of PLATFORMS) if (x > p.x0 && x < p.x1 && z > p.z0 && z < p.z1 && y > p.y - 0.7 && p.y > g) g = p.y;
  for (const d of DECKS) { const dx = x - d.x, dz = z - d.z; if (dx * dx + dz * dz > d.rr) continue; const u = dx * d.ux + dz * d.uz, v = dz * d.ux - dx * d.uz; if (Math.abs(u) > d.hl || Math.abs(v) > d.hw) continue; const py = d.y + u * d.sl + (d.sag ? -d.sag * (1 - (u / d.hl) ** 2) : 0); if (y > py - 0.7 && py > g) g = py; }
  return g;
}
function groundNormal(x, z, y, out) {
  const e = 1.2; out.set(groundAt(x - e, z, y) - groundAt(x + e, z, y), 2 * e, groundAt(x, z - e, y) - groundAt(x, z + e, y)); return out.normalize();
}
// ---- water: a lake with its river, and the ocean
const waterAmp = (x) => (x < 1300 ? 0.16 + 0.14 * smooth(900, 950, x) : 0.2 + 1.05 * envl(2620, 2700, 2960, 3050, x));
const hasWater = (x, z = 0) => z < CAVE_Z && ((x > 640 && x < 1165) || x > 2555 || (x < 478 && (z > 236 || z < -236 || x < -125)));
function waterAt(x, z, t) {
  if (!hasWater(x, z)) return -1e9;
  return waterAmp(x) * (Math.sin(x * 0.07 + t * 1.1) * 0.55 + Math.sin(z * 0.09 - t * 0.9 + x * 0.03) * 0.35 + Math.sin((x + z) * 0.17 + t * 1.7) * 0.18);
}
const FALLS_X = 1036;
// ---- slippery places
const MUD = [{ x0: 236, x1: 258, g: 0.42 }, { x0: 2238, x1: 2262, g: 0.4 }, { x0: 2346, x1: 2397, g: 0.26 }];
function gripAt(x, z) { if (x < SNOW) { const p = PLACES[ICE]; if (Math.hypot(x - p.x, z - p.z) < p.r - 1) return 0.13; const q = roadAt(x, z); return q && q.d < q.r.half + 1 ? 0.84 : 0.66; } const d = Math.abs(z - pathZ(x)); for (const m of MUD) if (x > m.x0 && x < m.x1) return m.g; if (d < 6) return 1; const q = roadAt(x, z); return q && q.d < 6 ? 1 : 0.76; }
// ---- winch posts
const ANCHORS = [[272, 5], [2272, -5], [2366, 4.5], [2384, -4.5], [2404, 4.5], [2422, -4.5]].map(([x, dz]) => { const z = pathZ(x) + dz; return [x, groundAt(x, z) + 1.5, z]; });
// ---- checkpoints (hubs)
const ICE = PLACES.findIndex((p) => p.k === 'ice');
const HUBS = [
  { x: 14, name: 'Soggy Bottom Campground', form: 'rv' }, { x: 632, name: 'Duck Dock', form: 'rv' }, { x: 1160, name: 'Budget Airstrip', form: 'rv' },
  { x: 2098, name: 'Bargain Runway', form: 'rv', r: 118 }, { x: 2538, name: 'Barnacle Harbor', form: 'rv' }, { x: 3084, name: "Grandma's Island", form: 'boat' },
].map((h) => ({ ...h, z: pathZ(h.x) }));
// ---- sky lane rings over the canyon, each one a sip of fuel
const RINGS = []; for (let i = 0; i < 10; i++) { const x = 1405 + i * 62; RINGS.push([x, 42 + 9 * Math.sin(i * 0.9), 34 * Math.sin(i * 0.75)]); }
