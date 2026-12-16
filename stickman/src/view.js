/* ======================================================================
   DRAWING, INPUT AND SOUND
   ====================================================================== */
const canvas = document.getElementById('stage'); let ctx = canvas.getContext('2d');
const INK = '#15211f', FAR = '#4a625c',
      TAPE = '#f4bd22', PAPER = '#fffaf0', HOT = '#e2472a', CRATE = '#d99a55', CRATE_D = '#a96d31';
/* each arena's colours, and whatever's behind it all */
const THEMES = {
  workshop: { wall: '#c4dbd0', line: '#afcabd', mass: '#234a42', top: '#2f5d53', text: '#86a89a' },
  ring: { wall: '#e8d9c3', line: '#dac7ab', mass: '#3b3a52', top: '#58567a', text: '#b59d78', back: ringBack },
  rooftops: { wall: '#c9bfd8', line: '#bcb0cf', mass: '#4a3550', top: '#6a4d70', text: '#8f7fa6', back: skyline },
  treehouse: { wall: '#cfe3b8', line: '#bfd6a4', mass: '#5b4027', top: '#7c5a37', text: '#8ba66c', back: woods },
};
let WALL, WALL_LINE, MASS, MASS_HI, theme, tops = [];
function dress() { theme = THEMES[ARENA.id] || THEMES.workshop; WALL = theme.wall; WALL_LINE = theme.line; MASS = theme.mass; MASS_HI = theme.top; document.documentElement.style.setProperty('--wall', WALL); document.documentElement.style.setProperty('--mass', MASS); topsOf(); }
/* every stretch of surface that can be walked on, which reads a little lighter */
function topsOf() {
  tops = []; const S = SOLIDS.filter(s => s.kind !== 'wall' && s.kind !== 'ceiling'), xs = [...new Set(S.flatMap(s => [s.x0, s.x1]).map(x => +clamp(x, 0, WORLD.w).toFixed(4)))].sort((a, b) => a - b);
  for (const s of S) for (let i = 0; i < xs.length - 1; i++) { const m = (xs[i] + xs[i + 1]) / 2; if (m < s.x0 || m > s.x1 || S.some(o => o !== s && m > o.x0 && m < o.x1 && o.y0 <= s.y1 + 0.001 && o.y1 > s.y1)) continue; const l = tops.at(-1); if (l && l.y === s.y1 && Math.abs(l.x1 - xs[i]) < 1e-3) l.x1 = xs[i + 1]; else tops.push({ x0: xs[i], x1: xs[i + 1], y: s.y1 }); }
}
function ringBack() {                                          // ropes, posts and a couple of spotlights
  ctx.fillStyle = 'rgba(255,250,240,.35)'; for (const [x, a] of [[4.2, 0.9], [9.2, -0.9]]) { ctx.beginPath(); ctx.moveTo(X(x - 0.15), Y(WORLD.h)); ctx.lineTo(X(x + 0.15), Y(WORLD.h)); ctx.lineTo(X(x + a + 1.9), Y(0.66)); ctx.lineTo(X(x + a - 1.9), Y(0.66)); ctx.fill(); }
  ctx.lineCap = 'round'; for (const [y, c] of [[1.15, '#d8694f'], [1.6, '#fffaf0'], [2.05, '#5f7fb8']]) { ctx.strokeStyle = c; ctx.lineWidth = S * 0.045; ctx.beginPath(); ctx.moveTo(X(3.62), Y(y)); ctx.quadraticCurveTo(X(6.7), Y(y - 0.05), X(9.78), Y(y)); ctx.stroke(); } ctx.fillStyle = '#8d8494'; for (const x of [3.56, 9.72]) ctx.fillRect(X(x), Y(2.2), S * 0.12, 1.56 * S);
}
function skyline() {                                           // the rest of the city, and the moon
  ctx.fillStyle = '#f3ead2'; ctx.beginPath(); ctx.arc(X(11.3), Y(6.2), S * 0.55, 0, TAU); ctx.fill(); for (const [x, w, h, k] of [[0.2, 1.7, 5.1, 0], [2.2, 1.2, 4.2, 1], [3.7, 1.9, 5.7, 2], [5.9, 1.3, 3.7, 3], [7.4, 1.7, 4.9, 4], [9.4, 1.4, 4.1, 5], [11, 2.2, 5.2, 6]]) {
    ctx.fillStyle = k % 2 ? '#b8abcb' : '#b1a3c6'; ctx.fillRect(X(x), Y(h), w * S, h * S); ctx.fillStyle = '#f4dfa0'; for (let i = 0; i < Math.floor(w / 0.42); i++) for (let j = 0; j < Math.floor(h / 0.62); j++) if ((i * 7 + j * 5 + k * 3) % 4 === 0) ctx.fillRect(X(x + 0.16 + i * 0.42), Y(h - 0.25 - j * 0.62), S * 0.17, S * 0.24); }
}
function woods() {                                             // two trunks and a lot of leaves
  ctx.fillStyle = '#b98f63'; for (const [x, w] of [[0.75, 0.8], [6.45, 0.7], [12.3, 0.8]]) { ctx.beginPath(); ctx.moveTo(X(x - 0.18), Y(0)); ctx.quadraticCurveTo(X(x + 0.05), Y(2), X(x), Y(WORLD.h)); ctx.lineTo(X(x + w), Y(WORLD.h)); ctx.quadraticCurveTo(X(x + w - 0.05), Y(2), X(x + w + 0.18), Y(0)); ctx.fill(); }
  for (const [x, y, r, c] of [[0.6, 7, 1.5, 0], [2.6, 7.3, 1.2, 1], [4.6, 7.5, 1.1, 0], [6.8, 7.1, 1.6, 1], [9, 7.5, 1.2, 0], [10.9, 7.3, 1.1, 1], [12.8, 7, 1.5, 0]]) { ctx.fillStyle = c ? '#a9cc85' : '#9ac277'; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; ctx.moveTo(X(x), Y(y)); ctx.arc(X(x + Math.cos(a) * r * 0.75), Y(y + Math.sin(a) * r * 0.5), r * 0.45 * S, 0, TAU); } ctx.fill(); ctx.beginPath(); ctx.ellipse(X(x), Y(y), r * S * 0.95, r * S * 0.8, 0, 0, TAU); ctx.fill(); }
}
const FONT = '"Caveat Brush", "Marker Felt", "Comic Sans MS", cursive';
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const sim = createSim(planck);
/* Everything below draws `man` and `brain`: whoever is being drawn right now. */
const LOOKS = [{ ink: INK, far: FAR, shout: HOT, rest: { calm: [0.78, 1, 0.1, 0.05, 0.46, 0, -0.12] }, brow: 0.5 },      // `rest`: his face when nothing's going on. `brow`: one eyebrow always a bit raised
  { ink: '#2a3c96', far: '#7583bd', shout: '#3a4fc0', tuft: true, rest: { calm: [1.12, 1.1, -0.1, 0.45, 0.72, 0, 0.95] } }];
let man = sim.men[0], brain = man.B, me = null; const people = new Map();
function be(m) { man = m; brain = m.B; me = people.get(m); if (!me) people.set(m, me = { look: LOOKS[m.id % LOOKS.length], turn: m.f, F: [...MOODS.calm], gaze: { x: 0, y: 0 }, blinkAt: 2, bubble: { x: 0, y: 0, key: null } }); return me; }
/* the one the buttons are about: whoever you're holding, else the one nearest the cursor, else the first */
const main = () => sim.grab && sim.grab.part ? sim.grab.part.man : sim.men[0];
let W = 0, H = 0, S = 100, camX = 0, camY = 0, dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
  canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  S = Math.max(Math.min(W / WORLD.w, H / (WORLD.h + 0.35)), 64);   // small screens follow him instead of shrinking him
}
addEventListener('resize', resize); resize();
const X = x => (x - camX) * S, Y = y => H - (y - camY) * S;
function camera(snap) {
  const who = sim.grab && sim.grab.part ? [sim.grab.part.man] : sim.men, xs = who.map(m => m.B.com.x), wide = Math.max(...xs) - Math.min(...xs) > W / S * 0.8, p = wide ? who[0].B.com : { x: xs.reduce((a, b) => a + b, 0) / xs.length, y: Math.max(...who.map(m => m.B.com.y)) }, vw = W / S, vh = H / S, spanX = WORLD.w, spanY = WORLD.h + 0.35;
  const tx = vw >= spanX ? (spanX - vw) / 2 : clamp(p.x - vw / 2, 0, spanX - vw);
  const ty = vh >= spanY ? -0.35 - (vh - spanY) / 2 : clamp(p.y - vh * 0.42, -0.35, WORLD.h - vh);
  const k = snap ? 1 : 0.08; camX += (tx - camX) * k; camY += (ty - camY) * k;
}
camera(true);

/* ---------- the room ---------- */
function drawRoom() {
  ctx.fillStyle = WALL; ctx.fillRect(0, 0, W, H);
  // height marks: one line per metre, so a fall has a size
  ctx.strokeStyle = WALL_LINE; ctx.lineWidth = 1.5; for (let m = 1; m < WORLD.h; m++) { ctx.beginPath(); ctx.moveTo(X(0), Y(m)); ctx.lineTo(X(WORLD.w), Y(m)); ctx.stroke(); }
  if (theme.back) theme.back();
  ctx.fillStyle = theme.text; ctx.font = `${Math.max(13, S * 0.17)}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; for (let m = 1; m < WORLD.h; m++) ctx.fillText(m + ' m', X(ARENA.marks), Y(m) - 2);
  ctx.fillStyle = MASS;
  ctx.fillRect(0, Y(0), W, H); ctx.fillRect(0, 0, Math.max(0, X(0)), H); ctx.fillRect(X(WORLD.w), 0, W, H); if (Y(WORLD.h) > 0) ctx.fillRect(0, 0, W, Y(WORLD.h));
  for (const s of ARENA.solids) { ctx.fillRect(X(s.x0), Y(s.y1), (s.x1 - s.x0) * S + 1, (s.y1 - s.y0) * S + (s.kind === 'platform' ? 0 : 3)); if (s.x0 <= 0) ctx.fillRect(X(0) - 2, Y(s.y1), 4, (s.y1 - s.y0) * S + (s.y0 ? 0 : 2)); }
  ctx.fillStyle = MASS_HI; const t = Math.max(3, S * 0.05); for (const o of tops) ctx.fillRect(X(o.x0), Y(o.y), (o.x1 - o.x0) * S + 1, t);
  // hazard tape marks every edge he can grab
  for (const L of LEDGES) {
    const len = 0.55, h = 0.075, x0 = L.out > 0 ? L.x - len : L.x;
    ctx.save(); ctx.beginPath(); ctx.rect(X(x0), Y(L.y), len * S, h * S); ctx.clip();
    ctx.fillStyle = TAPE; ctx.fillRect(X(x0), Y(L.y), len * S, h * S); ctx.fillStyle = INK;
    for (let i = -1; i < 7; i++) { const a = X(x0) + i * 0.1 * S; ctx.beginPath(); ctx.moveTo(a, Y(L.y)); ctx.lineTo(a + 0.05 * S, Y(L.y)); ctx.lineTo(a, Y(L.y - h)); ctx.lineTo(a - 0.05 * S, Y(L.y - h)); ctx.fill(); }
    ctx.restore();
  }
}
function drawRopes() {
  ctx.lineCap = ctx.lineJoin = 'round'; for (const r of [...sim.ropes, ...sim.fallen]) {
    const line = () => { ctx.beginPath(); ctx.moveTo(X(r.pts[0].x), Y(r.pts[0].y)); for (let i = 1; i < r.pts.length - 1; i++) { const p = r.pts[i], q = r.pts[i + 1]; ctx.quadraticCurveTo(X(p.x), Y(p.y), X((p.x + q.x) / 2), Y((p.y + q.y) / 2)); } ctx.lineTo(X(r.b.x), Y(r.b.y)); ctx.stroke(); };
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(5, S * 0.066); line(); ctx.strokeStyle = r === menuRope || ropeDrag && ropeDrag.r === r ? '#ffd98a' : '#d9b27a'; ctx.lineWidth = Math.max(2.6, S * 0.038); line(); ctx.strokeStyle = '#a87c43'; ctx.lineWidth = Math.max(1, S * 0.012); ctx.setLineDash([S * 0.05, S * 0.06]); line(); ctx.setLineDash([]);
    if (r.a) knot(r.a.x, r.a.y); if (!r.free) knot(r.b.x, r.b.y); else for (const e of r.a ? [r.b] : [r.pts[0], r.b]) { ctx.fillStyle = '#d9b27a'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, S * 0.018); ctx.beginPath(); ctx.arc(X(e.x), Y(e.y), Math.max(3.5, S * 0.048), 0, TAU); ctx.fill(); ctx.stroke(); }      // a loose end is only a knot in the rope
  }
  if (laying) { const p = laying, q = ptr.active ? ptr : p; ctx.strokeStyle = HOT; ctx.lineWidth = Math.max(2.5, S * 0.035); ctx.setLineDash([S * 0.1, S * 0.08]); ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.lineTo(X(q.x), Y(q.y)); ctx.stroke(); ctx.setLineDash([]); knot(p.x, p.y); if (ptr.active) knot(q.x, q.y); }
}
function knot(x, y) { ctx.fillStyle = TAPE; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.6, S * 0.024); ctx.beginPath(); ctx.arc(X(x), Y(y), Math.max(5, S * 0.07), 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X(x), Y(y), Math.max(1.5, S * 0.02), 0, TAU); ctx.fill(); }
const isLadder = b => b.getUserData().ladder, isBalloon = b => b.getUserData().balloon;
const drawProps = () => { for (const b of sim.props) if (isLadder(b)) drawLadder(b); for (const b of sim.props) if (!b.getUserData().food && !sim.men.some(m => m.B.carry === b) && !isLadder(b) && !isBalloon(b)) b.getUserData().tramp ? drawTramp(b) : drawProp(b); };
const HUES = [HOT, '#3f8fc0', TAPE];
function drawLadder(b) {
  const u = b.getUserData(), p = b.getPosition(), w = u.hw * S, h = u.hh * S; ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(-b.getAngle());
  ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = S * 0.075; const rails = () => { ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * w * 0.88, -h); ctx.lineTo(s * w * 0.88, h); } ctx.stroke(); }, rungs = () => { ctx.beginPath(); for (let y = h - S * 0.28; y > -h + 4; y -= S * 0.28) { ctx.moveTo(-w * 0.8, y); ctx.lineTo(w * 0.8, y); } ctx.stroke(); };
  rails(); ctx.lineWidth = S * 0.058; rungs(); ctx.strokeStyle = TAPE; ctx.lineWidth = S * 0.026; rungs(); ctx.lineWidth = S * 0.04; rails();
  ctx.restore();
  if (u.hook) { const L = u.hook; ctx.strokeStyle = INK; ctx.lineWidth = S * 0.045; ctx.beginPath(); ctx.moveTo(X(p.x - L.out * u.hw * 0.88), Y(L.y + 0.12)); ctx.lineTo(X(L.x - L.out * 0.1), Y(L.y + 0.12)); ctx.lineTo(X(L.x - L.out * 0.1), Y(L.y + 0.015)); ctx.stroke(); }
}
function drawTramp(b) {
  const u = b.getUserData(), p = b.getPosition(), w = 0.74 * S, h = u.hh * S, d = Math.min(u.sag, 0.4) * S; ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(-b.getAngle()); ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = S * 0.075; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * w, -h); ctx.lineTo(s * w, h - 3); ctx.moveTo(s * w * 0.45, -h + 4); ctx.lineTo(s * w * 0.58, h - 3); } ctx.stroke();
  ctx.lineWidth = S * 0.05; ctx.beginPath(); ctx.moveTo(-w * 0.86, -h); ctx.quadraticCurveTo(0, -h + d * 2, w * 0.86, -h); ctx.stroke();
  ctx.lineWidth = S * 0.1; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(s * w * 1.03, -h); ctx.lineTo(s * w * 0.84, -h); } ctx.stroke(); ctx.strokeStyle = '#3f8fc0'; ctx.lineWidth = S * 0.055; ctx.stroke(); ctx.restore();
}
/* the string is a little rope of its own, only for show */
const ropes = new Map();
function drawBalloons(dt) {
  for (const b of ropes.keys()) if (!sim.props.includes(b)) ropes.delete(b);
  for (const b of sim.props) if (isBalloon(b)) {
    const q = b.getPosition(), u = b.getUserData(), owner = sim.men.find(m => m.B.bal.includes(b)), L = 0.95, N = 9, top = { x: q.x, y: q.y - u.r - 0.03 }; let R = ropes.get(b);
    if (!R || hyp(R[0].x - top.x, R[0].y - top.y) > 1.5) { R = Array.from({ length: N + 1 }, (_, i) => ({ x: top.x, y: top.y - i * L / N, px: top.x, py: top.y - i * L / N })); ropes.set(b, R); }
    const h = owner ? owner.handPos(0) : null;
    for (const p of R) { const vx = (p.x - p.px) * 0.94, vy = (p.y - p.py) * 0.94; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - 5 * dt * dt; }
    for (let k = 0; k < 10; k++) { R[0].x = top.x; R[0].y = top.y; if (h) { R[N].x = h.x; R[N].y = h.y; } for (let i = 0; i < N; i++) { const a = R[i], c = R[i + 1], dx = c.x - a.x, dy = c.y - a.y, d = hyp(dx, dy) || 1e-6, e = (d - L / N) / d / 2; a.x += dx * e; a.y += dy * e; c.x -= dx * e; c.y -= dy * e; } }
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.4, S * 0.016); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(top.x), Y(top.y)); for (let i = 1; i <= N; i++) ctx.lineTo(X(R[i].x), Y(R[i].y)); ctx.stroke();
    const r = u.r * S, tilt = clamp(b.getLinearVelocity().x * 0.12, -0.4, 0.4); ctx.save(); ctx.translate(X(q.x), Y(q.y)); ctx.rotate(tilt); ctx.fillStyle = HUES[u.hue]; ctx.strokeStyle = INK; ctx.lineWidth = S * 0.026; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, r * 1.18); ctx.bezierCurveTo(-r * 0.5, r * 0.95, -r * 1.02, r * 0.45, -r * 1.02, -r * 0.1); ctx.bezierCurveTo(-r * 1.02, -r * 0.75, -r * 0.55, -r * 1.15, 0, -r * 1.15); ctx.bezierCurveTo(r * 0.55, -r * 1.15, r * 1.02, -r * 0.75, r * 1.02, -r * 0.1); ctx.bezierCurveTo(r * 1.02, r * 0.45, r * 0.5, r * 0.95, 0, r * 1.18); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, r * 1.12); ctx.lineTo(-r * 0.16, r * 1.36); ctx.lineTo(r * 0.16, r * 1.36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, -r * 0.1, r * 0.68, Math.PI * 1.08, Math.PI * 1.4); ctx.stroke(); ctx.restore();
  }
}
/* ---------- food: each kind is drawn once per bite taken, then reused ---------- */
const plates = {};
function plate(kind, left) {
  const key = kind + left; if (plates[key]) return plates[key]; const c = document.createElement('canvas'), g = c.getContext('2d'), s = 96; c.width = c.height = s; g.translate(s / 2, s / 2); g.scale(s / 2.6, s / 2.6); g.lineWidth = 0.13; g.strokeStyle = INK; g.lineJoin = g.lineCap = 'round';
  const shape = (fill, f, line = true) => { g.beginPath(); f(); g.fillStyle = fill; g.fill(); if (line) g.stroke(); };
  if (kind === 'apple') { shape('#e2472a', () => { g.moveTo(0, -0.55); g.bezierCurveTo(0.5, -1, 1.1, -0.6, 0.95, 0.1); g.bezierCurveTo(0.85, 0.8, 0.4, 1.05, 0, 0.85); g.bezierCurveTo(-0.4, 1.05, -0.85, 0.8, -0.95, 0.1); g.bezierCurveTo(-1.1, -0.6, -0.5, -1, 0, -0.55); }); g.beginPath(); g.moveTo(0, -0.55); g.quadraticCurveTo(0.05, -0.9, 0.2, -1.1); g.stroke(); shape('#57b36a', () => g.ellipse(0.45, -1, 0.28, 0.13, -0.4, 0, TAU)); }
  else if (kind === 'banana') shape('#f4bd22', () => { g.moveTo(-1.05, -0.5); g.quadraticCurveTo(-0.6, 0.95, 0.75, 0.6); g.quadraticCurveTo(1.15, 0.45, 1.05, 0.2); g.quadraticCurveTo(0, 0.35, -0.75, -0.65); g.closePath(); });
  else if (kind === 'pizza') { shape('#f4bd22', () => { g.moveTo(0, 1.1); g.lineTo(-0.9, -0.6); g.lineTo(0.9, -0.6); g.closePath(); }); shape('#d99a55', () => g.roundRect(-1.05, -0.95, 2.1, 0.42, 0.2)); for (const [x, y] of [[-0.3, -0.15], [0.35, -0.05], [0, 0.45]]) shape('#e2472a', () => g.arc(x, y, 0.19, 0, TAU)); }
  else if (kind === 'burger') { shape('#d99a55', () => { g.moveTo(-1, -0.1); g.bezierCurveTo(-1, -1.15, 1, -1.15, 1, -0.1); g.closePath(); }); shape('#57b36a', () => g.roundRect(-1.1, -0.14, 2.2, 0.24, 0.12)); shape('#7a4426', () => g.roundRect(-1, 0.08, 2, 0.34, 0.14)); shape('#d99a55', () => g.roundRect(-0.98, 0.42, 1.96, 0.44, 0.2)); g.fillStyle = PAPER; for (const [x, y] of [[-0.4, -0.55], [0.05, -0.68], [0.45, -0.5]]) { g.beginPath(); g.ellipse(x, y, 0.1, 0.06, 0.4, 0, TAU); g.fill(); } }
  else if (kind === 'doughnut') { shape('#d99a55', () => { g.arc(0, 0, 1, 0, TAU); g.moveTo(0.33, 0); g.arc(0, 0, 0.33, 0, TAU, true); }); g.lineWidth = 0.1; shape('#f08fa8', () => { g.arc(0, -0.04, 0.86, 0, TAU); g.moveTo(0.42, 0); g.arc(0, 0, 0.42, 0, TAU, true); }, false); for (const [x, y, q] of [[-0.6, -0.1, 0.4], [0.1, -0.65, 1.2], [0.6, 0.2, 2], [-0.2, 0.6, 0.2], [-0.4, -0.5, 2.4]]) { g.strokeStyle = PAPER; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.14 * Math.cos(q), y + 0.14 * Math.sin(q)); g.stroke(); } }
  else { shape('#e9c48c', () => { g.moveTo(-1.05, 0.75); g.lineTo(1.05, 0.75); g.lineTo(1.05, 0.5); g.lineTo(-1.05, 0.5); g.closePath(); }); shape('#e2472a', () => g.roundRect(-1.05, 0.24, 2.1, 0.26, 0.08)); shape('#57b36a', () => g.roundRect(-1.12, 0.04, 2.24, 0.22, 0.1)); shape('#f4bd22', () => g.roundRect(-1.02, -0.16, 2.04, 0.2, 0.06)); shape('#e9c48c', () => { g.moveTo(-1.05, -0.16); g.lineTo(1.05, -0.16); g.lineTo(0.85, -0.6); g.lineTo(-0.85, -0.6); g.closePath(); }); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < BITES - left; i++) for (const [x, y] of [[1.05 - i * 0.62, -0.55], [0.85 - i * 0.62, 0], [1.05 - i * 0.62, 0.55], [1.3 - i * 0.62, 0]]) { g.beginPath(); g.arc(x, y, 0.42, 0, TAU); g.fill(); } return plates[key] = c;
}
function drawFood(b) { const u = b.getUserData(), p = b.getPosition(), s = 0.42 * S; ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(-b.getAngle()); if (u.eater && u.eater.f > 0 && u.eater.B.meal) ctx.scale(-1, 1); ctx.drawImage(plate(u.food, Math.max(1, u.left)), -s / 2, -s / 2, s, s); ctx.restore(); }
function drawProp(b) {
  {
    const u = b.getUserData(), p = b.getPosition();
    ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(-b.getAngle()); ctx.lineWidth = S * 0.028; ctx.strokeStyle = INK; ctx.lineJoin = 'round';
    if (u.ball) {
      const r = u.r * S; ctx.fillStyle = PAPER; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = HOT; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, i * TAU / 3, i * TAU / 3 + TAU / 6); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
    } else {
      const s = u.s * S, i = s * 0.16; ctx.fillStyle = CRATE; ctx.fillRect(-s / 2, -s / 2, s, s); ctx.fillStyle = CRATE_D; ctx.beginPath(); ctx.moveTo(-s / 2 + i, s / 2 - i * 1.9); ctx.lineTo(s / 2 - i * 1.9, -s / 2 + i); ctx.lineTo(s / 2 - i, -s / 2 + i); ctx.lineTo(s / 2 - i, -s / 2 + i * 1.9); ctx.lineTo(-s / 2 + i * 1.9, s / 2 - i); ctx.lineTo(-s / 2 + i, s / 2 - i); ctx.fill();
      ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.lineWidth = S * 0.018; ctx.strokeRect(-s / 2 + i, -s / 2 + i, s - 2 * i, s - 2 * i);
    }
    ctx.restore();
  }
}

function outline(b) {
  const u = b.getUserData(), p = b.getPosition(), g = S * 0.07; ctx.save(); ctx.translate(X(p.x), Y(p.y)); ctx.rotate(-b.getAngle()); ctx.strokeStyle = HOT; ctx.lineWidth = Math.max(2, S * 0.028); ctx.setLineDash([S * 0.09, S * 0.07]); ctx.lineCap = 'round'; ctx.beginPath();
  if (u.r) ctx.arc(0, 0, u.r * S + g, 0, TAU); else { const w = (u.hw || u.s / 2) * S + g, h = (u.hh || u.s / 2) * S + g; ctx.roundRect(-w, -h, w * 2, h * 2, g); } ctx.stroke(); ctx.restore();
}

/* ---------- the man ---------- */
function stroke(pts, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(X(pts[0].x), Y(pts[0].y)); for (let i = 1; i < pts.length; i++) ctx.lineTo(X(pts[i].x), Y(pts[i].y)); ctx.stroke();
}
/* a limb with a softly rounded middle joint */
function limb(a, b, c, w, color) {
  const r = 0.24, p = { x: lerp(b.x, a.x, r), y: lerp(b.y, a.y, r) }, q = { x: lerp(b.x, c.x, r), y: lerp(b.y, c.y, r) };
  ctx.strokeStyle = color; ctx.lineWidth = w * S; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(p.x), Y(p.y)); ctx.quadraticCurveTo(X(b.x), Y(b.y), X(q.x), Y(q.y)); ctx.lineTo(X(c.x), Y(c.y)); ctx.stroke();
}
function drawLeg(i, color) {
  const L = man.legs[i], f = me.turn;
  limb(man.pos(man.pelvis), man.kneePos(i), man.anklePos(i), 0.088, color);
  stroke([man.at(L.ft, -0.03 * f, -0.022), man.at(L.ft, 0.14 * f, -0.03)], 0.078, color);
}
function drawArm(i, color) {
  limb(man.shoulderPos(), man.pos(man.arms[i].fa), man.handPos(i), 0.076, color);
  const h = man.handPos(i); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(X(h.x), Y(h.y), 0.062 * S, 0, TAU); ctx.fill();
}
function drawMan() {
  me.turn += (man.f - me.turn) * 0.22; const { ink, far } = me.look;
  const p = man.pos(man.pelvis), g = sim.groundAt(p.x, p.y + 0.2, 8);
  if (g) { const k = clamp(1 - (p.y - g.y) / 4, 0, 1); ctx.fillStyle = `rgba(12,30,26,${0.3 * k})`; ctx.beginPath(); ctx.ellipse(X(p.x), Y(g.y) + 2, S * (0.22 + 0.2 * k), S * 0.035, 0, 0, TAU); ctx.fill(); }
  drawArm(1, far); drawLeg(1, far); if (brain.carry) drawProp(brain.carry);
  // spine
  const w = man.pos(man.chest), n = man.pos(man.head), hc = man.headPos();
  ctx.strokeStyle = ink; ctx.lineWidth = 0.1 * S; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(p.x), Y(p.y)); ctx.quadraticCurveTo(X(w.x), Y(w.y), X(n.x), Y(n.y)); ctx.lineTo(X(hc.x), Y(hc.y)); ctx.stroke();
  drawLeg(0, ink); drawHead(hc); drawArm(0, ink); if (brain.act.name === 'fight' && brain.act.move && brain.act.move.i === 1) drawArm(1, ink);      // the punching arm goes in front
  drawSwing(ink);
}
/* the swoosh behind a fist or a foot */
function drawSwing(ink) {
  const w = brain.swing; if (!w || sim.time - w.at > 0.09 || w.pts.length < 3) return; ctx.strokeStyle = PAPER; ctx.lineCap = 'round';
  for (let i = 1; i < w.pts.length; i++) { const a = w.pts[i - 1], b = w.pts[i], k = i / w.pts.length; ctx.globalAlpha = 0.75 * k * (1 - (sim.time - w.at) / 0.09); ctx.lineWidth = S * 0.13 * k; ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(b.x), Y(b.y)); ctx.stroke(); } ctx.globalAlpha = 1;
}

/* ---------- the face ----------
   A handful of numbers per mood, blended every frame, plus a few
   special eyes (><, x x, spirals) for when numbers don't cover it. */
const MOODS = {
  //        eye  pupil browTilt browUp mouthW open curve
  calm:    [1.0, 1.0,  0.0,  0.0, 0.50, 0.00,  0.25],
  whee:    [1.30, 1.15, -0.3, 1.0, 1.00, 1.35, 1.00],      // loving it
  smug:    [0.55, 1.0,  0.25, 0.5, 0.75, 0.00,  1.00],
  tut:     [0.50, 1.0,  0.35, 0.0, 0.50, 0.00, -0.55],
  weary:   [0.48, 0.9, -0.55, 0.0, 0.45, 0.06, -0.35],
  sleep:   [0.10, 1.0, -0.2,  0.0, 0.28, 0.30,  0.00],
  happy:   [1.0, 1.1, -0.1,  0.5, 0.85, 0.45,  1.00],
  scared:  [1.35, 0.55, -0.6, 0.7, 0.55, 0.35, -0.60],
  scream:  [1.50, 0.42, -0.7, 1.0, 0.80, 1.50,  0.00],
  effort:  [0.50, 0.9,  0.8, -0.2, 0.85, 0.40, -0.10],
  angry:   [0.80, 0.9,  1.0, -0.3, 0.65, 0.12, -0.80],
  relief:  [0.16, 1.0, -0.4,  0.4, 0.55, 0.25,  0.55],
  sad:     [1.05, 1.0, -0.95, 0.3, 0.50, 0.00, -1.00],
  bored:   [0.42, 1.0,  0.0,  0.1, 0.45, 0.00, -0.12],
  groan:   [0.16, 1.0, -0.6,  0.1, 0.60, 0.12, -0.75],
  pain:    [1.0, 1.0,  0.9,  0.0, 0.90, 0.60, -0.35],
  dizzy:   [1.2, 1.0, -0.4,  0.5, 0.80, 0.10,  0.00],
  ko:      [1.0, 1.0,  0.0,  0.2, 0.55, 0.55, -0.20],
};
function drawHead(c) {
  const { F, gaze } = me, INK = me.look.ink, mood = brain.face, M = (me.look.rest && me.look.rest[mood]) || MOODS[mood], R = (HEADR + 0.012) * S, t = sim.time, f = me.turn;
  for (let i = 0; i < 7; i++) F[i] += (M[i] - F[i]) * 0.25;
  const a = man.head.b.getAngle();
  // gaze, in head space
  const dx = brain.look.x - c.x, dy = brain.look.y - c.y, d = hyp(dx, dy) || 1, ca = Math.cos(-a), sa = Math.sin(-a), gx = (dx * ca - dy * sa) / d, gy = (dx * sa + dy * ca) / d;
  gaze.x += (gx - gaze.x) * 0.15; gaze.y += (gy - gaze.y) * 0.15;
  if (t > me.blinkAt + 0.13) me.blinkAt = t + rand(1.4, 4.5);
  const blink = t > me.blinkAt && (mood === 'calm' || mood === 'happy' || mood === 'scared' || mood === 'bored' || mood === 'tut') ? 0.08 : 1;

  ctx.save(); ctx.translate(X(c.x), Y(c.y)); ctx.rotate(-a);
  ctx.fillStyle = mood === 'pain' || mood === 'effort' ? '#ffe3d2' : PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 0.05 * S; ctx.lineCap = ctx.lineJoin = 'round';
  if (me.look.tuft) { ctx.beginPath(); for (const [a, l] of [[-0.5, 0.34], [-0.12, 0.46], [0.28, 0.36]]) { ctx.moveTo(Math.sin(a * 0.5) * R * 0.9, -Math.cos(a * 0.5) * R * 0.95); ctx.quadraticCurveTo(Math.sin(a) * R * 1.15, -R * (1 + l * 0.7), Math.sin(a * 1.5) * R * 1.2 - f * R * 0.12, -R * (1 + l)); } ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.stroke();
  const shiver = (mood === 'scared' || mood === 'scream') && !calmMotion ? Math.sin(t * 55) * R * 0.02 : 0;
  ctx.translate(f * R * 0.12 + gaze.x * R * 0.09 + shiver, -gaze.y * R * 0.08);
  const ex = R * 0.31, ey = -R * 0.14, lw = Math.max(1.6, R * 0.085);
  ctx.lineWidth = lw;
  for (const s of [-1, 1]) {
    const x = s * ex, inner = -s;             // which way the nose is
    ctx.strokeStyle = INK; ctx.fillStyle = INK;
    if (mood === 'pain') { const q = R * 0.16; ctx.beginPath(); ctx.moveTo(x - inner * q, ey - q); ctx.lineTo(x + inner * q * 0.8, ey); ctx.lineTo(x - inner * q, ey + q); ctx.stroke(); }
    else if (mood === 'ko') { const q = R * 0.15; ctx.beginPath(); ctx.moveTo(x - q, ey - q); ctx.lineTo(x + q, ey + q); ctx.moveTo(x + q, ey - q); ctx.lineTo(x - q, ey + q); ctx.stroke(); }
    else if (mood === 'dizzy') {
      ctx.lineWidth = lw * 0.75; ctx.beginPath();
      for (let i = 0; i <= 26; i++) { const r = R * 0.24 * i / 26, q = i * 0.55 + t * 7 * s; ctx.lineTo(x + Math.cos(q) * r, ey + Math.sin(q) * r); } ctx.stroke(); ctx.lineWidth = lw;
    } else {
      const o = F[0] * blink, rx = R * 0.19 * (0.85 + F[0] * 0.15), ry = Math.max(R * 0.27 * o, 0.1);
      if (o < 0.25) { ctx.beginPath(); ctx.arc(x, ey - R * 0.02, rx, mood === 'relief' ? Math.PI * 1.15 : Math.PI * 0.15, mood === 'relief' ? Math.PI * 1.85 : Math.PI * 0.85); ctx.stroke(); }
      else {
        ctx.fillStyle = '#fff'; ctx.lineWidth = lw * 0.55; ctx.beginPath(); ctx.ellipse(x, ey, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x + gaze.x * rx * 0.5, ey - gaze.y * ry * 0.45, R * 0.115 * F[1], 0, TAU); ctx.fill(); ctx.restore(); ctx.lineWidth = lw;
      }
    }
    if (mood !== 'ko') {
      const by = ey - R * (0.33 + (s === f && (mood === 'calm' || mood === 'tut') ? 0.14 * (me.look.brow || 0) * (mood === 'tut' ? 2 : 1) : 0) + 0.1 * F[3] + 0.08 * Math.max(0, F[0] - 1)), tilt = F[2] * R * 0.13;
      ctx.beginPath(); ctx.moveTo(x + inner * R * 0.17, by + tilt); ctx.lineTo(x - inner * R * 0.17, by - tilt); ctx.stroke();
    }
  }
  // a sticking plaster for the bruises
  if (brain.hurt > 0.35 && mood !== 'ko') { ctx.save(); ctx.translate(-f * R * 0.5, -R * 0.56); ctx.rotate(-f * 0.6); ctx.globalAlpha = clamp((brain.hurt - 0.35) * 6, 0, 1); ctx.fillStyle = '#f0b98d'; ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.5; for (const r of brain.hurt > 0.8 ? [0, Math.PI / 2] : [0]) { ctx.save(); ctx.rotate(r); ctx.beginPath(); ctx.roundRect(-R * 0.26, -R * 0.09, R * 0.52, R * 0.18, R * 0.08); ctx.fill(); ctx.stroke(); ctx.restore(); } ctx.restore(); }
  // mouth
  const talking = brain.say && sim.time < Math.min(brain.say.until, brain.say.at + 0.9) && mood !== 'ko';
  const my = R * 0.42, mw = R * 0.42 * F[4], cv = F[6] * R * 0.17, op = (F[5] + (talking ? 0.35 + 0.3 * Math.sin(t * 24) : 0)) * R * 0.28;
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = lw;
  if (mood === 'dizzy' && !talking) { ctx.beginPath(); for (let i = 0; i <= 14; i++) ctx.lineTo(-mw + 2 * mw * i / 14, my + Math.sin(i * 1.35 + t * 6) * R * 0.06); ctx.stroke(); }
  else if (op > R * 0.045) {
    const low = my + cv + op * 1.15, lips = new Path2D();
    lips.moveTo(-mw, my - cv * 0.5); lips.quadraticCurveTo(0, my + cv * 0.5 - op * 0.75, mw, my - cv * 0.5); lips.quadraticCurveTo(mw * 0.9, low, 0, low); lips.quadraticCurveTo(-mw * 0.9, low, -mw, my - cv * 0.5); lips.closePath();
    const teeth = mood === 'effort' || mood === 'pain';
    ctx.fillStyle = teeth ? '#fff' : INK; ctx.fill(lips); ctx.save(); ctx.clip(lips);
    if (teeth) { ctx.lineWidth = lw * 0.5; ctx.beginPath(); for (const q of [-0.5, 0, 0.5]) { ctx.moveTo(mw * q, my - R); ctx.lineTo(mw * q, my + R); } ctx.moveTo(-mw, my + op * 0.3); ctx.lineTo(mw, my + op * 0.3); ctx.stroke(); }
    else if (op > R * 0.18) { ctx.fillStyle = HOT; ctx.beginPath(); ctx.ellipse(0, low, mw * 0.65, op * 0.6, 0, 0, TAU); ctx.fill(); }
    ctx.restore(); ctx.lineWidth = lw * 0.8; ctx.stroke(lips);
  } else { ctx.beginPath(); ctx.moveTo(-mw, my - cv * 0.5); ctx.quadraticCurveTo(0, my + cv, mw, my - cv * 0.5); ctx.stroke(); }
  if (mood === 'ko') { ctx.fillStyle = HOT; ctx.beginPath(); ctx.ellipse(f * mw * 0.4, my + R * 0.2, R * 0.1, R * 0.15, 0, 0, TAU); ctx.fill(); ctx.lineWidth = lw * 0.5; ctx.stroke(); }
  ctx.restore();

  // birds and stars
  if (brain.koT > 0 || (brain.dizzy > 0.4 && brain.st !== 'fall')) for (let i = 0; i < 4; i++) {
    const q = t * 4 + i * TAU / 4, x = X(c.x) + Math.cos(q) * R * 1.25, y = Y(c.y) - R * 1.35 + Math.sin(q) * R * 0.3; star(x, y, R * (0.2 + 0.05 * Math.sin(q)), t * 3 + i, TAPE);
  }
}
function star(x, y, r, rot, fill) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.2); ctx.lineJoin = 'round'; ctx.stroke();
}

/* ---------- health and stamina, over their heads while they're fighting ---------- */
const shown = new Map();
function drawBars() {
  const two = sim.men.filter(m => m.B.brawl || m.B.meal || sim.time - (m.B.fought || -9) < 2.2 || sim.time - (m.B.fed || -9) < 1.8); for (const m of shown.keys()) if (!two.includes(m)) shown.delete(m); if (!two.length) return;
  const w = clamp(S * 0.82, 62, 108), hh = clamp(S * 0.085, 7, 11), sh = hh * 0.62, at = two.map(m => { const c = m.headPos(); return { m, x: X(c.x), y: Y(c.y) - S * 0.5 }; }).sort((a, b) => a.x - b.x), gap = at[1] ? w + 12 - (at[1].x - at[0].x) : 0;
  if (gap > 0 && Math.abs(at[0].y - at[1].y) < hh * 4) { at[0].x -= gap / 2; at[1].x += gap / 2; }      // side by side, never on top of each other
  for (const o of at) {
    const { B } = o.m, look = people.get(o.m).look, k = shown.get(o.m) || { hp: B.hp, lag: B.hp }; shown.set(o.m, k); k.hp += (B.hp - k.hp) * 0.35; k.lag += (B.hp - k.lag) * 0.035; o.x = clamp(o.x, w / 2 + 8, W - w / 2 - 8); o.y = Math.max(o.y, 24);
    const x = o.x - w / 2, y = o.y - hh - sh - 3, low = B.hp < 0.25 && !calmMotion && Math.sin(sim.time * 12) > 0; ctx.lineWidth = 2; ctx.strokeStyle = look.ink; ctx.lineJoin = 'round';
    const bar = (y, h, parts) => { ctx.fillStyle = '#3a4a46'; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2.5); ctx.fill(); ctx.save(); ctx.clip(); for (const [f, col] of parts) { ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(f, 0, 1), h); } ctx.restore(); ctx.stroke(); };
    bar(y, hh, [[k.lag, PAPER], [k.hp, low ? PAPER : B.hp > 0.5 ? '#57b36a' : B.hp > 0.25 ? TAPE : HOT]]); bar(y + hh + 3, sh, [[B.sta, B.act.gassed ? '#9aa7a3' : '#3f8fc0']]);
  }
}

/* ---------- what he's thinking of ----------
   A little picture over his head when he decides he wants something. */
function drawThought() {
  const th = brain.thought; if (!th || sim.time > th.until || brain.held || brain.brawl || brain.say && sim.time < brain.say.until) return;
  const c = man.headPos(), age = sim.time - th.at, k = calmMotion ? 1 : clamp(age / 0.16, 0, 1), r = clamp(S * 0.2, 13, 24), x = X(c.x) + man.f * S * 0.3, y = Y(c.y) - S * 0.52, ink = me.look.ink; if (y < r * 1.5) return;
  ctx.save(); ctx.globalAlpha = clamp((th.until - sim.time) / 0.25, 0, 1); ctx.fillStyle = PAPER; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.6, S * 0.018);
  for (const [dx, dy, q] of [[0.17, 0.27, 0.16], [0.22, 0.36, 0.24]]) { ctx.beginPath(); ctx.arc(X(c.x) + man.f * S * dx, Y(c.y) - S * dy, r * q, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.translate(x, y); ctx.scale(k, k); ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; ctx.moveTo(Math.cos(a) * r * 0.75 + r * 0.42, Math.sin(a) * r * 0.6); ctx.arc(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.6, r * 0.42, 0, TAU); } ctx.stroke(); ctx.fill(); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.8, 0, 0, TAU); ctx.fill();
  icon(th.icon, r * 0.62, ink); ctx.restore();
}
function icon(name, r, ink) {
  ctx.strokeStyle = ink; ctx.lineWidth = r * 0.16; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  if (name === 'food') { ctx.drawImage(plate('burger', BITES), -r * 1.15, -r * 1.15, r * 2.3, r * 2.3); return; }
  if (name === 'ball') { ctx.fillStyle = PAPER; ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.fill(); ctx.fillStyle = HOT; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * 0.8, i * TAU / 3, i * TAU / 3 + TAU / 6); ctx.fill(); } ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, TAU); ctx.stroke(); }
  else if (name === 'crate') { ctx.fillStyle = CRATE; ctx.rect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.45); ctx.lineTo(r * 0.45, -r * 0.45); ctx.stroke(); }
  else if (name === 'balloon') { ctx.fillStyle = '#3f8fc0'; ctx.ellipse(0, -r * 0.25, r * 0.6, r * 0.72, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, r * 0.48); ctx.quadraticCurveTo(r * 0.3, r * 0.8, 0, r * 1.05); ctx.stroke(); }
  else if (name === 'rope') { ctx.strokeStyle = '#a87c43'; ctx.lineWidth = r * 0.22; ctx.moveTo(-r * 0.85, -r * 0.5); ctx.quadraticCurveTo(0, r * 1.1, r * 0.85, -r * 0.5); ctx.stroke(); ctx.fillStyle = TAPE; ctx.strokeStyle = ink; ctx.lineWidth = r * 0.13; for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.85, -r * 0.5, r * 0.24, 0, TAU); ctx.fill(); ctx.stroke(); } }
  else if (name === 'ladder') { for (const s of [-0.45, 0.45]) { ctx.moveTo(s * r, -r); ctx.lineTo(s * r, r); } for (const y of [-0.6, 0, 0.6]) { ctx.moveTo(-0.45 * r, y * r); ctx.lineTo(0.45 * r, y * r); } ctx.stroke(); }
  else if (name === 'tramp') { ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, r * 0.6, r, 0); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(-r * 0.8, r * 0.8); ctx.moveTo(r * 0.8, 0); ctx.lineTo(r * 0.8, r * 0.8); ctx.moveTo(0, -r * 0.1); ctx.lineTo(0, -r); ctx.moveTo(-r * 0.3, -r * 0.65); ctx.lineTo(0, -r); ctx.lineTo(r * 0.3, -r * 0.65); ctx.stroke(); }
  else if (name === 'friend') { ctx.fillStyle = HOT; ctx.moveTo(0, r * 0.85); ctx.bezierCurveTo(-r * 1.7, -r * 0.2, -r * 0.8, -r * 1.3, 0, -r * 0.4); ctx.bezierCurveTo(r * 0.8, -r * 1.3, r * 1.7, -r * 0.2, 0, r * 0.85); ctx.fill(); ctx.stroke(); }
  else if (name === 'sleep') { ctx.fillStyle = ink; ctx.font = `${r * 1.25}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('z', -r * 0.5, r * 0.4); ctx.font = `${r * 1.7}px ${FONT}`; ctx.fillText('Z', r * 0.3, -r * 0.15); }
  else if (name === 'star') star(0, 0, r, -Math.PI / 2, TAPE);
  else if (name === 'storm') { for (let q = 0; q <= 30; q++) { const a = q * 0.62, d = r * (0.4 + 0.55 * Math.abs(Math.sin(q * 1.7))); ctx.lineTo(Math.cos(a) * d * 1.2, Math.sin(a) * d); } ctx.stroke(); }
  else if (name === 'fright') { ctx.lineWidth = r * 0.34; ctx.moveTo(0, -r * 0.85); ctx.lineTo(0, r * 0.2); ctx.moveTo(0, r * 0.8); ctx.lineTo(0, r * 0.82); ctx.stroke(); }
  else if (name === 'hand') { ctx.moveTo(-r * 0.35, r * 0.8); ctx.lineTo(-r * 0.35, -r * 0.1); for (const x of [-0.35, -0.05, 0.25, 0.55]) { ctx.moveTo(x * r, 0); ctx.lineTo(x * r, -r * (x === -0.35 || x === 0.55 ? 0.55 : 0.85)); } ctx.moveTo(r * 0.55, 0); ctx.lineTo(r * 0.45, r * 0.8); ctx.moveTo(-r * 0.35, r * 0.3); ctx.lineTo(-r * 0.85, -r * 0.1); ctx.stroke(); }
}

/* ---------- words ---------- */
const said = [];
function drawSpeech() {
  const { bubble } = me, INK = me.look.ink, HOT = me.look.shout, s = brain.say; if (!s || sim.time > s.until) { bubble.key = null; return; }
  const c = man.headPos(), age = sim.time - s.at, left = s.until - sim.time, shout = s.prio >= 3;
  const pop = calmMotion ? 1 : age < 0.12 ? 0.6 + age / 0.12 * 0.5 : age < 0.2 ? 1.1 - (age - 0.12) / 0.08 * 0.1 : 1, alpha = clamp(left / 0.18, 0, 1);
  let size = clamp(S * (shout ? 0.36 : 0.24), shout ? 24 : 18, shout ? 46 : 30);
  ctx.save(); ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let text = s.text; if (s.key === 'thrown') { const n = Math.min(9, Math.floor(age * 9)); text = text.replace(/([AEIOY])\1+/, m => m + m[0].repeat(n)); }
  const room = W - size * 1.6 - 16, tw = ctx.measureText(text).width; if (tw > room) { size *= room / tw; ctx.font = `${size}px ${FONT}`; }   // long lines shrink to fit a phone
  const w = ctx.measureText(text).width, pad = size * 0.5, bh = size * 1.45;
  let bx = X(c.x) + man.f * S * 0.15, by = Y(c.y) - HEADR * S - bh * 0.5 - S * (brain.brawl ? 0.52 : 0.22);
  // don't cover what he's looking at
  const toy = sim.grab && !sim.grab.part ? sim.grab.body : brain.hop > 0 ? brain.hopBall : null;
  if (toy) { const q = toy.getPosition(), r = S * 0.42; if (Math.abs(X(q.x) - bx) < w / 2 + pad + r && Math.abs(Y(q.y) - by) < bh / 2 + r) { const d = X(q.x) > X(c.x) + 4 ? -1 : X(q.x) < X(c.x) - 4 ? 1 : X(c.x) > W / 2 ? -1 : 1; bx = X(c.x) + d * (w / 2 + pad + HEADR * S + 14); by = Y(c.y) - S * 0.12; } }
  if (by < bh * 0.6 + 6) by = Y(c.y) + HEADR * S + bh * 0.5 + S * 0.25;
  // two people talking: stack the words instead of piling them up
  for (const o of said) if (Math.abs(o.x - bx) < o.w + w / 2 + pad + 6 && Math.abs(o.y - by) < o.h + bh / 2 + 4) by = o.y - o.h - bh / 2 - 6;
  bx = clamp(bx, w / 2 + pad + 8, W - w / 2 - pad - 8); by = clamp(by, bh * 0.6 + 6, H - bh * 0.6 - 6); said.push({ x: bx, y: by, w: w / 2 + pad, h: bh / 2 });
  if (bubble.key !== s.at) { bubble.key = s.at; bubble.x = bx; bubble.y = by; } bubble.x += (bx - bubble.x) * 0.35; bubble.y += (by - bubble.y) * 0.35;
  ctx.globalAlpha = alpha; ctx.translate(bubble.x, bubble.y); ctx.scale(pop, pop);
  if (shout) {
    if (!calmMotion) ctx.rotate(Math.sin(s.at * 91) * 0.07 + Math.sin(sim.time * 40) * 0.012);
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.28; ctx.strokeStyle = PAPER; ctx.strokeText(text, 0, 0); ctx.fillStyle = HOT; ctx.fillText(text, 0, 0);
  } else {
    const hw = w / 2 + pad, hh = bh / 2, r = hh * 0.8, tx = clamp(X(c.x) - bubble.x, -hw + r, hw - r), up = Y(c.y) < bubble.y ? -1 : 1;
    ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, S * 0.022); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.roundRect(-hw, -hh, hw * 2, hh * 2, r); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - size * 0.2, up * (hh - 2)); ctx.lineTo(tx, up * (hh + size * 0.38)); ctx.lineTo(tx + size * 0.2, up * (hh - 2)); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx - size * 0.2, up * hh); ctx.lineTo(tx, up * (hh + size * 0.38)); ctx.lineTo(tx + size * 0.2, up * hh); ctx.stroke();
    ctx.fillStyle = INK; ctx.fillText(text, 0, size * 0.04);
  }
  ctx.restore();
}

/* ---------- particles and sound effects lettering ---------- */
const bits = []; let shake = 0;
function puff(x, y, n, v, nx = 0, ny = 1) { for (let i = 0; i < n; i++) { const a = Math.atan2(ny, nx) + rand(-1.35, 1.35), s = rand(0.3, 1) * v; bits.push({ k: 'dust', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: rand(0.03, 0.08), t: 0, T: rand(0.3, 0.7) }); } }
const SFX = [[4.5, ['bonk', 'bap', 'thud']], [7, ['THUD!', 'WHUMP!', 'BONK!']], [99, ['WHAM!', 'KRUNCH!', 'SPLAT!']]];
let sfxAt = 0;
function handle(e) {
  if (e.type === 'impact') {
    puff(e.x, e.y, Math.min(12, 2 + e.v * 1.2 | 0), e.v * 0.28, e.nx, e.ny); thud(e.v, e.part === 'head');
    if (e.sev > 2.6 && sim.time - sfxAt > 0.28) { sfxAt = sim.time; const w = pick(SFX.find(q => e.v < q[0])[1]); bits.push({ k: 'word', text: w, x: clamp(e.x + e.nx * 0.5, 0.6, WORLD.w - 0.6), y: clamp(e.y + Math.max(0.25, e.ny * 0.3), 0.4, WORLD.h - 0.4), vx: e.nx * 0.5, vy: 0.7, t: 0, T: 0.75, rot: rand(-0.25, 0.25), size: clamp(0.16 + e.v * 0.026, 0.2, 0.46) }); }
    if (e.v > 5) shake = Math.min(1, shake + e.v * 0.045);
  } else if (e.type === 'stars') for (let i = 0; i < 7; i++) bits.push({ k: 'star', x: e.x, y: e.y, vx: rand(-2.5, 2.5), vy: rand(1, 4), r: rand(0.05, 0.1), t: 0, T: rand(0.5, 0.9) });
  else if (e.type === 'step') { if (e.hard) puff(e.x, e.y, 2, 0.7); step(e.hard); }
  else if (e.type === 'prop') { if (e.v > 2.5) puff(e.x, e.y, 3, 0.6); thud(e.v * (e.ball ? 0.5 : 0.7), false, e.ball); }
  else if (e.type === 'kick') { puff(e.x, e.y, 9, 2.4, e.f, 0.6); thud(9, false, true); bits.push({ k: 'word', text: pick(['POW!', 'PUNT!', 'WHOMP!']), x: e.x + e.f * 0.2, y: e.y + 0.45, vx: e.f * 0.4, vy: 0.6, t: 0, T: 0.7, rot: rand(-0.2, 0.2), size: 0.34 }); }
  else if (e.type === 'throw') step(true);
  else if (e.type === 'pop') {
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; bits.push({ k: 'scrap', hue: e.hue, x: e.x + Math.cos(a) * 0.15, y: e.y + Math.sin(a) * 0.15, vx: Math.cos(a) * rand(2, 4), vy: Math.sin(a) * rand(2, 4) + 1, r: rand(0.03, 0.07), t: 0, T: rand(0.5, 0.9) }); }
    bits.push({ k: 'word', text: 'POP!', x: e.x, y: e.y, vx: 0, vy: 0.4, t: 0, T: 0.7, rot: rand(-0.2, 0.2), size: 0.42 }); bang();
  } else if (e.type === 'snap') { puff(e.x, e.y, 7, 1); thud(4, true);
  } else if (e.type === 'poof') { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; bits.push({ k: 'dust', x: e.x, y: e.y, vx: Math.cos(a) * rand(0.8, 2), vy: Math.sin(a) * rand(0.8, 2), r: rand(0.06, 0.12), t: 0, T: rand(0.35, 0.6) }); } thud(2, false, true); }
  else if (e.type === 'hook') { puff(e.x, e.y, 6, 1); thud(6, true); bits.push({ k: 'word', text: 'CLUNK', x: e.x, y: e.y + 0.45, vx: 0, vy: 0.5, t: 0, T: 0.7, rot: rand(-0.15, 0.15), size: 0.28 }); }
  else if (e.type === 'bite') { const hue = { apple: '#fffaf0', banana: '#fff1b8', pizza: '#f4bd22', burger: '#d99a55', doughnut: '#f08fa8', sandwich: '#e9c48c' }[e.food]; for (let i = 0; i < 7; i++) bits.push({ k: 'crumb', ink: hue, x: e.x, y: e.y, vx: rand(-1.3, 1.3), vy: rand(0.5, 2.2), r: rand(0.015, 0.035), t: 0, T: rand(0.35, 0.6) }); bits.push({ k: 'plus', x: e.x + rand(-0.15, 0.15), y: e.y + 0.35, vx: 0, vy: 0.7, r: e.last ? 0.13 : 0.09, t: 0, T: 0.9 }); munch(); }
  else if (e.type === 'boing') spring(e.v);
  else if (e.type === 'clap') { bits.push({ k: 'word', text: pick(['CLAP!', 'SMACK!', 'SLAP!']), x: e.x, y: e.y + 0.3, vx: 0, vy: 0.5, t: 0, T: 0.7, rot: rand(-0.2, 0.2), size: 0.34 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; bits.push({ k: 'star', x: e.x, y: e.y, vx: Math.cos(a) * 1.8, vy: Math.sin(a) * 1.8 + 1, r: 0.05, t: 0, T: 0.45 }); } bang(); }
  else if (e.type === 'shove') { puff(e.x, e.y, 6, 1.6, e.f, 0.2); thud(6, false); bits.push({ k: 'word', text: pick(['SHOVE!', 'BAP!', 'OOMPH!']), x: e.x + e.f * 0.4, y: e.y + 0.35, vx: e.f * 0.5, vy: 0.5, t: 0, T: 0.7, rot: rand(-0.2, 0.2), size: 0.32 }); }
  else if (e.type === 'punch') {
    const big = e.v > 5.2, own = { toss: ['HUP!', 'WHEEE!', 'HEAVE-HO!', 'ALLEY-OOP!'], box: ['CRATE!!', 'KRUNCH!', 'SPLINTER!'], ball: ['BONK!', 'SPLAT!', 'DOINK!'], knee: ['OOF!', 'KNEE!', 'WHUMP!'], butt: ['CLONK!', 'DONK!', 'COCONUTS!'] }[e.move]; if (!e.blocked) freeze = e.move === 'jab' ? 0.03 : e.move === 'flying' || e.move === 'upper' ? 0.1 : 0.065; const words = own ? own : e.blocked ? ['block!', 'tink', 'nope'] : e.move === 'flying' ? ['KER-POW!', 'WHAMMO!', 'KABLAM!'] : e.move === 'sweep' ? ['TRIP!', 'SWISH!', 'WHUPS!'] : e.move === 'kick' ? ['THWACK!', 'WHOMP!', 'BOOT!'] : e.move === 'upper' ? ['UPPER-CRUNCH!', 'ZONK!', 'SOCK!'] : e.move === 'hook' ? ['BIFF!', 'SOCKO!', 'CLONK!'] : ['bop!', 'pow!', 'bap!'];
    puff(e.x, e.y, big ? 9 : 5, big ? 2.4 : 1.4, e.f, 0.3); thud(clamp(e.v, 4, 11), !e.blocked && !big, e.blocked); if (!e.blocked) for (let i = 0; i < (big ? 6 : 3); i++) { const a = rand(-1, 1) + (e.f > 0 ? 0 : Math.PI); bits.push({ k: 'star', x: e.x, y: e.y, vx: Math.cos(a) * rand(1, 3), vy: Math.sin(a) * 2 + 1.5, r: rand(0.05, 0.09), t: 0, T: 0.5 }); }
    if (sim.time - sfxAt > 0.12) { sfxAt = sim.time; bits.push({ k: 'word', text: pick(words), x: clamp(e.x + e.f * 0.15, 0.6, WORLD.w - 0.6), y: Math.max(...sim.men.map(m => m.headPos().y)) + 0.78 + rand(0, 0.12), vx: e.f * 0.6, vy: 0.8, t: 0, T: 0.6, rot: rand(-0.25, 0.25), size: e.blocked ? 0.18 : big ? 0.34 : 0.24 }); } if (big && !e.play) shake = Math.min(1, shake + 0.3);
  } else if (e.type === 'ko') {
    bits.push({ k: 'word', text: e.play ? pick(['GOT YOU!', 'TIMBER!']) : 'K.O.!', x: e.x, y: e.y + 0.9, vx: 0, vy: 0.35, t: 0, T: 1.5, rot: rand(-0.12, 0.12), size: e.play ? 0.5 : 0.8 }); bits.push({ k: 'word', text: `${PEOPLE[e.winner % 2].name} wins!`, x: sim.men.find(m => m.id === e.winner).B.com.x, y: sim.men.find(m => m.id === e.winner).B.com.y + 1.75, vx: 0, vy: 0.15, t: -0.5, T: 2.2, rot: 0, size: 0.36 });
    shake = e.play ? 0.3 : 1; slowFor = e.play ? 0.35 : 0.9; bell(); setTimeout(bell, 260); setTimeout(bell, 520);
  } else if (e.type === 'fight') { bits.push({ k: 'word', text: e.play ? 'PLAY FIGHT!' : 'FIGHT!', x: (sim.men[0].B.com.x + sim.men[1].B.com.x) / 2, y: Math.max(...sim.men.map(m => m.B.com.y)) + 1.3, vx: 0, vy: 0.3, t: 0, T: 1.1, rot: rand(-0.1, 0.1), size: 0.46 }); bell(); }
  else if (e.type === 'bond') { const n = Math.abs(e.dv) > 0.1 ? 3 : Math.abs(e.dv) > 0.03 ? 1 : 0; for (let i = 0; i < n; i++) bits.push({ k: e.dv > 0 ? 'heart' : 'storm', x: e.x + (i - (n - 1) / 2) * 0.28, y: e.y + rand(0, 0.15), vx: rand(-0.15, 0.15), vy: 0.55 + i * 0.08, r: 0.1, t: -i * 0.09, T: 1.3 }); showBond(); }
  else if (e.type === 'grip') { puff(e.x, e.y, 5, 1); thud(3, false); }
  else if (e.type === 'say') voice(e.key, e.prio, e.who);
}
function drawBits(dt) {
  for (const m of sim.men) if (m.B.sitting && m.B.sitting.nap) { const K = m.B.sitting; if (!(K.z > sim.time)) { K.z = sim.time + 1.1; const c = m.headPos(); bits.push({ k: 'z', x: c.x + m.f * 0.15, y: c.y + 0.28, vx: m.f * 0.22, vy: 0.45, r: rand(0.16, 0.26), t: 0, T: 1.9, ink: people.get(m) ? people.get(m).look.ink : INK }); } }
  for (const m of sim.men) { be(m); if ((brain.fear > 0.6 || brain.face === 'effort') && brain.face !== 'ko' && Math.random() < dt * 6) { const c = man.headPos(), s = pick([-1, 1]); bits.push({ k: 'sweat', x: c.x + s * HEADR * 0.9, y: c.y + HEADR * 0.7, vx: s * rand(0.5, 1.3), vy: rand(0.9, 1.8), r: 0.03, t: 0, T: 0.5 }); } }
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.t += dt; if (b.t > b.T) { bits.splice(i, 1); continue; }
    const u = b.t / b.T; b.x += b.vx * dt; b.y += b.vy * dt; if (b.k === 'star' || b.k === 'sweat') b.vy -= 8 * dt; else { b.vx *= 1 - 3 * dt; b.vy *= 1 - 3 * dt; }
    if (b.k === 'dust') { ctx.fillStyle = `rgba(255,250,240,${0.75 * (1 - u)})`; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), b.r * S * (1 + u * 1.5), 0, TAU); ctx.fill(); }
    else if (b.k === 'scrap') { b.vy -= 8 * dt; ctx.fillStyle = HUES[b.hue]; ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(b.t * 12 + b.r * 99); ctx.fillRect(-b.r * S, -b.r * S * 0.5, b.r * S * 2, b.r * S); ctx.restore(); }
    else if (b.k === 'heart' || b.k === 'storm') {
      if (b.t < 0) continue; const s = b.r * S * Math.min(1, u * 7) * (1 + 0.08 * Math.sin(b.t * 9)); ctx.save(); ctx.globalAlpha = clamp((1 - u) * 2.5, 0, 1); ctx.translate(X(b.x), Y(b.y)); ctx.lineWidth = Math.max(1.5, s * 0.2); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.beginPath();
      if (b.k === 'heart') { ctx.moveTo(0, s); ctx.bezierCurveTo(-s * 1.9, -s * 0.2, -s * 0.9, -s * 1.4, 0, -s * 0.45); ctx.bezierCurveTo(s * 0.9, -s * 1.4, s * 1.9, -s * 0.2, 0, s); ctx.fillStyle = HOT; ctx.fill(); ctx.stroke(); }
      else { for (let q = 0; q <= 30; q++) { const a = q * 0.62 + b.t * 5, r = s * (0.45 + 0.75 * Math.abs(Math.sin(q * 1.7))); ctx.lineTo(Math.cos(a) * r * 1.25, Math.sin(a) * r); } ctx.stroke(); }
      ctx.restore();
    }
    else if (b.k === 'crumb') { b.vy -= 8 * dt; ctx.fillStyle = b.ink; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), b.r * S, 0, TAU); ctx.fill(); }
    else if (b.k === 'plus') { const s = b.r * S; ctx.save(); ctx.globalAlpha = clamp((1 - u) * 2.5, 0, 1); ctx.translate(X(b.x), Y(b.y)); for (const [c, q] of [[INK, s * 0.95], ['#57b36a', s * 0.55]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.moveTo(0, -s); ctx.lineTo(0, s); ctx.stroke(); } ctx.restore(); }
    else if (b.k === 'z') { ctx.save(); ctx.globalAlpha = clamp((1 - u) * 2, 0, 1); ctx.translate(X(b.x + 0.05 * Math.sin(b.t * 5)), Y(b.y)); ctx.rotate(0.15 * Math.sin(b.t * 4)); ctx.fillStyle = b.ink; ctx.font = `${b.r * S * (0.7 + u)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('z', 0, 0); ctx.restore(); }
    else if (b.k === 'star') star(X(b.x), Y(b.y), b.r * S * (1 - u * 0.5), b.t * 9, TAPE);
    else if (b.k === 'sweat') { ctx.fillStyle = '#4f9fc4'; const a = Math.atan2(-b.vy, b.vx); ctx.save(); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, b.r * S * 1.5, b.r * S * 0.8, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    else { if (b.t < 0) continue; const s = b.size * S * (u < 0.15 ? 0.5 + u / 0.15 * 0.6 : 1.1 - 0.1 * Math.min(1, (u - 0.15) * 5)); ctx.save(); ctx.globalAlpha = clamp((1 - u) * 3, 0, 1); ctx.translate(X(b.x), Y(b.y)); ctx.rotate(b.rot); ctx.font = `${s}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.24; ctx.strokeStyle = INK; ctx.strokeText(b.text, 0, 0); ctx.fillStyle = TAPE; ctx.fillText(b.text, 0, 0); ctx.restore(); }
  }
}

/* ---------- sound: everything is synthesised, nothing is loaded ---------- */
let AC = null, soundOn = true, noise = null, voiceAt = 0;
try { soundOn = localStorage.getItem('ragdoll-sound') !== 'off'; } catch (e) {}
function wake() { if (!AC) try { AC = new (window.AudioContext || window.webkitAudioContext)(); noise = AC.createBuffer(1, AC.sampleRate * 0.4, AC.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } catch (e) {} if (AC && AC.state === 'suspended') AC.resume(); }
function env(peak, dur) { const g = AC.createGain(), t = AC.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(AC.destination); return g; }
let thudAt = 0;
function thud(v, hollow, bouncy) {
  if (!AC || !soundOn || AC.currentTime - thudAt < 0.035) return; thudAt = AC.currentTime; const t = AC.currentTime, k = clamp(v / 10, 0.05, 1);
  const o = AC.createOscillator(), f = hollow ? 320 : bouncy ? 190 : 120; o.type = hollow ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.13); o.connect(env(0.34 * k, 0.17)); o.start(t); o.stop(t + 0.2);
  const n = AC.createBufferSource(), lp = AC.createBiquadFilter(); n.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = 400 + 1400 * k; n.connect(lp); lp.connect(env(0.2 * k, 0.09)); n.start(t); n.stop(t + 0.12);
}
function bang() { if (!AC || !soundOn) return; const t = AC.currentTime, n = AC.createBufferSource(), hp = AC.createBiquadFilter(); n.buffer = noise; hp.type = 'highpass'; hp.frequency.value = 900; n.connect(hp); hp.connect(env(0.4, 0.08)); n.start(t); n.stop(t + 0.1); }
function munch() { if (!AC || !soundOn) return; const t = AC.currentTime; for (let i = 0; i < 3; i++) { const n = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain(); n.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = 900 + i * 350; bp.Q.value = 2; const t0 = t + i * 0.07; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.13, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.05); n.connect(bp); bp.connect(g); g.connect(AC.destination); n.start(t0); n.stop(t0 + 0.06); } }
function bell() { if (!AC || !soundOn) return; const t = AC.currentTime; for (const [f, g] of [[1180, 0.14], [1770, 0.07]]) { const o = AC.createOscillator(); o.frequency.value = f; o.connect(env(g, 0.7)); o.start(t); o.stop(t + 0.72); } }
function spring(v) { if (!AC || !soundOn) return; const t = AC.currentTime, o = AC.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(150 + v * 55, t + 0.16); o.connect(env(0.16, 0.26)); o.start(t); o.stop(t + 0.28); }
function step(hard) { if (!AC || !soundOn) return; const t = AC.currentTime, n = AC.createBufferSource(), lp = AC.createBiquadFilter(); n.buffer = noise; lp.type = 'lowpass'; lp.frequency.value = 520; n.connect(lp); lp.connect(env(hard ? 0.08 : 0.03, 0.06)); n.start(t); n.stop(t + 0.08); }
/* a buzzy throat through two vowel filters */
const CRY = { startled: [520, 300, 0.35, 'a'], runAway: [420, 330, 0.5, 'a'], flyKick: [300, 560, 0.45, 'e'], fightStart: [240, 300, 0.3, 'a'], landed: [300, 360, 0.16, 'a'], chase: [290, 250, 0.3, 'a'], cornered: [260, 340, 0.35, 'a'], win: [300, 420, 0.4, 'a'], boo: [260, 180, 0.4, 'o'], cheer: [330, 470, 0.4, 'a'], encore: [320, 460, 0.35, 'a'], cantLook: [380, 260, 0.35, 'o'], cross: [140, 110, 0.35, 'o'], laugh: [330, 250, 0.16, 'a'], shoved: [360, 300, 0.25, 'a'], lostTug: [400, 210, 0.6, 'o'], holdOn: [380, 330, 0.35, 'a'], dangling: [390, 300, 0.45, 'a'], saveHim: [320, 400, 0.35, 'o'], boing: [300, 520, 0.3, 'e'], flip: [320, 620, 0.35, 'e'], popped: [420, 210, 0.7, 'o'], popNear: [520, 380, 0.22, 'a'], float: [300, 460, 0.45, 'o'], ladderGone: [400, 220, 0.5, 'a'], tramp: [280, 480, 0.35, 'a'], thrown: [430, 250, 0.95, 'a'], toss: [280, 390, 0.22, 'a'], tossMad: [330, 240, 0.35, 'a'], boot: [300, 360, 0.2, 'a'], slip: [400, 230, 0.6, 'o'], teeter: [300, 420, 0.4, 'o'], owHead: [330, 190, 0.28, 'a'], owBig: [250, 120, 0.34, 'o'], ow: [300, 190, 0.18, 'a'], wall: [210, 130, 0.3, 'o'], groan: [150, 105, 0.6, 'o'], climb: [160, 210, 0.5, 'e'], stretch: [170, 260, 0.5, 'e'], climbed: [260, 170, 0.35, 'o'], caught: [280, 380, 0.22, 'a'], shake: [260, 250, 0.5, 'a'] };
function voice(key, prio, who = 0) {
  if (!AC || !soundOn || AC.currentTime < voiceAt) return; const t = AC.currentTime, c = CRY[key] || (prio >= 3 ? [290, 340, 0.2, 'e'] : [190, 215, 0.16, 'e']);
  const reps = CRY[key] ? 1 : 2, fm = { a: [800, 1250], o: [480, 860], e: [520, 1750] }[c[3]]; voiceAt = t + c[2] * reps * 0.9;
  for (let i = 0; i < reps; i++) {
    const t0 = t + i * c[2] * 1.15, o = AC.createOscillator(), g = AC.createGain(), j = PEOPLE[who % PEOPLE.length].pitch * (1 + rand(-0.07, 0.07)); o.type = 'sawtooth'; o.frequency.setValueAtTime(c[0] * j, t0); o.frequency.exponentialRampToValueAtTime(c[1] * j, t0 + c[2]);
    const vib = AC.createOscillator(), vg = AC.createGain(); vib.frequency.value = key === 'shake' ? 14 : 7; vg.gain.value = key === 'shake' ? 60 : c[2] > 0.5 ? 14 : 3; vib.connect(vg); vg.connect(o.frequency); vib.start(t0); vib.stop(t0 + c[2]);
    g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(prio >= 3 ? 0.11 : 0.05, t0 + 0.03); g.gain.setValueAtTime(prio >= 3 ? 0.11 : 0.05, t0 + c[2] * 0.6); g.gain.linearRampToValueAtTime(0.0001, t0 + c[2]);
    for (const q of fm) { const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = q; bp.Q.value = 5; o.connect(bp); bp.connect(g); } g.connect(AC.destination); o.start(t0); o.stop(t0 + c[2] + 0.02);
  }
}

/* ---------- pointer and buttons ---------- */
const ptr = sim.pointer; let lastMove = 0, grabId = null, everGrabbed = false;
const toWorld = e => ({ x: e.clientX / S + camX, y: (H - e.clientY) / S + camY });
let raw = { x: 0, y: 0, cx: 0, cy: 0, t: 0 };
function movePtr(e) {
  const p = toWorld(e), now = performance.now(), dt = Math.max(0.004, (now - raw.t) / 1000);
  ptr.vx = lerp(ptr.vx, (p.x - ptr.x) / dt, 0.4); ptr.vy = lerp(ptr.vy, (p.y - ptr.y) / dt, 0.4); ptr.x = p.x; ptr.y = p.y; ptr.active = true; raw = { cx: e.clientX, cy: e.clientY, t: now }; lastMove = now;
}
canvas.addEventListener('pointerdown', e => {
  if (grabId !== null || e.button > 0 || (e.ctrlKey && e.pointerType === 'mouse')) return; wake(); movePtr(e); ptr.vx = ptr.vy = 0;
  if (laying) { e.preventDefault(); finishRope(ptr.x, ptr.y); return; }
  const rp = sim.ropeAt(ptr.x, ptr.y, e.pointerType === 'mouse' ? 0.15 : 0.3); if (rp && (rp.end && !sim.men.some(m => hyp(m.headPos().x - ptr.x, m.headPos().y - ptr.y) < 0.35) || !sim.pickAt(ptr.x, ptr.y, 0.12))) {
    ropeDrag = rp.end ? { r: rp.r, end: rp.end } : { r: rp.r, pluck: true }; grabId = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} canvas.className = 'holding'; clearTimeout(holdTimer); if (e.pointerType !== 'mouse') { const at = { x: e.clientX, y: e.clientY }; holdTimer = setTimeout(() => { if (ropeDrag && hyp(raw.cx - at.x, raw.cy - at.y) < 10) { const { r, end } = ropeDrag; ropeDrag = null; grabId = null; canvas.className = ''; if (r.free) sim.pullRope(r, null); ropeMenu(r, end, at.x, at.y); } }, 520); } e.preventDefault(); return; }
  if (sim.grabAt(ptr.x, ptr.y, e.pointerType === 'mouse' ? 0.2 : 0.38)) { tap = { t: performance.now(), x: e.clientX, y: e.clientY, b: sim.grab.body };
    clearTimeout(holdTimer); if (e.pointerType !== 'mouse' && !sim.grab.part) holdTimer = setTimeout(() => { if (grabId !== e.pointerId || !tap || hyp(raw.cx - tap.x, raw.cy - tap.y) > 9) return; const b = tap.b; tap = null; grabId = null; sim.release(); canvas.className = ''; openMenu(b, raw.cx, raw.cy); }, 520); grabId = e.pointerId; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} canvas.className = 'holding'; if (sim.grab.part && !everGrabbed) { everGrabbed = true; document.getElementById('hint').classList.add('gone'); } }
  else if (e.pointerType !== 'mouse') { clearTimeout(holdTimer); const at = { x: e.clientX, y: e.clientY }; spaceHold = at; holdTimer = setTimeout(() => { if (spaceHold === at) { spaceHold = null; openAdd(at.x, at.y); } }, 480); }      // press and hold on nothing: add something
  e.preventDefault();
});
let spaceHold = null;
canvas.addEventListener('pointermove', e => {
  if (spaceHold && hyp(e.clientX - spaceHold.x, e.clientY - spaceHold.y) > 10) spaceHold = null;
  if (grabId !== null && e.pointerId !== grabId) return; movePtr(e);
  if (grabId === null && !laying) canvas.className = e.pointerType === 'mouse' && (sim.pickAt(ptr.x, ptr.y, 0.2) || sim.ropeAt(ptr.x, ptr.y, 0.15)) ? 'can-grab' : '';
});
let tap = null, ropeDrag = null, laying = null, menuRope = null;
/* a rope goes between two points: the first is where you asked for it, the second is the next click */
function layRope(x, y) { laying = { x: clamp(x, 0.05, WORLD.w - 0.05), y: clamp(y, 0.15, WORLD.h - 0.05) }; canvas.className = 'laying'; $('tip').hidden = false; }
function stopLaying() { laying = null; canvas.className = ''; $('tip').hidden = true; }
/* tie it to something solid if there's an edge or a wall close by */
function snap(x, y) { const spots = [...LEDGES.map(L => ({ x: L.x, y: L.y })), { x: 0.02, y }, { x: WORLD.w - 0.02, y }, { x, y: WORLD.h - 0.02 }], s = spots.filter(s => hyp(s.x - x, s.y - y) < 0.3).sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y))[0]; return s || { x, y }; }
function finishRope(x, y) { const a = snap(laying.x, laying.y), b = snap(clamp(x, 0.05, WORLD.w - 0.05), clamp(y, 0.15, WORLD.h - 0.05)); if (hyp(a.x - b.x, a.y - b.y) < 0.8) return; stopLaying(); sim.addRope(a.x, a.y, b.x, b.y, 1.05); puff(a.x, a.y, 5, 0.8); puff(b.x, b.y, 5, 0.8); thud(5, true); }
function dragRope() { const d = ropeDrag; if (!d || !sim.ropes.includes(d.r)) { ropeDrag = null; return; } if (d.end) sim.moveRopeEnd(d.r, d.end, ptr.x, ptr.y); else { const n = d.r.pts, k = n.reduce((b, p, i) => i && i < n.length - 1 && hyp(p.x - ptr.x, p.y - ptr.y) < hyp(n[b].x - ptr.x, n[b].y - ptr.y) ? i : b, 1), q = n[k], m = hyp(ptr.x - q.x, ptr.y - q.y); if (m < 0.8) { q.x = lerp(q.x, ptr.x, 0.5); q.y = lerp(q.y, ptr.y, 0.5); } } }
/* on a knot, it comes undone. Anywhere else, the menu */
function ropeMenu(r, end, cx, cy) { if (end && !(r.free && end === 'b')) sim.cutRope(r, end); else openRope(r, cx, cy); }
function openRope(r, cx, cy) { menuFor = null; menuAt = null; fillMenu('Rope', r.free ? [['tight', 'Shorter'], ['loose', 'Longer'], ['tie', 'Tie the loose end here'], ['remove', 'Remove']] : [['tight', 'Tighter'], ['loose', 'Looser'], ['remove', 'Remove']]); menuRope = r; placeMenu(cx, cy); }
function drop(e) {
  spaceHold = null; clearTimeout(holdTimer); if (ropeDrag) { const d = ropeDrag; ropeDrag = null; if (e.pointerId === grabId) grabId = null; canvas.className = ''; if (d.r.free && d.end === 'b') { const s = snap(ptr.x, ptr.y), q = d.r.b; sim.pullRope(d.r, null); if (hyp(s.x - ptr.x, s.y - ptr.y) > 0 && hyp(q.x - s.x, q.y - s.y) < 0.5) { sim.tieRope(d.r, s.x, s.y); puff(s.x, s.y, 5, 0.8); } } else if (d.end && sim.ropes.includes(d.r)) { const s = snap(d.r[d.end].x, d.r[d.end].y); sim.moveRopeEnd(d.r, d.end, s.x, s.y); } if (e.pointerType !== 'mouse') ptr.active = false; return; } if (e.pointerId !== grabId) return; grabId = null; const popIt = tap && isBalloon(tap.b) && e.type === 'pointerup' && performance.now() - tap.t < 230 && hyp(e.clientX - tap.x, e.clientY - tap.y) < 7; sim.release(); if (popIt) sim.pop(tap.b); tap = null; canvas.className = ''; if (e.pointerType !== 'mouse') ptr.active = false; }
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => { if (grabId === null) ptr.active = false; });

/* ---------- right-click (or press and hold) a prop: duplicate it, remove it ---------- */
const menu = document.getElementById('menu'); let menuFor = null, menuAt = null, holdTimer = 0;
function propAt(x, y, slack) { const h = sim.pickAt(x, y, slack, true); return h ? h.body : null; }
const ADD = [['ball', 'Ball', 'B'], ['crate', 'Crate', 'C'], ['balloon', 'Balloon', 'O'], ['ladder', 'Ladder', 'L'], ['tramp', 'Trampoline', 'T'], ['rope', 'Rope', 'X'], ['food', 'Food', 'E']];
function fillMenu(title, items) {
  document.getElementById('menu-name').textContent = title; const list = document.getElementById('menu-list'); list.textContent = '';
  for (const [id, label, key] of items) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.dataset.do = id; if (key) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 52; c.setAttribute('aria-hidden', 'true'); const was = ctx; g.translate(26, 26); ctx = g; icon(id, 17, INK); ctx = was; b.append(c); } const s = document.createElement('span'); s.textContent = label; b.append(s); if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); } list.append(b); }
}
function placeMenu(cx, cy) { menu.hidden = false; const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = clamp(cx + 6, 8, Math.max(8, innerWidth - w - 8)) + 'px'; menu.style.top = clamp(cy + 6, 8, Math.max(8, innerHeight - h - 8)) + 'px'; menu.querySelector('button').focus({ preventScroll: true }); }
/* on a prop: copy it or take it away. Anywhere else: add something there */
function openMenu(b, cx, cy) { menuFor = b; menuAt = null; fillMenu(sim.nameOf(b), [['copy', 'Duplicate'], ['remove', 'Remove']]); placeMenu(cx, cy); }
function openAdd(cx, cy) { menuFor = null; menuAt = toWorld({ clientX: cx, clientY: cy }); fillMenu('Add here', ADD); placeMenu(cx, cy); document.getElementById('hint').classList.add('added'); }
function closeMenu() { if (menu.hidden) return; menu.hidden = true; menuFor = menuAt = menuRope = null; picking = false; $('arena').setAttribute('aria-expanded', false); }
canvas.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType === 'touch') return; if (laying) { stopLaying(); return; } const p = toWorld(e), b = propAt(p.x, p.y, 0.2), r = sim.ropeAt(p.x, p.y, 0.18), knotted = r && r.end && !(r.r.free && r.end === 'b'); closeMenu(); if (knotted) ropeMenu(r.r, r.end, e.clientX, e.clientY); else if (b) openMenu(b, e.clientX, e.clientY); else if (r) openRope(r.r, e.clientX, e.clientY); else openAdd(e.clientX, e.clientY); });
menu.addEventListener('contextmenu', e => e.preventDefault());
menu.addEventListener('click', e => { const a = e.target.closest('button'); if (!a) return; wake(); const b = menuFor, at = menuAt, r = menuRope, pickedArena = picking; closeMenu(); if (pickedArena) { goArena(a.dataset.do); return; } if (r) { if (a.dataset.do === 'remove') sim.removeRope(r); else if (a.dataset.do === 'tie') { sim.tieRope(r); puff(r.b.x, r.b.y, 5, 0.8); } else sim.tuneRope(r, a.dataset.do === 'tight' ? -0.07 : 0.12); return; } if (b) { if (a.dataset.do === 'copy') sim.duplicate(b); else sim.remove(b); } else if (at) a.dataset.do === 'rope' ? layRope(at.x, at.y) : spawn(a.dataset.do, at.x, at.y); });
/* ---------- choosing an arena ---------- */
let picking = false;
function openArenas() {
  closeMenu(); const at = $('arena').getBoundingClientRect(); fillMenu('Arena', Object.keys(ARENAS).map(id => [id, ARENAS[id].name])); picking = true; $('arena').setAttribute('aria-expanded', true);
  for (const b of menu.querySelectorAll('button')) { const A = ARENAS[b.dataset.do], T = THEMES[b.dataset.do], c = document.createElement('canvas'), g = c.getContext('2d'), k = 96 / WORLD.w; c.width = 96; c.height = Math.round(WORLD.h * k) + 4; c.className = 'thumb'; g.fillStyle = T.wall; g.fillRect(0, 0, 96, c.height); g.fillStyle = T.mass; g.fillRect(0, c.height - 4, 96, 4); for (const s of A.solids) g.fillRect(s.x0 * k, c.height - 4 - s.y1 * k, (s.x1 - s.x0) * k + 0.6, (s.y1 - s.y0) * k + 0.6); g.strokeStyle = '#a87c43'; g.lineWidth = 1.6; for (const p of A.props) if (p[0] === 'rope') { g.beginPath(); g.moveTo(p[1] * k, c.height - 4 - p[2] * k); g.lineTo(p[3] * k, c.height - 4 - p[4] * k); g.stroke(); } b.prepend(c); if (b.dataset.do === ARENA.id) b.setAttribute('aria-current', 'true'); }
  placeMenu(at.left - 6, at.bottom);
}
function goArena(id) { if (laying) stopLaying(); sim.setArena(id); dress(); bits.length = 0; shown.clear(); camera(true); try { localStorage.setItem('ragdoll-arena', id); } catch (e) {} }
/* put one at this spot, or as near as there's room */
function spawn(kind, x, y) {
  const w = { ball: 0.25, crate: 0.36, balloon: 0.24, ladder: 0.25, tramp: 0.8, food: 0.16 }[kind], h = { ladder: 1.7, tramp: 0.25 }[kind] || w; x = clamp(x, w + 0.02, WORLD.w - w - 0.02); y = clamp(y, h + 0.01, WORLD.h - h - 0.05);
  for (let n = 0; n < 4; n++) for (const s of SOLIDS) if (x + w > s.x0 && x - w < s.x1 && y + h > s.y0 && y - h < s.y1) y = s.y1 - y < y - s.y0 + 0.4 || s.kind !== 'platform' ? s.y1 + h + 0.01 : s.y0 - h - 0.01;
  let b; if (kind === 'ball') b = sim.addBall(x, y); else if (kind === 'crate') { b = sim.addCrate(x, y); b.setAngle(0); } else if (kind === 'balloon') b = sim.addBalloon(x, y); else if (kind === 'food') b = sim.addFood(x, y); else if (kind === 'tramp') b = sim.addTrampoline(x, y);
  else { const L = sim.LEDGES.filter(L => L.ladder && !sim.props.some(b => b.getUserData().hook === L) && Math.abs(L.x - x) < 1.3).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0]; b = L ? sim.addLadder(L.x + L.out * 0.3, Math.max(1.7, L.y - 0.6), 0.05) : sim.addLadder(x, y); }      // near a ledge, it goes on the ledge
  puff(x, y, 7, 1); if (['balloon', 'ladder', 'tramp'].includes(kind)) sim.showHim(b); return b;
}
menu.addEventListener('keydown', e => { const list = [...menu.querySelectorAll('button')], i = list.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus(); } });
addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); if (laying) stopLaying(); } });
addEventListener('pointerdown', e => { if (!menu.contains(e.target)) closeMenu(); }, true);
addEventListener('resize', closeMenu); addEventListener('blur', closeMenu);

let slow = false;
const $ = id => document.getElementById(id);
const dropX = () => { const p = main().pos(main().pelvis); return clamp(p.x + pick([-1, 1]) * rand(0.9, 1.8), 0.6, WORLD.w - 0.6); };
const actions = {
  arena: () => { picking ? closeMenu() : openArenas(); },
  rope: () => { const p = main().pos(main().pelvis); layRope(ptr.active ? ptr.x : p.x, ptr.active ? ptr.y : p.y + 2); },
  food: () => { const p = main().pos(main().pelvis); sim.addFood(clamp(p.x + pick([-1, 1]) * rand(1, 2.2), 0.6, WORLD.w - 0.6), Math.min(p.y + 2.2, WORLD.h - 0.5)); },
  ball: () => { const x = dropX(), b = sim.addBall(x, WORLD.h - 0.5), p = main().pos(main().pelvis); b.setLinearVelocity(new planck.Vec2((p.x - x) * 1.2, -1)); },
  fight: () => { if (sim.men.length > 1) sim.askToFight(); },
  play: () => {                                    // go and play; if no ball is in reach, toss him one
    if (sim.askToPlay()) return; const p = main().pos(main().pelvis), g0 = sim.groundAt(p.x, p.y, 4), span = d => { let x = p.x; while (x > 0.3 && x < WORLD.w - 0.3) { const g = sim.groundAt(x + d * 0.1, p.y, 4); if (!g || !g0 || Math.abs(g.y - g0.y) > 0.1) break; x += d * 0.1; } return x; }, lo = span(-1), hi = span(1);
    const side = p.x - lo > hi - p.x ? -1 : 1, x = clamp(p.x + side * 1.1, lo + 0.35, hi - 0.35), y = Math.max(0.4, p.y + 0.6); sim.addBall(x, y); puff(x, y, 8, 1);
  },
  crate: () => sim.addCrate(dropX(), WORLD.h - 0.6),
  balloon: () => { const p = main().pos(main().pelvis), x = clamp(p.x + pick([-1, 1]) * rand(0.7, 1.4), 0.5, WORLD.w - 0.5), b = sim.addBalloon(x, p.y + 1.3); puff(x, p.y + 1.3, 6, 1); sim.showHim(b); },
  ladder: () => {                                  // drops in over the nearest ledge that hasn't got one
    const p = main().pos(main().pelvis), L = sim.LEDGES.filter(L => L.ladder && !sim.props.some(b => b.getUserData().hook === L)).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (L) spawn('ladder', L.x + L.out * 0.3, 2); else spawn('ladder', clamp(p.x + 1.2, 0.6, WORLD.w - 0.6), p.y + 1.4);
  },
  tramp: () => { const p = main().pos(main().pelvis), taken = x => sim.props.some(b => b.getUserData().tramp && Math.abs(b.getPosition().x - x) < 1.6), roomy = x => { const g = sim.groundAt(x, WORLD.h - 0.3, 8), ok = g && [-0.75, 0.75].every(d => { const h = sim.groundAt(x + d, WORLD.h - 0.3, 8); return h && Math.abs(h.y - g.y) < 0.05; }); return ok && WORLD.h - g.y > 3.4 ? g.y : null; }; let best = null; for (let x = 0.9; x < WORLD.w - 0.9; x += 0.3) { const y = roomy(x); if (y === null || taken(x)) continue; const d = Math.abs(x - p.x) + Math.abs(y - (p.y - 0.85)) * 3 + (Math.abs(x - p.x) < 1.2 ? 2 : 0); if (!best || d < best.d) best = { d, x, y }; } const b = best ? spawn('tramp', best.x, best.y + 1.4) : spawn('tramp', p.x, p.y + 2); return b; },
  slow: () => { slow = !slow; $('slow').setAttribute('aria-pressed', slow); },
  sound: () => { soundOn = !soundOn; wake(); $('sound').setAttribute('aria-pressed', soundOn); try { localStorage.setItem('ragdoll-sound', soundOn ? 'on' : 'off'); } catch (e) {} },
  minds: () => toggleMinds(),
  mate: () => {                                    // Twig comes and goes
    if (sim.men.length > 1) sim.removeMan(sim.men.find(m => m.id === 1) || sim.men[1]); else { const p = main().pos(main().pelvis), x = clamp(p.x + (p.x > WORLD.w / 2 ? -1.2 : 1.2), 0.6, WORLD.w - 0.6), m = sim.addMan(6.7); m.place(x, p.y); puff(x, p.y + 0.6, 10, 1.4); }
    showBond();
  },
  reset: () => { Object.assign(sim.bond, { v: 0.12, goal: 0.12, next: 40, hold: 0, from: undefined }); for (const b of sim.props) sim.world.destroyBody(b); sim.props.length = 0; sim.setArena(ARENA.id); for (const { B } of sim.men) { Object.assign(B, { throws: 0, fear: 0, anger: 0, say: null, hurt: 0, brawl: null, thought: null }); for (const n in B.needs) B.needs[n] = 0.3; for (const k in B.story) if (typeof B.story[k] === 'number') B.story[k] = 0; } },
};
for (const k in actions) if ($(k) && k !== 'minds') $(k).addEventListener('click', e => { wake(); actions[k](); if (e.detail) e.currentTarget.blur(); });
$('sound').setAttribute('aria-pressed', soundOn);
const KEYS = { a: 'arena', x: 'rope', e: 'food', g: 'fight', n: 'minds', f: 'mate', p: 'play', b: 'ball', o: 'balloon', l: 'ladder', t: 'tramp', c: 'crate', s: 'slow', m: 'sound', r: 'reset' };
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || !menu.hidden) return; const a = KEYS[e.key.toLowerCase()]; if (a) { wake(); actions[a](); } });
sim.addMan(6.6); { let id = 'workshop'; try { id = localStorage.getItem('ragdoll-arena') || id; } catch (e) {} sim.setArena(ARENAS[id] ? id : 'workshop'); sim.events.length = 0; dress(); }

/* ---------- how they're getting on ---------- */
const chip = $('bond'), dial = $('bond-set'); let bondHeld = false; let bondText = ''; PEOPLE.forEach((p, i) => { $('tag' + i).textContent = p.tag; });
function showBond() { const two = sim.men.length > 1; chip.hidden = !two; $('mate').setAttribute('aria-pressed', two); $('fight').disabled = $('mood').disabled = !two; if (two) { chip.classList.remove('bump'); void chip.offsetWidth; chip.classList.add('bump'); } }
function drawBond() { if (chip.hidden) return; const v = sim.bond.v, w = bondWord(v); if (!bondHeld && Math.abs(dial.value - v * 100) > 0.5) dial.value = Math.round(v * 100); if (w !== bondText) $('bond-word').textContent = bondText = w; }
showBond();
/* click the box to see what each of them needs */
const minds = $('minds'), rows = {};
for (const n in NEEDS) { const row = document.createElement('div'); row.className = 'need'; row.innerHTML = `<i><u></u></i><span>${NEEDS[n].word}</span><i class="twig"><u></u></i>`; minds.append(row); rows[n] = row.querySelectorAll('u'); }
function toggleMinds(on) { const open = on === undefined ? minds.hidden : on; minds.hidden = !open; $('needs').setAttribute('aria-expanded', open); try { localStorage.setItem('ragdoll-minds', open ? 'on' : 'off'); } catch (e) {} }
$('needs').addEventListener('click', e => { toggleMinds(); if (e.detail) $('needs').blur(); });
/* drag the dial and they change their minds about each other */
dial.addEventListener('input', () => { bondHeld = true; wake(); sim.setBond(dial.value / 100); });
dial.addEventListener('change', () => { bondHeld = false; sim.setBond(dial.value / 100, true); });
addEventListener('pointerup', () => { if (document.activeElement === dial) dial.blur(); });
 try { if (localStorage.getItem('ragdoll-minds') === 'on') toggleMinds(true); } catch (e) {}
/* phones: the box sits under the buttons, however many rows they take */
new ResizeObserver(() => document.documentElement.style.setProperty('--bar-end', $('bar').getBoundingClientRect().bottom + 'px')).observe($('bar'));
/* …and can be put away. It stays away next time. */
function showMood(on) { document.body.classList.toggle('no-mood', !on); $('mood').setAttribute('aria-pressed', on); try { localStorage.setItem('ragdoll-mood', on ? 'on' : 'off'); } catch (e) {} }
$('mood').addEventListener('click', () => showMood(document.body.classList.contains('no-mood'))); try { if (localStorage.getItem('ragdoll-mood') === 'off') showMood(false); } catch (e) {}
let mindsAt = 0;
function drawMinds() { if (minds.hidden || chip.hidden || performance.now() - mindsAt < 180) return; mindsAt = performance.now(); for (const n in rows) for (const i of [0, 1]) { const m = sim.men.find(m => m.id === i), v = m ? m.B.needs[n] : 0; rows[n][i].style.width = Math.round(v * 100) + '%'; rows[n][i].classList.toggle('bad', v > 0.7); } }

/* ---------- main loop ---------- */
const DT = 1 / 240; let last = performance.now(), acc = 0, freeze = 0, slowFor = 0;      // freeze: everything stops for a few hundredths of a second when a big one lands
function draw(dt) {
  camera(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (shake > 0 && !calmMotion) ctx.translate(rand(-1, 1) * shake * S * 0.06, rand(-1, 1) * shake * S * 0.06); shake = Math.max(0, shake - dt * 4);
  drawRoom(); if (menuFor && !sim.props.includes(menuFor)) closeMenu(); drawRopes(); drawProps(); if (menuFor) outline(menuFor); if (menuAt) { const r = S * 0.09; ctx.strokeStyle = HOT; ctx.lineWidth = Math.max(2, S * 0.03); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(X(menuAt.x) - r, Y(menuAt.y)); ctx.lineTo(X(menuAt.x) + r, Y(menuAt.y)); ctx.moveTo(X(menuAt.x), Y(menuAt.y) - r); ctx.lineTo(X(menuAt.x), Y(menuAt.y) + r); ctx.stroke(); } drawBalloons(dt || 0.001); for (const b of sim.props) if (b.getUserData().food && !sim.men.some(m => m.B.meal && m.B.meal.b === b)) drawFood(b); for (const m of sim.men) { be(m); drawMan(); if (m.B.meal) { drawFood(m.B.meal.b); drawArm(0, me.look.ink); } }
  const g = sim.grab;
  if (g) { const a = g.point(), d = hyp(a.x - ptr.x, a.y - ptr.y); if (d > 0.12) { ctx.strokeStyle = HOT; ctx.lineWidth = clamp(S * 0.05 / (0.5 + d), 1.5, 5); ctx.setLineDash([S * 0.08, S * 0.08]); ctx.beginPath(); ctx.moveTo(X(a.x), Y(a.y)); ctx.lineTo(X(ptr.x), Y(ptr.y)); ctx.stroke(); ctx.setLineDash([]); } }
  drawBits(dt); drawBars(); said.length = 0; for (const m of sim.men.slice().sort((a, b) => a.headPos().y - b.headPos().y)) { be(m); drawThought(); drawSpeech(); } drawBond(); drawMinds();
}
function advance(dt) {
  if (ropeDrag) dragRope();
  if (raw.t && grabId !== null) { const p = toWorld({ clientX: raw.cx, clientY: raw.cy }); ptr.x = p.x; ptr.y = p.y; sim.moveGrab(p.x, p.y); }
  if (performance.now() - lastMove > 60) { ptr.vx *= 0.8; ptr.vy *= 0.8; }
  if (freeze > 0 && !calmMotion) { freeze -= dt; return; }
  if (slowFor > 0) { slowFor -= dt; if (!calmMotion) dt *= 0.28; }      // the knockout, in slow motion
  acc = Math.min(acc + dt, 0.06); while (acc >= DT) { sim.step(DT); acc -= DT; }
  for (const e of sim.events) handle(e); sim.events.length = 0;
}
function frame(now) { const real = clamp((now - last) / 1000, 0, 0.1); last = now; const dt = real * (slow ? 0.25 : 1); advance(dt); draw(dt); if (!window.__manual) requestAnimationFrame(frame); }
window.ragdoll = { sim, draw, advance };          // handy from the console
requestAnimationFrame(frame);
