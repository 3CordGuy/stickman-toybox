/* ======================================================================
   THE ROOM: constants, geometry and the shape of a stickman.
   (No DOM in any of the simulation files, so they can also be run headless.)
   Units are metres, kilograms, seconds. +y is up.
   ====================================================================== */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
const rand = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const hyp = Math.hypot;

const GRAV = 10;
const WORLD = { w: 13.5, h: 7.4 };

/* ---------- the room ---------- */
const STEP_RISE = 0.22, STEP_RUN = 0.31;
/* a flight of n steps starting at x (and height y), going up to the right (d = 1) or the left (-1). The top step runs on as far as `to`. */
const stairs = (x, n, d, to, y = 0) => Array.from({ length: n }, (_, i) => { const a = x + d * i * STEP_RUN; return { x0: Math.min(a, to), x1: Math.max(a, to), y0: y + i * STEP_RISE, y1: y + (i + 1) * STEP_RISE, kind: 'stair' }; });
const block = (x0, x1, y1, y0 = 0) => ({ x0, x1, y0, y1, kind: y0 ? 'platform' : 'cliff' }), shelf = (x0, x1, y1, thick = 0.22) => block(x0, x1, y1, +(y1 - thick).toFixed(4));
const edge = (x, y, out) => ({ x, y, out, offers: ['ledge', 'lookout', 'down', 'up'] });      // a corner that can be grabbed. `out` points away from the solid

/* ---------- the arenas ----------
   Every one is the same size, 13.5 m by 7.4 m, and the floor is always at 0.
   zones:   the upper levels (anything else counts as 'floor'). He can stand about within a zone; getting between them takes a ladder, a climb or a drop
   stairs:  where not to stop, and which way is up. `low` and `high` are where each end leads
   props:   what's there to begin with. A ladder's number is the ledge it hangs on */
const ARENAS = {
  workshop: {
    name: 'The workshop', solids: [block(0, 2.6, 3.1), shelf(4.4, 7.6, 2.42), ...stairs(8.9, 7, 1, WORLD.w)], ledges: [edge(2.6, 3.1, 1), edge(4.4, 2.42, -1), edge(7.6, 2.42, 1)],
    zones: [{ name: 'cliff', x0: -9, x1: 2.6, y: 2.9 }, { name: 'platform', x0: 4.4, x1: 7.6, y: 2.3 }], stairs: [{ x0: 8.9, x1: 11.07, up: 1, low: [7.9, 8.4], high: [11.5, 12.8] }], open: [2.7, 8.9], spawn: [8.2, 6.6], marks: 2.78,
    props: [['crate', 5.6, 0.345], ['ball', 3.4, 0.25], ['ladder', 2], ['tramp', 12.35, 1.79], ['balloon', 3.9, 2.6]],
  },
  /* a stage in the middle with steps either side, and nowhere to hide */
  ring: {
    name: 'Boxing ring', solids: [...stairs(2.8, 3, 1, 9.97), ...stairs(10.59, 3, -1, 3.53).map(s => ({ ...s, x0: Math.max(s.x0, 3.53) }))], ledges: [], zones: [],
    stairs: [{ x0: 2.8, x1: 3.73, up: 1, low: [1.5, 2.2], high: [4.4, 6] }, { x0: 9.66, x1: 10.59, up: -1, low: [11.2, 12], high: [7.4, 9] }], open: [0.6, 2.6], spawn: [5.4, 8], marks: 0.15,
    props: [['crate', 0.8, 0.345], ['crate', 12.7, 0.345], ['ball', 11.6, 0.25]],
  },
  /* two rooftops, an alley between them, and a sign hanging in the middle */
  rooftops: {
    name: 'Rooftops', solids: [block(0, 4.3, 2.25), block(9.3, WORLD.w, 2.35), shelf(6.1, 7.6, 2.4), block(0, 1.15, 3.2, 2.25)], ledges: [edge(4.3, 2.25, 1), edge(9.3, 2.35, -1), edge(6.1, 2.4, -1), edge(7.6, 2.4, 1), edge(1.15, 3.2, 1)],
    zones: [{ name: 'chimney', x0: -9, x1: 1.15, y: 3.05 }, { name: 'left', x0: -9, x1: 4.3, y: 2.1 }, { name: 'sign', x0: 6.1, x1: 7.6, y: 2.25 }, { name: 'right', x0: 9.3, x1: 99, y: 2.2 }], stairs: [], open: [4.5, 9.1], spawn: [2.6, 11], marks: 4.45,
    props: [['ladder', 0], ['crate', 7, 0.345], ['ball', 2.2, 2.6], ['tramp', 12.1, 2.6], ['balloon', 3.4, 4.4], ['rope', 3.3, 4.35, 10.3, 4.5, 1.03]],
  },
  /* platforms stacked up the sides, with a nest in the middle: the place for climbing and long drops */
  treehouse: {
    name: 'The treehouse', solids: [shelf(0, 3.7, 2.35), shelf(0, 2, 4.6), shelf(5.5, 8.1, 2.5), shelf(9.9, WORLD.w, 2.35), shelf(11.6, WORLD.w, 4.6)], ledges: [edge(3.7, 2.35, 1), edge(2, 4.6, 1), edge(5.5, 2.5, -1), edge(8.1, 2.5, 1), edge(9.9, 2.35, -1), edge(11.6, 4.6, -1)],
    zones: [{ name: 'crow', x0: -9, x1: 2, y: 4.45 }, { name: 'lookout', x0: 11.6, x1: 99, y: 4.45 }, { name: 'nest', x0: 5.5, x1: 8.1, y: 2.35 }, { name: 'left', x0: -9, x1: 3.7, y: 2.2 }, { name: 'right', x0: 9.9, x1: 99, y: 2.2 }], stairs: [], open: [0.6, 12.9], spawn: [4.6, 9], marks: 3.95,
    props: [['ladder', 0], ['crate', 6.4, 0.345], ['crate', 0.7, 2.7], ['ball', 1.6, 2.6], ['balloon', 4.8, 2.4], ['rope', 2, 4.6, 11.6, 4.6, 1.008], ['rope', 8.1, 2.5, 9.9, 2.35, 1.02]],
  },
};
const SOLIDS = [], LEDGES = [];      // the arena in use. Refilled in place by useArena, so everybody's reference stays good
let ARENA = null;
function useArena(id) {
  ARENA = ARENAS[id] || ARENAS.workshop; ARENA.id = ARENAS[id] ? id : 'workshop'; SOLIDS.length = LEDGES.length = 0;
  SOLIDS.push({ x0: -4, y0: -4, x1: WORLD.w + 4, y1: 0, kind: 'floor' }, { x0: -4, y0: 0, x1: 0, y1: 12, kind: 'wall' }, { x0: WORLD.w, y0: 0, x1: WORLD.w + 4, y1: 12, kind: 'wall' }, { x0: -4, y0: WORLD.h, x1: WORLD.w + 4, y1: WORLD.h + 4, kind: 'ceiling' }, ...ARENA.solids);
  for (const e of ARENA.ledges) {                              // what's underneath each ledge, and can a ladder reach it?
    const x = e.x + e.out * 0.3, L = { ...e }, under = SOLIDS.filter(s => x > s.x0 && x < s.x1 && s.y1 < e.y - 0.2).reduce((m, s) => Math.max(m, s.y1), 0); L.baseY = under; L.zone = zone(e.x - e.out * 0.2, e.y + 0.8); L.base = zone(x, under + 0.8); L.ladder = under < 0.05 && e.y > 1.7 && e.y < 3.3; L.low = e.y - under < 1.5; LEDGES.push(L);
  }
  return ARENA;
}

/* ---------- body plan ---------- */
const THIGH = 0.41, SHIN = 0.40, ANKLE = 0.07, PEL = 0.22, CHEST = 0.30, SHOULDER = 0.25,
      UARM = 0.28, FARM = 0.27, NECK = 0.05, HEADR = 0.22;
const ARM = UARM + FARM, LEG = THIGH + SHIN, HIP_H = ANKLE + 0.775;

/* joint ranges in "anatomical" terms: positive = limb swings toward the front */
const RANGE = {
  hip: [-0.5, 2.25], knee: [-2.5, 0], ankle: [-0.7, 0.6],
  waist: [-1.15, 0.4], neck: [-0.65, 0.65], elbow: [0, 2.5],
};
const MUSCLE = { hip: 190, knee: 170, ankle: 45, waist: 170, neck: 30, shoulder: 75, elbow: 50 };
const PAIN = { head: 1.6, chest: 1.05, pelvis: 0.9, ua: 0.5, fa: 0.3, th: 0.5, sh: 0.4, ft: 0.22 };

/* toys */
const STRING = 0.95, LIFT = 0.36, RUNG = 0.28, LAD_HW = 0.2, LAD_HH = 1.675, BED_HW = 0.72, BED_HH = 0.23;
const zone = (x, y) => { for (const z of ARENA.zones) if (x > z.x0 && x < z.x1 && y > z.y) return z.name; return 'floor'; };      // zones are listed highest first
const onStairs = (x, a = 0, b = 0) => ARENA.stairs.find(s => s.up > 0 ? x > s.x0 - a && x < s.x1 + b : x > s.x0 - b && x < s.x1 + a);      // a: margin at the foot, b: at the top
const radius = b => b.getUserData().r;
const hookX = L => L.x + L.out * 0.3;
/* both ends and the thickness of each body segment, in its own frame */
const tips = { pelvis: [0, PEL, 0.07], chest: [0, CHEST, 0.08], head: [NECK + HEADR, NECK + HEADR, HEADR], ua: [0, -UARM, 0.04], fa: [0, -FARM, 0.05], th: [0, -THIGH, 0.05], sh: [0, -SHIN, 0.045], ft: [0, -ANKLE + 0.03, 0.01] };
