import * as THREE from 'three';

/* =====================================================================
   CONFIG — placeholder copy. Replace with LSI messaging.
   `from`/`still` = story-clock seconds the chapter plays between.
   `screens`      = how many viewport-heights of scrolling it occupies.
   ===================================================================== */
const COPY = {
  eyebrow: 'Agent orchestration, explained on a basketball court',
  heading: 'The Play',
  sub: 'A team of AI agents works a lot like a basketball team. Each player has one job, the ball moves from hand to hand, and the whole possession ends in a basket. Scroll through one play to see how agent orchestration works.',
};
const CHAPTERS = [
  { from: 0.3, still: 1.4, screens: 0.8, text: 'The coach trains the team', body: 'Before the game, the coach gives each player one skill: plan, drive, pass, find gaps, shoot. The coach is the human. You give each agent its prompts, tools and know-how before it starts work.', chip: 'Coach → Human' },
  { from: 1.4, still: 3.0, screens: 1.1, text: 'The basket is the goal. The lines are the scope.', body: 'Every task needs a clear finish and clear limits. Players stay inside the court lines; agents stay inside their scope and guardrails.', chip: 'Court lines → Scope' },
  { from: 3.0, still: 4.6, screens: 1.1, text: 'Each player does one part, then passes', body: 'Plan reads the defense and starts the play. Drive carries the ball forward. Pass moves it on. Agents run in sequence the same way: each finishes its piece of the task, then hands off to the next.', chip: 'Pass → Handoff' },
  { from: 4.6, still: 6.2, screens: 1.1, text: 'The ball carries everything so far', body: 'When the ball moves, it brings the whole possession with it. The next player knows where the defense was and what already happened. That is context: each agent picks up the work together with what earlier agents learned.', chip: 'Ball → Context' },
  { from: 6.2, still: 7.8, screens: 1.0, text: 'Some lanes are blocked', body: 'Defenders close two passing lanes. Those attempts don\'t work: they are dead ends. Agents hit dead ends too: a search that finds nothing, an approach that fails a check.', chip: 'Blocked lane → Dead end' },
  { from: 7.8, still: 9.0, screens: 1.0, text: 'Dead ends show the way', body: 'Each blocked lane tells the team where the defense is. They swing the ball to the other side, and the shooter comes open. Agents learn from failed paths the same way, and try a better one.', chip: 'Swing the ball → Try another path' },
  { from: 9.0, still: 10.4, screens: 1.0, text: 'Swish. The task is done.', body: 'The last agent delivers the result. It only works because of every pass that came before it.', chip: 'Basket → Result' },
  { from: 10.4, still: 11.9, screens: 1.0, text: 'One coach, many teams', body: 'Next, one person directs several agent teams at once, each trying a different play. Most paths end in dead ends, but the ones that score point to the next question.', chip: 'Many teams → Agents in parallel' },
];
const T_END = 12;                 // story clock length (s)
const OPEN_SCREENS = 0.5;           // scroll before chapter 1 starts
const TAIL_SCREENS = 0.4;           // hold on the final frame

/* ---------------------------------------------------------------- utils */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));

/** Hermite/Catmull-Rom through [t, v1, v2, ...] keyframes (non-uniform time). */
function sampleKeys(keys, t) {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (t > keys[i + 1][0]) i++;
  const k0 = keys[Math.max(0, i - 1)], k1 = keys[i], k2 = keys[i + 1], k3 = keys[Math.min(n - 1, i + 2)];
  const dt = k2[0] - k1[0], u = (t - k1[0]) / dt, u2 = u * u, u3 = u2 * u;
  const out = [];
  for (let d = 1; d < k1.length; d++) {
    const m1 = (k2[d] - k0[d]) / (k2[0] - k0[0]) * dt;
    const m2 = (k3[d] - k1[d]) / (k3[0] - k1[0]) * dt;
    out.push((2 * u3 - 3 * u2 + 1) * k1[d] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * k2[d] + (u3 - u2) * m2);
  }
  return out;
}

/* ===================================================================
   STORY DATA — everything below is a pure function of story time `t`,
   so scrubbing forward/backward with the scroll bar is always exact.
   World units are feet. Hoop centre is the origin, court extends to -x,
   baseline is at x = +5.25, camera looks down with +x to the right.
   =================================================================== */
const ROUTES = {            // [t, x, z]   — six players, spread wide so every pass is a visible journey
  9:  [[0,-34,12],[3.0,-33,12],[7.7,-32,11],[8.35,-31,10],[12,-30,9]],
  3:  [[0,-23,14],[3.0,-23,14],[3.5,-23,14],[4.1,-16,19],[6,-15.5,19.5],[12,-15,19.5]],
  5:  [[0,-30,2],[3.0,-28,3],[4.6,-27,4],[7,-26,4],[12,-25,4]],
  7:  [[0,-20,-6],[5.0,-19,-7],[5.5,-19,-7],[12,-18,-7]],
  4:  [[0,-25,-18],[5.8,-24,-18],[6.3,-24,-18],[8.2,-24,-18],[12,-23,-17]],
  11: [[0,-10,14],[7,-10,14],[8.35,-11,12],[8.85,-11,10.5],[12,-11,10]],
  21: [[0,-31,-33],[5.6,-31,-33],[6.9,-25.5,-7],[7.6,-25.5,-7],[8.4,-26,-7],[10.6,-26,-7]],      // defender 1: closes the 4→5 lane
  22: [[0,-14,-33],[5.8,-14,-33],[7.0,-21.5,-12.5],[7.6,-21.5,-12.5],[8.4,-21,-12],[10.6,-21,-12]], // defender 2: closes the 4→7 lane
  23: [[0,-2,24],[6.0,-3,24],[6.8,-12,15.2],[7.9,-12.5,14.8],[8.7,-6,20],[10.6,-5,21]],          // defender 3: guards the shooter, then drifts away
};
const IDS = [9, 3, 5, 7, 4, 11];     // the offence
const DEF = [21, 22, 23];            // defenders (step 5-6)
const ALL = [...IDS, ...DEF];
const SHOOTER = 11;
const PASSES = [
  { from: 9, to: 3,  t0: 3.0, t1: 3.5 },
  { from: 3, to: 5,  t0: 4.1, t1: 4.6 },
  { from: 5, to: 7,  t0: 5.0, t1: 5.5 },
  { from: 7, to: 4,  t0: 5.8, t1: 6.3 },
  { from: 4, to: 9,  t0: 7.7, t1: 8.2 },     // the swing
  { from: 9, to: 11, t0: 8.35, t1: 8.85 },
];
const BLOCKED = [{ from: 4, to: 5, t: 6.5 }, { from: 4, to: 7, t: 6.9 }];   // lanes closed in step 5
const SHOT = { t0: 9.6, t1: 10.4 };
const GATHER = SHOT.t0 - 0.55;                         // shooter starts lifting the ball
const LAST_CATCH = PASSES[PASSES.length - 1].t1;
const HOOP = new THREE.Vector3(0, 10, 0);
const BALL_R = 0.39;

const posOf = (id, t) => sampleKeys(ROUTES[id], t);                   // [x,z]
function velOf(id, t) {
  const e = 0.06, a = posOf(id, t - e), b = posOf(id, t + e);
  return [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e)];
}
// cumulative distance (for run-cycle phase), sampled once
const CUM = {};
for (const id of ALL) {
  const arr = [0], N = Math.ceil(T_END * 30);
  for (let i = 1; i <= N; i++) { const v = velOf(id, i / 30); arr.push(arr[i - 1] + Math.hypot(v[0], v[1]) / 30); }
  CUM[id] = arr;
}
function cumOf(id, t) {
  const a = CUM[id], f = clamp(t, 0, T_END) * 30, i = Math.min(a.length - 2, Math.floor(f));
  return lerp(a[i], a[i + 1], f - i);
}
/** heading angle about Y so local +x faces (dx,dz) */
function headingOf(id, t) {
  const [vx, vz] = velOf(id, t), sp = Math.hypot(vx, vz);
  const [px, pz] = posOf(id, t);
  let dx = sp > 0.15 ? vx / sp : -px, dz = sp > 0.15 ? vz / sp : -pz;
  if (id === SHOOTER) {                                  // shooter squares up to the hoop
    const w = smooth(LAST_CATCH, LAST_CATCH + 0.7, t), hl = Math.hypot(px, pz) || 1;
    dx = lerp(dx, -px / hl, w); dz = lerp(dz, -pz / hl, w);
  }
  return Math.atan2(-dz, dx);
}
const jumpOf = (id, t) => id === SHOOTER ? 1.7 * Math.sin(Math.PI * clamp((t - (SHOT.t0 - 0.25)) / 0.6)) : 0;

/** weight (0..1) of "arms forward to catch/throw" for a player */
function armsForward(id, t) {
  let w = 0;
  for (const p of PASSES) {
    if (p.from === id) w = Math.max(w, smooth(p.t0 - 0.35, p.t0 - 0.05, t) * (1 - smooth(p.t0 + 0.1, p.t0 + 0.35, t)));
    if (p.to === id) w = Math.max(w, smooth(p.t1 - 0.45, p.t1 - 0.1, t));
  }
  return w;
}
/** who holds the ball at time t (-1 = in flight / loose) */
function holderOf(t) {
  if (t < PASSES[0].t0) return 9;
  for (let i = 0; i < PASSES.length; i++) {
    const p = PASSES[i];
    if (t >= p.t0 && t < p.t1) return -1;
    const nextT = i + 1 < PASSES.length ? PASSES[i + 1].t0 : SHOT.t0;
    if (t >= p.t1 && t < nextT) return p.to;
  }
  return -1;
}
/** ring weight per player — the "ball carrier" marker follows the ball */
function ringWeight(id, t) {
  let w = 0;
  if (holderOf(t) === id) w = 1;
  for (const p of PASSES) {
    if (p.to === id) w = Math.max(w, smooth(p.t1 - 0.5, p.t1, t));
    if (p.from === id) w = Math.min(w, 1 - smooth(p.t0, p.t0 + 0.3, t) + (t < p.t0 ? 1 : 0));
  }
  if (id === SHOOTER) w *= 1 - smooth(SHOT.t0, SHOT.t0 + 0.3, t);
  if (id === 9) w *= 1;
  return clamp(w);
}

/** hand position of player id (local frame -> world) */
const _v = new THREE.Vector3();
function handWorld(id, t, local, out) {
  const [x, z] = posOf(id, t), h = headingOf(id, t), c = Math.cos(h), s = Math.sin(h);
  // local +x forward, +z side. rotation.y = h  =>  world = (x*c + z*s, y, -x*s + z*c)
  out.set(x + local[0] * c + local[2] * s, local[1] + jumpOf(id, t), z - local[0] * s + local[2] * c);
  return out;
}
const CHEST = [1.3, 4.3, 0];
const SHOOT_HAND = [0.7, 8.0, 0.05];

/** Ball world position at time t */
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
function ballPos(t, out) {
  // 1) before first pass / held between passes
  const h = holderOf(t);
  if (h !== -1) {
    if (h === SHOOTER && t > GATHER) {                           // gather -> overhead -> release
      const u = smooth(GATHER, SHOT.t0, t);
      const lo = CHEST, hi = SHOOT_HAND;
      return handWorld(SHOOTER, t, [lerp(lo[0], hi[0], u), lerp(lo[1], hi[1], u), lerp(lo[2], hi[2], u)], out);
    }
    const [x, z] = posOf(h, t), sp = Math.hypot(...velOf(h, t));
    const bob = 0.12 * Math.sin(cumOf(h, t) * 2 * Math.PI / 5.5 * 2) * smooth(0.4, 3, sp);
    return handWorld(h, t, [CHEST[0], CHEST[1] + bob, 0], out);
  }
  // 2) pass flight
  for (const p of PASSES) {
    if (t >= p.t0 && t < p.t1) {
      const s = (t - p.t0) / (p.t1 - p.t0);
      handWorld(p.from, p.t0, CHEST, _a);
      handWorld(p.to, t, CHEST, _b);
      out.lerpVectors(_a, _b, s * s * (3 - 2 * s) * 0.35 + s * 0.65);
      out.y += 1.4 * Math.sin(Math.PI * s);
      return out;
    }
  }
  // 3) shot flight
  if (t >= SHOT.t0 && t < SHOT.t1) {
    const s = (t - SHOT.t0) / (SHOT.t1 - SHOT.t0);
    handWorld(SHOOTER, SHOT.t0, SHOOT_HAND, _a);
    out.set(lerp(_a.x, HOOP.x, s), lerp(_a.y, HOOP.y, s) + 5.0 * 4 * s * (1 - s), lerp(_a.z, HOOP.z, s));
    return out;
  }
  // 4) through the net, then bounce
  if (t >= SHOT.t1) {
    const tau = t - SHOT.t1, g = 32;
    handWorld(SHOOTER, SHOT.t0, SHOOT_HAND, _a);
    const dur = SHOT.t1 - SHOT.t0;
    let vy = ((HOOP.y - _a.y) - 4 * 5.0) / dur;          // dy/ds / dur at s=1
    let y = HOOP.y, rem = tau, v = vy;
    for (let k = 0; k < 6; k++) {
      // solve y + v*dt - 16 dt^2 = BALL_R
      const A = -16, B = v, C = y - BALL_R, disc = B * B - 4 * A * C;
      const th = (-B - Math.sqrt(Math.max(0, disc))) / (2 * A);
      if (rem < th || th <= 0) { y = y + v * rem - 16 * rem * rem; break; }
      rem -= th; v = -(v - g * th) * 0.52; y = BALL_R;
      if (Math.abs(v) < 2) { y = BALL_R; break; }
    }
    const drift = 1 - Math.exp(-tau * 4);
    const hx = (HOOP.x - _a.x) / dur * 0.12 * drift * 0.6, hz = (HOOP.z - _a.z) / dur * 0.12 * drift * 0.6;
    out.set(HOOP.x + hx * (tau > 0 ? 1.0 : 0) * 1.6, Math.max(BALL_R, y), HOOP.z + hz * 1.6);
    return out;
  }
  return out.set(0, BALL_R, 0);
}

/* camera keyframes: [t, px,py,pz, lx,ly,lz] */
const CAM = [
  [0,    -23, 100, 12,  -23, 0, 5],
  [1.4,  -23, 96, 12,   -23, 0, 5],
  [3.0,  -23, 92, 12,   -23, 0, 3],
  [4.6,  -23, 90, 10,   -23, 0, 2],
  [6.2,  -23, 90, 9,    -23, 0, 0],
  [7.8,  -23, 90, 10,   -23, 0, 2],
  [9.0,  -22, 50, 24,   -12, 2, 6],
  [9.5,  -26, 27, 24,   -6,  5, 3.5],
  [10.4, -10, 16, 14,    0,  9, 0],
  [11.3, -20, 92, 2,   -20, 0, -3],
  [12,   -20, 88, 2,   -20, 0, -3],
];

/* ---- scroll <-> story-time map (like the reference's storyAt/scrollAt) ---- */
const SCROLL_PTS = (() => {
  const pts = [[0, 0], [OPEN_SCREENS, CHAPTERS[0].from]];
  let S = OPEN_SCREENS;
  CHAPTERS.forEach((c, i) => {
    c.S = S;
    pts.push([S, c.from], [S + 0.74 * c.screens, c.still], [S + c.screens, c.still]);
    S += c.screens;
  });
  const end = S + TAIL_SCREENS;
  pts.push([end, T_END]);
  pts.TOTAL = end;
  return pts;
})();
const TOTAL_SCREENS = SCROLL_PTS.TOTAL;
function storyAt(S) {
  const p = SCROLL_PTS;
  if (S <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) {
    if (S <= p[i][0]) {
      const [a, ta] = p[i - 1], [b, tb] = p[i];
      return b === a ? tb : ta + (tb - ta) * (S - a) / (b - a);
    }
  }
  return p[p.length - 1][1];
}

/* =====================================================================
   THREE SCENE
   ===================================================================== */
const canvas = document.getElementById('gl');
const stage = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: new URLSearchParams(location.search).has('record') });
} catch (e) {
  document.getElementById('nogl').classList.add('show');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x0a1e30);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a1e30, 70, 170);
const cam = new THREE.PerspectiveCamera(32, 1, 0.5, 400);
cam.up.set(0, 0, -1);                       // screen-up = -z => hoop on the right, bottom of image = +z

/* lights: low warm sun for long diagonal shadows + cool fill */
scene.add(new THREE.HemisphereLight(0x9cc0e0, 0x16324d, 1.35));
const sun = new THREE.DirectionalLight(0xffe3c8, 3.6);
sun.position.set(34, 30, -26);
sun.target.position.set(-18, 0, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 160 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 4;
scene.add(sun, sun.target);

/* ---------------- court texture (drawn procedurally) ---------------- */
const PX = 30, X0 = -62, X1 = 16, Z0 = -36, Z1 = 36;      // px/ft and extents (ft)
function makeCourtTexture() {
  const W = (X1 - X0) * PX, H = (Z1 - Z0) * PX;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const cx = x => (x - X0) * PX, cz = z => (z - Z0) * PX;
  // base: navy with a worn, mottled feel
  g.fillStyle = '#1c4670'; g.fillRect(0, 0, W, H);
  const grd = g.createRadialGradient(cx(-18), cz(0), 80, cx(-18), cz(0), W * .55);
  grd.addColorStop(0, 'rgba(70,130,190,.35)'); grd.addColorStop(1, 'rgba(5,15,26,.5)');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  // out-of-bounds apron (darker), orange strip behind baseline like the reference image
  g.fillStyle = 'rgba(5,14,24,.45)';
  g.clearRect(0, 0, W, cz(-25)); g.clearRect(0, cz(25), W, H - cz(25)); g.clearRect(0, 0, cx(-41.75), H);   // outside the lines = the page background
  g.fillStyle = '#b9501f'; g.fillRect(cx(5.25), 0, W - cx(5.25), H);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(cx(5.25), 0, W - cx(5.25), H);
  // paint (the key)
  g.fillStyle = '#c2551f'; g.fillRect(cx(-13.75), cz(-8), cx(5.25) - cx(-13.75), 16 * PX);
  // grain / wear
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 16; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 260; i++) {                      // faint scuffs
    g.strokeStyle = `rgba(255,255,255,${Math.random() * .035})`; g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); const x = Math.random() * W, y = Math.random() * H;
    g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 220, y + (Math.random() - .5) * 220); g.stroke();
  }
  // lines
  g.strokeStyle = 'rgba(214,224,231,.82)'; g.lineWidth = 0.17 * PX; g.lineCap = 'butt'; g.lineJoin = 'miter';
  const rect = (x0, z0, x1, z1) => g.strokeRect(cx(x0), cz(z0), (x1 - x0) * PX, (z1 - z0) * PX);
  const arc = (x, z, r, a0, a1, ccw = false) => { g.beginPath(); g.arc(cx(x), cz(z), r * PX, a0, a1, ccw); g.stroke(); };
  rect(-41.75, -25, 5.25, 25);                          // court boundary (half court + centre line)
  rect(-13.75, -8, 5.25, 8);                            // paint
  arc(-13.75, 0, 6, -Math.PI / 2, Math.PI / 2, true);   // FT circle, solid half (toward court)
  g.setLineDash([0.9 * PX, 0.9 * PX]); arc(-13.75, 0, 6, -Math.PI / 2, Math.PI / 2, false); g.setLineDash([]);
  arc(-41.75, 0, 6, -Math.PI / 2, Math.PI / 2, false);  // centre circle half
  arc(0, 0, 4, Math.PI / 2, 1.5 * Math.PI, false);      // restricted area
  g.beginPath(); g.moveTo(cx(1.25), cz(-3)); g.lineTo(cx(1.25), cz(3)); g.stroke();
  const ex = -Math.sqrt(23.75 ** 2 - 22 ** 2), ang = Math.atan2(22, ex);
  g.beginPath(); g.moveTo(cx(5.25), cz(-22)); g.lineTo(cx(ex), cz(-22)); g.stroke();
  g.beginPath(); g.moveTo(cx(5.25), cz(22)); g.lineTo(cx(ex), cz(22)); g.stroke();
  arc(0, 0, 23.75, Math.atan2(-22, ex) , Math.atan2(22, ex) + 0, true);  // 3-pt arc (through -x side)
  // lane hash marks
  g.lineWidth = 0.12 * PX;
  for (const x of [-9.5, -6.5, -3.5, -0.5]) for (const s of [-1, 1]) {
    g.beginPath(); g.moveTo(cx(x), cz(s * 8)); g.lineTo(cx(x), cz(s * 9)); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}
const courtTex = makeCourtTexture();
const court = new THREE.Mesh(
  new THREE.PlaneGeometry(X1 - X0, Z1 - Z0),
  new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.78, metalness: 0.0, transparent: true }));
court.rotation.x = -Math.PI / 2;
court.position.set((X0 + X1) / 2, 0, (Z0 + Z1) / 2);
court.receiveShadow = true;
scene.add(court);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshBasicMaterial({ color: 0x0a1e30, toneMapped: false }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);

/* drifting diagonal light/shadow bands (the "tree shadows" in the reference image) */
function makeBandTexture() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.filter = 'blur(26px)';
  const bands = [[40, 70, .34], [170, 28, .2], [260, 120, .38], [430, 40, .22], [520, 90, .3], [690, 55, .26], [790, 140, .36], [960, 36, .2]];
  for (let k = -1; k <= 1; k++) for (const [u, w, a] of bands) {
    g.fillStyle = `rgba(2,8,16,${a})`;
    const o = u + k * S;
    g.beginPath(); g.moveTo(o, -S); g.lineTo(o + w, -S); g.lineTo(o + w - 2 * S, S); g.lineTo(o - 2 * S, S); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(o, 0); g.lineTo(o + w, 0); g.lineTo(o + w - S, S); g.lineTo(o - S, S); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5.1, 5.1); return t;
}
const bandTex = makeBandTexture();
const bands = new THREE.Mesh(new THREE.PlaneGeometry(400, 400),
  new THREE.MeshBasicMaterial({ map: bandTex, transparent: true, depthWrite: false, opacity: 0.85, fog: true }));
bands.rotation.x = -Math.PI / 2; bands.position.set(-22, 0.04, 0); bands.renderOrder = 2; scene.add(bands);

/* ---------------- hoop ---------------- */
const hoop = new THREE.Group(); scene.add(hoop);
const metal = new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: .55, metalness: .6 });
const rimMat = new THREE.MeshStandardMaterial({ color: 0xe0642a, emissive: 0x7a2a08, roughness: .4, metalness: .3 });
const board = new THREE.Mesh(new THREE.BoxGeometry(.14, 3.5, 6),
  new THREE.MeshPhysicalMaterial({ color: 0xcfe6f5, transparent: true, opacity: .22, roughness: .05, metalness: 0, clearcoat: 1 }));
board.position.set(1.32, 10.8, 0); board.castShadow = true; hoop.add(board);
const boardFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.16, 3.5, 6)), new THREE.LineBasicMaterial({ color: 0xe9f1f6 }));
boardFrame.position.copy(board.position); hoop.add(boardFrame);
const shootSq = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.17, 1.4, 2)), new THREE.LineBasicMaterial({ color: 0xe0642a }));
shootSq.position.set(1.28, 10.3, 0); hoop.add(shootSq);
const rim = new THREE.Mesh(new THREE.TorusGeometry(.75, .055, 12, 48), rimMat);
rim.rotation.x = Math.PI / 2; rim.position.set(0, 10, 0); rim.castShadow = true; hoop.add(rim);
const bracket = new THREE.Mesh(new THREE.BoxGeometry(.55, .1, .5), metal); bracket.position.set(.95, 10, 0); hoop.add(bracket);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 11.4, 20), metal); pole.position.set(11, 5.7, 0); pole.castShadow = true; hoop.add(pole);
const arm = new THREE.Mesh(new THREE.BoxGeometry(10, .5, .5), metal); arm.position.set(6.2, 11.2, 0); arm.castShadow = true; hoop.add(arm);
const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 5), new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: .9 }));
base.position.set(11, 1.9, 0); base.castShadow = true; hoop.add(base);
// net
const net = new THREE.Group(); net.position.set(0, 10, 0); hoop.add(net);
{
  const pts = [], N = 14, rings = 4, len = 1.45;
  const rAt = k => lerp(.75, .46, k);
  for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2;
    for (let k = 0; k < rings; k++) {
      const k0 = k / rings, k1 = (k + 1) / rings;
      // diagonal weave
      pts.push(Math.cos(a0) * rAt(k0), -k0 * len, Math.sin(a0) * rAt(k0), Math.cos(a1) * rAt(k1), -k1 * len, Math.sin(a1) * rAt(k1));
      pts.push(Math.cos(a1) * rAt(k0), -k0 * len, Math.sin(a1) * rAt(k0), Math.cos(a0) * rAt(k1), -k1 * len, Math.sin(a0) * rAt(k1));
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  net.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xf1f5f8, transparent: true, opacity: .9 })));
}

/* ---------------- players (stylised low-poly) ---------------- */
function numberTexture(n) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#f3f6f8'; g.font = '800 104px "Helvetica Neue",Arial,sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const M = {
  jersey: new THREE.MeshStandardMaterial({ color: 0x46515c, roughness: .7 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x9aa7b1, roughness: .6 }),
  shorts: new THREE.MeshStandardMaterial({ color: 0x15191d, roughness: .8 }),
  shoe: new THREE.MeshStandardMaterial({ color: 0xf1f4f6, roughness: .45 }),
  hair: new THREE.MeshStandardMaterial({ color: 0x120e0c, roughness: .9 }),
};
const SKIN = { 9: 0xa8683f, 3: 0x7a4a2c, 5: 0xb97c52, 7: 0x8d5836, 4: 0x9a6038, 11: 0xb37649, 21: 0x8d5836, 22: 0xa8683f, 23: 0x7a4a2c, 99: 0xb97c52 };
const MD = { jersey: new THREE.MeshStandardMaterial({ color: 0x6b3434, roughness: .7 }), trim: new THREE.MeshStandardMaterial({ color: 0xc9a0a0, roughness: .6 }) };
const MC = { jersey: new THREE.MeshStandardMaterial({ color: 0xe8edf0, roughness: .7 }), trim: new THREE.MeshStandardMaterial({ color: 0xe0642a, roughness: .6 }) };
const BASIS = (() => { // plane basis on the upper back: x->+z (shoulder line), y->forward/up, z->normal (back/up)
  const n = new THREE.Vector3(-0.55, 0.85, 0).normalize(), x = new THREE.Vector3(0, 0, 1), y = new THREE.Vector3().crossVectors(n, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
})();
function makePlayer(id, kind = 'o') {
  const MM = kind === 'd' ? MD : kind === 'c' ? MC : M;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skin = new THREE.MeshStandardMaterial({ color: SKIN[id], roughness: .7 });
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  // torso: elliptical column + shoulder capsule (shoulder line along z)
  const torso = add(new THREE.CylinderGeometry(.62, .55, 2.0, 16), MM.jersey, body, 0, 4.15, 0); torso.scale.set(.72, 1, 1.28);
  const sh = add(new THREE.CapsuleGeometry(.46, 1.05, 6, 12), MM.jersey, body, 0, 5.05, 0); sh.rotation.x = Math.PI / 2;
  const trim = add(new THREE.TorusGeometry(.5, .04, 6, 20), MM.trim, body, 0, 5.3, 0); trim.rotation.x = Math.PI / 2; trim.scale.set(.75, 1.4, 1); trim.visible = true;
  add(new THREE.BoxGeometry(1.05, .95, 1.5), M.shorts, body, 0, 3.12, 0);
  // head
  add(new THREE.SphereGeometry(.5, 20, 16), skin, body, .08, 5.95, 0);
  const hair = add(new THREE.SphereGeometry(.53, 20, 12, 0, Math.PI * 2, 0, Math.PI * .56), M.hair, body, .0, 6.0, 0); hair.rotation.z = .12;
  // number on the upper back
  const num = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: numberTexture(id), transparent: true, toneMapped: false }));
  if (kind === 'c') num.visible = false;
  num.quaternion.copy(BASIS); num.position.set(-.5, 4.95, 0); body.add(num);
  // jointed limbs: hip/shoulder group -> knee/elbow group. rotation.z swings in the run plane.
  const seg = (len, r, mat, parent) => add(new THREE.CapsuleGeometry(r, len, 4, 10), mat, parent, 0, -(len / 2 + r) + 0.12, 0);
  const leg = z => {
    const hip = new THREE.Group(); hip.position.set(0, 3.0, z); body.add(hip);
    seg(1.0, .32, skin, hip);
    const knee = new THREE.Group(); knee.position.set(0, -1.45, 0); hip.add(knee);
    seg(1.0, .26, skin, knee);
    add(new THREE.BoxGeometry(.95, .36, .52), M.shoe, knee, .22, -1.4, 0);
    return { hip, knee };
  };
  const arm = z => {
    const sh = new THREE.Group(); sh.position.set(0, 5.2, z); body.add(sh);
    seg(.95, .24, skin, sh);
    const el = new THREE.Group(); el.position.set(0, -1.3, 0); sh.add(el);
    seg(.85, .2, skin, el);
    add(new THREE.SphereGeometry(.27, 12, 10), skin, el, 0, -1.2, 0);
    return { sh, el };
  };
  const legL = leg(.38), legR = leg(-.38), armL = arm(.98), armR = arm(-.98);
  scene.add(root);
  return { id, root, body, legL, legR, armL, armR };
}
const players = Object.fromEntries(ALL.map(id => [id, makePlayer(id, DEF.includes(id) ? 'd' : 'o')]));
const COACH_AT = [-22, 29];
const coach = makePlayer(99, 'c');
coach.root.position.set(COACH_AT[0], 0, COACH_AT[1]); coach.root.rotation.y = Math.PI / 2;
coach.armR.sh.rotation.z = 2.2; coach.armR.el.rotation.z = 0.4; coach.armL.sh.rotation.z = 0.5; coach.armL.el.rotation.z = 1.2;

function posePlayer(P, t) {
  const id = P.id, [x, z] = posOf(id, t), h = headingOf(id, t);
  const sp = Math.hypot(...velOf(id, t)), a = smooth(0.3, 3.2, sp);
  const ph = cumOf(id, t) * 2 * Math.PI / 5.2;
  const jmp = jumpOf(id, t), air = jmp > 0.05;
  P.root.position.set(x, jmp, z); P.root.rotation.y = h;
  P.body.rotation.z = -0.16 * a; P.body.position.y = air ? 0 : 0.12 * Math.abs(Math.sin(ph)) * a;
  // legs: thigh swing + knee bend on the recovering leg
  const swing = air ? -0.35 : Math.sin(ph) * 0.9 * a;
  P.legL.hip.rotation.z = swing; P.legR.hip.rotation.z = -swing;
  const kneeL = air ? -1.1 : -a * (0.2 + 1.0 * Math.max(0, Math.cos(ph)));
  const kneeR = air ? -1.1 : -a * (0.2 + 1.0 * Math.max(0, -Math.cos(ph)));
  P.legL.knee.rotation.z = kneeL; P.legR.knee.rotation.z = kneeR;
  // arms: run swing -> carry/pass (forward) -> shoot (up)
  const aw = Math.max(armsForward(id, t), holderOf(t) === id ? 1 : 0);
  const runSwing = Math.sin(ph) * 0.85 * a * (1 - aw);
  let shL = lerp(0, 0.45, aw) - runSwing, shR = lerp(0, 0.45, aw) + runSwing;
  let elL = lerp(0.15 + 0.9 * a, 1.0, aw), elR = elL;
  if (id === SHOOTER) {
    const up = smooth(GATHER, SHOT.t0, t) * (1 - smooth(SHOT.t0 + 0.05, SHOT.t0 + 0.5, t));
    const flick = smooth(SHOT.t0, SHOT.t0 + 0.12, t) * (1 - smooth(SHOT.t0 + 0.4, SHOT.t0 + 1.0, t));
    const m = Math.max(up, flick);
    shL = shR = lerp(shL, 2.85, m);
    elL = elR = lerp(elL, up > flick ? 0.35 : 0.0 + 0.55 * flick, m);
  }
  P.armL.sh.rotation.z = shL; P.armR.sh.rotation.z = shR;
  P.armL.el.rotation.z = elL; P.armR.el.rotation.z = elR;
}

/* ---------------- ball ---------------- */
function ballTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#d9611f'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
  g.strokeStyle = '#1a0d06'; g.lineWidth = 5;
  g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke();
  for (const x of [0, 256, 512]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (const x of [128, 384]) { g.beginPath(); g.ellipse(x, 128, 70, 128, 0, 0, Math.PI * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 32, 24), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: .6 }));
ball.castShadow = true; scene.add(ball);

/* ---------------- ball-carrier rings (one per player) ---------------- */
const ringMat = () => new THREE.MeshBasicMaterial({ color: 0xe0642a, transparent: true, depthWrite: false, toneMapped: false });
const rings = {};
for (const id of IDS) {
  const m = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.75, 64), ringMat());
  m.rotation.x = -Math.PI / 2; m.position.y = 0.07; m.renderOrder = 3; scene.add(m); rings[id] = m;
}

/* ---------------- pass / shot trails ---------------- */
const tmp = new THREE.Vector3();
function buildTrail(t0, t1, floor, radius) {
  const pts = [], N = 28;
  for (let i = 0; i <= N; i++) {
    ballPos(lerp(t0, t1, i / N), tmp);
    pts.push(new THREE.Vector3(tmp.x, floor ? 0.09 : tmp.y, tmp.z));
  }
  const SEG = 64, geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), SEG, radius, 6, false);
  const mat = new THREE.MeshBasicMaterial({ color: 0xe0642a, transparent: true, toneMapped: false, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 4; mesh.frustumCulled = false;
  mesh.userData = { SEG, t0, t1 }; scene.add(mesh); return mesh;
}
const trails = PASSES.map(p => buildTrail(p.t0, p.t1, true, 0.16));
trails.push(buildTrail(SHOT.t0, SHOT.t1, false, 0.1));
function updateTrails(t) {
  trails.forEach(m => {
    const { SEG, t0, t1 } = m.userData, f = clamp((t - t0) / (t1 - t0));
    m.geometry.setDrawRange(0, Math.floor(f * SEG) * 6 * 6);
    m.visible = f > 0;
    m.material.opacity = 1 - smooth(t1 + 0.25, t1 + 1.1, t);
  });
}


/* =====================================================================
   STORY VISUALS — coach links, goal/scope glow, passing lanes, blocked
   lanes, and the "many teams" finale. All driven by story time t.
   ===================================================================== */
const dashTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 16;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 36, 16);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
function makeLane(color, width = 0.42, dashed = true, y = 0.11) {
  const geo = new THREE.PlaneGeometry(1, width); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  if (dashed) { mat.map = dashTex.clone(); mat.map.wrapS = THREE.RepeatWrapping; mat.map.needsUpdate = true; }
  const m = new THREE.Mesh(geo, mat); m.renderOrder = 5; m.frustumCulled = false; m.visible = false; m.userData.y = y; scene.add(m); return m;
}
function setLane(m, x1, z1, x2, z2, a) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  m.position.set((x1 + x2) / 2, m.userData.y, (z1 + z2) / 2); m.rotation.y = -Math.atan2(dz, dx); m.scale.set(len, 1, 1);
  if (m.material.map) m.material.map.repeat.set(len / 1.7, 1);
  m.material.opacity = a; m.visible = a > 0.01;
}
const coachLanes = IDS.map(() => makeLane(0xcfe0ec, 0.3));
const passLanes = PASSES.map(() => makeLane(0xe0642a, 0.5));
const badLanes = BLOCKED.map(() => makeLane(0xff4d55, 0.55, false));
const badBars = BLOCKED.map(() => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.35, 5), new THREE.MeshBasicMaterial({ color: 0xff4d55, transparent: true, opacity: 0, toneMapped: false }));
  m.renderOrder = 6; m.visible = false; scene.add(m); return m;
});

// court boundary ("scope") strips
const scopeMat = new THREE.MeshBasicMaterial({ color: 0xff8a4d, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
const scopeStrips = [[-41.75, -25, 5.25, -25], [-41.75, 25, 5.25, 25], [-41.75, -25, -41.75, 25], [5.25, -25, 5.25, 25]].map(([x1, z1, x2, z2]) => {
  const horiz = z1 === z2, m = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? x2 - x1 + 0.7 : 0.7, horiz ? 0.7 : z2 - z1 + 0.7), scopeMat);
  m.rotation.x = -Math.PI / 2; m.position.set((x1 + x2) / 2, 0.1, (z1 + z2) / 2); m.renderOrder = 5; scene.add(m); return m;
});
// goal glow
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,170,100,1)'); gr.addColorStop(.35, 'rgba(255,120,50,.45)'); gr.addColorStop(1, 'rgba(255,100,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
})();
const goalGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
goalGlow.position.set(0, 10, 0); goalGlow.renderOrder = 7; scene.add(goalGlow);
const goalFloor = new THREE.Mesh(new THREE.RingGeometry(3.6, 4.2, 64), new THREE.MeshBasicMaterial({ color: 0xff8a4d, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
goalFloor.rotation.x = -Math.PI / 2; goalFloor.position.set(0, 0.12, 0); goalFloor.renderOrder = 5; scene.add(goalFloor);

// step 8: the architecture — one person with a ball, one line down to six agent teams
const ARCH = { cx: -20, userZ: -19, cols: [-30, -10], rows: [-8, 2.5, 13], w: 14, h: 8.4, scored: [true, false, true, false, true, false] };
function blockTex(i) {
  const W = 560, H = 336, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const ok = ARCH.scored[i], col = ok ? '#2dd4bf' : '#ff4d55';
  rr(4, 4, W - 8, H - 8, 26); g.fillStyle = '#0f2c47'; g.fill(); g.lineWidth = 4; g.strokeStyle = ok ? 'rgba(45,212,191,.8)' : 'rgba(255,77,85,.75)'; g.stroke();
  g.fillStyle = '#e8eef2'; g.font = '700 38px "DM Sans",Arial,sans-serif'; g.textBaseline = 'alphabetic'; g.fillText('Agent team ' + (i + 1), 34, 66);
  g.fillStyle = '#8fa6b8'; g.font = '500 26px "DM Sans",Arial,sans-serif'; g.fillText('a different play', 34, 102);
  const roles = ['Plan', 'Drive', 'Pass', 'Find gaps', 'Shoot'], x0 = 56, dx = 112;
  g.strokeStyle = '#4a6a85'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, 176); g.lineTo(x0 + dx * 4, 176); g.stroke();
  roles.forEach((r, k) => {
    const last = k === 4, dead = !ok && k === 3;
    g.fillStyle = dead ? '#ff4d55' : last && ok ? '#2dd4bf' : '#e8eef2'; g.beginPath(); g.arc(x0 + dx * k, 176, 14, 0, 7); g.fill();
    g.fillStyle = '#9db3c4'; g.font = '500 22px "DM Sans",Arial,sans-serif'; g.textAlign = 'center'; g.fillText(r, x0 + dx * k, 222); g.textAlign = 'left';
  });
  rr(34, 252, 200, 54, 27); g.fillStyle = ok ? 'rgba(45,212,191,.18)' : 'rgba(255,77,85,.18)'; g.fill(); g.strokeStyle = col; g.lineWidth = 3; g.stroke();
  g.fillStyle = col; g.font = '700 28px "DM Sans",Arial,sans-serif'; g.fillText(ok ? 'Scored' : 'Dead end', 62, 290);
  g.fillStyle = '#8fa6b8'; g.font = '500 24px "DM Sans",Arial,sans-serif'; g.fillText(ok ? 'points to the next question' : 'learn, try another path', 252, 288);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const manyGroup = new THREE.Group(); scene.add(manyGroup);
const blocks = Array.from({ length: 6 }, (_, i) => {
  const col = i % 2, row = (i / 2) | 0, cx = ARCH.cols[col], cz = ARCH.rows[row];
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ARCH.w, ARCH.h), new THREE.MeshBasicMaterial({ map: blockTex(i), transparent: true, opacity: 0, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(cx, 0.3, cz); m.renderOrder = 4; manyGroup.add(m);
  return { m, cx, cz, col, row };
});
Promise.all(['500 20px','600 20px','700 20px'].map(f => document.fonts.load(f + ' "DM Sans"'))).then(() => blocks.forEach((b, i) => { b.m.material.map = blockTex(i); b.m.material.needsUpdate = true; })).catch(() => {});
const archLines = Array.from({ length: 7 }, () => makeLane(0xcfe0ec, 0.3, false, 0.35));
const archDots = [-8, 2.5, 13].map(z => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ color: 0xe0642a, transparent: true, opacity: 0, toneMapped: false })); d.rotation.x = -Math.PI / 2; d.position.set(ARCH.cx, 0.42, z); d.renderOrder = 6; scene.add(d); return d; });
const userBall = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.6, 24, 18), ball.material); userBall.visible = false; scene.add(userBall);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x0a1e30, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
veil.rotation.x = -Math.PI / 2; veil.position.set(-22, 0.2, 0); veil.renderOrder = 3; manyGroup.add(veil);
manyGroup.visible = false;
const coachHead = new THREE.Vector3();

/* =====================================================================
   DOM: copy, beats, ticks, legend
   ===================================================================== */
const $ = id => document.getElementById(id);
$('eyebrow').textContent = COPY.eyebrow; $('heading').textContent = COPY.heading; $('sub').textContent = COPY.sub;
const beatsEl = $('beats');
CHAPTERS.forEach(c => {
  const el = document.createElement('p'); el.className = 'beat'; el.style.opacity = 0;
  el.innerHTML = `<span class="step">Step ${CHAPTERS.indexOf(c) + 1}</span>` + c.text.split(' ').map(w => `<span class="w">${w} </span>`).join('') + `<span class="bd">${c.body}</span>`;
  beatsEl.appendChild(el); c.el = el; c.words = [...el.querySelectorAll('.w')]; c.bd = el.querySelector('.bd');
});
const ticksEl = $('ticks');
CHAPTERS.forEach((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', `Line ${i + 1} of ${CHAPTERS.length}`);
  b.innerHTML = '<i></i>'; b.addEventListener('click', () => scrollToScreens(c.S + 0.01)); ticksEl.appendChild(b); c.tick = b.firstChild;
});
const legendItems = [...document.querySelectorAll('#legend span')];

/* =====================================================================
   Scroll plumbing
   ===================================================================== */
const hero = $('hero');
document.documentElement.style.setProperty('--screens', TOTAL_SCREENS.toFixed(2));
const heroTop = () => hero.getBoundingClientRect().top + scrollY;
const scrollToScreens = (S, smoothly = true) => scrollTo({ top: heroTop() + S * innerHeight, behavior: smoothly ? 'smooth' : 'instant' });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

let auto = false, autoY = 0;
const btnAuto = $('btnAuto');
function setAuto(v) {
  auto = v; autoY = scrollY;
  btnAuto.querySelector('span').textContent = v ? 'Pause' : 'Auto-play';
  btnAuto.querySelector('svg').innerHTML = v ? '<path d="M4 2v8M8 2v8"/>' : '<path d="M3 2l7 4-7 4z"/>';
}
btnAuto.addEventListener('click', () => { if (!auto && (scrollY - heroTop()) / innerHeight >= TOTAL_SCREENS - 0.3) scrollToScreens(0, false); setAuto(!auto); });
$('btnSkip').addEventListener('click', () => { setAuto(false); scrollToScreens(TOTAL_SCREENS); });
for (const ev of ['wheel', 'touchstart', 'keydown']) addEventListener(ev, e => { if (auto && !e.target.closest?.('.ui')) setAuto(false); }, { passive: true });

/* =====================================================================
   Frame loop
   ===================================================================== */
const params = new URLSearchParams(location.search);
let forcedT = params.has('t') ? parseFloat(params.get('t')) : null;     // ?t=5.2 freezes the story clock (for screenshots)
let forcedS = null;
window.lsi = { forceS: v => { forcedS = v; }, canvas, seek: v => { forcedT = v; }, release: () => { forcedT = null; }, get t() { return tDisp; }, TOTAL_SCREENS, T_END, setAuto };

let tDisp = 0, tTarget = 0, lastNow = performance.now(), mouse = { x: 0, y: 0 }, mouseS = { x: 0, y: 0 };
addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });
let W = 0, H = 0;
function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  renderer.setSize(W, H, false);
  cam.aspect = W / H;
  cam.setViewOffset(W, H, W > 900 ? -0.17 * W : 0, W > 900 ? 0 : -0.1 * H, W, H);
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const camP = new THREE.Vector3(), camL = new THREE.Vector3();
function updateCamera(t, dt) {
  const k = sampleKeys(CAM, t);
  const aspectK = clamp(1.35 / cam.aspect, 1, 2.3);
  camL.set(k[3], k[4], k[5]);
  camP.set(k[0], k[1], k[2]).sub(camL).multiplyScalar(aspectK).add(camL);
  mouseS.x = damp(mouseS.x, mouse.x, 3, dt); mouseS.y = damp(mouseS.y, mouse.y, 3, dt);
  camP.x += mouseS.x * 2.2 + Math.sin(performance.now() / 3200) * 0.7; camP.y += Math.sin(performance.now() / 4100) * 0.5;
  camP.z += mouseS.y * 0 ; camP.z += mouseS.y * 1.6; camL.x += mouseS.x * 0.8;
  // keep +x to the right when looking down; blend to world-up as the view tilts toward the horizon
  const dy = (camL.y - camP.y) / camP.distanceTo(camL);
  const w = smooth(-0.95, -0.55, dy);
  cam.up.set(0, w, -(1 - w)).normalize();
  cam.position.copy(camP); cam.lookAt(camL);
}

function updateDom(S, t) {
  // opening copy fades as soon as scrolling starts
  $('opening').style.opacity = String(1 - smooth(0.02, 0.32, S)); $('openfade').style.opacity = String(1 - smooth(0.02, 0.4, S));
  $('hintScroll').classList.toggle('gone', S > 0.08);
  CHAPTERS.forEach((c, i) => {
    const local = (S - c.S) / c.screens;                         // 0..1 over the chapter
    const inV = smooth(-0.02, 0.06, local) * (1 - smooth(0.9, 1.0, local));
    const rev = clamp(local / 0.62) * (c.words.length + 1.5);
    c.el.style.opacity = i === CHAPTERS.length - 1 ? smooth(-0.02, 0.06, local) : inV;
    c.words.forEach((w, j) => { w.style.opacity = clamp(rev - j) * (.35 + .65 * clamp(rev - j - .5)); w.style.transform = `translateY(${(1 - clamp(rev - j)) * 6}px)`; });
    c.bd.style.opacity = smooth(0.35, 0.7, local); c.bd.style.transform = `translateY(${(1 - smooth(0.35, 0.7, local)) * 8}px)`;
    c.tick.style.width = (clamp(local) * 100) + '%';
  });
  const cur = CHAPTERS.reduce((a, c, i) => S >= c.S - 0.001 ? i + 1 : a, 0);
  legendItems.forEach(l => l.classList.toggle('on', +l.dataset.at === cur));
}

const ballV = new THREE.Vector3();
/* =====================================================================
   ON-COURT WORDING: role tags on players, handoff callout on the ball,
   Goal/Scope tags and a live "agent run" log. All pure functions of t.
   ===================================================================== */
const ROLE = { 9: 'Plan', 3: 'Drive', 5: 'Pass', 7: 'Find gaps', 4: 'Verify', 11: 'Shoot' };
const stageEl = document.getElementById('stage');
const labelLayer = document.createElement('div'); labelLayer.className = 'labels'; labelLayer.setAttribute('aria-hidden', 'true');
stageEl.appendChild(labelLayer);
const mkTag = (cls, html) => { const d = document.createElement('div'); d.className = 'tag ' + cls; d.innerHTML = html; labelLayer.appendChild(d); return d; };
const roleTags = Object.fromEntries(IDS.map(id => [id, mkTag('role', ROLE[id])]));
const handTag = mkTag('hand', '');
const goalTag = mkTag('note', '<b>Goal</b> the finished task');
const scopeTag = mkTag('note', '<b>Scope</b> stay inside the lines');
const coachTag = mkTag('note', '<b>Coach</b> you');
const ctxTag = mkTag('note', '<b>Context</b> every touch, kept');
const deadTags = BLOCKED.map(() => mkTag('bad', '<b>Dead end</b>'));
const openTag = mkTag('note', '<b>Open look</b> another path works');
const doneTag = mkTag('note', '<b>Task done</b> the result is delivered');
let coachMode = 0;
const LOG = [{ t: 0.3, who: 'Coach', what: 'Skills, prompts and tools loaded' }];
PASSES.forEach((p, i) => LOG.push({ t: p.t1, who: `${ROLE[p.from]} → ${ROLE[p.to]}`, what: `Handoff · context carried: ${i + 1}` }));
BLOCKED.forEach(b => LOG.push({ t: b.t, who: `${ROLE[b.from]} → ${ROLE[b.to]}`, what: 'Dead end · lane blocked, learn from it' }));
LOG.push({ t: SHOT.t1, who: ROLE[SHOOTER], what: 'Result delivered · task done', done: true });
LOG.sort((a, b) => a.t - b.t);
const logEl = document.getElementById('runlog');
logEl.innerHTML = '<div class="rl-head"><span class="rl-dot"></span>Live agent run<em id="rlActive"></em></div><div class="rl-rows">' +
  LOG.map(l => `<div class="rl-row${l.done ? ' done' : ''}"><b>${l.who}</b><span>${l.what}</span></div>`).join('') +
  '</div><div class="rl-ctx"><span>Context</span><div>' + PASSES.map(() => '<i></i>').join('') + '</div></div>';
const logRows = [...logEl.querySelectorAll('.rl-row')], logPips = [...logEl.querySelectorAll('.rl-ctx i')], rlActive = document.getElementById('rlActive');
let logN = -1, logAct = '';
const _pv = new THREE.Vector3();
function place(el, x, y, z, dx, dy, a) {
  _pv.set(x, y, z).project(cam);
  const W = renderer.domElement.clientWidth, H = renderer.domElement.clientHeight;
  const ok = _pv.z < 1 && a > 0.01;
  el.style.opacity = ok ? a : 0;
  if (ok) el.style.transform = `translate(${(_pv.x * .5 + .5) * W + dx}px,${(-_pv.y * .5 + .5) * H + dy}px) translate(-50%,-100%)`;
}
let lastPass = -2;
const _cw = new THREE.Vector3(), _ctx = new THREE.Vector3();
function updateLabels(t, S) {
  cam.updateMatrixWorld();
  const base = smooth(0.7, 1.2, t) * (1 - smooth(SHOT.t1 - 0.2, SHOT.t1 + 0.5, t));
  const hold = holderOf(t);
  const cs = coachScale(t), fly = smooth(0.8, 1.7, t);
  for (const id of IDS) {
    const [x, z] = posOf(id, t), el = roleTags[id];
    el.classList.toggle('has', id === hold && t > 2.9);
    _cw.set(lerp(COACH_AT[0], x, fly), lerp(7.5, 7.6 + jumpOf(id, t), fly), lerp(COACH_AT[1], z, fly));
    place(el, _cw.x, _cw.y, _cw.z, 0, -4, base * smooth(0.7, 1.0, t) * (id === SHOOTER ? 1 : 1 - smooth(8.9, 9.4, t)));
  }
  const cp = coachPos(t);
  place(coachTag, cp[0], 8.6 * cs, cp[1], 0, -4, cs > 0.4 ? clamp(cs) * smooth(0.5, 0.9, t) * (1 - smooth(10.9, 11.3, t) * 0) : 0);
  // average of the chain of touches: where the "Context" ribbon sits
  _ctx.set(0, 0, 0); for (const id of [9, 3, 5, 7, 4]) { const q = posOf(id, 6); _ctx.x += q[0] / 5; _ctx.z += q[1] / 5; }
  place(ctxTag, _ctx.x, 0.3, _ctx.z, 0, 0, smooth(4.9, 5.3, t) * (1 - smooth(6.1, 6.5, t)));
  BLOCKED.forEach((b, i) => {
    const q = posOf(b.from, b.t), r = posOf(b.to, b.t);
    place(deadTags[i], (q[0] + r[0]) / 2, 0.3, (q[1] + r[1]) / 2, i ? 54 : -58, -10, smooth(b.t - 0.1, b.t + 0.3, t) * (1 - smooth(8.4, 8.9, t)));
  });
  { const q = posOf(SHOOTER, 8.9); place(openTag, q[0], 8.6, q[1], 0, -26, smooth(8.7, 9.1, t) * (1 - smooth(9.9, 10.2, t))); }
  place(doneTag, 0, 12.4, 0, -46, -8, smooth(10.35, 10.65, t) * (1 - smooth(10.9, 11.3, t)));
  if ((t > 9) !== !!coachMode) { coachMode = t > 9 ? 1 : 0; coachTag.innerHTML = coachMode ? '<b>You</b> one person, one ball, many teams' : '<b>Coach</b> you'; }
  // handoff callout rides with the ball during each pass
  let pi = -1;
  PASSES.forEach((p, i) => { if (t > p.t0 - 0.2 && t < p.t1 + 0.7) pi = i; });
  if (pi >= 0) {
    const p = PASSES[pi];
    if (pi !== lastPass) { handTag.innerHTML = `<b>Handoff</b> ${ROLE[p.from]} → ${ROLE[p.to]}<small>+ context carried</small>`; lastPass = pi; }
    const a = smooth(p.t0 - 0.2, p.t0 + 0.1, t) * (1 - smooth(p.t1 + 0.2, p.t1 + 0.7, t));
    place(handTag, ballV.x, ballV.y, ballV.z, 0, 78, a);
  } else handTag.style.opacity = 0;
  const ga = smooth(1.7, 2.1, t) * (1 - smooth(3.0, 3.4, t));
  place(goalTag, 0, 11.4, 0, -40, -6, ga);
  place(scopeTag, -14, 0, -25.4, 0, -4, ga);
  // live log
  const n = LOG.reduce((c, l) => t >= l.t ? c + 1 : c, 0);
  const act = t >= SHOT.t1 ? 'Task done' : ROLE[hold] || '';
  if (n !== logN) { logRows.forEach((r, i) => r.classList.toggle('on', i < n && i >= n - 2)); logN = n; }
  const pd = PASSES.filter(p => t >= p.t1).length; logPips.forEach((p, i) => p.classList.toggle('on', i < pd));
  if (act !== logAct) { rlActive.textContent = act ? ' · ' + act : ''; logAct = act; }
  logEl.style.opacity = smooth(0.3, 0.7, S);
}

function coachScale(t) { return smooth(0.3, 0.9, t) * (1 - smooth(4.0, 4.6, t)) + 1.5 * smooth(10.4, 10.9, t); }
function coachPos(t) { return t > 9 ? [ARCH.cx, ARCH.userZ] : COACH_AT; }
const lanePulse = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
function updateStory(t) {
  // coach + dotted lines to every player (step 1)
  const cs = coachScale(t), cp = coachPos(t);
  coach.root.visible = cs > 0.02; coach.root.scale.setScalar(Math.max(0.01, cs)); coach.root.position.set(cp[0], 0, cp[1]);
  coach.root.rotation.y = t > 9 ? 0 : Math.PI / 2;
  // goal glow (step 2) and again on the swish (step 7)
  const gl = Math.max(lanePulse(t, 1.6, 2.1, 3.0, 3.5) * (0.65 + 0.35 * Math.sin(t * 9)), smooth(SHOT.t1 - 0.05, SHOT.t1 + 0.1, t) * (1 - smooth(10.8, 11.4, t)));
  goalGlow.material.opacity = clamp(gl); goalGlow.scale.setScalar(7 + 5 * gl); goalFloor.material.opacity = clamp(gl) * 0.9;
  // scope: the court lines light up (step 2)
  scopeMat.opacity = lanePulse(t, 2.1, 2.6, 3.2, 3.9) * 0.95;
  // blocked lanes (step 5), staying visible but faded afterwards (step 6)
  BLOCKED.forEach((b, i) => {
    const a = posOf(b.from, b.t), c = posOf(b.to, b.t), k = smooth(b.t - 0.15, b.t + 0.25, t) * (1 - 0.85 * smooth(7.2, 7.7, t)) * (1 - smooth(10.0, 10.5, t));
    setLane(badLanes[i], a[0], a[1], c[0], c[1], k * 0.85);
    const bar = badBars[i]; bar.position.set((a[0] + c[0]) / 2, 0.3, (a[1] + c[1]) / 2); bar.rotation.y = -Math.atan2(c[1] - a[1], c[0] - a[0]);
    bar.material.opacity = k; bar.visible = k > 0.02;
  });
  // step 8: architecture — one person with a ball, one line, six teams
  const mv = smooth(10.5, 11.0, t); manyGroup.visible = mv > 0.01; veil.material.opacity = mv * 0.96;
  coach.root.rotation.y = t > 9 ? -Math.PI / 2 : Math.PI / 2;
  const hold8 = t > 9;
  coach.armL.sh.rotation.z = hold8 ? 0.5 : 0.5; coach.armR.sh.rotation.z = hold8 ? 0.5 : 2.2; coach.armR.el.rotation.z = hold8 ? 1.1 : 0.4; coach.armL.el.rotation.z = 1.1;
  userBall.visible = t > 10.5; userBall.position.set(cp[0], 4.3 * cs, cp[1] + 1.4 * cs); userBall.scale.setScalar(Math.max(0.01, cs / 1.5));
  const trunkA = smooth(10.9, 11.3, t);
  const zs = ARCH.rows;
  setLane(archLines[0], ARCH.cx, ARCH.userZ + 3.2, ARCH.cx, zs[2], trunkA * 0.9);
  blocks.forEach((b, i) => {
    const k = smooth(11.1 + i * 0.12, 11.5 + i * 0.12, t); b.m.material.opacity = k;
    const inner = b.col === 0 ? ARCH.cols[0] + ARCH.w / 2 : ARCH.cols[1] - ARCH.w / 2;
    setLane(archLines[1 + i], ARCH.cx, b.cz, inner, b.cz, k * 0.9);
  });
  archDots.forEach(d => { d.material.opacity = trunkA; });
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
  const y0 = heroTop();
  if (auto) {
    autoY += innerHeight * 0.17 * dt; scrollTo(0, Math.max(autoY, y0));
    if ((autoY - y0) / innerHeight >= TOTAL_SCREENS - 0.02) setAuto(false);
  }
  const S = forcedS ?? (scrollY - y0) / innerHeight;
  tTarget = forcedT ?? storyAt(clamp(S, 0, TOTAL_SCREENS));
  tDisp = forcedT != null ? tTarget : (reduce ? tTarget : damp(tDisp, tTarget, 7, dt));
  const t = clamp(tDisp, 0, T_END);

  for (const id of ALL) posePlayer(players[id], t);
  DEF.forEach(id => { players[id].root.visible = t > 5.7 && t < 10.7; });
  IDS.forEach(id => { players[id].root.visible = t < 10.9; });
  ball.visible = t < 10.9; hoop.visible = t < 10.9; goalFloor.visible = t < 10.9;
  updateStory(t);
  ballPos(t, ballV); ball.position.copy(ballV);
  const speed = Math.hypot(...velOf(holderOf(t) > 0 ? holderOf(t) : 9, t));
  ball.rotation.x = t * 5.2; ball.rotation.z = t * 3.1;
  for (const id of IDS) {
    const w = ringWeight(id, t), [x, z] = posOf(id, t), r = rings[id];
    r.position.x = x; r.position.z = z; r.visible = w > 0.01; r.material.opacity = w * 0.95;
    r.scale.setScalar(1 + 0.08 * Math.sin(now / 260) + (1 - w) * 0.5);
  }
  updateTrails(t);
  if (t >= 10.9) trails.forEach(m => { m.visible = false; });
  if (t >= 10.9) IDS.forEach(id => { rings[id].visible = false; });
  // net ripple when the ball passes through, then damped wobble
  const nt = t - SHOT.t1, bump = nt < -0.1 ? 0 : (nt < 0.2 ? smooth(-0.1, 0.12, nt) : Math.exp(-(nt - 0.2) * 5) * Math.cos((nt - 0.2) * 22) * 0.9 + 0.05 * 0);
  net.scale.set(1 + 0.18 * bump, 1 + 0.35 * bump, 1 + 0.18 * bump);
  rim.position.y = 10 - 0.03 * Math.max(0, bump) * Math.exp(-Math.max(0, nt) * 6);
  bandTex.offset.x = (now / 1000) * 0.0012;
  updateCamera(t, dt);
  updateDom(S, t);
  updateLabels(t, S);
  renderer.render(scene, cam);
}
requestAnimationFrame(frame);
document.fonts?.ready?.then(resize);

if (params.has('record')) import('./record.js');
