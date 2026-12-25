/* OMC Studio: the city.
   A second scroll-driven stage. As the visitor scrolls, a city is built on an
   empty floor, and the camera comes down from above the site to head height
   in the finished street. Each caption on the page (data-beat="...") is one
   stage of the build:

     plan    blue survey lines are drawn out across the empty floor
     crew    site trucks roll in, crews gather and gold cranes go up
     raise   frames rise floor by floor and the white walls follow them up
     light   the cranes leave; rooms, shop fronts and street lamps come on
     live    traffic and people arrive, and the camera looks up from the street

   How it is made
   - Every tower is the same box, drawn a few hundred times in one go. Windows,
     lit rooms, shop fronts and bare floors under construction are worked out
     per pixel in the shaders below, so there are no pictures to download.
   - The city is a loop. Whatever passes behind the camera is put back at the
     far end of the avenue, where it rises out of the haze.
   - The finished street is polished: the towers are drawn a second time upside
     down under it, and the street is laid over them.
   - Everything depends only on how far the visitor has scrolled (and the clock,
     for things that keep moving), so scrolling back un-builds the city.

   To change the story: STORY, just below, says what each stretch of the scroll
   switches on. Sizes and speeds are the constants above it; colours are at the
   top of each shader. three.min.js is the only library. */
import * as THREE from './vendor/three.min.js';

const PITCH = 54;                 // one block and one cross street, along the avenue
const ROWS = 14;                  // blocks before the city repeats
const LEN = PITCH * ROWS;
const BEHIND = 26;                // how far behind the camera a thing goes before it is moved to the far end
const EYE = 1.7;                  // head height, where the camera ends up
const ABOVE = 27;                 // where it starts, over the empty site
const GLIDE = 3.6;                // metres a second the camera drifts forward in the finished street
const ROAD = 9;                   // half the width of the roadway
const LINE = 16;                  // from the middle of the avenue to the front of the towers
const LAMP = 10;                  // from the middle of the avenue to the street lamps
const STAND = -0.95;               // where the camera stands, just left of the centre line
const LANES = [3.0, 6.5];
const SPEEDS = { site: [8.5, 7], city: [13, 10] };   // metres a second, by lane; each must divide LEN * 2 * a whole number (see LOOP)
const LOOP = LEN * 2;             // seconds after which every lane has gone a whole number of times round         // the middle of each lane, from the centre line

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const seg = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const ease = (x) => x * x * (3 - 2 * x);
// A small, repeatable random number source, so the city is the same on every visit.
const dice = (seed) => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// What each stretch of the scroll switches on. P runs from 0 to the number of captions (5).
const STORY = (P) => ({
  uPlan: seg(P, -0.3, 0.85),                                   // survey lines drawn out
  uSite: seg(P, 0.8, 1.5) * (1 - seg(P, 3.0, 3.5)),            // site trucks on the road
  uCrew: seg(P, 0.85, 1.6) * (1 - seg(P, 3.05, 3.6)),          // crews on the ground
  uCrane: seg(P, 1.0, 1.6) * (1 - seg(P, 3.1, 3.7)),           // cranes up
  uBuild: seg(P, 1.55, 3.25),                                  // towers rising, nearest first
  uPaved: seg(P, 2.3, 3.1),                                    // roadway and paving laid
  uDusk: seg(P, 2.85, 3.5),                                    // studio light gives way to evening
  uLamps: seg(P, 3.0, 3.3),                                    // street lamps
  uLit: seg(P, 3.1, 3.95),                                     // rooms and shop fronts
  uTraffic: seg(P, 3.65, 4.3),                                 // cars and buses
  uPeople: seg(P, 3.7, 4.35),                                  // people on the paving
});

/* ---------- Shaders ---------- */
const SHARED = `
  #define LEN ${LEN.toFixed(1)}
  #define BEHIND ${BEHIND.toFixed(1)}
  #define PITCH ${PITCH.toFixed(1)}
  #define ROAD ${ROAD.toFixed(1)}
  #define LINE ${LINE.toFixed(1)}
  #define LAMP ${LAMP.toFixed(1)}
  uniform float uTravel, uTime, uBuild, uDusk, uPaved, uLamps, uLit;
  const vec3 KEY = vec3(-0.42, 0.74, 0.52);
  const vec3 GOLD = vec3(0.95, 0.71, 0.27);
  const vec3 BLUE = vec3(0.30, 0.62, 1.00);
  const vec3 GREEN = vec3(0.37, 0.84, 0.55);
  float seg(float x, float a, float b) { return clamp((x - a) / (b - a), 0.0, 1.0); }
  float ease(float x) { return x * x * (3.0 - 2.0 * x); }
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  // Where something that belongs at z in the city is right now, and how far it has risen at the far end.
  float along(float z) { return mod(z + uTravel + BEHIND, LEN) - LEN + BEHIND; }
  float risen(float z) { return smoothstep(-LEN + BEHIND + 4.0, -LEN + BEHIND + 130.0, z); }
  // How much of a tower stands, and how much of it has its walls, given its place in the order of work.
  float framed(float order) { return ease(seg(uBuild, order * 0.5, order * 0.5 + 0.30)); }
  float walled(float order) { return ease(seg(uBuild, order * 0.5 + 0.2, order * 0.5 + 0.5)); }
  // The air: black, as in a studio, until evening; then a low warm glow where the avenue meets the horizon.
  vec3 sky(vec3 d) {
    float up = abs(d.y), on = 0.06 + 0.94 * uDusk;
    vec3 c = vec3(0.004, 0.005, 0.008);
    c += vec3(0.030, 0.042, 0.070) * exp(-up * 3.2) * on;
    c += vec3(0.200, 0.135, 0.065) * exp(-up * 9.0) * (0.3 + 0.7 * pow(max(-d.z, 0.0), 6.0)) * on;
    c += vec3(0.300, 0.190, 0.080) * exp(-up * 20.0) * pow(max(-d.z, 0.0), 48.0) * on;
    return c;
  }
  float clear(float dist) { return exp(-pow(dist * 0.00185, 1.5)); }
  float roadway(vec2 g) {
    float ax = abs(g.x), zr = mod(g.y, PITCH), xr = mod(ax - LINE, 48.0);
    return max(step(ax, ROAD), max(step(3.0, zr) * step(zr, 11.0), step(LINE, ax) * step(38.0, xr) * step(xr, 46.0)));
  }
  // How much of a mirror the ground is at a point: roadway most, paving least, bare floor hardly at all.
  float gloss(vec2 g) { return mix(0.02, 0.045 + 0.17 * smoothstep(0.42, 0.8, noise(g * 0.07)), roadway(g)) * uPaved; }
  // The light a thing standing in the street gets: the hard studio light, then evening and the lamps.
  vec3 streetLight(vec3 n, vec3 w) {
    float lamp = abs(mod(w.z - uTravel - 20.5 + 13.5, 27.0) - 13.5);
    vec3 l = mix(vec3(0.20, 0.22, 0.27), vec3(0.09, 0.105, 0.15), uDusk) + vec3(1.0, 0.97, 0.93) * mix(0.95, 0.42, uDusk) * max(dot(n, KEY), 0.0);
    return l + vec3(1.0, 0.72, 0.40) * (0.08 + 0.9 * exp(-lamp * lamp / 60.0)) * (0.55 + 0.45 * n.y) * uLamps * step(abs(w.x), LINE + 2.0);
  }
  vec3 screen(vec3 c) { c = max(c, 0.0); c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(c, vec3(0.4545)); }
`;

const TOWER_VERT = `
  attribute vec3 aBase;
  attribute vec3 aSize;
  attribute vec4 aLook;                 // seed, kind of windows, share of rooms lit, unused
  attribute vec2 aGrow;                 // place in the order of work, full height of the whole tower
  uniform float uMirror;
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vW;
  flat varying vec3 vSize;
  flat varying vec4 vLook;
  flat varying vec3 vWork;              // height of this piece's foot, height the walls have reached, full height
  ${SHARED}
  void main() {
    float z = aBase.z, up = 1.0;
    #ifdef MOVING
      z = along(aBase.z); up = risen(z);
    #endif
    float got = aGrow.y * framed(aGrow.x) * up;                 // how high the frame of this tower stands
    float h = clamp(got - aBase.y, 0.0, aSize.y), there = step(0.01, h);
    vP = vec3(position.x * aSize.x, (position.y + 0.5) * h, position.z * aSize.z);
    vec3 w = vec3(aBase.x + vP.x * there, (aBase.y + vP.y) * uMirror, z + vP.z * there);
    vN = normal; vW = w; vSize = aSize; vLook = aLook;
    vWork = vec3(aBase.y, aGrow.y * walled(aGrow.x) * up, aGrow.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;

const TOWER_FRAG = `
  varying vec3 vP;
  varying vec3 vN;
  varying vec3 vW;
  flat varying vec3 vSize;
  flat varying vec4 vLook;
  flat varying vec3 vWork;
  ${SHARED}

  // One grid of windows. c counts panes across and floors up, w is the size of this pixel in the same
  // units; the answer is the light coming out of a room (rgb) and how much of this pixel is glass (a).
  vec4 panes(vec2 c, vec2 w, vec2 frame, float seed, float share, float near, float power) {
    vec2 id = floor(c), f = fract(c);
    vec2 edge = smoothstep(frame - w, frame + w, f) * smoothstep(frame - w, frame + w, 1.0 - f);
    float r = hash(id + seed * 17.0), r2 = hash(id * 3.0 + seed * 5.0 + 11.0);
    float late = step(0.84, hash(vec2(id.y, seed * 31.0)));                       // a whole floor working late
    float on = step(1.0 - mix(share, 0.92, late * 0.75), r);
    on *= step(0.04, fract(r * 91.0 + uTime * 0.011 * (0.4 + r2)));               // now and then a light goes out
    on *= step(fract(r * 7.77) * 0.72 + 0.26 * fract(seed * 0.618), power);        // they come on a few at a time
    vec3 tint = r2 < 0.76 ? mix(vec3(1.0, 0.55, 0.13), vec3(1.0, 0.77, 0.40), fract(r2 * 7.3)) : r2 < 0.85 ? vec3(1.0, 0.92, 0.80) : r2 < 0.95 ? BLUE : GREEN;
    // Close to, a lit room has a bright ceiling, furniture below the sill, a post in the glass and sometimes a blind.
    vec2 q = clamp((f - frame) / (1.0 - 2.0 * frame), 0.0, 1.0);
    float blind = step(1.0 - q.y, 0.2 + 0.5 * fract(r * 5.1)) * step(0.6, fract(r * 3.3));
    float post = 1.0 - 0.55 * smoothstep(0.035, 0.015, abs(q.x - 0.5)) * step(frame.x, 0.2);
    float room = mix(0.62, 1.3, smoothstep(0.3, 1.0, q.y)) * mix(0.5, 1.0, smoothstep(0.1, 0.2, q.y)) * post * (1.0 - 0.55 * blind);
    float recess = 1.0 - 0.6 * smoothstep(0.88, 1.0, q.y) - 0.3 * smoothstep(0.1, 0.0, q.x);   // the wall's own shadow on the glass
    vec3 lit = tint * (0.5 + 1.45 * fract(r * 13.7)) * mix(1.0, room * recess, near) * on;
    return vec4(lit + vec3(0.02, 0.03, 0.05) * near * q.y * (1.0 - on), edge.x * edge.y);
  }

  void main() {
    vec3 n = normalize(vN);
    vec3 ray = vW - cameraPosition;
    float dist = length(ray), high = abs(vW.y), style = vLook.y, seed = floor(vLook.x + 0.5);
    bool wall = abs(n.y) < 0.5;
    float bare = style < 8.5 ? step(vWork.y + 0.001, vWork.x + vP.y) : 0.0;        // above where the walls have reached

    // The model: matt white under one hard light. By evening the foot of each street is in shade.
    vec3 clay = style > 8.5 ? vec3(0.10, 0.105, 0.115) : mix(vec3(0.74, 0.75, 0.78), vec3(0.10, 0.105, 0.12), bare);
    float sees = wall ? mix(1.0, smoothstep(6.0, 150.0, high), uDusk) : 1.0;       // how much of the sky a point can see
    vec3 light = mix(vec3(0.17, 0.19, 0.24), vec3(0.045, 0.055, 0.085) + vec3(0.085, 0.10, 0.14) * sees, uDusk);
    light += vec3(1.0, 0.97, 0.93) * 1.05 * max(dot(n, KEY), 0.0) * mix(0.22, 1.0, sees);
    if (wall) {
      float lamp = abs(mod(vW.z - uTravel - 20.5 + 13.5, 27.0) - 13.5);
      light += vec3(1.0, 0.72, 0.40) * exp(-high / 9.0) * (0.03 + 0.4 * step(abs(vW.x), LINE + 3.0) * exp(-lamp * lamp / 60.0)) * uLamps;
    }
    vec3 col = clay * light;

    if (wall && style < 8.5) {
      bool onX = abs(n.x) > 0.5;
      float wide = onX ? vSize.z : vSize.x, u = (onX ? vP.z : vP.x) + wide * 0.5, v = vP.y;
      vec2 bay = style < 0.5 ? vec2(3.0, 3.7) : style < 1.5 ? vec2(2.2, 3.7) : style < 2.5 ? vec2(5.2, 3.7) : style < 3.5 ? vec2(3.6, 7.4) : vec2(2.6, 3.9);
      vec2 frame = style < 0.5 ? vec2(0.17, 0.21) : style < 1.5 ? vec2(0.27, 0.035) : style < 2.5 ? vec2(0.02, 0.30) : style < 3.5 ? vec2(0.37, 0.30) : vec2(0.24, 0.05);
      // Bare floors: slabs and columns, open between, with a few work lights.
      float pier = min(1.1, wide * 0.12), count = max(1.0, floor((wide - 2.0 * pier) / bay.x)), each = (wide - 2.0 * pier) / count;
      float lobby = vWork.x < 0.1 && vSize.y > 14.0 ? 5.6 : 0.7;
      float inside = step(pier, u) * step(u, wide - pier) * step(lobby, v) * step(v, vSize.y - 1.6) * (1.0 - bare);
      vec2 c = vec2((u - pier) / each, (v - lobby) / bay.y);
      float share = vLook.z, power = uLit;

      // Far away, or along a wall seen side-on, a pane is narrower than a pixel and would shimmer.
      // So panes are gathered into larger ones, across and up separately, and at the very end into an even glow.
      vec2 w = fwidth(c), lod = max(vec2(0.0), log2(w / 0.42)), lo = min(floor(lod), 3.0), mixing = smoothstep(0.5, 1.0, lod - lo), sc = exp2(lo);
      float lv = lo.x * 3.0 + lo.y * 7.0, near = (1.0 - smoothstep(0.0, 0.6, max(lod.x, lod.y)));
      vec4 glass = panes(c / sc, w / sc, frame, seed + lv, share, near, power);
      #ifndef MIRROR
        vec4 a = glass;
        if (mixing.x > 0.0) glass += (panes(c / (sc * vec2(2.0, 1.0)), w / (sc * vec2(2.0, 1.0)), frame, seed + lv + 3.0, share, 0.0, power) - a) * mixing.x;
        if (mixing.y > 0.0) glass += (panes(c / (sc * vec2(1.0, 2.0)), w / (sc * vec2(1.0, 2.0)), frame, seed + lv + 7.0, share, 0.0, power) - a) * mixing.y;
      #endif
      glass = mix(glass, vec4(vec3(1.0, 0.72, 0.38) * 2.0 * share * power, (1.0 - 2.0 * frame.x) * (1.0 - 2.0 * frame.y)), smoothstep(3.2, 4.2, max(lod.x, lod.y)));
      glass.a *= inside;

      // Shop fronts at the foot of the towers that stand on the street.
      if (lobby > 1.0 && bare < 0.5) {
        vec2 s = vec2((u - pier) / (each * max(1.0, floor(6.0 / each))), v / lobby);
        vec2 sf = fract(s), sw = fwidth(s), se = vec2(0.035, 0.11);
        vec2 e = smoothstep(se - sw, se + sw, sf) * smoothstep(se - sw, se + sw, 1.0 - sf);
        float r = hash(floor(s) + seed * 3.0);
        float front = step(pier, u) * step(u, wide - pier) * step(v, lobby);
        vec3 shop = mix(vec3(1.0, 0.66, 0.28), vec3(1.0, 0.86, 0.66), fract(r * 9.0)) * (0.7 + 1.0 * fract(r * 5.0)) * mix(0.6, 1.2, smoothstep(0.2, 1.0, sf.y)) * (1.0 - 0.5 * smoothstep(0.9, 1.0, sf.y));
        glass = mix(glass, vec4(shop * step(0.22, r) * step(fract(r * 3.7) * 0.8 + 0.01, uLit), 1.0), e.x * e.y * front);
      }

      col *= 0.8 + 0.2 * smoothstep(0.0, 1.6, min(u, wide - u));
      if (bare > 0.5) {
        // Not yet walled: the frame alone, floors and columns picked out in gold.
        vec2 cb = vec2(u / 4.6, (vWork.x + v) / 3.7), wb = fwidth(cb), fb = abs(fract(cb + 0.5) - 0.5);
        vec2 beam = (1.0 - smoothstep(vec2(0.022, 0.03), vec2(0.022, 0.03) + wb, fb)) * min(vec2(1.0), vec2(0.07, 0.09) / max(wb, vec2(0.0001)));
        col = mix(vec3(0.030, 0.034, 0.042), GOLD * 1.25, max(beam.x, beam.y));
      }
      vec3 pane = vec3(0.012, 0.017, 0.026) + vec3(0.018, 0.028, 0.05) * smoothstep(0.0, 200.0, high);
      col = mix(col, pane, glass.a) + glass.rgb * glass.a;

      // A gold line where the walls have got to, while a tower is going up.
      float going = step(0.5, vWork.y) * step(vWork.y, vWork.z - 0.5);
      col += GOLD * 3.0 * going * smoothstep(1.0, 0.3, abs(vWork.x + v - vWork.y)) * min(1.0, 1.2 / max(fwidth(v), 0.001));
      // A line of light under the parapet of some towers, and a seam down the tallest.
      float trim = step(0.72, fract(seed * 0.377)) * step(40.0, vSize.y) * uLit * (1.0 - bare);
      float band = smoothstep(1.5, 1.2, vSize.y - v) * smoothstep(0.5, 0.8, vSize.y - v) * min(1.0, 0.7 / max(fwidth(v), 0.001));
      col += (fract(seed * 0.131) < 0.7 ? GOLD : BLUE) * 2.2 * band * trim;
      if (style > 3.5) col += GOLD * 5.0 * smoothstep(3.4, 1.4, abs(u - wide * 0.5)) * min(1.0, 2.8 / max(fwidth(u), 0.001)) * uLit * (1.0 - bare);
    }

    float seen = clear(dist);
    #ifdef MIRROR
      // The copy under the street: only as bright as the street is polished where it shows through.
      float k = cameraPosition.y / (cameraPosition.y - vW.y);
      vec2 g = cameraPosition.xz + (vW.xz - cameraPosition.xz) * k;
      float graze = 1.0 - clamp(-ray.y / dist, 0.0, 1.0);
      col *= seen * 0.3 * gloss(vec2(g.x, g.y - uTravel)) * (0.35 + 0.65 * pow(graze, 6.0)) * exp(-high / 170.0);
      gl_FragColor = vec4(screen(col), 1.0);
    #else
      gl_FragColor = vec4(screen(mix(sky(ray / dist), col, seen)), 1.0);
    #endif
  }
`;

const GROUND_VERT = `
  varying vec3 vW;
  void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }
`;

const GROUND_FRAG = `
  uniform float uPlan;
  varying vec3 vW;
  ${SHARED}
  // A painted or cut line of half-width h about 0, drawn evenly however far away it is.
  float stripe(float x, float h) { float w = fwidth(x); return smoothstep(h + w, h - w, abs(x)) * min(1.0, h * 2.0 / max(w, 0.0001)); }
  void main() {
    vec2 g = vec2(vW.x, vW.z - uTravel);
    vec3 ray = vW - cameraPosition;
    float dist = length(ray), ax = abs(g.x), zr = mod(g.y, PITCH), xr = mod(ax - LINE, 48.0);
    float road = roadway(g), fine = 1.0 - smoothstep(0.08, 0.5, fwidth(g.y));
    float laid = ease(seg(uPaved * 900.0 - dist, 0.0, 90.0));                      // the paving is laid outward from the camera

    // The empty studio floor: dark tiles.
    float tile = max(stripe(mod(g.x, 4.0) - 2.0, 0.04), stripe(mod(g.y, 4.0) - 2.0, 0.04));
    vec3 bareFloor = vec3(0.070, 0.073, 0.080) * (1.0 - 0.5 * tile);

    // The street: roadway and paving, kerbs, lane dashes, crossings.
    float grain = mix(0.5, noise(g * 3.1) * 0.5 + noise(g * 0.6) * 0.5, fine);
    vec3 asphalt = vec3(0.045, 0.048, 0.054) * (0.7 + 0.6 * grain);
    float joint = max(stripe(mod(g.x, 2.0) - 1.0, 0.035), stripe(mod(g.y, 2.0) - 1.0, 0.035));
    vec3 street = mix(vec3(0.115, 0.120, 0.130) * (0.9 + 0.2 * grain) * (1.0 - 0.6 * joint), asphalt, road);
    float kerb = stripe(ax - ROAD, 0.13) * (step(11.0, zr) + step(zr, 3.0));
    street = mix(street, vec3(0.30, 0.31, 0.33), min(1.0, kerb) * 0.9);
    float dash = stripe(ax - ROAD * 0.5, 0.07) * step(mod(g.y, 9.0), 3.2) * step(14.0, zr);
    float zebra = step(ax, ROAD - 0.4) * step(mod(g.x + 0.35, 1.4), 0.7) * (step(0.4, zr) * step(zr, 2.6) + step(11.4, zr) * step(zr, 13.6)) * min(1.0, 0.7 / max(fwidth(g.x), 0.0001));
    street = mix(street, vec3(0.42, 0.43, 0.45), max(dash, zebra) * 0.85);
    vec3 col = mix(bareFloor, street, laid);

    // Light: the hard studio light, then evening, a pool under each lamp, and the shops spilling onto the paving.
    float lamp = abs(mod(g.y - 20.5 + 13.5, 27.0) - 13.5), across = ax - LAMP;
    vec3 light = mix(vec3(0.20, 0.22, 0.27) + vec3(1.0, 0.97, 0.93) * 0.62, vec3(0.06, 0.07, 0.10) + vec3(1.0, 0.97, 0.93) * 0.16, uDusk);
    light += vec3(1.0, 0.72, 0.42) * 1.7 * exp(-(across * across + lamp * lamp) / 40.0) * uLamps;
    light += vec3(1.0, 0.72, 0.42) * 0.8 * smoothstep(ROAD + 1.0, LINE, ax) * step(ax, LINE + 0.2) * step(14.0, zr) * uLit;
    col *= light;

    // The survey: plots, kerbs and the centre line, drawn outward in blue before anything is built.
    float reach = uPlan * 900.0, drawn = smoothstep(reach, reach - 40.0, dist), tip = exp(-abs(dist - reach) / 14.0) * step(0.001, uPlan) * step(uPlan, 0.999);
    float inBlock = step(LINE, ax) * step(xr, 36.0) * step(14.0, zr);
    float plot = max(max(stripe(xr, 0.09), stripe(xr - 36.0, 0.09)) * step(14.0, zr) * step(LINE - 0.2, ax), max(stripe(zr - 14.0, 0.09), stripe(min(zr, PITCH - zr), 0.09)) * step(LINE, ax) * step(xr, 36.0));
    float lots = max(stripe(xr - 18.0, 0.05) * step(mod(g.y, 2.4), 1.2), stripe(zr - 34.0, 0.05) * step(mod(g.x, 2.4), 1.2)) * inBlock;
    float edges = stripe(ax - ROAD, 0.06) * (step(11.0, zr) + step(zr, 3.0));
    float survey = max(plot, max(lots * 0.6, edges * 0.7)) * drawn * (1.0 - 0.9 * laid);
    col += BLUE * (0.75 * survey + 0.03 * inBlock * drawn * (1.0 - laid)) * (1.0 + 2.5 * tip);

    // The blue line down the middle of the avenue: first of the survey, and it stays. Light runs away along it in the evening.
    float pulse = pow(0.5 + 0.5 * sin(g.y * 0.105 + uTime * 1.5), 14.0) * uLit;
    vec3 blue = vec3(0.10, 0.40, 1.00);
    col += blue * stripe(ax - 0.30, 0.06) * drawn * (1.1 + 1.6 * pulse + 2.5 * tip);
    col += blue * exp(-ax * 1.5) * (0.025 + 0.07 * pulse) * road * drawn;

    col = mix(sky(ray / dist), col, clear(dist));
    col += (hash(gl_FragCoord.xy) - 0.5) / 200.0;
    gl_FragColor = vec4(screen(col), 1.0);
  }
`;

const SKY_VERT = `
  uniform mat4 uUnproject;
  varying vec3 vDir;
  void main() {
    vec4 far = uUnproject * vec4(position.xy, 1.0, 1.0);
    vDir = far.xyz / far.w - cameraPosition;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;
const SKY_FRAG = `
  varying vec3 vDir;
  ${SHARED}
  void main() {
    vec3 d = normalize(vDir);
    vec3 c = d.y < 0.0 ? vec3(0.0) : sky(d);
    c += (hash(gl_FragCoord.xy) - 0.5) / 200.0 * step(0.0, d.y);
    gl_FragColor = vec4(screen(c), 1.0);
  }
`;

// People: a rounded body and a ball for a head. Crews wear a gold hat.
const FIGURE_VERT = `
  attribute vec4 aSpot;                 // x, z, height, when they turn up (0..1)
  attribute float aCrew;
  uniform float uCrew, uPeople;
  varying vec3 vN;
  varying vec3 vW;
  varying float vHat;
  ${SHARED}
  void main() {
    float z = along(aSpot.y), here = aCrew > 0.5 ? uCrew : uPeople;
    float s = aSpot.z * risen(z) * ease(seg(here, aSpot.w * 0.82, aSpot.w * 0.82 + 0.18));
    vec3 w = vec3(aSpot.x + position.x * s, position.y * s, z + position.z * s);
    vN = normal; vW = w; vHat = aCrew * step(1.42, position.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;
const FIGURE_FRAG = `
  varying vec3 vN;
  varying vec3 vW;
  varying float vHat;
  ${SHARED}
  void main() {
    vec3 n = normalize(vN), ray = vW - cameraPosition;
    float dist = length(ray);
    vec3 col = mix(vec3(0.84, 0.85, 0.87), GOLD * 1.05, step(0.5, vHat)) * streetLight(n, vW) * (0.55 + 0.45 * smoothstep(0.0, 0.5, vW.y));
    gl_FragColor = vec4(screen(mix(sky(ray / dist), col, clear(dist))), 1.0);
  }
`;

// Cranes: a gold mast beside a tower, a little taller than its frame, with a jib that swings.
const CRANE_VERT = `
  attribute vec4 aCrane;                // x, z, place in the order of work, full height of its tower
  attribute vec2 aSwing;                // which way the jib points, and where it is in its swing
  attribute float aPart;                // 0 mast, 1 jib, 2 counterweight, 3 cab, 4 tip
  uniform float uCrane;
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vUv;                     // across, along (metres), part
  ${SHARED}
  void main() {
    float z = along(aCrane.y), up = risen(z);
    float H = (aCrane.w * framed(aCrane.z) + 17.0) * uCrane * up, thin = smoothstep(0.0, 7.0, H);
    vec3 size = aPart < 0.5 ? vec3(1.5, H, 1.5) : aPart < 1.5 ? vec3(40.0, 1.15, 1.15) : aPart < 2.5 ? vec3(4.6, 2.3, 2.1) : aPart < 3.5 ? vec3(1.9, 2.0, 1.9) : vec3(0.8, 5.5, 0.8);
    vec3 at = aPart < 0.5 ? vec3(0.0, H * 0.5, 0.0) : aPart < 1.5 ? vec3(15.5, H + 1.3, 0.0) : aPart < 2.5 ? vec3(-7.0, H + 0.9, 0.0) : aPart < 3.5 ? vec3(1.7, H - 0.5, 0.0) : vec3(0.0, H + 3.6, 0.0);
    vec3 p = position * size * vec3(thin, aPart < 0.5 ? 1.0 : thin, thin) + at * vec3(thin, 1.0, thin);
    vec3 n = normal;
    if (aPart > 0.5) {
      float a = aSwing.x + 0.7 * sin(uTime * 0.16 + aSwing.y * 6.283), c = cos(a), s = sin(a);
      p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c); n = vec3(n.x * c + n.z * s, n.y, -n.x * s + n.z * c);
    }
    vec3 w = vec3(aCrane.x + p.x, p.y, z + p.z);
    vN = n; vW = w;
    bool jib = aPart > 0.5 && aPart < 1.5;
    vUv = vec3(jib ? position.y + position.z : position.x + position.z, jib ? position.x * size.x : position.y * size.y, aPart);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;
const CRANE_FRAG = `
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vUv;
  ${SHARED}
  void main() {
    vec3 n = normalize(vN), ray = vW - cameraPosition;
    float dist = length(ray);
    // Mast and jib are lattice: bracing drawn on, lighter where the steel is.
    float t = vUv.y / 1.5, brace = min(abs(fract(t + vUv.x) - 0.5), abs(fract(t - vUv.x) - 0.5)) * 2.0;
    float steel = vUv.z < 1.5 ? mix(1.0, 0.42 + 0.58 * smoothstep(0.30, 0.12, brace), 1.0 - smoothstep(0.2, 0.9, fwidth(t))) : 1.0;
    vec3 col = (vUv.z > 1.5 && vUv.z < 2.5 ? vec3(0.34, 0.35, 0.37) : GOLD) * steel * streetLight(n, vW);
    gl_FragColor = vec4(screen(mix(sky(ray / dist), col, clear(dist))), 1.0);
  }
`;

// Vehicles: boxes for bodies, drums for wheels. Each keeps to its lane and loops the avenue.
const CAR_SHARED = `
  attribute vec4 aCar;                  // lane (x), where it starts (z), speed (+ toward the camera), when it turns up (0..1)
  attribute float aFleet;               // 0 site traffic, 1 city traffic
  uniform float uSite, uTraffic, uDrive;
  float carZ() { return along(aCar.y + aCar.z * uDrive); }
  float carHere(float z) { float on = aFleet < 0.5 ? uSite : uTraffic; return risen(z) * ease(seg(on, aCar.w * 0.86, aCar.w * 0.86 + 0.14)); }
`;
const CAR_VERT = `
  attribute vec3 aAt;                   // middle of this part: across, up, forward
  attribute vec3 aDim;                  // its size: across, up, along
  attribute float aTone;                // 0 white, 1 dark, 2 glass, 3 gold, 4 bus
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vL;
  flat varying vec3 vDim;
  flat varying float vTone;
  ${SHARED}
  ${CAR_SHARED}
  void main() {
    float z = carZ(), s = carHere(z), f = sign(aCar.z);
    #ifdef WHEEL
      vec3 p = vec3(position.y * aDim.x, position.x * aDim.y, position.z * aDim.y) + aAt;     // a drum lying across the vehicle
      vec3 n = vec3(normal.y, normal.x, normal.z);
    #else
      vec3 p = position * aDim + aAt, n = normal;
    #endif
    vec3 w = vec3(aCar.x + p.x * f * s, p.y * s, z + p.z * f * s);
    vN = vec3(n.x * f, n.y, n.z * f); vW = w; vL = position; vDim = aDim; vTone = aTone;
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;
const CAR_FRAG = `
  varying vec3 vN;
  varying vec3 vW;
  varying vec3 vL;
  flat varying vec3 vDim;
  flat varying float vTone;
  ${SHARED}
  void main() {
    vec3 n = normalize(vN), ray = vW - cameraPosition;
    float dist = length(ray);
    vec3 tone = vTone < 0.5 ? vec3(0.80, 0.81, 0.83) : vTone < 1.5 ? vec3(0.045, 0.047, 0.052) : vTone < 2.5 ? vec3(0.03, 0.04, 0.055) : vTone < 3.5 ? GOLD : vec3(0.80, 0.81, 0.83);
    vec3 col = tone * streetLight(n, vW);
    if (vTone > 1.5 && vTone < 2.5) col += vec3(0.05, 0.07, 0.11) * smoothstep(0.1, 0.5, vL.y) + vec3(1.0, 0.75, 0.45) * 0.10 * uLit;      // glass: a little sky, a little cabin light
    if (vTone > 3.5 && abs(n.y) < 0.5 && abs(n.x) > 0.5) {
      // A bus: one band of windows down each side, lit from inside in the evening.
      float u = (vL.z + 0.5) * vDim.z / 1.45, v = vL.y + 0.5;
      float glass = step(0.44, v) * step(v, 0.80) * smoothstep(0.06, 0.10, fract(u)) * smoothstep(0.06, 0.10, 1.0 - fract(u)) * step(0.03, vL.z + 0.5) * step(vL.z + 0.5, 0.97);
      col = mix(col, vec3(0.03, 0.04, 0.055) + vec3(1.0, 0.80, 0.52) * 1.5 * uLit, glass);
    }
    gl_FragColor = vec4(screen(mix(sky(ray / dist), col, clear(dist))), 1.0);
  }
`;
// Head lamps and tail lamps, and the pool of light a vehicle throws ahead of it.
const LAMPS_VERT = `
  attribute vec3 aAt;
  attribute float aRear;
  uniform float uScale;
  varying vec3 vTint;
  ${SHARED}
  ${CAR_SHARED}
  void main() {
    float z = carZ(), s = carHere(z), f = sign(aCar.z);
    vec4 mv = viewMatrix * vec4(aCar.x + aAt.x * f * s, aAt.y * s, z + aAt.z * f * s, 1.0);
    // A lamp is seen from in front of it, not from behind.
    float facing = smoothstep(-0.1, 0.5, (aRear > 0.5 ? -f : f) * normalize(cameraPosition - vec3(aCar.x, aAt.y, z)).z);
    vTint = (aRear > 0.5 ? vec3(1.0, 0.16, 0.08) * 1.3 : vec3(1.0, 0.95, 0.86) * 2.4) * s * facing * clear(-mv.z) * (0.55 + 0.45 * uDusk);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(2.0, (aRear > 0.5 ? 0.7 : 1.1) * uScale / -mv.z) * step(0.01, s);
  }
`;
const BEAM_VERT = `
  attribute float aLong;                // how far ahead of the middle of the vehicle its front is
  varying vec2 vUv;
  varying float vOn;
  ${SHARED}
  ${CAR_SHARED}
  void main() {
    float z = carZ(), s = carHere(z), f = sign(aCar.z);
    vec3 w = vec3(aCar.x + position.x * 4.6 * s, 0.03, z + f * (aLong + (position.y + 0.5) * 15.0) * s);
    vUv = vec2(position.x, position.y + 0.5); vOn = s * clear(length(w - cameraPosition)) * (0.3 + 0.7 * uDusk);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
  }
`;
const BEAM_FRAG = `
  varying vec2 vUv;
  varying float vOn;
  void main() {
    float across = vUv.x / (0.16 + 0.34 * vUv.y), a = exp(-across * across * 3.0) * smoothstep(0.0, 0.06, vUv.y) * pow(1.0 - vUv.y, 1.6);
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.82) * 0.12 * a * vOn, 1.0);
  }
`;

// Street lamps and the beacons on the roofs of the tallest towers.
const LIGHT_VERT = `
  attribute vec3 aGlow;                 // kind (0 street lamp, 1 roof beacon), seed, size in metres
  attribute float aOrder;               // for a beacon: its tower's place in the order of work
  uniform float uMirror;
  uniform float uScale;
  varying vec3 vTint;
  ${SHARED}
  void main() {
    float z = along(position.z), up = risen(z);
    vec3 w = vec3(position.x, position.y * up * uMirror, z);
    vec4 mv = viewMatrix * vec4(w, 1.0);
    float blink = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 1.3 + aGlow.y * 40.0), 4.0);
    vTint = aGlow.x > 0.5 ? GREEN * 1.6 * blink * step(0.999, walled(aOrder)) : vec3(1.0, 0.74, 0.40) * 1.25 * uLamps;
    vTint *= clear(-mv.z) * up * (uMirror < 0.0 ? 0.12 * uPaved : 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(2.0, aGlow.z * uScale / -mv.z);
  }
`;
const GLOW_FRAG = `
  varying vec3 vTint;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(vTint * (exp(-d * d * 22.0) * 1.6 + pow(max(0.0, 1.0 - d), 3.0) * 0.5), 1.0);
  }
`;

/* ---------- The plan of the city ---------- */
function plan() {
  const rnd = dice(20261);
  const pick = (a, b) => a + (b - a) * rnd();
  const towers = [], far = [], lights = [], figures = [], cranes = [];
  // One box: where, how big, how its windows look, and its place in the order of work.
  const put = (list, x, y, z, w, h, d, style, lit, order, total) => { list.push(x, y, z, w, h, d, 1 + Math.floor(rnd() * 480), style, lit, 0, order, total); };

  // One tower on its plot: often a wide base, setbacks higher up, sometimes a mast.
  const tower = (list, x, z, w, d, h, order) => {
    const style = rnd() < 0.13 ? 3 : Math.floor(rnd() * 3), lit = style === 3 ? pick(0.05, 0.16) : pick(0.1, 0.42);
    const parts = [];
    let top = h, tw = w, td = d;
    if (h > 60 && rnd() < 0.45) {
      const base = pick(11, 24);
      parts.push([x, 0, z, w, base, d, style, Math.min(0.6, lit + 0.12)]);
      tw = w * pick(0.6, 0.86); td = d * pick(0.6, 0.86);
      x += pick(-1, 1) * (w - tw) * 0.3; z += pick(-1, 1) * (d - td) * 0.3;
      parts.push([x, base, z, tw, h - base, td, style, lit]);
    } else parts.push([x, 0, z, w, h, d, style, lit]);
    if (h > 55 && rnd() < 0.7) {
      for (let t = 0; t < (rnd() < 0.4 ? 2 : 1); t++) {
        tw *= pick(0.58, 0.8); td *= pick(0.58, 0.8);
        const th = h * pick(0.16, 0.42);
        parts.push([x, top, z, tw, th, td, style, lit]);
        top += th;
      }
    }
    if (h > 110 && rnd() < 0.45) { const mast = pick(18, 52); parts.push([x, top, z, 0.9, mast, 0.9, 9, 0]); top += mast; }
    for (const p of parts) put(list, ...p, order, top);
    if (top > 150) lights.push(x, top + 1.2, z, 1, rnd(), 3.4, order);
    return top;
  };

  for (const col of [0, 1, 2]) {                                  // nearest the avenue first, so nearer towers hide farther ones cheaply
    for (let row = 0; row < ROWS; row++) {
      for (const side of [-1, 1]) {
        const x0 = LINE + col * 48, z0 = -row * PITCH;
        const order = clamp(row / ROWS * 0.72 + col * 0.09 + rnd() * 0.19, 0, 1);
        if (col === 2) {
          // The third row back closes the view down each cross street: one long slab to a block.
          tower(towers, side * (x0 + 26), z0 - PITCH / 2, 52, PITCH - 1, pick(140, 330), order);
          continue;
        }
        const across = col === 0 || rnd() < 0.6 ? 2 : 1, deep = rnd() < 0.5 ? 3 : 2;
        for (let i = 0; i < across; i++) for (let j = 0; j < deep; j++) {
          const w = 36 / across, d = 40 / deep, tall = rnd() < (col === 0 ? 0.07 : 0.14);
          let h = 16 + Math.pow(rnd(), 2.1) * (col === 0 && i === 0 ? 150 : 210) + col * 22;
          if (tall) h = pick(250, 430);
          const yard = rnd() < 0.12 ? pick(2, 5) : 0.35;             // a few stand back from the street behind a small square
          const mine = clamp(order + pick(-0.05, 0.05), 0, 1), x = side * (x0 + w * (i + 0.5)), z = z0 - d * (j + 0.5);
          const top = tower(towers, x, z, w - yard * 2, d - yard * 2, h, mine);
          // A crane for the taller ones that face the avenue, standing on the paving in front, and a crew at its foot.
          if (col === 0 && i === 0 && top > 62 && rnd() < 0.62) {
            const cx = side * (LINE - 1.4), cz = z + pick(-3, 3);
            cranes.push(cx, cz, mine, top, side > 0 ? 0 : Math.PI, rnd());
            for (let m = 0, n = 3 + Math.floor(rnd() * 4); m < n; m++) figures.push(cx - side * pick(0.8, 4.5), cz + pick(-6, 6), pick(0.9, 1.08), rnd() * 0.5 + mine * 0.5, 1);
          }
        }
      }
    }
  }
  for (let row = 0; row < ROWS; row++) for (const side of [-1, 1]) {
    // Street lamps: a post, and the light at its head. The posts go up as the street is laid.
    for (const z of [20.5, 47.5]) {
      const lz = -row * PITCH - PITCH + z;
      put(towers, side * LAMP, 0, lz, 0.14, 7.3, 0.14, 9, 0, 0.88, 7.3);
      lights.push(side * LAMP, 7.45, lz, 0, rnd(), 1.0, 0);
    }
    // People on the paving, alone and in twos and threes; and a few more of the crew out on the site.
    for (let k = 0; k < 4; k++) {
      const z = -row * PITCH - pick(2, 38), x = side * pick(LAMP + 0.9, LINE - 0.9);
      for (let m = 0, n = rnd() < 0.35 ? 2 + (rnd() < 0.3 ? 1 : 0) : 1; m < n; m++) figures.push(x + m * pick(0.6, 0.85) * (rnd() < 0.5 ? 1 : -1), z + m * pick(-0.7, 0.7), pick(0.9, 1.08), rnd(), 0);
    }
    for (let k = 0; k < 2; k++) figures.push(side * pick(ROAD + 0.6, LINE + 14), -row * PITCH - pick(16, 52), pick(0.9, 1.08), rnd(), 1);
  }

  // Beyond the loop: the far skyline, which never moves, and one tower at the end of the avenue. They go up last.
  for (let k = 0; k < 90; k++) {
    const x = pick(70, 1100) * (rnd() < 0.5 ? -1 : 1), z = pick(-LEN - 40, -LEN - 900);
    const w = pick(34, 90), h = pick(160, 560) * (0.75 + 0.5 * rnd()), d = pick(34, 90), cap = rnd() < 0.5 ? h * pick(0.15, 0.4) : 0;
    const order = pick(0.72, 1), style = Math.floor(rnd() * 3);
    put(far, x, 0, z, w, h, d, style, pick(0.08, 0.3), order, h + cap);
    if (cap) put(far, x, h, z, w * 0.6, cap, w * 0.6, style, 0.15, order, h + cap);
  }
  const end = -LEN - 110;
  for (const [y, w, h, style] of [[0, 96, 420, 4], [420, 62, 230, 4], [650, 34, 170, 4], [820, 4, 150, 9]]) put(far, 0, y, end, w, h, w, style, 0.2, 0.95, 970);
  return { towers, far, lights, figures, cranes };
}

// What each kind of vehicle is made of. Boxes: across, foot, forward, width, height, length, tone.
const FLEET = {
  car:  { long: 4.4, lamp: [0.66, 0.62], wheel: [0.33, 0.24, 0.8, [1.38, -1.34]], boxes: [[0, 0.28, 0, 1.82, 0.62, 4.4, 0], [0, 0.9, -0.28, 1.6, 0.5, 2.3, 2]] },
  van:  { long: 5.0, lamp: [0.74, 0.7], wheel: [0.36, 0.26, 0.86, [1.6, -1.5]], boxes: [[0, 0.32, 0, 1.96, 1.5, 5.0, 0], [0, 1.1, 2.0, 1.8, 0.62, 1.02, 2]] },
  bus:  { long: 11, lamp: [0.95, 0.75], wheel: [0.5, 0.3, 1.1, [3.5, -3.3]], boxes: [[0, 0.42, 0, 2.5, 2.6, 11, 4]] },
  dump: { long: 7.6, lamp: [0.95, 1.0], wheel: [0.54, 0.32, 1.05, [2.7, -1.1, -2.5]], boxes: [[0, 0.56, 0, 2.2, 0.42, 7.6, 1], [0, 0.98, 2.7, 2.4, 1.9, 2.1, 0], [0, 1.9, 3.3, 2.2, 0.8, 0.92, 2], [0, 0.98, -1.2, 2.5, 1.5, 5.1, 3]] },
  flat: { long: 7.6, lamp: [0.95, 1.0], wheel: [0.54, 0.32, 1.05, [2.7, -1.1, -2.5]], boxes: [[0, 0.56, 0, 2.2, 0.42, 7.6, 1], [0, 0.98, 2.7, 2.4, 1.9, 2.1, 0], [0, 1.9, 3.3, 2.2, 0.8, 0.92, 2], [0, 0.98, -1.3, 2.3, 0.5, 4.8, 0], [0, 1.5, -1.3, 2.1, 0.5, 4.4, 0], [0, 2.02, -1.5, 1.9, 0.36, 3.6, 3]] },
};
function traffic() {
  const rnd = dice(77), pick = (a, b) => a + (b - a) * rnd();
  const boxes = [], wheels = [], lamps = [], beams = [];
  // Each lane is filled twice over: once with site trucks, once with city traffic. Only one fleet is out at a time.
  for (const fleet of [0, 1]) for (const side of [-1, 1]) LANES.forEach((lane, li) => {
    const speed = -side * (fleet ? SPEEDS.city : SPEEDS.site)[li];       // on the right, away; on the left, toward the camera
    for (let z = -pick(0, 30); z > -LEN + 20;) {
      const kind = fleet ? (li && rnd() < 0.3 ? 'bus' : rnd() < 0.2 ? 'van' : 'car') : rnd() < 0.55 ? 'dump' : 'flat';
      const K = FLEET[kind], car = [side * lane, z, speed, rnd(), fleet];
      for (const [x, y, f, w, h, l, tone] of K.boxes) boxes.push(...car, x, y + h / 2, f, w, h, l, tone);
      const [r, wide, out, axles] = K.wheel;
      for (const f of axles) for (const s of [-1, 1]) wheels.push(...car, s * out, r, f, wide, r, r, 1);
      for (const s of [-1, 1]) { lamps.push(...car, s * K.lamp[0], K.lamp[1], K.long / 2 + 0.08, 0); lamps.push(...car, s * K.lamp[0], K.lamp[1], -K.long / 2 - 0.08, 1); }
      beams.push(...car, K.long / 2);
      z -= K.long + (fleet ? pick(16, 60) : pick(60, 150));
    }
  });
  return { boxes, wheels, lamps, beams };
}

// The figure: a rounded body and a ball for a head, the way the studio's films draw people.
function figure() {
  const pts = [[0.001, 0], [0.3, 0], [0.335, 0.05], [0.345, 0.2], [0.33, 0.5], [0.285, 0.8], [0.215, 1.02], [0.12, 1.14], [0.07, 1.17]];
  for (let i = 0; i <= 7; i++) { const a = -Math.PI / 2 + 0.28 + (Math.PI - 0.28) * i / 7; pts.push([Math.max(0.001, 0.25 * Math.cos(a)), 1.4 + 0.25 * Math.sin(a)]); }
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 12);
}

// Split a flat list into named values, one set per copy of a shape (or per dot).
function columns(geo, list, width, names, Kind) {
  const count = list.length / width;
  let at = 0;
  for (const [name, size] of names) {
    const a = new Float32Array(count * size);
    for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) a[i * size + k] = list[i * width + at + k];
    geo.setAttribute(name, new Kind(a, size));
    at += size;
  }
  return count;
}

// The records of a flat list that have value v in one column.
function only(list, width, column, v) {
  const out = [];
  for (let i = 0; i < list.length; i += width) if (list[i + column] === v) for (let k = 0; k < width; k++) out.push(list[i + k]);
  return out;
}

/* ---------- Mounting ---------- */
export async function mount(section) {
  const holder = section.querySelector('[data-city-canvas]');
  const track = section.querySelector('.stage-track'), pin = section.querySelector('.stage-pin');
  const beats = [...section.querySelectorAll('[data-beat]')], N = beats.length;
  if (!holder || !track || !pin || !N) throw new Error('city: markup missing');
  const small = () => Math.min(window.innerWidth, window.innerHeight) < 700;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !small(), powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 2, 0.5, 600000);
  const P0 = plan(), T = traffic();
  const U = { uTravel: { value: 0 }, uTime: { value: 0 }, uDrive: { value: 0 } };
  for (const k of Object.keys(STORY(0))) U[k] = { value: 0 };
  const shader = (vertexShader, fragmentShader, { uniforms = {}, ...rest } = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...U, ...uniforms }, ...rest });
  const add = (mesh, order) => { mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); return mesh; };
  const copies = (geo, list, width, names) => columns(geo, list, width, names, THREE.InstancedBufferAttribute);

  // Drawing order matters. Solid things first, nearest towers first, so that what is hidden is skipped;
  // then the sky where nothing stands; then the upside-down city, and the street added over it; then lights.
  const mirrors = [];
  const boxes = (list, moving) => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const count = copies(geo, list, 12, [['aBase', 3], ['aSize', 3], ['aLook', 4], ['aGrow', 2]]);
    for (const mirror of moving ? [1, -1] : [1]) {
      const defines = {};
      if (moving) defines.MOVING = 1;
      if (mirror < 0) defines.MIRROR = 1;
      const mesh = add(new THREE.InstancedMesh(geo, shader(TOWER_VERT, TOWER_FRAG, { uniforms: { uMirror: { value: mirror } }, defines, side: mirror < 0 ? THREE.BackSide : 0 }), count), mirror < 0 ? 5 : 0);
      if (mirror < 0) mirrors.push(mesh);
    }
  };
  boxes(P0.towers, true);
  boxes(P0.far, false);

  // Crews, cranes and the two fleets are only out for part of the story. Each is its own batch,
  // and a batch that is away is not drawn at all.
  const sometimes = [];
  const during = (mesh, on) => { sometimes.push([mesh, on]); return mesh; };

  const craneGeo = new THREE.BoxGeometry(1, 1, 1), craneList = [];
  for (let i = 0; i < P0.cranes.length; i += 6) for (let part = 0; part < 5; part++) craneList.push(...P0.cranes.slice(i, i + 6), part);
  during(add(new THREE.InstancedMesh(craneGeo, shader(CRANE_VERT, CRANE_FRAG), copies(craneGeo, craneList, 7, [['aCrane', 4], ['aSwing', 2], ['aPart', 1]])), 1), (S) => S.uCrane > 0);

  for (const crew of [1, 0]) {
    const geo = figure();
    during(add(new THREE.InstancedMesh(geo, shader(FIGURE_VERT, FIGURE_FRAG), copies(geo, only(P0.figures, 5, 4, crew), 5, [['aSpot', 4], ['aCrew', 1]])), 1), crew ? (S) => S.uCrew > 0 : (S) => S.uPeople > 0);
  }

  const CAR = [['aCar', 4], ['aFleet', 1]], PART = [...CAR, ['aAt', 3], ['aDim', 3], ['aTone', 1]];
  const scaled = [];                                                      // lights drawn as dots, which need to know the size of the picture
  const dots = (list, width, names, vert, mirror) => {
    const geo = new THREE.BufferGeometry();
    columns(geo, list, width, names, THREE.BufferAttribute);
    const pts = add(new THREE.Points(geo, shader(vert, GLOW_FRAG, { uniforms: { uMirror: { value: mirror }, uScale: { value: 600 } }, blending: THREE.AdditiveBlending, depthWrite: false })), mirror < 0 ? 5 : 8);
    scaled.push(pts);
    if (mirror < 0) mirrors.push(pts);
    return pts;
  };
  for (const fleet of [0, 1]) {
    const out = fleet ? (S) => S.uTraffic > 0 : (S) => S.uSite > 0;
    const bodyGeo = new THREE.BoxGeometry(1, 1, 1), wheelGeo = new THREE.CylinderGeometry(1, 1, 1, 10), beamGeo = new THREE.PlaneGeometry(1, 1);
    during(add(new THREE.InstancedMesh(bodyGeo, shader(CAR_VERT, CAR_FRAG), copies(bodyGeo, only(T.boxes, 12, 4, fleet), 12, PART)), 1), out);
    during(add(new THREE.InstancedMesh(wheelGeo, shader(CAR_VERT, CAR_FRAG, { defines: { WHEEL: 1 }, side: THREE.DoubleSide }), copies(wheelGeo, only(T.wheels, 12, 4, fleet), 12, PART)), 1), out);
    during(add(new THREE.InstancedMesh(beamGeo, shader(BEAM_VERT, BEAM_FRAG, { blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), copies(beamGeo, only(T.beams, 6, 4, fleet), 6, [...CAR, ['aLong', 1]])), 7), out);
    const lamps = only(T.lamps, 9, 4, fleet), lampList = [];
    for (let i = 0; i < lamps.length; i += 9) lampList.push(0, 0, 0, ...lamps.slice(i, i + 9));
    during(dots(lampList, 12, [['position', 3], ...CAR, ['aAt', 3], ['aRear', 1]], LAMPS_VERT, 1), out);
  }

  const sky = add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shader(SKY_VERT, SKY_FRAG, { uniforms: { uUnproject: { value: camera.matrixWorld.clone() } }, depthWrite: false })), 3);
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(1000000, 500000), shader(GROUND_VERT, GROUND_FRAG, { blending: THREE.AdditiveBlending, depthWrite: false })), 6);
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -249970);      // it runs on until it meets the sky, with no gap to show as a line

  for (const mirror of [1, -1]) dots(P0.lights, 7, [['position', 3], ['aGlow', 3], ['aOrder', 1]], LIGHT_VERT, mirror);

  /* ----- Size and quality. The picture is drawn smaller, and then without the reflection, if frames run slow. ----- */
  const BUDGET = [2.6e6, 1.8e6, 1.2e6, 0.8e6, 0.5e6, 0.3e6];             // pixels drawn, at each level
  const LAST = BUDGET.length - 1, best = small() ? 1 : 0;
  let level = best, W = 0, H = 0;
  const ratioAt = (l) => Math.max(0.4, Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(BUDGET[l] / Math.max(1, W * H))));
  const resize = () => {
    const w = holder.clientWidth, h = holder.clientHeight;
    if (!w || !h) return;
    W = w; H = h;
    const ratio = ratioAt(level);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w > h ? 58 : 76;                        // a tall screen sees more of the height of the towers
    camera.updateProjectionMatrix();
    for (const p of scaled) p.material.uniforms.uScale.value = h * ratio / (2 * Math.tan(camera.fov * Math.PI / 360));
  };

  // Timing, by the same rule as the reel. A running average of the gap between frames: slow for
  // about a second and the city steps down a level (two, if it is very slow); smooth for a while
  // and it tries one step back up, once. If stepping down did not make frames arrive sooner, the
  // picture was never the cause (a phone in low power mode draws 30 frames a second whatever it
  // is given), so the city goes back to where it started and stops adjusting. Unlike the reel,
  // the city gets dearer to draw as it is built, so "did not help" only counts when frames are
  // arriving at a steady 30 a second or better; slower than that, the small picture is kept.
  let pace = 16, since = 0, smoothFor = 0, raised = false, locked = false, settled = false, fellFrom = -1, paceThen = 0;
  const step = (to) => { level = to; since = 0; smoothFor = 0; pace = 16; resize(); };
  const judge = (gap) => {
    if (gap > 1000) { since = 0; return; }                    // the tab was away
    since += gap;
    if (since < 300) return;                                  // let a change settle before judging it
    pace += (gap - pace) * (1 - Math.exp(-gap / 250));
    if (settled || since < 900) return;
    if (pace > 24 && level < LAST) {
      let to = Math.min(LAST, level + (pace > 48 ? 2 : 1));
      // Skip levels that would draw the same picture on this screen.
      while (to < LAST && (to < 3) === (level < 3) && ratioAt(to) > ratioAt(level) * 0.92) to++;
      if (raised) locked = true;
      if (fellFrom < 0) { fellFrom = level; paceThen = pace; }
      step(to);
    } else if (fellFrom >= 0) {
      const back = fellFrom, helped = pace < paceThen * 0.9 || pace > 40; fellFrom = -1;
      if (!helped) { settled = true; step(back); }
    } else if (pace < 18.5 && level > best && !locked) {
      smoothFor += gap;
      if (smoothFor > 6000) { raised = true; step(level - 1); }
    } else smoothFor = 0;
  };

  /* ----- One frame: everything follows from how far the visitor has scrolled ----- */
  let turn = 0, wantTurn = 0, glide = 0;
  function draw(P, clock) {
    if (!W) return;
    const S = STORY(P);
    for (const k of Object.keys(S)) U[k].value = S[k];
    U.uTime.value = clock;
    // Vehicles run on a clock that starts again every LOOP seconds, when every lane is back where it began,
    // so their positions stay exact however long the page is left open.
    U.uDrive.value = clock % LOOP;
    U.uTravel.value = (P * 20 + glide) % (LEN * 64);
    const polished = S.uPaved > 0.02 && level < 3;
    for (const m of mirrors) m.visible = polished;
    for (const [mesh, on] of sometimes) mesh.visible = on(S);
    // The camera comes down from above the site to head height, levels out, and at the end looks up.
    const down = ease(seg(P, 0.5, 3.9)), y = ABOVE + (EYE - ABOVE) * (0.35 * down + 0.65 * down * down);
    const pitch = (-15 + 18.5 * down + 15 * ease(seg(P, N - 0.7, N - 0.1))) * Math.PI / 180, yaw = turn * 0.11;
    camera.position.set(STAND + turn * 0.9, y, 0);
    camera.lookAt(camera.position.x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    camera.updateMatrixWorld();
    sky.material.uniforms.uUnproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    renderer.render(scene, camera);
  }

  /* ----- Captions and the slate line, which follow the same scroll position ----- */
  const hudShot = section.querySelector('[data-stage-shot]'), hudTime = section.querySelector('[data-stage-tc]'), bar = section.querySelector('.stage-bar i');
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
    if (shot !== shotWas) { shotWas = shot; if (hudShot) hudShot.textContent = `Stage ${String(shot + 1).padStart(2, '0')} / ${String(N).padStart(2, '0')}`; }
    const p = (P / N).toFixed(4);
    if (bar && p !== barWas) bar.style.transform = `scaleX(${barWas = p})`;
    if (hudTime) {
      const text = `Day ${String(1 + Math.floor(P / N * 364)).padStart(3, '0')}`;
      if (text !== timeWas) hudTime.textContent = timeWas = text;
    }
  }
  section.style.setProperty('--accent', 'var(--visual)');

  const target = () => {
    const r = track.getBoundingClientRect(), vh = window.innerHeight;
    const lead = vh * 0.45, travel = r.height - vh;
    return clamp((-r.top + lead) / (travel + lead - vh * 0.12), 0, 1) * N;
  };
  if (window.matchMedia('(hover: hover)').matches) {
    pin.addEventListener('pointermove', (e) => { wantTurn = (e.clientX / window.innerWidth - 0.5) * 2; });
    pin.addEventListener('pointerleave', () => { wantTurn = 0; });
  }

  let P = target(), last = 0, running = false, looping = false, frozen = false, ready = false, lost = false, clock = 0;
  const frame = (ms) => {
    if (!running || !ready) { looping = false; return; }
    const dt = Math.min(0.1, last ? (ms - last) / 1000 : 0.016);
    if (last) judge(ms - last);
    last = ms; clock += dt;
    const k = 1 - Math.exp(-dt * 7);
    P += (target() - P) * k; turn += (wantTurn - turn) * k * 0.6;
    glide += dt * GLIDE * seg(P, N - 1.1, N - 0.6);
    caption(P);
    if (!lost) draw(P, clock);
    requestAnimationFrame(frame);
  };
  const go = () => { if (running && ready && !looping) { looping = true; last = 0; P = target(); requestAnimationFrame(frame); } };
  const near = () => { const r = track.getBoundingClientRect(), vh = window.innerHeight; return r.bottom > -vh * 0.25 && r.top < vh * 1.25; };
  new IntersectionObserver(([entry]) => { running = entry.isIntersecting && !frozen && !document.hidden; go(); }, { rootMargin: '25% 0px' }).observe(track);
  document.addEventListener('visibilitychange', () => { running = !document.hidden && !frozen && near(); go(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; last = 0; });

  holder.appendChild(canvas);
  if ('ResizeObserver' in window) new ResizeObserver(() => { resize(); if (ready && !lost) draw(P, clock); }).observe(holder); else window.addEventListener('resize', resize);
  resize(); caption(P);
  // Build every shader before the first frame, with everything switched on once, so no stage stutters as it arrives.
  try {
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
    renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
    for (const p of [N - 0.5, 3.2, 2.0]) { draw(p, 1); await new Promise((r) => setTimeout(r, 0)); }
    renderer.setScissorTest(false);
  } catch (e) { renderer.setScissorTest(false); }
  ready = true; running = near() && !document.hidden; go();

  // For checking a single moment by hand or in a test: city.show(2.5)
  section.city = {
    show: (p, t = 3, side = 0) => { running = false; frozen = true; glide = 0; turn = wantTurn = side; caption(p); draw(p, t); },
    chapters: beats.map((b) => b.dataset.beat), renderer,
    quality: () => `level ${level}, ${renderer.getPixelRatio().toFixed(2)}x, reflection ${level < 3 ? 'on' : 'off'}`,
  };
}
