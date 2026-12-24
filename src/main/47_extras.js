// Night and day, headlights, the fishing rod, and trophies.
const DAY = 900; // seconds from one morning to the next
const Night = {
  n: 0, g: 0,
  phase() { if (G.mode !== 'play' || !G.S) return 0.1; if (Settings.sky === 'day') return 0.1; if (Settings.sky === 'night') return 0.66; return ((G.time - G.S.t0) / DAY + 0.06) % 1; },
  init(root) {
    const s = this.spot = new THREE.SpotLight(0xffe6b0, 0, 110, 0.55, 0.8, 0.55); s.position.set(0, 0.1, -4.7); s.target.position.set(0, -2.7, -32); root.add(s, s.target);
    const g = new THREE.ConeGeometry(3.4, 17, 28, 1, true); g.translate(0, -8.5, 0); g.rotateX(Math.PI / 2 - 0.09); const m = this.beamM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 } }, vertexShader: 'varying float d; varying vec3 n, v; void main(){ d = clamp(-position.z/17., 0., 1.); vec4 p = modelViewMatrix*vec4(position,1.); v = -p.xyz; n = normalMatrix*normal; gl_Position = projectionMatrix*p; }', fragmentShader: 'uniform float k; varying float d; varying vec3 n, v; void main(){ float e = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(vec3(1.,.86,.6)*k*(1.-d)*(1.-d)*e*e*.32, 1.); }' });
    this.beams = [-1.12, 1.12].map((x) => { const b = new THREE.Mesh(g, m); b.position.set(x, -0.28, -4.78); b.castShadow = false; b.renderOrder = 5; root.add(b); return b; }); const L = this.glow = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0 })); L.rotation.y = Math.PI; this.lens = [-1.28, -0.98, 0.98, 1.28].map((x) => { const q = L.clone(); q.material = L.material; q.position.set(x, -0.28, -4.83); root.add(q); return q; });
  },
  // called once the usual colours for this place are set
  mood(A) {
    const p = this.phase(), n = this.n = smooth(0.46, 0.55, p) * (1 - smooth(0.86, 0.95, p)), g = this.g = Math.max(envl(0.38, 0.45, 0.48, 0.55, p), envl(0.86, 0.91, 0.95, 1.0, p)), u = A.skyU, C = _c; u.n.value = n; A.waterU.nt.value = n;
    if (g > 0.001) { u.b.value.lerp(C.set(0xf0935a), g * 0.6); u.f.value.lerp(C.set(0xdc9468), g * 0.45); u.a.value.lerp(C.set(0x5a5a90), g * 0.4); A.sun.color.lerp(C.set(0xff9a50), g * 0.7); }
    if (n > 0.001) { u.a.value.lerp(C.set(0x081029), n); u.b.value.lerp(C.set(0x1b2b50), n); u.f.value.lerp(C.set(0x121b30), n); A.sun.color.lerp(C.set(0x9fbcf0), n); }
    A.sun.intensity *= lerp(1, 0.24, n); A.hemi.intensity = 0.85 * lerp(1, 0.62, n); A.hemi.color.lerp(C.set(0x6f8cc8), n * 0.8); A.hemi.groundColor.lerp(C.set(0x2a3048), n * 0.8); A.scene.environmentIntensity = 0.5 * lerp(1, 0.2, n); u.sc.value.copy(A.sun.color).multiplyScalar(lerp(1, 0.35, n)); if (FX.pu) FX.pu.amb.value.setRGB(0.42, 0.46, 0.5).multiplyScalar(lerp(1, 0.3, n));
  },
  update() {
    if (!this.spot || !Vehicle.body) return; const x = Vehicle.pos.x, tun = x > TUN.x0 - 14 && x < TUN.x1 + 6 && Math.abs(Vehicle.pos.z) < 14, k = Math.max(smooth(0.15, 0.6, Math.max(this.n, this.g * 0.4)), tun ? 0.8 : 0) * (Sim.dead || G.mode === 'title' ? 0 : 1); this.k = damp(this.k || 0, k, 5, 1 / 60); this.spot.intensity = 52 * this.k; const far = Vehicle.pos.distanceTo(UI.camera.position) > 160; this.beamM.uniforms.k.value = this.k; for (const b of this.beams) b.visible = this.k > 0.02 && !far; this.glow.material.opacity = this.k; for (const q of this.lens) q.visible = this.k > 0.02;
  },
};
// your own rod, line and float. Cast, wait for the float to dip, then pull in time.
const Rod = {
  init(scene) {
    const k = kit().as(WOOD).add(tube([[0, 0, 0.12], [0, 0.02, -0.3], [0, 0.12, -0.95], [0, 0.34, -1.6]], 0.011, false, 24, 7), 0x8a5a34).as(CLOTH).cyl(0.021, 0.021, 0.26, 0xc9a06a, [0, 0, 0.02], [Math.PI / 2, 0, 0]).as(METAL).cyl(0.045, 0.045, 0.05, 0xb4b8b8, [0, -0.055, -0.12], [0, 0, Math.PI / 2]).cyl(0.008, 0.008, 0.08, 0x6d6a66, [0.05, -0.055, -0.12], [0, 0, Math.PI / 2]); this.m = k.mesh({ shadow: false }); this.m.visible = false; this.m.position.set(0.2, -0.27, -0.42); this.m.rotation.set(0.22, 0.12, 0); Hands.g.add(this.m);
    this.bob = kit().as(GLOSS).sph(0.13, 0xc22a1a, [0, 0.05, 0]).sph(0.125, 0xf4efe2, [0, -0.02, 0]).cyl(0.02, 0.02, 0.18, 0x2a2725, [0, 0.2, 0]).mesh({ shadow: false }); this.bob.visible = false; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(13 * 3), 3)); this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xf2efe6, transparent: true, opacity: 0.7 })); this.line.frustumCulled = false; this.line.visible = false; scene.add(this.bob, this.line);
  },
  // a spot of deep enough water in front of me, or null
  spot(m) { const o = m.worldPos(V3()), d = m.lookW(V3()).setY(0).normalize(); for (const r of [7, 5.5, 9, 11]) { const x = o.x + d.x * r, z = o.z + d.z * r, w = waterAt(x, z, G.time); if (w - groundAt(x, z) > 0.7 && o.y > w - 0.6 && o.y < w + 9 && Vehicle.toLocal(V3(x, w, z), V3()).setY(0).length() > (m.f === 'v' ? 3.2 : 5.4)) return [x, z]; } return null; },
  cast(m) { const s = this.spot(m); if (!s) { UI.toast('Face some deeper water first.'); return; } m.tool = ''; m.fish = { x: s[0], z: s[1], t: 0, w: 2.5 + Math.random() * 5, b: 0, from: m.worldPos(V3()) }; Snd.play('swing'); setTimeout(() => { if (m.fish) { Snd.play('hop'); this.splash(m.fish, 5); } }, 420); },
  splash(f, n) { for (let i = 0; i < n; i++) FX.puff(V3(f.x, waterAt(f.x, f.z, G.time) + 0.1, f.z), V3((Math.random() - 0.5) * 2, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 2), 0xe8f2f0, 0.09, 0.6, 6); },
  pull(m) { const f = m.fish; if (!f) return; if (f.b > 0) { act({ c: 'fish' }); Snd.play('ring', 0.6, 3); this.splash(f, 14); m.fish = null; } else { Snd.play('swing'); m.fish = null; if (f.t > 0.8) UI.toast('Too early. The fish saw you coming.'); } },
  update(dt) {
    const m = G.me, f = m && G.mode === 'play' ? m.fish : null; this.m.visible = this.bob.visible = this.line.visible = !!f; if (!f) return; f.t += dt;
    if (m.bonk > 0 || m.seat >= 0 || m.rider || Math.hypot(m.move.x, m.move.y) > 0.3 || m.worldPos(_w).distanceTo(f.from) > 6) { m.fish = null; return; }
    if (f.b > 0) { f.b -= dt; if (f.b <= 0) { f.b = 0; f.w = f.t + 2.5 + Math.random() * 4; UI.toast('It got away. Wait for the next one.'); } } else if (f.t > f.w) { f.b = 1.15; Snd.play('squeak'); this.splash(f, 9); m.shake = Math.max(m.shake, 0.15); }
    const w = waterAt(f.x, f.z, G.time), c = Math.min(1, f.t / 0.42), cam = UI.camera; cam.updateMatrixWorld(); const tip = this.m.localToWorld(V3(0, 0.34, -1.6)), e = V3(f.x, w + (f.b > 0 ? -0.22 + Math.sin(f.t * 40) * 0.07 : Math.sin(f.t * 2.2) * 0.03 + (f.w - f.t < 1.2 ? Math.sin(f.t * 14) * 0.02 : 0)), f.z), b = tip.clone().lerp(e, c); b.y += Math.sin(c * Math.PI) * 2.4; this.bob.position.copy(b); this.m.rotation.x = 0.22 + (f.b > 0 ? -0.1 + Math.sin(f.t * 30) * 0.025 : 0) + (c < 1 ? -0.5 * (1 - c) : 0);
    const P = this.line.geometry.attributes.position, sag = f.b > 0 ? 0.05 : 0.7; for (let i = 0; i < 13; i++) { const k = i / 12; P.setXYZ(i, lerp(tip.x, b.x, k), lerp(tip.y, b.y + 0.2, k) - Math.sin(k * Math.PI) * sag, lerp(tip.z, b.z, k)); } P.needsUpdate = true;
  },
};
// ---- trophies live in this browser, for whoever plays here
const TROPHIES = [
  ['wings', 'Technically an Airline', 'Fly the camper 60 m above the ground'], ['cake', 'Happy Birthday, Grandma', 'Deliver the cake'], ['museum', 'Museum Quality', 'Deliver it with more than 80% of the cake left'], ['quick', 'Hot Cake', 'Deliver it in under 8 minutes'], ['air', 'Big Air', 'Jump the RV 50 m'], ['moo', 'Moo Point', 'Launch a cow'],
  ['gnome', 'Gnome Away From Home', 'Find a garden gnome'], ['gnomes', 'Gnome King', 'Find all thirty gnomes'], ['ten', 'Scenic Route', 'Discover 10 places'], ['places', 'Seen It All', 'Discover every place'], ['jobs', 'Side Hustle', 'Finish 5 side jobs in one trip'], ['shacks', 'Fixer Upper', 'Demolish 5 shacks in one trip'],
  ['race', 'Sunday Driver', 'Finish a race on land or water'], ['rings', 'Lord of the Hoops', 'Finish every race and ring course'], ['fish', 'Gone Fishing', 'Catch something'], ['fish10', 'Reel Professional', 'Catch 10 things'], ['lunker', 'The One That Did Not Get Away', 'Catch the Legendary Lunker'], ['boot', 'Sole Mate', 'Fish up a boot'],
  ['crates', 'Curiosity', 'Open 5 mystery crates'], ['ko', 'Friendly Fire', 'Knock out a friend'], ['toss', 'Special Delivery', 'Throw a friend'], ['octo', 'Let Go of Me', 'Shake off the octopus'], ['rich', 'Tip Jar', 'Have $1000 at once'], ['night', 'Night Shift', 'Drive through midnight'], ['paint', 'Fresh Coat', 'Repaint the camper'], ['quest', 'Side Quest', 'Finish an adventure'], ['yeti', 'Best Friends', 'Make friends with the yeti'], ['snowball', 'Unburied', 'Outrun the avalanche'], ['pirate', 'Cracker Jackpot', 'Win the pirate treasure'], ['crab', 'Shellebrity', 'Beat King Clack'], ['legend', 'Legends of the Road', 'Finish every adventure'], ['stars', 'Five Star Driver', 'Get five stars from a hitchhiker'], ['taxi', 'Unlicensed Taxi', 'Drop off 5 hitchhikers'], ['ufo', 'We Come in Pieces', 'Shoot down the flying saucer'], ['dance', 'Dance Break', 'Do all three dances'], ['deep', 'Down the Hole', 'Visit the caverns'], ['strike', 'KaBowl!', 'Bowl a strike with a bomb'], ['whack', 'Pest Relations', 'Score 30 in Mole Patrol'], ['song', 'Perfect Pitch', 'Repeat six songs for the crystals'], ['soup', 'Professional Crouton', 'Cross the soup without falling in'], ['cart', 'Off the Rails', 'Bring back 40 gems in one cart ride'], ['boom', 'Fireworks Permit', 'Set off 40 explosions in one trip'],
];
const Trophy = {
  d: null, t: 0,
  load() { if (this.d) return this.d; let d = {}; try { d = JSON.parse(localStorage.getItem('kaboom_trophies') || '{}'); } catch (e) { /* private window */ } return (this.d = { got: d.got || {}, n: d.n || {}, best: d.best || {} }); },
  save() { try { localStorage.setItem('kaboom_trophies', JSON.stringify(this.d)); } catch (e) { /* private window */ } },
  give(k) { const d = this.load(); if (d.got[k]) return; const q = TROPHIES.find((a) => a[0] === k); if (!q) return; d.got[k] = 1; this.save(); UI.trophy(q); },
  count(k, n, id) { const d = this.load(); d.n[k] = (d.n[k] || 0) + 1; this.save(); if (d.n[k] >= n) this.give(id); },
  on(e) {
    if (G.mode !== 'play' || !G.S) return; const me = G.myNid(), S = G.S; switch (e.k) {
      case 'win': this.give('cake'); if (S.cake > 80) this.give('museum'); if (S.won && S.won < 480) this.give('quick'); break; case 'air': if (e.d >= 50) this.give('air'); break; case 'cow': this.give('moo'); break; case 'gnome': this.give('gnome'); if (GNOMES.every((_, i) => S.gn & (1 << i))) this.give('gnomes'); break;
      case 'skywin': { const d = this.load(), b = d.best[e.n]; if (SKY[e.i] && SKY[e.i].f !== 'plane') this.give('race'); if (!b || e.t < b) { d.best[e.n] = e.t; this.save(); if (b) setTimeout(() => UI.toast('New best time! It was ' + b + ' s.'), 1500); } if (SKY.every((c) => d.best[c.name])) this.give('rings'); break; }
      case 'fish': if (e.by === me) { this.give('fish'); this.count('fish', 10, 'fish10'); if (e.i === 9) this.give('lunker'); if (e.i === 3) this.give('boot'); } break; case 'unbox': this.count('crates', 5, 'crates'); break; case 'punched': if (e.ko && e.by === me && e.to !== me) this.give('ko'); break; case 'tossed': if (e.by === me && !e.d) this.give('toss'); break; case 'octogone': this.give('octo'); break; case 'qwin': this.give('quest'); { const k = { snowtown: 'yeti', lodge: 'snowball', tiki: 'pirate', crab: 'crab' }[QUESTS[e.i].at]; if (k) this.give(k); } break; case 'qall': this.give('legend'); break; case 'fare': if (e.s > 4) this.give('stars'); this.count('taxi', 5, 'taxi'); break; case 'ufo': if (e.w === 'crash') this.give('ufo'); break; case 'emote': if (e.by === me && e.n === 3) this.give('dance'); break; case 'bought': if (e.it === 'paint') this.give('paint'); break;
    }
  },
  update(dt) {
    if (G.mode !== 'play' || !G.S || (this.t += dt) < 1) return; this.t = 0; const S = G.S, V = Vehicle; if (S.form === 'plane' && V.airborne && G.me && G.me.f === 'v' && V.pos.y - groundAt(V.pos.x, V.pos.z) > 60) this.give('wings'); if (S.tips >= 1000) this.give('rich'); if (S.done >= 5) this.give('jobs'); if (S.shacks >= 5) this.give('shacks'); if (S.booms >= 40) this.give('boom'); let n = 0; PLACES.forEach((_, i) => { if (bitOn(S.found, i)) n++; }); if (n >= 10) this.give('ten'); if (n >= PLACES.length) this.give('places'); if (Settings.sky === 'cycle' && Night.n > 0.98 && G.me && G.me.f === 'v') this.give('night');
  },
};
