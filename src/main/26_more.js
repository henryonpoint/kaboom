// Races on land and water, paint jobs and fishing: the rules. Pictures are in 47_extras.js.
{
  const G2 = (L) => L.map(([x, z]) => [x, groundAt(x, z) + 1.2, z]), W2 = (L) => L.map(([x, z]) => [x, 1, z]);
  SKY.push(
    { name: 'Pickle Creek Rally', f: 'rv', leg: 0, pts: G2([[104, -110], [92, -220], [96, -330], [62, -402], [41, -434], [0, -489], [-80, -560]]) },
    { name: 'Farm Road Dash', f: 'rv', leg: 0, pts: G2([[215, 330], [215, 450], [90, 530], [-110, 566], [-250, 580], [-380, 520], [-455, 420], [-440, 320], [-420, 226]]) },
    { name: 'Quarry Sprint', f: 'rv', leg: 2, pts: G2([[2132, -130], [2150, -260], [2150, -360], [2110, -430]]) },
    { name: 'Goose Lake Regatta', f: 'boat', leg: 1, pts: W2([[740, -20], [770, -100], [840, -105], [870, -40], [860, 50], [820, 120], [745, 110], [730, 40]]) },
    { name: 'Snowball Rally', f: 'rv', leg: 0, pts: G2([[-1450, 50], [-1570, -30], [-1720, -80], [-1880, -110], [-2030, -130], [-2070, 0], [-2090, 150], [-2070, 330], [-1980, 460]]) },
    { name: 'Loose Change Cup', f: 'boat', leg: 4, pts: W2([[4300, 330], [4430, 400], [4450, 560], [4540, 700], [4700, 720], [4820, 600], [4890, 420], [4900, 220], [4740, 100], [4560, 180], [4420, 300]]) },
    { name: 'Shiver Loop', leg: 0, pts: Array.from({ length: 9 }, (_, i) => { const a = 0.9 + i * 0.7; return [-1850 + Math.cos(a) * 210, 190 + 24 * Math.sin(i), -640 + Math.sin(a) * 210]; }) },
    { name: 'Island Hopper', leg: 4, pts: [[4300, 46, -90], [4420, 58, -240], [4600, 74, -380], [4760, 112, -480], [4940, 90, -430], [5110, 60, -260], [5170, 50, 0], [5190, 48, 260]] },
    { name: 'Bad Mood Grand Prix', f: 'boat', leg: 3, pts: W2([[2660, -60], [2720, -200], [2860, -320], [2980, -240], [2960, -60], [2980, 160], [2860, 300], [2720, 220], [2660, 80]]) },
  );
  for (const c of SKY) { c.f = c.f || 'plane'; c.len = c.pts.reduce((a, p, i) => a + (i ? Math.hypot(p[0] - c.pts[i - 1][0], p[2] - c.pts[i - 1][2]) : 0), 0); }
}
const PACE = { plane: 21, rv: 13, boat: 9 };
Side.sky = function (dt, S, V, p) {
  const hit = (c, r, R) => (c.f === 'plane' ? Math.hypot(p.x - r[0], p.y - r[1], p.z - r[2]) < R : Math.hypot(p.x - r[0], p.z - r[2]) < 10 && Math.abs(p.y - r[1]) < 9), q = S.sky;
  if (!q) { SKY.forEach((c, i) => { if (c.f === S.form && !S.sky && !S.tf && hit(c, c.pts[0], 13)) { S.sky = { c: i, n: 1, t: 0 }; Sim.fx('ring', { i: 0, s: 1 }); Sim.say(c.name + '! ' + (c.f === 'plane' ? 'Follow the gold rings.' : 'Through the gold hoops, as fast as you dare.'), 'sky' + i, 5); } }); return; }
  const c = SKY[q.c]; if (S.form !== c.f) { S.sky = null; Sim.say('Wrong shape for this course. Race over.', 'skyf', 5); return; }
  q.t += dt; const r = c.pts[q.n], par = c.len / PACE[c.f];
  if (hit(c, r, 15)) { q.n++; if (c.f === 'plane') S.fuel = Math.min(100, S.fuel + 5); Sim.fx('ring', { i: q.n, s: 1 }); if (q.n >= c.pts.length) { const T = q.t; S.sky = null; const first = !(S.skyWon & (1 << q.c)); S.skyWon |= 1 << q.c; this.pay(Math.max(20, Math.round((first ? 150 : 80) * clamp(par / T, 0.25, 1.4))), c.name); Sim.fx('skywin', { n: c.name, t: +T.toFixed(1), i: q.c }); } }
  else if (q.t > Math.max(150, par * 4)) { S.sky = null; Sim.say('The hoops got bored and left. Try again.', 'skyx', 5); }
};
// name, lower body, stripe, upper body
const PAINTS = [
  ['Lakeside teal', [0.042, 0.15, 0.13], [0.56, 0.235, 0.035], [0.8, 0.72, 0.545]], ['Fire engine', [0.42, 0.028, 0.018], [0.82, 0.62, 0.3], [0.82, 0.76, 0.64]], ['Midnight', [0.018, 0.032, 0.12], [0.75, 0.48, 0.08], [0.56, 0.6, 0.66]], ['Bubblegum', [0.72, 0.15, 0.32], [0.95, 0.9, 0.85], [0.92, 0.7, 0.72]],
  ['Mossy', [0.11, 0.15, 0.035], [0.74, 0.38, 0.05], [0.72, 0.68, 0.48]], ['Taxi', [0.8, 0.42, 0.02], [0.02, 0.02, 0.02], [0.85, 0.52, 0.06]], ['Grape', [0.15, 0.045, 0.28], [0.16, 0.55, 0.45], [0.74, 0.68, 0.8]], ['Night shift', [0.016, 0.016, 0.018], [0.6, 0.045, 0.02], [0.05, 0.052, 0.058]],
];
// name, how common, what the shop pays
const FISH = [['a sardine with regrets', 22, 6], ['a perfectly average trout', 20, 10], ['a very smug bass', 15, 16], ['a soggy boot', 13, 1], ['an eel that knows your name', 9, 24], ['a pickle jar, still sealed', 8, 14], ['a mystery crate', 6, 0], ['a catfish with a mustache', 5, 40], ['somebody\'s trombone', 4, 30], ['the Legendary Lunker', 2, 150]];
const Fishing = {
  last: new Map(), next: -1,
  cmd(from, o) {
    if (G.time - (this.last.get(from) || -9) < 2) return; this.last.set(from, G.time); const S = G.S; let k = this.next, r = Math.random() * FISH.reduce((a, f) => a + f[1], 0); this.next = -1; if (k < 0) { k = 0; while (k < FISH.length - 1 && (r -= FISH[k][1]) >= 0) k++; }
    const f = FISH[k]; S.fish = (S.fish || 0) + 1; Sim.fx('fish', { by: G.net ? G.net.keyNid(from) : 1, i: k }); if (f[2]) Side.pay(f[2], 'fishing');
    if (k === 6) { const h = Sim.holder(from); if (h) makeCargo('crate', h.f, h.h[0], h.h[1] + 0.3, h.h[2]); } if (k === 9) Sim.say('The Legendary Lunker! My father chased that fish for forty years. Put it on the wall.', 'lunker', 1); else if (S.fish === 1) Sim.say('Fishing? On company time? Fine. Bring me one.', 'fish1', 1);
  },
};
