// The look: soft toon shading with a warm rim, ink outlines on hero objects, chunky rounded shapes built from code.
const QUAL = { low: { shadow: 1024, dpr: 1.25, grass: 700, far: 420, outline: true }, medium: { shadow: 1536, dpr: 1.5, grass: 1500, far: 520, outline: true }, high: { shadow: 2048, dpr: 2, grass: 2600, far: 620, outline: true } };
const Q = () => QUAL[Settings.quality] || QUAL.high;
const ramp = (() => { const d = new Uint8Array(32 * 4); for (let i = 0; i < 32; i++) { const x = i / 31, v = 0.44 + 0.28 * smooth(0.40, 0.52, x) + 0.28 * smooth(0.70, 0.82, x); d.fill(Math.round(v * 255), i * 4, i * 4 + 3); d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, 32, 1); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const U = { time: { value: 0 }, rim: { value: new THREE.Color(1, 0.93, 0.8) }, rimK: { value: 0.32 }, wind: { value: 1 } };
function toon(o = {}, extra) {
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = U.rim; s.uniforms.uRimK = U.rimK; s.uniforms.uTime = U.time;
    s.fragmentShader = 'uniform vec3 uRim; uniform float uRimK; uniform float uTime;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'float rimF = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += uRim * rimF * uRimK * (0.35 + 0.65 * diffuseColor.rgb);\n#include <opaque_fragment>');
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => (extra ? extra.key || extra.toString().length + 'x' : 'toon'); return m;
}
const MAT = toon(), GLASS = new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const INK = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: 0.035 }, c: { value: new THREE.Color(0x2a1a2e) }, fc: { value: new THREE.Color() }, fn: { value: 100 }, ff: { value: 500 } }, vertexShader: 'uniform float w; varying float d; void main(){ vec4 p = modelViewMatrix * vec4(position + normal * w * clamp(1.0,0.0,1.0), 1.0); float k = clamp(-p.z * 0.06, 0.45, 2.2); p = modelViewMatrix * vec4(position + normal * w * k, 1.0); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform vec3 c, fc; uniform float fn, ff; varying float d; void main(){ gl_FragColor = vec4(mix(c, fc, smoothstep(fn, ff, d)), 1.0);\n#include <colorspace_fragment>\n}' });
const _c = new THREE.Color(), _m4 = new THREE.Matrix4(), _e = new THREE.Euler();
class Kit {
  constructor() { this.g = []; }
  add(g, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    g = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {};
    _m4.compose(V3(...p), new THREE.Quaternion().setFromEuler(_e.set(...r)), V3(...s)); g.applyMatrix4(_m4); const n = g.attributes.position.count, a = new Float32Array(n * 3), top = _c.set(color).clone(); for (let i = 0; i < n; i++) { a[i * 3] = top.r; a[i * 3 + 1] = top.g; a[i * 3 + 2] = top.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.clearGroups(); this.g.push(g); return this;
  }
  box(w, h, d, color, p, r, rad = 0.1) { return this.add(new RoundedBoxGeometry(w, h, d, 3, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)), color, p, r); }
  sph(r, color, p, s, rot) { return this.add(new THREE.SphereGeometry(r, 18, 13), color, p, rot, s); }
  cyl(a, b, h, color, p, r, n = 16) { return this.add(new THREE.CylinderGeometry(a, b, h, n), color, p, r); }
  cap(r, h, color, p, rot, s) { return this.add(new THREE.CapsuleGeometry(r, h, 5, 14), color, p, rot, s); }
  tor(R, r, color, p, rot, arc = TAU, s) { return this.add(new THREE.TorusGeometry(R, r, 10, 28, arc), color, p, rot, s); }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  mesh({ ink = true, mat = MAT, shadow = true, w } = {}) { const g = this.geo(), m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; if (ink) { const o = new THREE.Mesh(g, INK); o.userData.ink = 1; m.add(o); } return m; }
}
const kit = () => new Kit();
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData = { c }; return t; }
const FONT = '"Fredoka", "Baloo 2", "Trebuchet MS", system-ui, sans-serif';
function wrapText(x, text, w) { const out = []; let l = ''; for (const s of text.split(' ')) { if (x.measureText(l + s).width > w && l) { out.push(l.trim()); l = ''; } l += s + ' '; } out.push(l.trim()); return out; }
function sign(text, x, z, { w = 7, h = 3.6, bg = '#ffcf3f', fg = '#2a1a2e', yaw = -Math.PI / 2, up = 3.4, y } = {}) {
  const g = new THREE.Group(), t = canvasTex(768, Math.round(768 * h / w), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); c.strokeStyle = fg; c.lineWidth = 16; c.beginPath(); c.roundRect(20, 20, W - 40, H - 40, 34); c.stroke(); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = 118, L; do { s -= 6; c.font = '700 ' + s + 'px ' + FONT; L = wrapText(c, text, W - 110); } while (L.length * s * 1.08 > H - 90 && s > 30); L.forEach((q, i) => c.fillText(q, W / 2, H / 2 + (i - (L.length - 1) / 2) * s * 1.08)); });
  g.add(kit().box(w + 0.3, h + 0.3, 0.24, 0x8a5a3a, [0, up, -0.16], undefined, 0.1).cyl(0.16, 0.2, up + 1, 0x7a4e34, [-w * 0.34, (up - 1) / 2, -0.2]).cyl(0.16, 0.2, up + 1, 0x7a4e34, [w * 0.34, (up - 1) / 2, -0.2]).mesh());
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: t, gradientMap: ramp })); f.position.set(0, up, -0.02); g.add(f); g.position.set(x, y === undefined ? groundAt(x, z, 40) : y, z); g.rotation.y = yaw; return g;
}
