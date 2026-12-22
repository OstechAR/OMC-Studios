/* OMC Studio: the reel.
   A pinned 3D stage that is driven by how far the visitor has scrolled.
   Each caption on the page (an element with data-beat="...") is one chapter:

     generate   loose points gather into the studio mark
     build      a floor is laid, then coins are planned as wireframes and stacked
     look       the clay coins become finished gold as the light moves
     sound      bars rise and a playhead passes over them
     master     a ceiling comes down and the bars are levelled to it
     interact   blocks fly in to make a cursor that follows the pointer
     evaporate  the blocks turn to dust and the floor falls away

   A page can use any run of these, in this order. Nothing here is video:
   every frame is drawn live. three.min.js is the only library, and it is
   served from this site. */
import * as THREE from './vendor/three.min.js';

const COLOR = { visual: 0xF2B544, sound: 0x4C9DFF, interactive: 0x5FD68B, gold: 0xD4AF37, white: 0xF5F7FA };
const HOUSE = { generate: 'visual', build: 'visual', look: 'visual', sound: 'sound', master: 'sound', interact: 'interactive', evaporate: 'interactive' };
// Where the camera sits, and what it looks at, in each chapter.
const POSE = {
  generate:  { pos: [0, 2.3, 11.5],   look: [0, 2.3, 0] },
  build:     { pos: [6.6, 5.6, 10.6], look: [0, 1.0, 0] },
  look:      { pos: [-5.6, 2.3, 9.4], look: [2.0, 1.3, 0] },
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
  panel(0xffffff, 16, [0, 14, 2], [16, 0.2, 9]);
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
  varying float vA;
  void main() {
    vec3 p; float a;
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
    } else {
      // evaporate: lift off the block, drift, thin out
      float k = clamp((uT - aDelay) / 0.5, 0.0, 1.0);
      float w = uTime * 0.9 + aSeed * 50.0;
      p = position + vec3(sin(w) * 0.7 * k, k * k * 4.2 + k * 1.3, cos(w * 0.8) * 0.7 * k);
      a = smoothstep(0.0, 0.08, k) * (1.0 - smoothstep(0.45, 1.0, k));
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.55 + aSeed * 0.9) * uScale / -mv.z;
    vA = a * uAlpha;
  }`;
const DUST_FRAG = `
  uniform vec3 uColor; varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d) * vA;
    gl_FragColor = vec4(uColor * a, a);
    #include <colorspace_fragment>
  }`;

export function mount(section) {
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
  const floorFrom = Math.min(...['build', 'look', 'sound', 'master', 'interact'].filter(has).map((n) => at[n]), Infinity);
  let tiles; const TILE = 13;
  if (floorFrom < Infinity) {
    tiles = instanced(new THREE.BoxGeometry(0.95, 0.1, 0.95), new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.62, metalness: 0.2, envMapIntensity: 0.22 }), TILE * TILE);
    tiles.castShadow = false;
  }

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

  /* ----- Size and framing ----- */
  let W = 0, H = 0, reach = 1;
  const resize = () => {
    W = pin.clientWidth; H = pin.clientHeight;
    if (!W || !H) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // On a wide screen the stage sits to the right of the caption; on a phone it sits above it.
    // Wide screens, and phones held sideways, put the stage beside the caption.
    if (W >= 900 || (W >= 560 && H <= 520 && W > H * 1.3)) { camera.setViewOffset(W, H, -W * 0.2, -H * 0.02, W, H); reach = clamp(2.05 / camera.aspect, 1, 3.4); }
    else { camera.setViewOffset(W, H, 0, H * 0.15, W, H); reach = clamp(1.32 / camera.aspect, 1, 3.4); }
    camera.updateProjectionMatrix();
    const scale = renderer.getPixelRatio() * H / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (const d of [gather, vapour]) if (d) d.material.uniforms.uScale.value = scale;
  };
  new ResizeObserver(resize).observe(pin);
  resize();

  const from = new THREE.Vector3(), to = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), aimTo = new THREE.Vector3();
  const rimA = new THREE.Color(), rimB = new THREE.Color();

  /* ----- One frame, for scroll position P (0 to N, one unit per chapter) ----- */
  function draw(P, time, dt) {
    const T = (n) => (has(n) ? P - at[n] : -1);

    // Camera: hold each chapter's pose through its middle, travel across the joins.
    const u = clamp(P - 0.5, 0, N - 1), i = Math.min(Math.floor(u), N - 2 < 0 ? 0 : N - 2), w = N > 1 ? ease(seg(u - i, 0.22, 0.78)) : 0;
    const a = POSE[names[i]], b = POSE[names[Math.min(i + 1, N - 1)]];
    from.fromArray(a.pos); to.fromArray(b.pos); eye.lerpVectors(from, to, w);
    aim.fromArray(a.look); aimTo.fromArray(b.look); aim.lerp(aimTo, w);
    eye.sub(aim).multiplyScalar(reach).add(aim);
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
      for (let n = 0; n < TILE * TILE; n++) {
        const x = (n % TILE) - half, z = Math.floor(n / TILE) - half, d = Math.hypot(x, z) / far;
        const k = easeOut(seg(lay, d * 0.7, d * 0.7 + 0.3)), f = easeIn(seg(fall, (1 - d) * 0.6, (1 - d) * 0.6 + 0.4));
        put(tiles, n, x, -0.05 - (1 - k) * 2.5 - f * 12, z, (1 - k) * 1.57 + f * 2, 0, f * 1.2, k * (1 - f * 0.4));
      }
      tiles.instanceMatrix.needsUpdate = true;
      tiles.visible = lay > 0 && fall < 1;
    }

    if (coins) {
      const bld = T('build'), out = P - coinsEnd, n = coinData.length;
      const look = has('look') ? ease(seg(T('look'), 0.08, 0.72)) : ease(seg(bld, 0.8, 1));
      const live = seg(bld, 0, 0.2) * (1 - seg(out, 0, 0.4));
      coinMat.color.lerpColors(CLAY, GOLD, look);
      coinMat.metalness = look; coinMat.roughness = lerp(0.85, 0.24, look);
      keyAngle = lerp(keyAngle, lerp(0.5, 2.5, look), live);
      envPower = lerp(envPower, lerp(0.6, 1.2, look), live);
      coinData.forEach((c, k) => {
        const start = 0.2 + 0.62 * (k / n), d = seg(bld, start, start + 0.11);
        const slide = -easeIn(seg(out, (3 - c.s) * 0.05, (3 - c.s) * 0.05 + 0.36)) * 18;
        put(coins, k, c.x - slide, c.y + (1 - bounce(d)) * 5.5, c.z, (1 - d) * c.tumble * 1.6, c.spin + (1 - d) * 3, (1 - d) * c.tumble, d > 0 ? 1 : 0);
        const plan = seg(bld, start - 0.13, start - 0.08) * (d < 1 ? 1 : 0);
        put(ghosts, k, c.x, c.y, c.z, 0, c.spin, 0, plan);
      });
      coins.instanceMatrix.needsUpdate = ghosts.instanceMatrix.needsUpdate = true;
      coins.visible = ghosts.visible = bld > 0 && out < 0.6;
    }

    if (bars) {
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
      bars.visible = s > 0 && out < 0.55;
      playhead.position.set((head - 0.5) * width, 1.8, 0);
      playhead.material.opacity = 0.55 * seg(s, 0.3, 0.38) * (1 - seg(s, 0.96, 1.05));
      playhead.visible = playhead.material.opacity > 0;
      ceiling.scale.x = easeOut(seg(m, 0.06, 0.32)) || 0.0001;
      ceiling.material.opacity = 0.9 * seg(m, 0.06, 0.16) * (1 - seg(out, 0, 0.3));
      ceiling.visible = ceiling.material.opacity > 0;
    }

    if (cubes) {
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
      cubeGroup.visible = g > 0;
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
  function caption(P) {
    const shot = Math.min(N - 1, Math.floor(P));
    beats.forEach((el, i) => {
      const t = P - i;
      const inn = i === 0 ? seg(t, -0.4, -0.05) : ease(seg(t, 0.04, 0.24)), out = i === N - 1 ? 0 : ease(seg(t, 0.84, 1.0));
      const o = inn * (1 - out);
      el.style.opacity = o.toFixed(3);
      el.style.setProperty('--y', `${((1 - inn) * 44 - out * 44).toFixed(1)}px`);
      el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    });
    section.style.setProperty('--accent', `var(--${HOUSE[names[shot]]})`);
    section.style.setProperty('--p', (P / N).toFixed(4));
    if (hudShot) hudShot.textContent = `Shot ${String(shot + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`;
    if (hudTime) {
      const frames = Math.round((P / N) * N * 96), f = frames % 24, s = Math.floor(frames / 24);
      hudTime.textContent = `00:00:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
    }
  }

  const target = () => {
    const r = track.getBoundingClientRect(), vh = window.innerHeight;
    const lead = vh * 0.45, travel = r.height - vh;
    return clamp((-r.top + lead) / (travel + lead - vh * 0.12), 0, 1) * N;
  };

  let P = target(), last = 0, running = false, frozen = false, clock = 0;
  const frame = (ms) => {
    if (!running) return;
    const dt = Math.min(0.05, last ? (ms - last) / 1000 : 0.016); last = ms; clock += dt;
    P += (target() - P) * (1 - Math.exp(-dt * 7));
    caption(P); draw(P, clock, dt);
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(([entry]) => {
    const on = entry.isIntersecting && !frozen;
    if (on && !running) { running = true; last = 0; P = target(); requestAnimationFrame(frame); }
    running = on;
  }, { rootMargin: '25% 0px' }).observe(track);
  caption(P);

  // For checking a single moment by hand or in a test: stage.show(2.5)
  section.stage = { show: (p, t = 3) => { running = false; frozen = true; caption(p); draw(p, t, 0.016); }, chapters: names };
}
