/* OMC Studio: the reel.
   A pinned 3D stage that is driven by how far the visitor has scrolled.
   Each caption on the page (an element with data-beat="...") is one chapter:

     generate   loose points gather into the studio mark
     build      a floor is laid, then coins are planned as wireframes and stacked
     look       the clay coins become finished gold as the light moves
     drift      a car slides in, drifts around the floor in tyre smoke, and leaves
     sound      bars rise and a playhead passes over them
     master     a ceiling comes down and the bars are levelled to it
     interact   blocks fly in to make a cursor that follows the pointer
     evaporate  the blocks turn to dust and the floor falls away

   A page can use any run of these, in this order. Nothing here is video:
   every frame is drawn live. three.min.js is the only library, and it is
   served from this site.

   The reel looks after its own smoothness. It draws at a size the screen can
   afford, times its frames, and drops to a lighter picture (fewer pixels, then
   no shadows) if they run slow. It builds its shaders before the first frame,
   so new chapters do not stutter as they arrive. */
import * as THREE from './vendor/three.min.js';

const COLOR = { visual: 0xF2B544, sound: 0x4C9DFF, interactive: 0x5FD68B, gold: 0xD4AF37, white: 0xF5F7FA };
const HOUSE = { generate: 'visual', build: 'visual', look: 'visual', drift: 'visual', sound: 'sound', master: 'sound', interact: 'interactive', evaporate: 'interactive' };
// Where the camera sits, and what it looks at, in each chapter.
const POSE = {
  generate:  { pos: [0, 2.3, 11.5],   look: [0, 2.3, 0] },
  build:     { pos: [6.6, 5.6, 10.6], look: [0, 1.0, 0] },
  look:      { pos: [-5.6, 2.3, 9.4], look: [2.0, 1.3, 0] },
  drift:     { pos: [0.9, 2.9, 11.2],  look: [0, 0.6, 0.7] },
  sound:     { pos: [-1.3, 4.6, 12.6], look: [-1.3, 1.0, 0] },
  master:    { pos: [-4.4, 3.1, 12.2], look: [-1.5, 1.1, 0] },
  interact:  { pos: [0, 2.9, 11],     look: [0, 2.9, 0] },
  evaporate: { pos: [0, 3.6, 12.5],   look: [0, 3.6, 0] },
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (x, a, b) => clamp((x - a) / (b - a));            // 0 to 1 as x crosses a..b
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const easeIn = (t) => t * t * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const backOut = (t) => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const bounce = (t) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
// The same "random" numbers on every visit, so the reel always looks the same.
const seeded = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function roundedRect(path, x, y, w, h, r) {
  const l = x - w / 2, b = y - h / 2;
  path.moveTo(l + r, b); path.lineTo(l + w - r, b); path.quadraticCurveTo(l + w, b, l + w, b + r);
  path.lineTo(l + w, b + h - r); path.quadraticCurveTo(l + w, b + h, l + w - r, b + h);
  path.lineTo(l + r, b + h); path.quadraticCurveTo(l, b + h, l, b + h - r);
  path.lineTo(l, b + r); path.quadraticCurveTo(l, b, l + r, b);
  return path;
}
// A box with softened edges, centred on the origin.
function slab(w, h, d, r, bevel = 0.03) {
  const g = new THREE.ExtrudeGeometry(roundedRect(new THREE.Shape(), 0, 0, w - 2 * bevel, h - 2 * bevel, Math.max(0.001, r - bevel)),
    { depth: d - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5 });
  g.center();
  return g;
}
const inRounded = (x, y, w, h, r) => {
  const dx = Math.abs(x) - (w / 2 - r), dy = Math.abs(y) - (h / 2 - r);
  if (dx > r || dy > r) return false;
  return dx <= 0 || dy <= 0 || dx * dx + dy * dy <= r * r;
};

// A dark room with a few softboxes: what the gold and the gloss reflect.
function studioLight(renderer) {
  const room = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  const walls = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: 0x06070a, side: THREE.BackSide }));
  walls.scale.setScalar(50); room.add(walls);
  const panel = (color, power, pos, size) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }));
    m.position.set(...pos); m.scale.set(...size); room.add(m);
  };
  for (const z of [-1.4, 2, 5.4]) panel(0xffffff, 21, [0, 14, z], [18, 0.2, 2.3]);     // strips overhead: what glossy paint is photographed under
  panel(0xfff0d2, 12, [-15, 5, 6], [0.2, 9, 7]);
  panel(0xcfe1ff, 7, [15, 4, -5], [0.2, 7, 9]);
  panel(0xffffff, 5, [0, 3, 18], [12, 4, 0.2]);
  panel(0xffe3b0, 6, [6, 2, -16], [5, 5, 0.2]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const texture = pmrem.fromScene(room, 0.035).texture;
  pmrem.dispose(); box.dispose();
  return texture;
}

const DUST_VERT = `
  attribute vec3 aFrom; attribute float aSeed; attribute float aDelay;
  uniform float uMode, uT, uTime, uScale, uSize, uAlpha;
  varying float vA; varying float vSeed;
  void main() {
    vec3 p; float a; float grow = 1.0; vSeed = aSeed;
    if (uMode < 0.5) {
      // gather: from a slow cloud to a place on the mark
      float k = clamp((uT - aSeed * 0.42) / 0.58, 0.0, 1.0); k = k * k * (3.0 - 2.0 * k);
      float ang = uTime * 0.07 * (0.4 + aSeed) + aSeed * 6.283;
      vec3 c = aFrom; float cs = cos(ang), sn = sin(ang);
      c.xz = mat2(cs, -sn, sn, cs) * c.xz; c.y += sin(uTime * 0.5 + aSeed * 40.0) * 0.3;
      p = mix(c, position, k);
      float swirl = (1.0 - k) * k * 2.4;
      p.xy += vec2(cos(ang * 5.0), sin(ang * 5.0)) * swirl * 0.5;
      a = 0.3 + 0.7 * k;
    } else if (uMode < 1.5) {
      // evaporate: lift off the block, drift, thin out
      float k = clamp((uT - aDelay) / 0.5, 0.0, 1.0);
      float w = uTime * 0.9 + aSeed * 50.0;
      p = position + vec3(sin(w) * 0.7 * k, k * k * 4.2 + k * 1.3, cos(w * 0.8) * 0.7 * k);
      a = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.45, 1.0, k));
    } else {
      // smoke: leave the tyre, roll outward, rise, swell and thin out
      float k = (uT - aDelay) / (0.11 + aSeed * 0.1);
      if (k <= 0.0 || k >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; return; }
      float w = uTime * 0.7 + aSeed * 60.0;
      p = position + aFrom * (k * (2.0 - k)) + vec3(sin(w), 0.0, cos(w * 0.8)) * 0.18 * k;
      p.y += k * (0.35 + aSeed * 1.25);
      a = smoothstep(0.0, 0.1, k) * pow(1.0 - k, 1.5);
      grow = 0.45 + 2.9 * k;
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.55 + aSeed * 0.9) * grow * uScale / -mv.z;
    vA = a * uAlpha;
  }`;

// Tyre marks: a strip on the floor that glows where the tyre has just been, then cools.
const MARK_VERT = `
  attribute float aS; attribute float aSide;
  uniform float uT; varying float vAge; varying float vSide;
  void main() { vAge = uT - aS; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const MARK_FRAG = `
  uniform vec3 uHot; uniform float uAlpha; varying float vAge; varying float vSide;
  void main() {
    if (vAge < 0.0) discard;
    float heat = exp(-vAge * 22.0);
    vec3 c = mix(vec3(0.12, 0.125, 0.135), uHot, heat);
    float a = (0.5 + 0.5 * heat) * uAlpha * smoothstep(1.0, 0.45, abs(vSide));
    gl_FragColor = vec4(c * a, a);
    #include <colorspace_fragment>
  }`;

/* ----- The car -----
   There is no model file. The body is one smooth skin stretched over cross-sections, which a few
   curves place along the car. Its windows, shut lines, grilles and lamps are painted onto that
   skin (carSkin). The wheels, brakes and mirrors are separate small parts. */
const CAR_PAINT = 0x343c47;
const CAR = { half: 2.2, wheel: 0.355, arch: 0.398, front: 1.34, rear: -1.28, track: 0.75, scale: 0.95 };
// A smooth curve through a few [x, y] points.
const through = (pts) => (x) => {
  let i = 1; while (i < pts.length - 1 && x > pts[i][0]) i++;
  const slope = (k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = x1 - x0, t = clamp((x - x0) / d), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * d * slope(i - 1) + (3 * t2 - 2 * t3) * y1 + (t3 - t2) * d * slope(i);
};
// The car's lines, from tail (-1) to nose (1): the underside, the shoulder, the top along the
// middle (boot, rear glass, roof, windscreen, bonnet), and the half-width seen from above.
const carFloor = through([[-1, 0.37], [-0.96, 0.3], [-0.8, 0.2], [-0.5, 0.16], [0.5, 0.15], [0.8, 0.16], [0.93, 0.19], [1, 0.21]]);
const carBelt = through([[-1, 0.89], [-0.93, 0.93], [-0.78, 0.97], [-0.58, 0.985], [-0.3, 0.93], [0.1, 0.9], [0.4, 0.885], [0.61, 0.875], [0.8, 0.8], [0.93, 0.675], [0.985, 0.575], [1, 0.53]]);
const carTop = through([[-1, 0.93], [-0.95, 1.0], [-0.88, 1.0], [-0.7, 1.04], [-0.45, 1.17], [-0.2, 1.245], [0, 1.235], [0.14, 1.195], [0.3, 1.06], [0.43, 0.935], [0.6, 0.915], [0.8, 0.84], [0.93, 0.705], [0.985, 0.595], [1, 0.545]]);
const carPlan = through([[-1, 0.9], [-0.58, 0.965], [-0.1, 0.935], [0.3, 0.93], [0.61, 0.955], [0.85, 0.9], [1, 0.82]]);
// Seen from above, both ends are blunt with round corners.
const carWide = (n) => Math.max(0, carPlan(n) * Math.pow(1 - Math.pow(Math.abs(n), 6), 0.27));
// How high the wheel opening reaches, d along the car from the middle of a wheel.
const carArch = (d) => {
  const R = CAR.arch, a = Math.abs(d), e = 0.94 * R;
  if (a >= R) return 0;
  return a <= e ? CAR.wheel + Math.sqrt(R * R - a * a) : (CAR.wheel + Math.sqrt(R * R - e * e)) * (R - a) / (R - e);
};
const look = (xs, ys, x) => { let a = 0, b = xs.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (xs[m] < x) a = m; else b = m; } return lerp(ys[a], ys[b], clamp((x - xs[a]) / (xs[b] - xs[a] || 1))); };
// The skin is wrapped along the outline seen from above, so the nose and tail get their share of it.
const CAR_ALONG = (() => {
  const n = [], u = []; let len = 0, px = -CAR.half, pz = carWide(-1);
  for (let i = 0; i <= 1600; i++) {
    const t = i / 800 - 1, at = Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 3)), x = at * CAR.half, z = carWide(at);
    len += Math.hypot(x - px, z - pz); px = x; pz = z; n.push(at); u.push(len);
  }
  return { n, u: u.map((v) => v / len) };
})();
// Where a point along the car falls across the skin, 0 (middle of the tail) to 1 (middle of the nose), and back again.
const carU = (n) => look(CAR_ALONG.n, CAR_ALONG.u, n), carN = (u) => look(CAR_ALONG.u, CAR_ALONG.n, u);
// Up the painted skin: 0 under the middle, then the sill, the shoulder, the roof rail, and 1 on top of the middle.
// Rows sit close together on each side of an edge (ridge, shoulder, roof rail), so the surface turns over a narrow band.
const SKIN = { sill: 0.1, belt: 0.5, rail: 0.72, rows: 31, ridge: 0.72,
  flank: [0, 0.02, 0.12, 0.24, 0.36, 0.48, 0.6, 0.705, 0.72, 0.735, 0.82, 0.9, 0.975, 1], side: [0.04, 0.25, 0.5, 0.75, 0.95, 1], top: [0.04, 0.2, 0.4, 0.6, 0.8, 0.93, 1] };

// One side of one cross-section, from under the middle of the car up to the top of the middle.
// Each row is [half-width, height, place up the skin].
function carSection(n, out) {
  const x = n * CAR.half, hw = carWide(n), yb = carFloor(n), belt = Math.max(carBelt(n), yb + 0.03), top = Math.max(carTop(n), belt + 0.004);
  const H = top - belt, cab = ease(seg(H, 0.07, 0.2));                  // 0 over the bonnet and boot, 1 over the cabin
  const yl = Math.min(Math.max(yb, carArch(x - CAR.front), carArch(x - CAR.rear)), belt - 0.04);
  const wi = Math.max(0, hw - 0.44), q0 = (yl - yb) / (belt - yb);
  // The flank is widest along a ridge two thirds of the way up. Below it the side tucks under,
  // and is drawn in a little between the wheels; above it the side leans in to the shoulder.
  const waist = 0.03 * ease(seg(n, -0.42, -0.2)) * (1 - ease(seg(n, 0.2, 0.42)));
  const flank = (q) => (q < SKIN.ridge ? hw * (1 - 0.115 * Math.pow(SKIN.ridge - q, 1.5)) - waist * Math.exp(-Math.pow((q - 0.3) / 0.22, 2)) : hw * (1 - 0.24 * (q - SKIN.ridge)));
  let k = 0; const put = (z, y, v) => { out[k++] = z; out[k++] = y; out[k++] = v; };
  // underside, then up into the wheel well where there is one
  put(0, yb, 0); put(wi, yb, 0.05); put(wi, yl, 0.07); put(flank(q0), yl, 0.09);
  // the flank, from the sill (or the wheel opening) to the shoulder
  for (const at of SKIN.flank) { const q = Math.max(q0, at); put(flank(q), lerp(yb, belt, q), SKIN.sill + (SKIN.belt - SKIN.sill) * q); }
  // Above the shoulder there are two shapes: a low dome (bonnet, boot) and a cabin (glass
  // leaning in to a roof rail, then the roof). cab blends from one to the other.
  const zb = flank(1), e = Math.min(0.035, H * 0.6), zr = zb * 0.66, yr = belt + H * 0.8;
  const dome = (s) => belt + (H - e) * (1 - Math.pow(s, 2.2)) + e * (1 - Math.pow(s, 8));
  for (const t of SKIN.side) {
    const s = lerp(1, 0.8, t);
    const cz = lerp(zb - 0.035, zr, t) + 0.02 * Math.sin(Math.PI * t), cy = lerp(belt, yr, Math.pow(t, 0.92));
    put(lerp(zb * s, cz, cab), lerp(dome(s), cy, cab), SKIN.belt + (SKIN.rail - SKIN.belt) * t);
  }
  for (const t of SKIN.top) {
    const s = 0.8 * (1 - t);
    const cz = zr * (1 - t), cy = yr + (top - yr) * (1 - (1 - t) * (1 - t));
    put(lerp(zb * s, cz, cab), lerp(dome(s), cy, cab), SKIN.rail + (1 - SKIN.rail) * t);
  }
}
function carBody() {
  // Where the cross-sections go: spread along the car, with more around each wheel opening.
  const all = [];
  for (let i = 0; i <= 124; i++) all.push(carN(i / 124));
  for (const c of [CAR.front, CAR.rear]) {
    for (let i = -12; i <= 12; i++) all.push((c + Math.sin(i / 12 * Math.PI / 2) * 0.94 * CAR.arch) / CAR.half);
    for (const d of [-1, -0.97, 0.97, 1]) all.push((c + d * CAR.arch) / CAR.half);
  }
  all.sort((a, b) => a - b);
  const ns = []; for (const n of all) if (!ns.length || carU(n) - carU(ns[ns.length - 1]) > 0.0007) ns.push(n);
  const R = SKIN.rows, RING = 2 * (R - 1), row = new Float32Array(R * 3), pos = [], uv = [], index = [];
  for (const n of ns) {
    carSection(n, row); const u = carU(n);
    // The nose leans back and the tail tucks under, so neither end is a flat wall.
    const lean = n > 0 ? -0.3 * ease(seg(n, 0.86, 1)) : 0.3 * ease(seg(-n, 0.86, 1)), from = n > 0 ? 0.27 : 0.92;
    const x = (j) => n * CAR.half + lean * (row[j * 3 + 1] - from);
    // a ring: up the right side, then back down the left
    for (let j = 0; j < R; j++) { pos.push(x(j), row[j * 3 + 1], row[j * 3]); uv.push(u, row[j * 3 + 2]); }
    for (let j = R - 2; j > 0; j--) { pos.push(x(j), row[j * 3 + 1], -row[j * 3]); uv.push(u, row[j * 3 + 2]); }
  }
  for (let i = 0; i < ns.length - 1; i++) for (let j = 0; j < RING; j++) {
    const k = (j + 1) % RING, a = i * RING + j, b = (i + 1) * RING + j, c = (i + 1) * RING + k, d = i * RING + k;
    if ((i + j) & 1) index.push(a, b, d, b, c, d); else index.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index); g.computeVertexNormals();
  return g;
}

// The painted skin: three pictures that wrap the body. One is its colour, one is its finish
// (red: clear coat, green: roughness, blue: metal), and one is what glows.
function carSkin(W) {
  const Hh = W / 2, px = W / 2048;
  const layer = (fill) => { const c = document.createElement('canvas'); c.width = W; c.height = Hh; const x = c.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, W, Hh); x.lineJoin = x.lineCap = 'round'; return x; };
  const KIND = {
    paint: ['#ffffff', 'rgb(255,118,178)'], glass: ['#06080b', 'rgb(150,12,235)'], gloss: ['#0a0b0d', 'rgb(255,46,70)'],
    matte: ['#101113', 'rgb(0,190,0)'], seam: ['#030304', 'rgb(40,180,60)'], lens: ['#191b1f', 'rgb(255,20,150)'],
    steel: ['#c8ccd2', 'rgb(0,70,255)'], ruby: ['#3a0607', 'rgb(255,20,60)'],
  };
  const colour = layer(KIND.paint[0]), finish = layer(KIND.paint[1]), glow = layer('#000');
  const X = (n) => carU(n) * W, Y = (v) => (1 - v) * Hh;
  const side = (q) => SKIN.sill + (SKIN.belt - SKIN.sill) * q;         // a height up the flank, 0 at the sill and 1 at the shoulder
  // The nose and tail are faces. These find the place on one that is z out from the middle of the car.
  const out = (z, end) => { let a = 0.9, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (carWide(end * m) > z) a = m; else b = m; } return end * (a + b) / 2; };
  const nose = (z) => out(z, 1), tail = (z) => out(z, -1);
  const trace = (ctx, pts, close) => { ctx.beginPath(); pts.forEach(([n, v], i) => ctx[i ? 'lineTo' : 'moveTo'](X(n), Y(v))); if (close) ctx.closePath(); };
  // Fill a shape, with its corners rounded by r pixels.
  const fill = (kind, pts, r = 0) => [colour, finish].forEach((ctx, i) => {
    ctx.fillStyle = ctx.strokeStyle = KIND[kind][i]; trace(ctx, pts, true); ctx.fill();
    if (r) { ctx.lineWidth = 2 * r * px; ctx.stroke(); }
  });
  const line = (kind, pts, w = 2.2) => [colour, finish].forEach((ctx, i) => { ctx.strokeStyle = KIND[kind][i]; ctx.lineWidth = w * px; trace(ctx, pts, false); ctx.stroke(); });
  const lit = (css, pts, r = 0, blur = 0) => { glow.fillStyle = glow.strokeStyle = css; glow.shadowColor = css; glow.shadowBlur = blur * px; trace(glow, pts, true); glow.fill(); if (r) { glow.lineWidth = 2 * r * px; glow.stroke(); } glow.shadowBlur = 0; };

  // Underside and wheel wells, then the dark sill, chin and tail.
  fill('matte', [[-1, 0], [1, 0], [1, SKIN.sill], [-1, SKIN.sill]]);
  fill('matte', [[-1, side(0)], [1, side(0)], [1, side(0.1)], [-1, side(0.1)]]);
  fill('matte', [[-0.86, side(0.1)], [-0.9, side(0.3)], [-1, side(0.3)], [-1, side(0)], [-0.86, side(0)]], 3);
  // Glass: windscreen, side windows, rear window.
  fill('glass', [[0.15, 1], [0.428, 1], [0.424, 0.9], [0.405, 0.8], [0.385, 0.755], [0.17, 0.755], [0.15, 0.8]], 5);
  fill('glass', [[0.33, 0.537], [0.3, 0.6], [0.215, 0.693], [-0.34, 0.693], [-0.47, 0.6], [-0.535, 0.537]], 4);
  fill('glass', [[-0.4, 1], [-0.4, 0.82], [-0.43, 0.765], [-0.69, 0.765], [-0.725, 0.83], [-0.725, 1]], 5);
  fill('gloss', [[0.432, 1], [0.452, 1], [0.44, 0.8], [0.412, 0.745], [0.398, 0.75], [0.424, 0.83]], 2);      // the panel under the wipers
  line('gloss', [[-0.215, 0.537], [-0.225, 0.693]], 9);                                                       // the post between the door and rear glass
  // Shut lines: doors, bonnet, boot, bumpers.
  line('seam', [[0.3, side(0.1)], [0.3, side(0.62)], [0.31, side(1)], [0.325, 0.537]]);
  line('seam', [[-0.2, side(0.1)], [-0.2, side(0.6)], [-0.212, side(1)], [-0.215, 0.537]]);
  line('seam', [[0.455, 0.575], [0.7, 0.57], [0.9, 0.57], [nose(0.7), 0.6], [nose(0.5), 0.6], [1, 0.6]]);
  line('seam', [[-0.77, 1], [-0.775, 0.7], [-0.8, 0.585], [-0.92, 0.575], [tail(0.7), 0.56], [-1, 0.56]]);
  line('seam', [[0.8, side(0.36)], [0.82, side(0.62)]]);
  line('seam', [[-0.795, side(0.4)], [-0.86, side(0.76)]]);
  line('gloss', [[-0.165, side(0.9)], [-0.105, side(0.9)]], 5);                                               // door handle
  // The rim of each wheel opening.
  for (const c of [CAR.front, CAR.rear]) {
    const lip = [];
    for (let i = -20; i <= 20; i++) {
      const a = i / 20 * 1.75, x = c + Math.sin(a) * (CAR.arch + 0.016), y = CAR.wheel + Math.cos(a) * (CAR.arch + 0.016), n = x / CAR.half;
      lip.push([n, side(clamp((y - carFloor(n)) / (carBelt(n) - carFloor(n))))]);
    }
    line('matte', lip, 7);
  }
  // Front: a wide low intake, a vent at each corner, and a lamp at each corner with a thin blade of light.
  fill('matte', [[1, side(0.14)], [nose(0.46), side(0.14)], [nose(0.56), side(0.3)], [nose(0.46), side(0.46)], [1, side(0.46)]], 4);
  line('gloss', [[1, side(0.3)], [nose(0.5), side(0.3)]], 3);
  fill('matte', [[nose(0.68), side(0.16)], [0.93, side(0.16)], [0.925, side(0.36)], [nose(0.72), side(0.4)]], 3);
  fill('lens', [[nose(0.4), side(0.66)], [nose(0.6), side(0.6)], [0.95, side(0.6)], [0.885, side(0.74)], [0.84, side(0.9)], [0.9, side(0.95)], [nose(0.62), side(0.9)], [nose(0.42), side(0.8)]], 3);
  lit('#ffffff', [[nose(0.43), side(0.78)], [nose(0.62), side(0.87)], [0.905, side(0.92)], [0.86, side(0.895)], [0.91, side(0.865)], [nose(0.62), side(0.82)], [nose(0.44), side(0.735)]], 0, 5);
  lit('#dfe9ff', [[nose(0.6), side(0.66)], [nose(0.72), side(0.66)], [nose(0.72), side(0.74)], [nose(0.6), side(0.74)]], 2, 4);
  // Rear: one bar of light across the tail, and two exhausts in the dark lower panel.
  fill('ruby', [[-0.9, side(0.76)], [-1, side(0.76)], [-1, side(0.9)], [-0.9, side(0.9)]], 2);
  lit('#ff1a0d', [[-0.905, side(0.805)], [-1, side(0.805)], [-1, side(0.855)], [-0.905, side(0.855)]], 0, 6);
  fill('steel', [[tail(0.26), side(0.1)], [tail(0.46), side(0.1)], [tail(0.46), side(0.24)], [tail(0.26), side(0.24)]], 3);
  fill('seam', [[tail(0.29), side(0.125)], [tail(0.43), side(0.125)], [tail(0.43), side(0.215)], [tail(0.29), side(0.215)]], 1);

  const sheet = (ctx, srgb) => { const t = new THREE.CanvasTexture(ctx.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: sheet(colour, true), finish: sheet(finish, false), glow: sheet(glow, true) };
}

// A wheel, with its axle along z and its outer face toward +z: tyre, rim, spokes, brake disc and caliper.
function carWheel() {
  const lathe = (pts, n) => { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n); g.rotateX(Math.PI / 2); return g; };
  const half = [[0.266, 0.118], [0.276, 0.129], [0.31, 0.135], [0.338, 0.126], [0.352, 0.1], [0.355, 0.07], [0.355, 0.052], [0.347, 0.048], [0.347, 0.04], [0.355, 0.036], [0.355, 0.008], [0.347, 0.004]];
  const tyre = lathe([...half.map(([r, y]) => [r, -y]), ...half.slice().reverse()], 48);
  const barrel = lathe([[0.252, -0.112], [0.252, 0.096]], 40);
  const rim = lathe([[0.236, 0.09], [0.258, 0.1], [0.266, 0.122], [0.274, 0.117], [0.27, 0.1]], 48);
  // Five spokes that each split in two on the way out, dished in toward the hub. Each arm is a
  // bar made of short lengths, so it can follow the dish.
  const dish = (r) => 0.096 - 0.05 * (1 - ease(seg(r, 0.04, 0.25)));
  const P = [], quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), deg = Math.PI / 180, R0 = 0.05, R1 = 0.254, T = 0.03;
  for (let k = 0; k < 5; k++) for (const way of [-1, 1]) {
    const at = (r, off, back) => {
      const a = (k * 72 + way * lerp(1.5, 10.5, ease(seg(r, R0, R1)))) * deg, c = Math.cos(a), sn = Math.sin(a);
      return [c * r - sn * off, sn * r + c * off, dish(r) - back];
    };
    for (let i = 0; i < 7; i++) {
      const r0 = lerp(R0, R1, i / 7), r1 = lerp(R0, R1, (i + 1) / 7), w0 = lerp(0.021, 0.0125, i / 7), w1 = lerp(0.021, 0.0125, (i + 1) / 7);
      quad(at(r0, -w0, 0), at(r1, -w1, 0), at(r1, w1, 0), at(r0, w0, 0));
      quad(at(r0, w0, 0), at(r1, w1, 0), at(r1, w1, T), at(r0, w0, T));
      quad(at(r0, -w0, 0), at(r0, -w0, T), at(r1, -w1, T), at(r1, -w1, 0));
    }
  }
  // the hub cap
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2, b = (i + 1) / 20 * Math.PI * 2, r = 0.062, z = dish(0) + 0.008;
    P.push(0, 0, z, Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(b) * r, Math.sin(b) * r, z);
    quad([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * r, Math.sin(a) * r, z - 0.04], [Math.cos(b) * r, Math.sin(b) * r, z - 0.04], [Math.cos(b) * r, Math.sin(b) * r, z]);
  }
  const spokes = new THREE.BufferGeometry();
  spokes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); spokes.computeVertexNormals();
  const disc = new THREE.CylinderGeometry(0.205, 0.205, 0.02, 32); disc.rotateX(Math.PI / 2); disc.translate(0, 0, 0.022);
  const grip = new THREE.Shape(); grip.absarc(0, 0, 0.232, 2.75, 3.75); grip.absarc(0, 0, 0.135, 3.75, 2.75, true); grip.closePath();
  const caliper = new THREE.ExtrudeGeometry(grip, { depth: 0.07, bevelEnabled: false, curveSegments: 6 }); caliper.translate(0, 0, -0.012);
  return { tyre, barrel, rim, spokes, disc, caliper };
}
const DUST_FRAG = `
  uniform vec3 uColor; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d) * vA;
    gl_FragColor = vec4(uColor * a, a);
    #include <colorspace_fragment>
  }`;

// Tyre smoke: soft uneven puffs, lit from above, laid over the picture like real smoke.
const SMOKE_FRAG = `
  uniform vec3 uColor; varying float vA; varying float vSeed;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    if (dot(p, p) > 0.25) discard;
    float wisp = 0.9 + 0.45 * sin(p.x * 11.0 + vSeed * 40.0) * sin(p.y * 9.0 - vSeed * 23.0);
    float a = clamp(smoothstep(0.5, 0.1, length(p)) * wisp * vA, 0.0, 1.0);
    gl_FragColor = vec4(uColor * (0.66 + 0.42 * (0.5 - p.y)) * a, a);
  }`;
// The glow around a lamp. It is brightest when the lamp points at the camera.
const FLARE_VERT = `
  attribute vec3 aDir; attribute vec3 aTint; uniform float uScale; varying vec3 vTint;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float f = max(0.0, dot(normalize(mat3(modelMatrix) * aDir), normalize(cameraPosition - world.xyz)));
    vTint = aTint * f * f * 0.55;
    vec4 mv = viewMatrix * world; gl_Position = projectionMatrix * mv;
    gl_PointSize = (0.16 + 0.62 * f) * uScale / -mv.z;
  }`;
const FLARE_FRAG = `
  varying vec3 vTint;
  void main() { float a = pow(max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0), 2.6); gl_FragColor = vec4(vTint * a, 1.0); }`;
// The light the headlamps throw on the floor ahead.
const BEAM_FRAG = `
  varying vec2 vP;
  void main() {
    float along = vP.x * 0.5 + 0.5, across = vP.y / (0.2 + 0.75 * along);
    float a = exp(-across * across * 3.2) * pow(1.0 - along, 1.6) * smoothstep(0.0, 0.07, along);
    gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * a * 0.2, 1.0);
  }`;
const FLAT_VERT = 'varying vec2 vP; void main() { vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

// Setting the reel up is a lot of work. It is done in short slices with a pause between,
// so the page keeps answering scrolls and taps while it happens.
const breathe = () => new Promise((done) => setTimeout(done, 0));

export async function mount(section) {
  const track = section.querySelector('.stage-track');
  const pin = section.querySelector('.stage-pin');
  const holder = section.querySelector('[data-stage-canvas]');
  const beats = [...section.querySelectorAll('[data-beat]')];
  const names = beats.map((b) => b.dataset.beat);
  const N = names.length;
  const at = Object.fromEntries(names.map((n, i) => [n, i]));
  const has = (n) => n in at;
  const hudShot = section.querySelector('[data-stage-shot]');
  const hudTime = section.querySelector('[data-stage-tc]');

  const canvas = document.createElement('canvas');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { section.classList.remove('is-live'); return; }
  holder.append(canvas);
  renderer.setClearColor(0x000000);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 12, 28);
  await breathe();
  scene.environment = studioLight(renderer);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 160);
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  const rim = new THREE.DirectionalLight(COLOR.visual, 0.9);
  rim.position.set(-6, 3.5, -7);
  scene.add(key, key.target, rim);

  const rnd = seeded(7);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const put = (mesh, i, x, y, z, rx, ry, rz, sx, sy = sx, sz = sx) => {
    dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
  };
  const instanced = (geometry, material, count) => {
    const m = new THREE.InstancedMesh(geometry, material, count);
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; scene.add(m);
    return m;
  };
  const dustMaterial = (mode, color, size) => new THREE.ShaderMaterial({
    vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uMode: { value: mode }, uT: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uSize: { value: size }, uAlpha: { value: 1 }, uColor: { value: new THREE.Color(color) } },
  });
  const small = () => window.innerWidth < 720;

  await breathe();
  /* ----- The mark: a frame and three bars, and the dust that becomes it ----- */
  let mark, markMats = [], gather;
  if (has('generate')) {
    mark = new THREE.Group(); mark.position.set(0, 2.3, 0); scene.add(mark);
    const ring = roundedRect(new THREE.Shape(), 0, 0, 5.6, 4.4, 1.0);
    ring.holes.push(roundedRect(new THREE.Path(), 0, 0, 4.8, 3.6, 0.6));
    const frameGeo = new THREE.ExtrudeGeometry(ring, { depth: 0.36, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 10 });
    frameGeo.center();
    const part = (geo, color, x, y, extra) => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.15, transparent: true, envMapIntensity: 0.8, ...extra });
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, 0); mesh.castShadow = true;
      mark.add(mesh); markMats.push(mat);
    };
    part(frameGeo, COLOR.white, 0, 0);
    const bars = [[-1.15, 1.6, 0xe9a21c], [0, 2.4, 0x2f86f5], [1.15, 1.2, 0x27b862]];
    for (const [x, h, c] of bars) part(slab(0.7, h, 0.44, 0.14, 0.04), c, x, -1.2 + h / 2, { emissive: c, emissiveIntensity: 0.18 });

    const count = small() ? 2600 : 5200;
    const to = new Float32Array(count * 3), from = new Float32Array(count * 3), seed = new Float32Array(count), delay = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let x, y;
      if (rnd() < 0.66) {
        do { x = (rnd() - 0.5) * 5.6; y = (rnd() - 0.5) * 4.4; } while (!inRounded(x, y, 5.6, 4.4, 1.0) || inRounded(x, y, 4.8, 3.6, 0.6));
      } else {
        const [bx, bh] = bars[Math.floor(rnd() * 3)];
        x = bx + (rnd() - 0.5) * 0.7; y = -1.2 + rnd() * bh;
      }
      to.set([x, y + 2.3, (rnd() - 0.5) * 0.4], i * 3);
      const r = 3 + rnd() * 7, th = rnd() * Math.PI * 2, ph = (rnd() - 0.5) * 1.6;
      from.set([Math.cos(th) * r * Math.cos(ph), 2.3 + Math.sin(ph) * r * 0.7, Math.sin(th) * r * Math.cos(ph) - 1], i * 3);
      seed[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(to, 3));
    geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
    gather = new THREE.Points(geo, dustMaterial(0, 0xffd27a, 0.075));
    gather.frustumCulled = false; scene.add(gather);
  }

  /* ----- The floor: a grid of tiles that is laid from the middle outward ----- */
  const floorFrom = Math.min(...['build', 'look', 'drift', 'sound', 'master', 'interact'].filter(has).map((n) => at[n]), Infinity);
  let tiles; const TILE = 13;
  if (floorFrom < Infinity) {
    tiles = instanced(new THREE.BoxGeometry(0.95, 0.1, 0.95), new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.62, metalness: 0.2, envMapIntensity: 0.22 }), TILE * TILE);
    tiles.castShadow = false;
  }

  await breathe();
  /* ----- Coins: planned as wireframes, dropped into stacks, then finished ----- */
  let coins, ghosts, coinMat, coinData = [];
  const coinsEnd = Math.max(has('build') ? at.build : -1, has('look') ? at.look : -1) + 1;
  if (has('build')) {
    const R = 0.66, H = 0.085;
    const profile = [[0, -H], [R - 0.035, -H], [R, -H + 0.035], [R, H - 0.035], [R - 0.035, H], [R - 0.1, H], [R - 0.13, H - 0.03], [0, H - 0.03]].map(([x, y]) => new THREE.Vector2(x, y));
    coinMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.85, metalness: 0 });
    [3, 5, 8, 12].forEach((n, s) => {
      for (let j = 0; j < n; j++) coinData.push({ s, x: -2.55 + s * 1.7 + (rnd() - 0.5) * 0.07, y: 0.05 + H + j * (H * 2 + 0.004), z: (rnd() - 0.5) * 0.07 + (s % 2 ? 0.25 : -0.15), spin: rnd() * 6.28, tumble: rnd() - 0.5 });
    });
    coins = instanced(new THREE.LatheGeometry(profile, 56), coinMat, coinData.length);
    ghosts = instanced(new THREE.CylinderGeometry(R, R, H * 2, 18, 1), new THREE.MeshBasicMaterial({ color: COLOR.visual, wireframe: true, transparent: true, opacity: 0.55, fog: false }), coinData.length);
    ghosts.castShadow = ghosts.receiveShadow = false;
  }
  const CLAY = new THREE.Color(0x9aa0a8), GOLD = new THREE.Color(COLOR.gold);

  await breathe();
  /* ----- Sound: a field of bars, a playhead, and a ceiling ----- */
  let bars, playhead, ceiling; const COLS = 34, ROWS = 7, CEIL = 1.7, PITCH = 0.26;
  const soundEnd = Math.max(has('sound') ? at.sound : -1, has('master') ? at.master : -1) + 1;
  if (has('sound')) {
    const geo = slab(0.18, 1, 0.2, 0.05, 0.02); geo.translate(0, 0.5, 0);
    bars = instanced(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.3, emissive: COLOR.sound, emissiveIntensity: 0.1 }), COLS * ROWS);
    bars.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(COLS * ROWS * 3).fill(1), 3);
    const glow = (color, w, h, d) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false }));
    playhead = glow(0xffffff, 0.03, 3.6, 2.7); scene.add(playhead);
    ceiling = glow(COLOR.visual, COLS * PITCH + 0.6, 0.02, 2.7); ceiling.position.y = CEIL + 0.1; scene.add(ceiling);
  }

  await breathe();
  /* ----- Interactive: blocks that make a cursor, and the dust they turn into ----- */
  let cubes, cubeData = [], vapour, cubeGroup;
  if (has('interact')) {
    const art = ['X.......', 'XX......', 'XXX.....', 'XXXX....', 'XXXXX...', 'XXXXXX..', 'XXXXXXX.', 'XXXX....', 'XX.XX...', 'X..XX...', '....XX..'];
    const S = 0.42, rows = art.length;
    art.forEach((line, r) => [...line].forEach((ch, c) => {
      if (ch !== 'X') return;
      for (let k = 0; k < 2; k++) {
        const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).normalize().multiplyScalar(9 + rnd() * 8);
        cubeData.push({ x: (c - 3.3) * S, y: (rows / 2 - r) * S, z: (k - 0.5) * S, from: dir, rot: new THREE.Vector3(rnd() * 6, rnd() * 6, rnd() * 6), order: rnd(), top: 1 - r / (rows - 1), noise: rnd(), lift: 0 });
      }
    }));
    cubeGroup = new THREE.Group(); cubeGroup.position.set(0, 2.9, 0); scene.add(cubeGroup);
    cubes = new THREE.InstancedMesh(slab(S * 0.92, S * 0.92, S * 0.92, 0.07, 0.035), new THREE.MeshPhysicalMaterial({ color: 0x27b862, roughness: 0.3, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.25, envMapIntensity: 0.8 }), cubeData.length);
    cubes.frustumCulled = false; cubes.castShadow = true; cubeGroup.add(cubes);
    if (has('evaporate')) {
      const per = small() ? 14 : 28, count = cubeData.length * per;
      const pos = new Float32Array(count * 3), seed = new Float32Array(count), delay = new Float32Array(count);
      cubeData.forEach((q, i) => {
        q.vanish = 0.04 + (1 - q.top) * 0.42 + q.noise * 0.08;
        for (let j = 0; j < per; j++) {
          const n = i * per + j;
          pos.set([q.x + (rnd() - 0.5) * S, q.y + (rnd() - 0.5) * S, q.z + (rnd() - 0.5) * S], n * 3);
          seed[n] = rnd(); delay[n] = q.vanish + rnd() * 0.08;
        }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aFrom', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
      geo.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
      vapour = new THREE.Points(geo, dustMaterial(1, 0xb6ffd2, 0.085));
      vapour.frustumCulled = false; cubeGroup.add(vapour);
    }
  }

  await breathe();
  /* ----- Motion: a car drifts around the floor, with smoke off its rear tyres and marks behind it ----- */
  let car, shell, smoke, marks, flare, stays = false; const wheels = [], route = [], ROUTE = 240, DRIFT_FROM = 0.13, DRIFT_TO = 0.95;
  if (has('drift')) {
    // The car comes out of the dark at the back, crosses the back of the floor facing the camera,
    // and swings round the near side. As the last chapter it comes to rest in view; otherwise it
    // leaves past the camera.
    stays = at.drift === N - 1;
    const S = CAR.scale, RAD = 3.2, CX = 0.5, CZ = 0.8, TRACK = CAR.track;
    const place = (u) => {
      const th = lerp(-60, stays ? -212 : -330, u) * Math.PI / 180;
      const r = RAD + 19 * Math.pow(1 - ease(seg(u, 0, 0.3)), 2) + (stays ? -2.1 * ease(seg(u, 0.68, 1)) : 24 * easeIn(seg(u, 0.74, 1)));
      return [CX + Math.cos(th) * r, CZ + Math.sin(th) * r];
    };
    // How far the nose points inside the line of travel: nothing on the way in and out, most in the middle.
    const slip = (u) => 0.74 * ease(seg(u, 0.13, 0.3)) * (1 - ease(seg(u, stays ? 0.6 : 0.74, 0.9)));
    const turn = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
    let was = null, dist = 0;
    for (let k = 0; k <= ROUTE; k++) {
      const u = k / ROUTE, [x, z] = place(u), [ax, az] = place(Math.max(0, u - 0.002)), [bx, bz] = place(Math.min(1, u + 0.002));
      let tx = bx - ax, tz = bz - az; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      // toward the middle of the circle, square to the line of travel
      let nx = CX - x, nz = CZ - z; const along = nx * tx + nz * tz; nx -= along * tx; nz -= along * tz;
      const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
      const b = slip(u), fx = tx * Math.cos(b) + nx * Math.sin(b), fz = tz * Math.cos(b) + nz * Math.sin(b);
      let yaw = Math.atan2(-fz, fx);
      if (was) { yaw = was.yaw + turn(yaw - was.yaw); dist += Math.hypot(x - was.x, z - was.z); }
      const inside = Math.sign(nx * Math.sin(yaw) + nz * Math.cos(yaw)) || 1;     // which side the middle is on, from the driver's seat
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const tyre = (side) => [x + CAR.rear * S * cos + side * TRACK * S * sin, z - CAR.rear * S * sin + side * TRACK * S * cos];
      was = { u, x, z, yaw, slip: b, dist, lean: -inside * b, steer: clamp(turn(Math.atan2(-tz, tx) - yaw), -0.5, 0.5), tyres: [tyre(1), tyre(-1)] };
      route.push(was);
    }

    car = new THREE.Group(); car.scale.setScalar(S); scene.add(car);
    // The body, and what is fixed to it, lean together. The wheels stay on the floor.
    shell = new THREE.Group(); car.add(shell);
    const skin = carSkin(small() ? 1024 : 2048), sharp = renderer.capabilities.getMaxAnisotropy();
    skin.map.anisotropy = Math.min(4, sharp);
    const coat = { color: CAR_PAINT, clearcoat: 1, clearcoatRoughness: 0.04 };
    const body = new THREE.Mesh(carBody(), new THREE.MeshPhysicalMaterial({
      ...coat, map: skin.map, roughness: 1, metalness: 1, roughnessMap: skin.finish, metalnessMap: skin.finish, clearcoatMap: skin.finish,
      emissive: 0xffffff, emissiveMap: skin.glow, emissiveIntensity: 3,
    }));
    body.castShadow = true; shell.add(body);
    const pod = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(Math.sin(i / 8 * Math.PI), -Math.cos(i / 8 * Math.PI))), 14);
    const paintwork = new THREE.MeshPhysicalMaterial({ ...coat, roughness: 0.46, metalness: 0.7 });
    const trim = new THREE.MeshStandardMaterial({ color: 0x0a0b0d, roughness: 0.3, metalness: 0.2 });
    const stalk = new THREE.BoxGeometry(0.045, 0.02, 0.07);
    for (const side of [1, -1]) {
      const mirror = new THREE.Mesh(pod, paintwork), arm = new THREE.Mesh(stalk, trim);
      mirror.scale.set(0.052, 0.044, 0.082); mirror.position.set(0.71, carBelt(0.33) + 0.058, side * 0.965); mirror.rotation.y = side * 0.2;
      arm.position.set(0.72, carBelt(0.33) + 0.03, side * 0.88);
      shell.add(mirror, arm);
    }
    const parts = carWheel();
    const rubber = new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.85, metalness: 0 });
    const alloy = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.26, metalness: 1 });
    const barrel = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.5, metalness: 0.8, side: THREE.DoubleSide });
    const steel = new THREE.MeshStandardMaterial({ color: 0x33363b, roughness: 0.45, metalness: 1 });
    const grip = new THREE.MeshStandardMaterial({ color: COLOR.visual, roughness: 0.42, metalness: 0.3 });
    for (const [x, side] of [[CAR.front, 1], [CAR.front, -1], [CAR.rear, 1], [CAR.rear, -1]]) {
      const hub = new THREE.Group(), turn = new THREE.Group(), roll = new THREE.Group();
      hub.position.set(x, CAR.wheel, side * CAR.track);
      turn.rotation.y = side < 0 ? Math.PI : 0;       // the spokes face outward on both sides
      for (const [geo, mat, shade] of [[parts.tyre, rubber, true], [parts.barrel, barrel, false], [parts.rim, alloy, false], [parts.spokes, alloy, false]]) { const m = new THREE.Mesh(geo, mat); m.castShadow = shade; roll.add(m); }
      turn.add(roll, new THREE.Mesh(parts.disc, steel), new THREE.Mesh(parts.caliper, grip));
      hub.add(turn); car.add(hub);
      wheels.push({ hub, roll, dir: -side, front: x > 0 });
    }
    // The dark the car throws straight down, which is what sits it on the floor.
    const under = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 3), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: FLAT_VERT,
      fragmentShader: 'varying vec2 vP; void main() { float a = smoothstep(1.0, 0.45, abs(vP.x)) * smoothstep(1.0, 0.3, abs(vP.y)); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * 0.82); }',
    }));
    under.rotation.x = -Math.PI / 2; under.position.y = 0.012; under.renderOrder = 2; car.add(under);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(7, 5.4), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: FLAT_VERT, fragmentShader: BEAM_FRAG,
    }));
    beam.rotation.x = -Math.PI / 2; beam.position.set(5.55, 0.014, 0); beam.renderOrder = 2; car.add(beam);
    // A glow at each lamp: two white at the front, three red across the back.
    const lamps = [[2.17, 0.5, 0.6, 1, 0, 0.3, 1, 1, 1], [2.17, 0.5, -0.6, 1, 0, -0.3, 1, 1, 1],
      [-2.24, 0.81, 0.62, -1, 0, 0.25, 0.9, 0.06, 0.03], [-2.24, 0.81, -0.62, -1, 0, -0.25, 0.9, 0.06, 0.03], [-2.26, 0.81, 0, -1, 0, 0, 0.55, 0.04, 0.02]];
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lamps.flatMap((l) => l.slice(0, 3))), 3));
    fg.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(lamps.flatMap((l) => l.slice(3, 6))), 3));
    fg.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(lamps.flatMap((l) => l.slice(6, 9))), 3));
    flare = new THREE.Points(fg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: FLARE_VERT, fragmentShader: FLARE_FRAG, uniforms: { uScale: { value: 1 } },
    }));
    flare.frustumCulled = false; shell.add(flare);

    // Smoke and marks are laid out once along the part of the route where the car is sideways.
    const hot = route.filter((q) => q.slip > 0.45), first = Math.round(hot[0].u * ROUTE), end = Math.round(hot[hot.length - 1].u * ROUTE);
    const count = small() ? 700 : 1300;
    const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3), seed = new Float32Array(count), when = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const q = route[first + Math.floor(rnd() * (end - first + 1))], [wx, wz] = q.tyres[i % 2];
      pos.set([wx + (rnd() - 0.5) * 0.3, 0.1 + rnd() * 0.16, wz + (rnd() - 0.5) * 0.3], i * 3);
      // thrown back along the car and out from the middle of the circle
      const ox = wx - CX, oz = wz - CZ, ol = Math.hypot(ox, oz) || 1, sp = 0.5 + rnd() * 1.3;
      vel.set([(-Math.cos(q.yaw) * 0.9 + ox / ol * 0.6) * sp, 0, (Math.sin(q.yaw) * 0.9 + oz / ol * 0.6) * sp], i * 3);
      seed[i] = rnd(); when[i] = q.u + rnd() / ROUTE;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    sg.setAttribute('aFrom', new THREE.BufferAttribute(vel, 3));
    sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    sg.setAttribute('aDelay', new THREE.BufferAttribute(when, 1));
    smoke = new THREE.Points(sg, new THREE.ShaderMaterial({
      vertexShader: DUST_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true,
      uniforms: { uMode: { value: 2 }, uT: { value: 0 }, uTime: { value: 0 }, uScale: { value: 1 }, uSize: { value: 0.58 }, uAlpha: { value: 0.19 }, uColor: { value: new THREE.Vector3(0.66, 0.68, 0.71) } },
    }));
    smoke.renderOrder = 3;
    smoke.frustumCulled = false; scene.add(smoke);

    const mp = [], ms = [], mside = [], mi = [];
    for (const t of [0, 1]) {
      const base = mp.length / 3;
      for (let k = first; k <= end; k++) {
        const [x, z] = route[k].tyres[t], [ax, az] = route[Math.max(first, k - 1)].tyres[t], [bx, bz] = route[Math.min(end, k + 1)].tyres[t];
        const dl = Math.hypot(bx - ax, bz - az) || 1, px = -(bz - az) / dl * 0.1, pz = (bx - ax) / dl * 0.1;
        mp.push(x + px, 0.006, z + pz, x - px, 0.006, z - pz); ms.push(route[k].u, route[k].u); mside.push(1, -1);
        if (k > first) { const n = base + (k - first) * 2; mi.push(n - 2, n - 1, n, n - 1, n + 1, n); }
      }
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(mp), 3));
    mg.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(ms), 1));
    mg.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(mside), 1));
    mg.setIndex(mi);
    marks = new THREE.Mesh(mg, new THREE.ShaderMaterial({
      vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, transparent: true, depthWrite: false, premultipliedAlpha: true, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uT: { value: 0 }, uAlpha: { value: 1 }, uHot: { value: new THREE.Color(COLOR.visual) } },
    }));
    marks.frustumCulled = false; scene.add(marks);
  }

  await breathe();
  /* ----- Pointer: the cursor leans toward it, and blocks under it lift ----- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, last: -10 };
  const onMove = (e) => {
    const r = pin.getBoundingClientRect();
    pointer.tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    pointer.ty = clamp(-(((e.clientY - r.top) / r.height) * 2 - 1), -1, 1);
    pointer.last = performance.now() / 1000;
  };
  window.addEventListener('pointermove', onMove, { passive: true });
  const caster = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();

  /* ----- Quality: how much is drawn. Set by the screen first, then by how fast frames arrive. -----
     Each level is a ceiling on the pixels drawn per frame, on the pixel ratio, and a shadow size.
     A 4K screen, a phone and a ten-year-old laptop all start somewhere sensible and move from there. */
  const LEVELS = [{ pixels: 4.0e6, ratio: 2, shadow: 1024 }, { pixels: 2.2e6, ratio: 1.5, shadow: 1024 }, { pixels: 1.1e6, ratio: 1.25, shadow: 512 }, { pixels: 0.55e6, ratio: 1, shadow: 0 }];
  const best = Math.min(LEVELS.length - 1, (small() ? 1 : 0) + (navigator.deviceMemory && navigator.deviceMemory <= 4 ? 1 : 0));
  let level = best, W = 0, H = 0, reach = 1, beside = false;
  const ratioAt = (n) => Math.max(0.5, Math.min(window.devicePixelRatio || 1, LEVELS[n].ratio, Math.sqrt(LEVELS[n].pixels / Math.max(1, W * H))));
  const shadows = () => {
    const size = LEVELS[level].shadow;
    key.castShadow = size > 0;
    if (size && key.shadow.mapSize.x !== size) { key.shadow.mapSize.set(size, size); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } }
  };
  const resize = () => {
    W = pin.clientWidth; H = pin.clientHeight;
    if (!W || !H) return;
    renderer.setPixelRatio(ratioAt(level));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // On a wide screen the stage sits to the right of the caption; on a phone it sits above it.
    // Wide screens, and phones held sideways, put the stage beside the caption.
    beside = W >= 900 || (W >= 560 && H <= 520 && W > H * 1.3);
    if (beside) { camera.setViewOffset(W, H, -W * 0.2, -H * 0.02, W, H); reach = clamp(2.05 / camera.aspect, 1, 3.4); }
    else { camera.setViewOffset(W, H, 0, H * 0.15, W, H); reach = clamp(1.32 / camera.aspect, 1, 3.4); }
    camera.updateProjectionMatrix();
    const scale = renderer.getPixelRatio() * H / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (const d of [gather, vapour, smoke, flare]) if (d) d.material.uniforms.uScale.value = scale;
  };
  new ResizeObserver(resize).observe(pin);
  // The lighter the picture, the fewer puffs of smoke, each a little thicker to make up for it.
  const thin = () => { if (!smoke) return; const keep = [1, 1, 0.75, 0.55][level]; smoke.geometry.setDrawRange(0, Math.round(smoke.geometry.attributes.position.count * keep)); smoke.material.uniforms.uAlpha.value = 0.19 / keep; };
  shadows(); thin(); resize();

  // Timing. A running average of the gap between frames: slow for about a second and the
  // reel steps down a level (two, if it is very slow); smooth for a while and it tries one
  // step back up, once. If stepping all the way down did not make frames arrive sooner, the
  // picture was never the cause (a phone in low power mode draws 30 frames a second whatever
  // it is given), so the reel goes back to where it started and stops adjusting.
  const LAST = LEVELS.length - 1;
  let pace = 16, since = 0, smoothFor = 0, raised = false, locked = false, settled = false, fellFrom = -1, paceThen = 0;
  const step = (to) => { level = to; since = 0; smoothFor = 0; pace = 16; shadows(); thin(); resize(); };
  const judge = (gap) => {
    if (gap > 1000) { since = 0; return; }                    // the tab was away
    since += gap;
    if (since < 300) return;                                  // let a change settle before judging it
    pace += (gap - pace) * (1 - Math.exp(-gap / 250));
    if (settled || since < 900) return;
    if (pace > 24 && level < LAST) {
      let to = Math.min(LAST, level + (pace > 48 ? 2 : 1));
      // Skip levels that would draw the same picture on this screen.
      while (to < LAST && LEVELS[to].shadow === LEVELS[level].shadow && ratioAt(to) > ratioAt(level) * 0.92) to++;
      if (raised) locked = true;
      if (fellFrom < 0) { fellFrom = level; paceThen = pace; }
      step(to);
    } else if (fellFrom >= 0) {
      const back = fellFrom, helped = pace < paceThen * 0.9; fellFrom = -1;
      if (!helped) { settled = true; step(back); }
    } else if (pace < 18.5 && level > best && !locked) {
      smoothFor += gap;
      if (smoothFor > 6000) { raised = true; step(level - 1); }
    } else smoothFor = 0;
  };

  const from = new THREE.Vector3(), to = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), aimTo = new THREE.Vector3();
  const rimA = new THREE.Color(), rimB = new THREE.Color();

  /* ----- One frame, for scroll position P (0 to N, one unit per chapter) ----- */
  function draw(P, time, dt) {
    const T = (n) => (has(n) ? P - at[n] : -1);

    let follow = 0;
    if (car) {
      const g = T('drift'), raw = (g - DRIFT_FROM) / (DRIFT_TO - DRIFT_FROM), lin = clamp(raw);
      const u = stays ? 1 - (1 - lin) * (1 - lin) : lin;
      car.visible = g > DRIFT_FROM - 0.02 && (stays || raw < 1);
      if (car.visible) {
        const f = u * ROUTE, k = Math.min(ROUTE - 1, Math.floor(f)), w = f - k, a = route[k], b = route[k + 1];
        const sl = lerp(a.slip, b.slip, w), turned = lerp(a.dist, b.dist, w) / (CAR.wheel * CAR.scale);
        car.position.set(lerp(a.x, b.x, w), 0, lerp(a.z, b.z, w));
        car.rotation.y = lerp(a.yaw, b.yaw, w);
        // The body leans out of the turn and sits back a little; the wheels stay on the floor.
        shell.rotation.x = lerp(a.lean, b.lean, w) * 0.085;
        shell.rotation.z = sl * 0.022;
        shell.position.y = Math.sin(time * 23) * 0.004 * sl;
        for (const wh of wheels) {
          if (wh.front) wh.hub.rotation.y = lerp(a.steer, b.steer, w);
          // The rear wheels spin faster than the car is moving. That is what makes the smoke.
          wh.roll.rotation.z = wh.dir * (wh.front ? turned : turned * (1 + sl * 2.5) + time * sl * 16);
        }
        follow = seg(g, 0.12, 0.34) * (stays ? 1 : 1 - seg(g, 0.82, 0.98));
      }
      const age = u + (stays ? 0.26 * seg(lin, 0.8, 1) : Math.max(0, raw - 1));
      smoke.visible = g > 0 && age < 1.25;
      smoke.material.uniforms.uT.value = age; smoke.material.uniforms.uTime.value = time;
      const fade = stays ? 1 : 1 - seg(g, 0.96, 1.14);
      marks.visible = g > DRIFT_FROM && fade > 0;
      marks.material.uniforms.uT.value = u; marks.material.uniforms.uAlpha.value = fade * 0.9;
    }

    // Camera: hold each chapter's pose through its middle, travel across the joins.
    const u = clamp(P - 0.5, 0, N - 1), i = Math.min(Math.floor(u), N - 2 < 0 ? 0 : N - 2), w = N > 1 ? ease(seg(u - i, 0.22, 0.78)) : 0;
    const a = POSE[names[i]], b = POSE[names[Math.min(i + 1, N - 1)]];
    from.fromArray(a.pos); to.fromArray(b.pos); eye.lerpVectors(from, to, w);
    aim.fromArray(a.look); aimTo.fromArray(b.look); aim.lerp(aimTo, w);
    if (follow) { aim.x += car.position.x * 0.42 * follow; aim.z += car.position.z * 0.1 * follow; }
    eye.sub(aim).multiplyScalar(reach).add(aim);
    // With the caption beside the stage, the whole shot moves over so the car never passes behind the words.
    if (follow && beside) { eye.x -= 1.5 * follow; aim.x -= 1.5 * follow; }
    eye.x += Math.sin(time * 0.23) * 0.35 * reach; eye.y += Math.sin(time * 0.31) * 0.12;
    camera.position.copy(eye); camera.lookAt(aim);
    scene.fog.near = 9 * reach + 3; scene.fog.far = 20 * reach + 9;
    rimA.set(COLOR[HOUSE[names[i]]]); rimB.set(COLOR[HOUSE[names[Math.min(i + 1, N - 1)]]]); rim.color.lerpColors(rimA, rimB, w);

    let keyAngle = 0.95, envPower = 1;

    if (mark) {
      const g = T('generate'), out = easeIn(seg(g, 0.9, 1.22)), solid = ease(seg(g, 0.56, 0.82));
      gather.material.uniforms.uT.value = seg(g, 0.0, 0.66);
      gather.material.uniforms.uTime.value = time;
      gather.material.uniforms.uAlpha.value = lerp(1, 0.16, seg(g, 0.6, 0.9)) * (1 - seg(g, 0.9, 1.05));
      gather.visible = g < 1.3;
      mark.visible = solid > 0 && out < 1;
      mark.position.x = out * 16; mark.position.y = 2.3 + out * 3;
      mark.rotation.y = Math.sin(time * 0.4) * 0.22 * solid + out * 1.6;
      mark.rotation.x = Math.sin(time * 0.33) * 0.05;
      mark.scale.setScalar(lerp(0.94, 1, solid));
      for (const m of markMats) m.opacity = solid;
      gather.position.x = mark.position.x; gather.position.y = mark.position.y - 2.3;
    }

    if (tiles) {
      const lay = seg(P - floorFrom, -0.05, 0.3), fall = has('evaporate') ? seg(T('evaporate'), 0.4, 0.95) : 0;
      const half = (TILE - 1) / 2, far = Math.hypot(half, half);
      tiles.visible = lay > 0 && fall < 1;
      // Once the floor is down it does not move again until it falls: place it once, then leave it.
      const settled = lay >= 1 && fall <= 0;
      if (tiles.visible && !(settled && tiles.userData.settled)) for (let n = 0; n < TILE * TILE; n++) {
        const x = (n % TILE) - half, z = Math.floor(n / TILE) - half, d = Math.hypot(x, z) / far;
        const k = easeOut(seg(lay, d * 0.7, d * 0.7 + 0.3)), f = easeIn(seg(fall, (1 - d) * 0.6, (1 - d) * 0.6 + 0.4));
        put(tiles, n, x, -0.05 - (1 - k) * 2.5 - f * 12, z, (1 - k) * 1.57 + f * 2, 0, f * 1.2, k * (1 - f * 0.4));
        tiles.instanceMatrix.needsUpdate = true;
      }
      tiles.userData.settled = settled;
    }

    if (coins) coins.visible = ghosts.visible = T('build') > 0 && P - coinsEnd < 0.35;
    if (coins && coins.visible) {
      const bld = T('build'), out = P - coinsEnd, n = coinData.length;
      const look = has('look') ? ease(seg(T('look'), 0.08, 0.72)) : ease(seg(bld, 0.8, 1));
      const live = seg(bld, 0, 0.2) * (1 - seg(out, 0, 0.4));
      coinMat.color.lerpColors(CLAY, GOLD, look);
      coinMat.metalness = look; coinMat.roughness = lerp(0.85, 0.24, look);
      keyAngle = lerp(keyAngle, lerp(0.5, 2.5, look), live);
      envPower = lerp(envPower, lerp(0.6, 1.2, look), live);
      coinData.forEach((c, k) => {
        const start = 0.2 + 0.62 * (k / n), d = seg(bld, start, start + 0.11);
        const slide = -easeIn(seg(out, (3 - c.s) * 0.03, (3 - c.s) * 0.03 + 0.22)) * 18;
        put(coins, k, c.x - slide, c.y + (1 - bounce(d)) * 5.5, c.z, (1 - d) * c.tumble * 1.6, c.spin + (1 - d) * 3, (1 - d) * c.tumble, d > 0 ? 1 : 0);
        const plan = seg(bld, start - 0.13, start - 0.08) * (d < 1 ? 1 : 0);
        put(ghosts, k, c.x, c.y, c.z, 0, c.spin, 0, plan);
      });
      coins.instanceMatrix.needsUpdate = ghosts.instanceMatrix.needsUpdate = true;
    }

    if (bars) {
      const s = T('sound'), out = P - soundEnd;
      bars.visible = s > 0 && out < 0.55;
      if (!bars.visible) playhead.visible = ceiling.visible = false;
    }
    if (bars && bars.visible) {
      const s = T('sound'), m = T('master'), out = P - soundEnd;
      const head = seg(s, 0.36, 0.96), squeeze = ease(seg(m, 0.32, 0.78)), warn = seg(m, 0.08, 0.3) * (1 - squeeze);
      const width = COLS * PITCH;
      for (let c = 0; c < COLS; c++) {
        const cf = c / (COLS - 1), up = backOut(seg(s, 0.04 + 0.44 * cf, 0.04 + 0.44 * cf + 0.2)), down = easeIn(seg(out, (1 - cf) * 0.22, (1 - cf) * 0.22 + 0.3));
        const body = Math.pow(Math.sin(Math.PI * cf), 0.6);
        for (let r = 0; r < ROWS; r++) {
          const rf = 1 - Math.abs(r - (ROWS - 1) / 2) / ((ROWS - 1) / 2) * 0.62;
          const wave = Math.abs(Math.sin(cf * 9 + time * 1.9 + r * 0.55) * 0.62 + Math.sin(cf * 23 - time * 2.7 + r) * 0.38);
          let h = 0.14 + 3.1 * body * rf * wave;
          const over = h > CEIL ? 1 : 0;
          h = lerp(h, Math.min(h, CEIL) * 0.7 + CEIL * 0.3, squeeze);
          const played = seg(head - cf, -0.02, 0.02), near = Math.exp(-Math.pow((head - cf) * 14, 2)) * (head > 0 && head < 1 ? 1 : 0);
          h = h * (0.55 + 0.45 * played + near * 0.35) * up * (1 - down);
          const shown = h > 0.01 ? 1 : 0;
          put(bars, c * ROWS + r, (cf - 0.5) * width, 0, (r - (ROWS - 1) / 2) * 0.36, 0, 0, 0, shown, Math.max(h, 0.01) * shown, shown);
          tint.setRGB(lerp(0.03, 0.07, played) + near * 0.8, lerp(0.09, 0.32, played) + near * 0.8, lerp(0.26, 1, played) + near * 0.8);
          if (over) tint.lerp(rimA.set(COLOR.visual), warn);
          bars.setColorAt(c * ROWS + r, tint);
        }
      }
      bars.instanceMatrix.needsUpdate = bars.instanceColor.needsUpdate = true;
      playhead.position.set((head - 0.5) * width, 1.8, 0);
      playhead.material.opacity = 0.55 * seg(s, 0.3, 0.38) * (1 - seg(s, 0.96, 1.05));
      playhead.visible = playhead.material.opacity > 0;
      ceiling.scale.x = easeOut(seg(m, 0.06, 0.32)) || 0.0001;
      ceiling.material.opacity = 0.9 * seg(m, 0.06, 0.16) * (1 - seg(out, 0, 0.3));
      ceiling.visible = ceiling.material.opacity > 0;
    }

    if (cubes) cubeGroup.visible = T('interact') > 0;
    if (cubes && cubeGroup.visible) {
      const g = T('interact'), e = T('evaporate'), now = performance.now() / 1000;
      // With no pointer on the page (or a touch screen), the cursor wanders by itself.
      if (now - pointer.last > 2.5) { pointer.tx = Math.sin(time * 0.7) * 0.5 + 0.25; pointer.ty = Math.sin(time * 0.9) * 0.35; }
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 5); pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 5);
      const awake = seg(g, 0.55, 0.8) * (1 - seg(e, 0, 0.3));
      cubeGroup.rotation.y = (pointer.x * 0.45 + Math.sin(time * 0.5) * 0.08) * awake;
      cubeGroup.rotation.x = -pointer.y * 0.28 * awake;
      cubeGroup.position.y = 2.9 + Math.sin(time * 0.8) * 0.08;
      cubeGroup.updateMatrixWorld();
      ndc.set(pointer.x, pointer.y); caster.setFromCamera(ndc, camera);
      const aimed = awake > 0 && caster.ray.intersectPlane(plane, hit) ? cubeGroup.worldToLocal(hit) : null;
      cubeData.forEach((q, k) => {
        const start = 0.04 + 0.5 * q.order, d = easeOut(seg(g, start, start + 0.3)), gone = has('evaporate') ? ease(seg(e, q.vanish, q.vanish + 0.16)) : 0;
        const want = aimed ? Math.exp(-((aimed.x - q.x) ** 2 + (aimed.y - q.y) ** 2) / 0.35) * 0.75 * awake : 0;
        q.lift += (want - q.lift) * Math.min(1, dt * 9);
        const f = 1 - d;
        put(cubes, k, q.x + q.from.x * f, q.y + q.from.y * f, q.z + q.from.z * f + q.lift, q.rot.x * f, q.rot.y * f, q.rot.z * f, (d > 0 ? lerp(0.3, 1, d) : 0) * (1 - gone));
      });
      cubes.instanceMatrix.needsUpdate = true;
      if (vapour) {
        vapour.material.uniforms.uT.value = Math.max(0, e); vapour.material.uniforms.uTime.value = time;
        vapour.visible = e > 0;
      }
    }

    key.position.set(Math.cos(keyAngle) * 7, 9.5, Math.sin(keyAngle) * 7);
    scene.environmentIntensity = envPower;
    renderer.render(scene, camera);
  }

  /* ----- Captions and the slate line, which follow the same scroll position ----- */
  // Each value is written to the page only when it has changed, so a still reel costs the page nothing.
  const bar = section.querySelector('.stage-bar i');
  const wrote = beats.map(() => ({})); let shotWas = -1, barWas = '', timeWas = '';
  function caption(P) {
    const shot = Math.min(N - 1, Math.floor(P));
    beats.forEach((el, i) => {
      const t = P - i, was = wrote[i];
      const inn = i === 0 ? seg(t, -0.4, -0.05) : ease(seg(t, 0.04, 0.24)), out = i === N - 1 ? 0 : ease(seg(t, 0.84, 1.0));
      const o = (inn * (1 - out)).toFixed(3), v = o > 0.01 ? 'visible' : 'hidden', y = ((1 - inn) * 44 - out * 44).toFixed(1);
      if (was.v !== v) el.style.visibility = was.v = v;
      if (was.o !== o) el.style.opacity = was.o = o;
      if (was.y !== y && v === 'visible') { was.y = y; el.style.setProperty('--y', y + 'px'); }
    });
    if (shot !== shotWas) {
      shotWas = shot;
      section.style.setProperty('--accent', `var(--${HOUSE[names[shot]]})`);
      if (hudShot) hudShot.textContent = `Shot ${String(shot + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    }
    const p = (P / N).toFixed(4);
    if (bar && p !== barWas) bar.style.transform = `scaleX(${barWas = p})`;
    if (hudTime) {
      const frames = Math.round(P * 96), f = frames % 24, s = Math.floor(frames / 24);
      const text = `00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
      if (text !== timeWas) hudTime.textContent = timeWas = text;
    }
  }

  const target = () => {
    const r = track.getBoundingClientRect(), vh = window.innerHeight;
    const lead = vh * 0.45, travel = r.height - vh;
    return clamp((-r.top + lead) / (travel + lead - vh * 0.12), 0, 1) * N;
  };

  let P = target(), last = 0, running = false, looping = false, frozen = false, ready = false, lost = false, clock = 0;
  const frame = (ms) => {
    if (!running || !ready) { looping = false; return; }
    if (last) judge(ms - last);
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; clock += dt;
    P += (target() - P) * (1 - Math.exp(-dt * 7));
    caption(P);
    if (!lost) draw(P, clock, dt);
    requestAnimationFrame(frame);
  };
  const go = () => { if (running && ready && !looping) { looping = true; last = 0; P = target(); requestAnimationFrame(frame); } };
  new IntersectionObserver(([entry]) => { running = entry.isIntersecting && !frozen; go(); }, { rootMargin: '25% 0px' }).observe(track);
  caption(P);

  // Before the first frame, build every shader and draw each object once into a single pixel,
  // so no chapter stutters the first time its objects appear. One object at a time, with a
  // pause between; where the browser can build shaders in the background, it does.
  try {
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
    const things = scene.children.filter((o) => !o.isLight);
    for (const o of things) o.visible = false;
    camera.position.set(0, 6, 60); camera.lookAt(0, 0, 0);
    renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
    for (const o of things) { o.visible = true; renderer.render(scene, camera); o.visible = false; await breathe(); }
    renderer.setScissorTest(false);
    for (const o of things) o.visible = true;
  } catch (e) { renderer.setScissorTest(false); }
  ready = true; go();

  // Phones drop the graphics context of a page left in the background. Carry on when it returns.
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => {
    if (scene.environment) scene.environment.dispose();
    scene.environment = studioLight(renderer);
    if (tiles) tiles.userData.settled = false;
    lost = false; last = 0;
  });

  // For checking a single moment by hand or in a test: stage.show(2.5)
  section.stage = {
    show: (p, t = 3) => { running = false; frozen = true; caption(p); draw(p, t, 0.016); },
    chapters: names, renderer, scene, camera, car: () => car,
    quality: () => `level ${level}, ${renderer.getPixelRatio().toFixed(2)}x, shadows ${LEVELS[level].shadow || 'off'}`,
  };
}
