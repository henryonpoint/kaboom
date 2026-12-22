// The look: painterly but grounded. Warm low sun, long soft shadows, wood, cloth, skin and sandstone, no ink lines.
// Shapes are built from code; one shared material paints them. Every vertex carries a grain direction and a material id,
// and the shader turns that into wood grain, carpet, skin, metal or rock in object space, so nothing needs a texture file.
const QUAL = { low: { shadow: 1024, dpr: 1.25, grass: 900, far: 760, lod: 90, half: 34 }, medium: { shadow: 2048, dpr: 1.5, grass: 2200, far: 1100, lod: 170, half: 42 }, high: { shadow: 4096, dpr: 2, grass: 4200, far: 1700, lod: 240, half: 50 } };
const Q = () => QUAL[Settings.quality] || QUAL.high;
const PAINT = 0, WOOD = 1, CLOTH = 2, FLESH = 3, METAL = 4, STONE = 5, RUBBER = 6, HAIR = 7;
const U = { time: { value: 0 }, wind: { value: 1 } };
const NOISE = `float h31(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p){ return n3(p)*.6+n3(p*2.3+7.)*.27+n3(p*5.1+3.)*.13; }\n`;
function std(o = {}, extra, key) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mg; varying vec4 vMg; varying vec3 vOp; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMg = mg; vOp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMg; varying vec3 vOp; uniform float uTime; float gRough, gMetal;\n' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float id = floor(vMg.w + .5); vec3 P = vOp; vec3 c = diffuseColor.rgb; gRough = .78; gMetal = 0.; float px = length(fwidth(P)); float fine = clamp(1. - px*30., 0., 1.), mid = clamp(1. - px*6., 0., 1.);
        if (id == 1.) { vec3 g = normalize(vMg.xyz + 1e-4); float al = dot(P, g); vec3 pe = P - g*al; float warp = n3(vec3(P*1.6))*.5; float a = n3(pe*16. + g*al*.9 + warp*2.), b = n3(pe*70. + g*al*3.); float ring = .5+.5*sin((length(pe*9.+warp*3.)+n3(P*2.)*2.)*4.); c *= mix(1., .70 + .34*a + .16*ring, mid) * mix(1., .88 + .22*b, fine); c = mix(c, c*vec3(1.08,.98,.88), a*.5); gRough = .62 + .2*a; }
        else if (id == 2.) { float a = n3(P*150.), b = n3(P*34.), d = f3(P*3.); c *= mix(1., .74 + .5*a, fine) * mix(1., .86 + .26*b, mid) * (.9 + .2*d); gRough = .97; }
        else if (id == 3.) { float d = f3(P*9.); c *= .95 + .1*d; c = mix(c, c*vec3(1.1,.9,.86), smoothstep(.5,.8,d)*.35); gRough = .55; }
        else if (id == 4.) { float d = f3(P*vec3(4.,30.,4.)); c *= .84 + .26*d; gRough = .3 + .3*d; gMetal = .75; }
        else if (id == 5.) { float a = f3(P*vec3(.55,.9,.55)), b = f3(P*vec3(2.6,1.2,2.6)+a*3.); c *= .74 + .36*a + .2*b; c = mix(c, c*vec3(1.12,.94,.82), smoothstep(.45,.62,b)*.5); gRough = .95; }
        else if (id == 6.) { c *= .8 + .4*n3(P*20.); gRough = .95; }
        else if (id == 7.) { float a = n3(P*vec3(90.,14.,90.)); c *= .7 + .5*a; gRough = .7; }
        else if (id == 11.) { float k = f3(P*vec3(1.55,1.7,1.35)+vMg.xyz*37.), hair = n3(P*vec3(120.,46.,120.)), h2 = n3(P*vec3(40.,17.,40.)); c = mix(c, vMg.xyz, smoothstep(.487,.503,k + (h2-.5)*.03)); c *= mix(1., .80 + .36*hair, fine) * (.90 + .18*h2) * (.92 + .14*f3(P*3.)); gRough = .88; }
        else if (id == 12.) { float a = f3(P*2.6+4.), b = n3(P*9.), e = a*.75 + b*.25; float chip = smoothstep(.715,.73,e); float ed = smoothstep(.695,.715,e)*(1.-chip); c *= .92 + .14*n3(P*30.); c = mix(c, c*1.5+.08, ed*.6); c = mix(c, vec3(.13,.10,.09)*(.7+.7*b), chip); gRough = mix(.30, .55, chip) + .1*b; gMetal = mix(.12, .8, chip); }
        else if (id >= 8.) { vec3 c2 = vMg.xyz; float w = mix(1., .8 + .4*n3(P*170.), fine), ax = abs(P.x);
          if (id == 8.) { float u = P.x*11. + P.z*5., v = P.y*11.; float a1 = smoothstep(.30,.34,abs(fract(u)-.5)), b1 = smoothstep(.30,.34,abs(fract(v)-.5)); c = mix(c, c2, (a1+b1)*.42); c = mix(c, vec3(.82,.74,.58), .55*max(smoothstep(.47,.485,abs(fract(u+.5)-.5)), smoothstep(.47,.485,abs(fract(v+.5)-.5)))); if (P.z < 0. && ax < .017) c *= .86; if (P.z < 0. && ax < .0065 && abs(fract(P.y*13.)-.5) < .09) c = vec3(.85,.80,.68); }
          else if (id == 9.) { if (P.z < 0. && P.y < 1.41 && ax < .034 + .05*smoothstep(1.1,1.42,P.y) && ax < .1) { c = c2; if (ax > .03 + .05*smoothstep(1.1,1.42,P.y)) c *= .5; } else { float s1 = abs(ax - .058 - .05*smoothstep(1.1,1.42,P.y)); if (P.z < 0. && s1 < .004) c *= .68; if (P.z < 0. && abs(P.y-1.17) < .004 && ax > .07 && ax < .13) c *= .55; if (P.y < .93 && P.y > .9) c *= .8; } }
          else { bool bib = P.z < .0 ? (P.y < 1.24 && ax < .105 && P.y > .98) || P.y < 1.0 : P.y < 1.02; float sx = P.z < 0. ? .083 : mix(.05, .085, smoothstep(1.05,1.35,P.y)); bool strap = P.y >= 1.0 && P.y < 1.42 && abs(ax - sx) < .019 && ax < .13; if (bib || strap) { c = c2; w = mix(1., .72 + .55*n3(P*vec3(190.,60.,190.)), fine); float e = P.z < 0. ? min(abs(P.y-1.232), abs(ax-.098)) : 1.; if (e < .003 && P.y > .98) c = mix(c, vec3(.80,.62,.32), .6); if (P.z < 0. && ax < .05 && P.y > 1.1 && P.y < 1.19 && min(abs(P.y-1.187), min(abs(ax-.047), abs(P.y-1.103))) < .003) c *= .6; if (P.z < 0. && length(vec2(ax-.083, P.y-1.225)) < .011) c = vec3(.72,.60,.32); } }
          c *= w * (.88 + .22*f3(P*4.)); gRough = .95; }
        else { float d = f3(P*1.3), e = n3(P*vec3(7.,1.2,7.)); c *= .93 + .11*d; c = mix(c, c*vec3(.86,.80,.70), smoothstep(.62,.85,e*.55+d*.5)*.45); gRough = .46 + .22*d; }
        diffuseColor.rgb = c; }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      // light bleeding through skin at the edges of shadow
      .replace('#include <opaque_fragment>', 'if (floor(vMg.w+.5) == 3.) { float fr = pow(1.-saturate(dot(normalize(vViewPosition), normal)), 2.2); outgoingLight += diffuseColor.rgb*vec3(.34,.10,.05)*(.35+fr); }\n#include <opaque_fragment>');
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => 'std' + (key || ''); return m;
}
const MAT = std(), GLASS = new THREE.MeshStandardMaterial({ color: 0xcfe4e6, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _e = new THREE.Euler(), _hsl = {};
// browns are wood and near black is rubber unless told otherwise
const guess = (c) => { c.getHSL(_hsl, THREE.SRGBColorSpace); const h = _hsl.h * 360; if (_hsl.l < 0.2 && _hsl.s < 0.35) return RUBBER; return h > 14 && h < 42 && _hsl.s > 0.18 && _hsl.s < 0.62 && _hsl.l > 0.16 && _hsl.l < 0.68 ? WOOD : PAINT; };
// every rounded box is the same template with its corners moved apart, which is far cheaper than building each one
let RB = null; function roundBox(w, h, d, r) {
  if (!RB) { const g = new RoundedBoxGeometry(2, 2, 2, 2, 0.5); RB = g.index ? g.toNonIndexed() : g; } const P = RB.attributes.position.array, N = RB.attributes.normal, n = P.length, o = new Float32Array(n), a = N.array, e = [w / 2 - r, h / 2 - r, d / 2 - r]; for (let i = 0; i < n; i++) o[i] = Math.sign(P[i]) * e[i % 3] + a[i] * r;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(o, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.slice(), 3)); g.userData.own = 1; return g;
}
class Kit {
  constructor() { this.g = []; this.id = null; }
  as(id) { this.id = id; return this; }
  add(g, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], dir) {
    g = g.index ? g.toNonIndexed() : g.userData.own ? g : g.clone(); if (!dir) { g.computeBoundingBox(); const b = g.boundingBox.getSize(V3()); dir = b.x > b.y && b.x > b.z ? V3(1, 0, 0) : b.y > b.z ? V3(0, 1, 0) : V3(0, 0, 1); }
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {};
    const q = new THREE.Quaternion().setFromEuler(_e.set(...r)); _m4.compose(V3(...p), q, V3(...s)); g.applyMatrix4(_m4); const d = dir.clone().applyQuaternion(q), n = g.attributes.position.count, a = new Float32Array(n * 3), m = new Float32Array(n * 4), c = _c.set(color).clone(), id = this.id === null ? guess(c) : this.id;
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; m[i * 4] = d.x; m[i * 4 + 1] = d.y; m[i * 4 + 2] = d.z; m[i * 4 + 3] = id; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('mg', new THREE.BufferAttribute(m, 4)); g.clearGroups(); this.g.push(g); return this;
  }
  box(w, h, d, color, p, r, rad = 0.05) { return this.add(roundBox(w, h, d, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)), color, p, r); }
  sph(r, color, p, s, rot) { return this.add(new THREE.SphereGeometry(r, 20, 14), color, p, rot, s); }
  cyl(a, b, h, color, p, r, n = 18) { return this.add(new THREE.CylinderGeometry(a, b, h, n), color, p, r); }
  cap(r, h, color, p, rot, s) { return this.add(new THREE.CapsuleGeometry(r, h, 6, 14), color, p, rot, s); }
  tor(R, r, color, p, rot, arc = TAU, s) { return this.add(new THREE.TorusGeometry(R, r, 10, 32, arc), color, p, rot, s); }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  mesh({ mat = MAT, shadow = true } = {}) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
const kit = () => new Kit();
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c }; return t; }
const FONT = '"Fredoka", "Baloo 2", "Trebuchet MS", system-ui, sans-serif';
function wrapText(x, text, w) { const out = []; let l = ''; for (const s of text.split(' ')) { if (x.measureText(l + s).width > w && l) { out.push(l.trim()); l = ''; } l += s + ' '; } out.push(l.trim()); return out; }
// hand painted boards on timber posts
function sign(text, x, z, { w = 7, h = 3.6, bg = '#e8d7ad', fg = '#3b2a20', yaw = -Math.PI / 2, up = 3.2, y } = {}) {
  const g = new THREE.Group(), R = RNG(text.length * 77 + 5), t = canvasTex(768, Math.round(768 * h / w), (c, W, H) => { const n = 5; for (let i = 0; i < n; i++) { c.fillStyle = bg; c.fillRect(0, i * H / n, W, H / n); c.fillStyle = `rgba(60,35,15,${0.05 + R() * 0.12})`; c.fillRect(0, i * H / n, W, H / n); c.fillStyle = 'rgba(45,25,10,.55)'; c.fillRect(0, i * H / n, W, 4); } for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(60,35,15,${R() * 0.13})`; c.fillRect(R() * W, R() * H, 40 + R() * 240, 1 + R() * 3); }
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 124, L; do { s -= 6; c.font = '600 ' + s + 'px ' + FONT; L = wrapText(c, text, W - 90); } while (L.length * s * 1.06 > H - 60 && s > 30); L.forEach((q, i) => c.fillText(q, W / 2, H / 2 + (i - (L.length - 1) / 2) * s * 1.06)); c.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(230,205,160,${R() * 0.25})`; c.fillRect(R() * W, R() * H, 2 + R() * 26, 1 + R() * 2); } });
  g.add(kit().as(WOOD).box(w + 0.1, h + 0.1, 0.16, 0x7a5638, [0, up, -0.12]).box(0.3, up + h * 0.5 + 0.3, 0.26, 0x6e4a30, [-w * 0.36, (up + h * 0.5) / 2, -0.3]).box(0.3, up + h * 0.5 + 0.3, 0.26, 0x6e4a30, [w * 0.36, (up + h * 0.5) / 2, -0.3]).mesh());
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 })); f.receiveShadow = true; f.position.set(0, up, -0.03); g.add(f); g.position.set(x, y === undefined ? groundAt(x, z, 40) : y, z); g.rotation.y = yaw; return g;
}
// ---- foliage: leaf cards cut from one painted atlas, lit as soft volumes
const LEAF = (() => {
  const N = 1024, H = N / 2, R = RNG(12), c = document.createElement('canvas'); c.width = N; c.height = N; const x = c.getContext('2d', { willReadFrequently: true });
  const cell = (cx, cy, fn) => { x.save(); x.translate(cx * H, cy * H); x.beginPath(); x.rect(2, 2, H - 4, H - 4); x.clip(); fn(); x.restore(); };
  // 0: pine spray, stem along +x. 1: broad leaves. 2: grass blades. 3: fern and scrub
  cell(0, 0, () => { const spray = (x0, y0, a, L, d) => { const n = Math.floor(L / 3.2); for (let i = 0; i < n; i++) { const t = i / n, px = x0 + Math.cos(a) * L * t, py = y0 + Math.sin(a) * L * t; for (const s of [-1, 1]) { const na = a + s * (0.55 + R() * 0.5), nl = (30 + R() * 20) * (1 - t * 0.55) * (d ? 0.72 : 1), v = 70 + R() * 95; x.strokeStyle = `rgb(${v * 0.72},${v},${v * 0.5})`; x.lineWidth = 2.6 + R() * 2.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(na) * nl, py + Math.sin(na) * nl); x.stroke(); } } }; for (let i = 0; i < 11; i++) { const t = i / 11, s = i % 2 ? 1 : -1; spray(30 + t * 370, H / 2, s * (0.75 - t * 0.35), 190 * (1 - t * 0.62), 1); } spray(14, H / 2, 0, 465, 0); x.strokeStyle = '#4a3320'; x.lineWidth = 7; x.beginPath(); x.moveTo(6, H / 2); x.lineTo(330, H / 2); x.stroke(); });
  cell(1, 0, () => { for (let i = 0; i < 620; i++) { const a = R() * TAU, r = Math.pow(R(), 0.6) * H * 0.43, px = H / 2 + Math.cos(a) * r, py = H / 2 + Math.sin(a) * r, v = 62 + R() * 60 + (1 - py / H) * 78, L = 13 + R() * 14; x.fillStyle = `rgb(${v * 0.78},${v},${v * 0.42})`; x.beginPath(); x.ellipse(px, py, L, L * 0.42, R() * TAU, 0, TAU); x.fill(); } });
  cell(0, 1, () => { for (let i = 0; i < 74; i++) { const px = 40 + R() * (H - 80), b = (R() - 0.5) * 150, h = 170 + R() * 310, v = 95 + R() * 90, w = 5 + R() * 6, dry = R() < 0.3; x.fillStyle = dry ? `rgb(${v * 1.15},${v * 1.02},${v * 0.55})` : `rgb(${v * 0.8},${v},${v * 0.42})`; x.beginPath(); x.moveTo(px - w, H); x.quadraticCurveTo(px + b * 0.25, H - h * 0.6, px + b, H - h); x.quadraticCurveTo(px + b * 0.25 + w, H - h * 0.55, px + w, H); x.fill(); } });
  cell(1, 1, () => { for (let k = 0; k < 13; k++) { const a = -Math.PI * (0.08 + 0.84 * k / 12), L = 270 + R() * 170; for (let i = 0; i < 46; i++) { const t = i / 46, px = H / 2 + Math.cos(a) * L * t, py = H - 6 + Math.sin(a) * L * t + t * t * 90, v = 74 + R() * 60 + t * 50; for (const s of [-1, 1]) { x.fillStyle = `rgb(${v * 0.82},${v},${v * 0.44})`; x.beginPath(); x.ellipse(px, py, 21 * (1.1 - t), 6.5, a + s * 0.95, 0, TAU); x.fill(); } } } });
  const d = x.getImageData(0, 0, N, N).data, o = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const j = ((N - 1 - Math.floor(i / N)) * N + (i % N)) * 4, k = i * 4, al = d[k + 3]; if (al > 24) { o[j] = d[k]; o[j + 1] = d[k + 1]; o[j + 2] = d[k + 2]; } else { o[j] = 74; o[j + 1] = 98; o[j + 2] = 44; } o[j + 3] = al; }
  const t = new THREE.DataTexture(o, N, N); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
})();
const LEAF_UV = [[0, 0.5], [0.5, 0.5], [0, 0], [0.5, 0]];
class Leaves { // builds card clusters: position, uv, colour and a soft outward normal
  constructor() { this.p = []; this.u = []; this.n = []; this.c = []; }
  card(cell, a, b, c, d, nor, col) { const [u, v] = LEAF_UV[cell], q = [a, b, c, a, c, d], uv = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; q.forEach((p, i) => { this.p.push(p.x, p.y, p.z); this.u.push(u + 0.004 + uv[i][0] * 0.492, v + 0.004 + uv[i][1] * 0.492); const n = nor(p); this.n.push(n.x, n.y, n.z); this.c.push(col[0], col[1], col[2]); }); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', this.p, 3], ['uv', this.u, 2], ['normal', this.n, 3], ['color', this.c, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); return g; }
}
function leafMat(sway, key) {
  const m = new THREE.MeshStandardMaterial({ map: LEAF, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = U.time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + sway + '\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <opaque_fragment>', 'float back = pow(saturate(dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.); outgoingLight += diffuseColor.rgb*directionalLights[0].color*vec3(.13,.15,.03)*back;\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'leaf' + key; return m;
}
