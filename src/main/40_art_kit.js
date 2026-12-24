// The look: painterly but grounded. Warm low sun, long soft shadows, wood, cloth, skin and sandstone, no ink lines.
// Shapes are built from code; one shared material paints them. Every vertex carries a grain direction and a material id,
// and the shader turns that into wood grain, carpet, skin, metal or rock in object space, so nothing needs a texture file.
const QUAL = { low: { shadow: 1024, dpr: 1.25, grass: 900, far: 760, lod: 90, half: 34 }, medium: { shadow: 2048, dpr: 1.5, grass: 2200, far: 1100, lod: 170, half: 42 }, high: { shadow: 3072, dpr: 2, grass: 4200, far: 1700, lod: 240, half: 50 } };
const AUTO = { n: 0 }; // steps taken by itself when the machine cannot keep up: 1 cheaper shadows, 2 less grass and shorter views
const Q = () => { const q = QUAL[Settings.quality] || QUAL.high, n = AUTO.n; return n ? { ...q, shadow: Math.max(1024, q.shadow / 2), half: q.half * 0.85, ...(n > 1 ? { grass: q.grass * 0.4 | 0, lod: q.lod * 0.7, far: Math.max(700, q.far * 0.75) } : {}) } : q; };
const PAINT = 0, WOOD = 1, CLOTH = 2, FLESH = 3, METAL = 4, STONE = 5, RUBBER = 6, HAIR = 7;
const U = { wet: { value: 0 }, pa: { value: V3(0.042, 0.15, 0.13) }, pb: { value: V3(0.56, 0.235, 0.035) }, pc: { value: V3(0.8, 0.72, 0.545) }, time: { value: 0 }, wind: { value: 1 }, car: { value: new THREE.Matrix4().makeTranslation(0, 1e6, 0) } };
// Lights that do not reach a pixel cost it nothing, and neither does the sun on the shaded side (stock three.js works them all out).
{ const C = THREE.ShaderChunk, k = 'lights_fragment_begin'; let n = 0; C[k] = C[k].replace(/RE_Direct\( directLight,/g, (m) => (n++ < 2 ? 'if ( directLight.visible ) ' : '') + m).replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', 'directLight.color *= ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap'); }
// Grain, dirt, bark and clouds all come from this noise. One look into a small 3D texture replaces eight hashes per call.
U.bd = { value: 150 }; // how far rock relief is worked out, in metres
U.nz = { value: (() => { const S = 32, d = new Uint8Array(S * S * S), r = RNG(4242); for (let i = 0; i < d.length; i++) d[i] = r() * 256; const t = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })() };
const NOISE = `uniform highp sampler3D uNz;
float n3(vec3 x){ vec3 i = floor(x), f = x - i; f = f*f*(3.-2.*f); return texture(uNz, (mod(i, 32.) + f + .5)*.03125).r; }
float f3(vec3 p){ return n3(p)*.6+n3(p*2.3+7.)*.27+n3(p*5.1+3.)*.13; }\n`;
// Rough things (leaves, grass, soil) have no highlight worth paying for: light them with plain soft shading, a fraction of the work.
const matte = (f) => f.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
void MatteDirect(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ r.directDiffuse += saturate(dot(n, l.direction))*l.color*BRDF_Lambert(m.diffuseColor); }
void MatteSky(const in vec3 rad, const in vec3 irr, const in vec3 crad, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r){ r.indirectDiffuse += irr*RECIPROCAL_PI*m.diffuseColor; }
#undef RE_Direct
#define RE_Direct MatteDirect
#undef RE_IndirectSpecular
#define RE_IndirectSpecular MatteSky`).replace('#include <lights_fragment_maps>', `#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
iblIrradiance += getIBLIrradiance( geometryNormal );
#endif`);
function std(o = {}, extra, key) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = U.time; s.uniforms.uNz = U.nz; s.uniforms.uPa = U.pa; s.uniforms.uPb = U.pb; s.uniforms.uPc = U.pc;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mg; varying vec4 vMg; varying vec3 vOp; varying float vWnUp; uniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMg = mg; vOp = position; vWnUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vMg; varying vec3 vOp; varying float vWnUp; uniform float uTime; uniform vec3 uPa, uPb, uPc; float gRough, gMetal;\n' + NOISE + 'float hash1(float n){ return fract(sin(n*91.7)*43758.5); }\n')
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
        else if (id == 13.) { float zl = clamp((P.y+.05)/1.7,0.,1.)*.24*smoothstep(-2.5,-4.4,P.z); vec2 qa = abs(vec2(P.x, P.z - (P.z < 0. ? zl : 0.) + .15)) - vec2(1.46, 4.31); float q1 = length(max(qa,0.)) + min(max(qa.x,qa.y),0.) - .4; vec2 qb = vec2(q1+.32, abs(P.y-.34)-1.12); float q2 = length(max(qb,0.)) + min(max(qb.x,qb.y),0.) - .32; bool in1 = q2 < -.075 && P.y > -.82; float wr = min(length(vec2(P.y+.86,P.z+2.9)), length(vec2(P.y+.86,P.z-2.75)));
          if (wr < .792 && abs(P.x) > 1.2 && q2 < .02 && abs(P.x) < 1.855 && P.y < .1) { c = vec3(.014); gRough = .9; } else
          if (in1) { bool sideW = abs(P.x) > 1.5; float u = sideW ? P.z : P.x; if (P.y > 1.46) { u = P.x; float b = u/.27, gv = abs(fract(b)-.5); vec3 w = mix(vec3(.50,.27,.11), vec3(.60,.35,.16), hash1(floor(b))); float a = n3(vec3(u*22., P.y*8., P.z*1.1)); c = w*(.72+.42*a)*(1.-.75*smoothstep(.475,.495,gv)); gRough = .5+.2*a; }
            else if (P.y < .15) { float b = u/.24, gv = abs(fract(b)-.5); vec3 w = mix(vec3(.40,.185,.075), vec3(.52,.26,.11), hash1(floor(b)+7.)); float a = n3(vec3(u*22., P.y*1.4, 3.)), k = .5+.5*sin((n3(vec3(u*7.,P.y*.7,floor(b)))*9.+u*30.)*2.); c = w*(.68+.34*a+.16*k)*(1.-.8*smoothstep(.47,.495,gv)); gRough = .5+.2*a; }
            else { float a = n3(P*60.); c = vec3(.72,.60,.42)*(.93+.1*a*fine)*(.94+.1*f3(P*2.)); gRough = .75; } }
          else { float nose = smoothstep(-3.5,-4.75,P.z), y = P.y + .16*nose, aa = max(px*.6,.0025); vec3 cream = uPc, teal = uPa, ochre = uPb;
            c = cream; c = mix(c, teal, 1.-smoothstep(-aa,aa,y+.19)); c = mix(c, ochre, (1.-smoothstep(-aa,aa,abs(y+.115)-.05))); c = mix(c, teal, 1.-smoothstep(-aa,aa,abs(y+.0)-.014)); c = mix(c, vec3(.025), 1.-smoothstep(-aa,aa,P.y+.985));
            float sm = 1.; if (abs(P.z) < 4.2) { float sz = abs(fract((P.z+.35)/1.52)-.5)*1.52; sm = smoothstep(.004-.002, .009+px, .76-sz); float rv = abs(P.y) < 1.4 && abs(.76-sz) < .05 ? smoothstep(.009,.005,length(vec2(.76-sz-.028, (fract(P.y/.13)-.5)*.13))) : 0.; c = mix(c, c*1.25+.02, rv*fine*.7); } c *= .55+.45*sm;
            float d = f3(P*1.4), e = n3(P*vec3(9.,1.1,9.)); c *= .93+.12*d; c = mix(c, c*vec3(.80,.72,.60), smoothstep(.6,.86,e*.55+d*.5)*.4); float mud = smoothstep(-.35,-1.05,P.y+(d-.5)*.7); c = mix(c, vec3(.27,.185,.11)*(.7+.5*d), mud*.42); float ru = smoothstep(.66,.76,f3(P*3.1+9.))*smoothstep(-.4,-.95,P.y); c = mix(c, vec3(.23,.075,.02), ru*.6); gRough = mix(.34,.75,max(mud,ru*.8)) + .1*d; gMetal = .05; } }
        else if (id == 14.) { float a = n3(P*95.), b = n3(P*220.), d = f3(P*2.6); c *= (.86+.24*d)*mix(1., .86+.2*a+.1*b, fine); c = mix(c, c*vec3(1.25,1.12,.95), smoothstep(.55,.8,d)*.3); gRough = .46+.22*a; }
        else if (id == 15.) { float d = f3(P*2.); c *= .96+.07*d; gRough = .24+.14*d; }
        else if (id == 16.) { float ax = abs(P.x), aa = max(px*.6,.003), rib = abs(fract(ax/.46)-.5)*.46; c *= .92+.12*f3(P*2.4); c = mix(c, vec3(.56,.235,.035), smoothstep(-aa,aa,ax-4.95)); c = mix(c, vec3(.042,.150,.130), 1.-smoothstep(-aa,aa,abs(ax-4.72)-.11)); c *= 1.-.22*smoothstep(.02,.004,abs(rib-.2)); vec2 pq = vec2(ax-3.6, P.z-.15); if (max(abs(pq.x+pq.y*.2)-.26, abs(pq.y-pq.x*.2)-.22) < 0.) { c = vec3(.36,.075,.035)*(.8+.4*n3(P*80.)); if (max(abs(pq.x+pq.y*.2)-.24, abs(pq.y-pq.x*.2)-.2) > 0.) c = vec3(.7,.6,.42)*step(.4,fract((pq.x+pq.y)*22.)); } c = mix(c, c*vec3(.8,.72,.6), smoothstep(.6,.85,n3(P*vec3(3.,1.,9.)))*.35); gRough = .62; }
        else if (id == 17.) { float aa = max(px*.6,.003), a = n3(vec3(P.x*14.,P.y*14.,P.z*.8)), w2 = .5+.5*sin((n3(vec3(P.xy*5.,P.z*.5))*8.+P.y*20.)*2.); c *= .66+.36*a+.14*w2; bool top = P.y > -.86 && abs(P.x) < 2.2 && vWnUp > .7; if (top) { float gv = abs(fract(P.x/.16)-.5); c *= 1.-.7*smoothstep(.46,.49,gv); } else { float bow = .5*pow(max(0.,(-P.z-.6)/6.9),2.), yy = P.y-bow; c = mix(vec3(.80,.72,.545)*(.85+.2*a), c, 1.-smoothstep(-aa,aa,yy+1.0)); c = mix(c, vec3(.30,.05,.03)*(.8+.3*a), 1.-smoothstep(-aa,aa,P.y+1.5)); c = mix(c, vec3(.8,.75,.6), 1.-smoothstep(-aa,aa,abs(P.y+1.49)-.018)); } gRough = .42+.25*a; }
        else if (id >= 8.) { vec3 c2 = vMg.xyz; P.y += .14; float w = mix(1., .8 + .4*n3(P*170.), fine), ax = abs(P.x);
          if (id == 8.) { float eg = ax - .15 - max(0., 1.36 - P.y)*.6, u = eg < 0. ? atan(P.x, -P.z)*1.9099 : P.x*9., v = P.y*9.; float a1 = smoothstep(.30,.34,abs(fract(u)-.5)), b1 = smoothstep(.30,.34,abs(fract(v)-.5)); float so = P.z > .16 ? 1. : smoothstep(.004, .022, abs(eg)); a1 *= so; c = mix(c, c2, (a1+b1)*.42); c = mix(c, vec3(.82,.74,.58), .55*max(so*smoothstep(.47,.485,abs(fract(u+.5)-.5)), smoothstep(.47,.485,abs(fract(v+.5)-.5)))); if (P.z < 0. && ax < .017) c *= .86; if (P.z < 0. && ax < .0065 && abs(fract(P.y*13.)-.5) < .09) c = vec3(.85,.80,.68); }
          else if (id == 9.) { if (P.z < 0. && P.y < 1.41 && ax < .044 + .05*smoothstep(1.1,1.42,P.y) && ax < .1) { c = c2; if (ax > .04 + .05*smoothstep(1.1,1.42,P.y)) c *= .5; } else { float s1 = abs(ax - .068 - .05*smoothstep(1.1,1.42,P.y)); if (P.z < 0. && s1 < .004) c *= .68; if (P.z < 0. && abs(P.y-1.17) < .004 && ax > .07 && ax < .13) c *= .55; if (P.y < .85 && P.y > .82) c *= .8; } }
          else { bool bib = P.z < .0 ? (P.y < 1.24 && ax < .12 && P.y > .92) || P.y < .94 : P.y < .96; float sx = P.z < 0. ? .083 : mix(.05, .085, smoothstep(1.05,1.35,P.y)); bool strap = P.y >= .94 && P.y < 1.42 && abs(ax - sx) < .019 && ax < .13; if (bib || strap) { c = c2; w = mix(1., .72 + .55*n3(P*vec3(190.,60.,190.)), fine); float e = P.z < 0. ? min(abs(P.y-1.232), abs(ax-.113)) : 1.; if (e < .003 && P.y > .92) c = mix(c, vec3(.80,.62,.32), .6); if (P.z < 0. && ax < .05 && P.y > 1.1 && P.y < 1.19 && min(abs(P.y-1.187), min(abs(ax-.047), abs(P.y-1.103))) < .003) c *= .6; if (P.z < 0. && length(vec2(ax-.083, P.y-1.225)) < .011) c = vec3(.72,.60,.32); } }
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
function leafMat(sway, key, snow) {
  const m = new THREE.MeshStandardMaterial({ map: LEAF, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 });
  m.onBeforeCompile = (s) => { s.uniforms.uTime = U.time; s.uniforms.uCar = U.car; /* nothing grows inside the cabin */ s.vertexShader = 'uniform float uTime; uniform mat4 uCar; varying vec3 vCar;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + sway + '\nvCar = (uCar*modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\nvCar = (uCar*modelMatrix*vec4(transformed,1.)).xyz;\n#endif'); s.fragmentShader = 'varying vec3 vCar;\n' + s.fragmentShader.replace('#include <map_fragment>', 'if (abs(vCar.x) < 1.8 && abs(vCar.z + .15) < 4.65 && vCar.y > -1. && vCar.y < 1.7) discard;\n#include <map_fragment>').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);').replace('#include <color_fragment>', '#include <color_fragment>\n' + (snow ? 'float n0 = inverseTransformDirection(normalize(vNormal), viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb*vec3(.62,.80,.86), vec3(.80,.86,.93), smoothstep(.62,1.12, vColor.g*.72 + n0*.45)*.82);' : '')).replace('#include <opaque_fragment>', 'float back = pow(saturate(dot(normalize(-vViewPosition), directionalLights[0].direction)), 3.); outgoingLight += diffuseColor.rgb*directionalLights[0].color*vec3(.13,.15,.03)*back;\n#include <opaque_fragment>'); s.fragmentShader = matte(s.fragmentShader); };
  m.customProgramCacheKey = () => 'leaf' + key; return m;
}
