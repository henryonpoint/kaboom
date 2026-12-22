// The one continuous map. Progress runs along +x from the campground (0) to Grandma's island (3090).
// Everything is driven by one table, so the physics, the mesh and the zone rules can never disagree.
//        x     base  width soft edge noise     base: height of the way through; width: half width of the valley;
const LAND = [ //                                soft: how wide its walls are; edge: how high they rise
  [-120, 8, 55, 60, 45, 3], [0, 6, 55, 60, 45, 3], [70, 6, 42, 60, 45, 5], [200, 9, 28, 70, 50, 8], [280, 7, 28, 70, 50, 8], [317, 8.3, 26, 50, 45, 3], [323, -13, 26, 40, 60, 3], [341, -13, 26, 40, 60, 3], [347, 8.3, 26, 50, 45, 3],
  [400, 8, 28, 70, 55, 8], [470, 8, 26, 50, 62, 4], [610, 8, 36, 50, 62, 3], [650, 5, 55, 50, 48, 2], [692, -1.5, 130, 30, 42, 1],
  [740, -9, 145, 30, 42, 1], [880, -9, 135, 30, 48, 1], [945, -8, 27, 14, 58, 1], [1090, -8, 27, 14, 58, 1], [1122, -3, 48, 30, 52, 1],
  [1145, 1.5, 48, 30, 52, 1], [1228, 22, 42, 30, 42, 1], [1345, 22, 60, 30, 26, 0.4], [1351, -60, 2000, 40, 95, 2], [2018, -60, 2000, 40, 95, 2],
  [2025, 20, 60, 30, 30, 0.4], [2165, 20, 50, 30, 40, 0.8], [2212, 12, 34, 40, 46, 3], [2280, 8, 32, 40, 46, 3], [2345, 8, 20, 28, 46, 2],
  [2395, 29, 18, 28, 40, 2], [2415, 29, 20, 28, 40, 2], [2500, 8, 34, 40, 40, 2], [2545, 4, 60, 40, 30, 1], [2592, -2, 120, 40, 20, 1],
  [2640, -14, 420, 10, 0, 1], [3020, -14, 420, 10, 0, 1], [3062, -1.5, 110, 40, 4, 1], [3085, 4, 70, 40, 8, 1], [3260, 8, 60, 50, 16, 3],
];
function landRow(x) {
  let i = 0; while (i < LAND.length - 2 && x > LAND[i + 1][0]) i++;
  const a = LAND[i], b = LAND[i + 1], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1), s = t * t * (3 - 2 * t);
  return [lerp(a[1], b[1], s), lerp(a[2], b[2], s), lerp(a[3], b[3], s), lerp(a[4], b[4], s), lerp(a[5], b[5], s)];
}
const envl = (a, b, c, d, x) => smooth(a, b, x) * (1 - smooth(c, d, x));
// centre line of the way through: road on land, channel on water
const pathZ = (x) => envl(60, 140, 400, 466, x) * 32 * Math.sin((x - 60) / 52) + envl(945, 975, 1055, 1095, x) * 12 * Math.sin((x - 945) / 27)
  + envl(2190, 2240, 2310, 2345, x) * 22 * Math.sin((x - 2190) / 30) + envl(2410, 2440, 2470, 2510, x) * 12 * Math.sin((x - 2410) / 22);
const TUN = { x0: 494, x1: 596, half: 4.3, top: 6.6, base: 8 };
const ridge = (x) => 84 * smooth(486, 522, x) * (1 - smooth(568, 604, x));
function landHeight(x, z, carved = true) {
  const [base, width, soft, edge, amp] = landRow(x), c = pathZ(x), d = Math.abs(z - c), az = Math.abs(z);
  const wall = smooth(width, width + soft, d);
  let h = base + wall * edge * (0.85 + 0.3 * vnoise(x * 0.021, z * 0.021)) + fbm(x * 0.022, z * 0.022) * amp * smooth(7, 32, d) + wall * fbm(x * 0.05, z * 0.05) * edge * 0.18;
  if (x > 2640 && x < 3020) h = -14 + amp * vnoise(x * 0.03, z * 0.03);
  const r = ridge(x) * (0.86 + 0.24 * vnoise(x * 0.03 + 5, z * 0.03));
  if (r > 0.5) { const k = carved ? smooth(8, 15, az) : 1; h = Math.max(h, lerp(base, base + r, k)); }
  return h;
}
