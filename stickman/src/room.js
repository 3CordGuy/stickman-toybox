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
const STEP_RISE = 0.22, STEP_RUN = 0.31, STEPS = 7, STAIR_X = 8.9;
const SOLIDS = [
  { x0: -4, y0: -4, x1: WORLD.w + 4, y1: 0, kind: 'floor' },
  { x0: -4, y0: 0, x1: 0, y1: 12, kind: 'wall' },
  { x0: WORLD.w, y0: 0, x1: WORLD.w + 4, y1: 12, kind: 'wall' },
  { x0: -4, y0: WORLD.h, x1: WORLD.w + 4, y1: WORLD.h + 4, kind: 'ceiling' },
  { x0: 0, y0: 0, x1: 2.6, y1: 3.1, kind: 'cliff' },
  { x0: 4.4, y0: 2.2, x1: 7.6, y1: 2.42, kind: 'platform' },
];
for (let i = 0; i < STEPS; i++)
  SOLIDS.push({ x0: STAIR_X + i * STEP_RUN, y0: i * STEP_RISE, x1: WORLD.w, y1: (i + 1) * STEP_RISE, kind: 'stair' });
/* corners that can be grabbed. `out` points away from the solid. */
const LEDGES = [
  { x: 2.6, y: 3.1, out: 1, offers: ['ledge', 'lookout', 'down', 'up'] },
  { x: 4.4, y: 2.42, out: -1, offers: ['ledge', 'lookout', 'down', 'up'] },
  { x: 7.6, y: 2.42, out: 1, offers: ['ledge', 'lookout', 'down', 'up'] },
];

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
const zone = (x, y) => x < 2.6 && y > 2.9 ? 'cliff' : x > 4.4 && x < 7.6 && y > 2.3 ? 'platform' : 'floor';
const radius = b => b.getUserData().r;
const hookX = L => L.x + L.out * 0.3;
/* both ends and the thickness of each body segment, in its own frame */
const tips = { pelvis: [0, PEL, 0.07], chest: [0, CHEST, 0.08], head: [NECK + HEADR, NECK + HEADR, HEADR], ua: [0, -UARM, 0.04], fa: [0, -FARM, 0.05], th: [0, -THIGH, 0.05], sh: [0, -SHIN, 0.045], ft: [0, -ANKLE + 0.03, 0.01] };
