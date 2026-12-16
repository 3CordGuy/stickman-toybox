/* ======================================================================
   ROPE, fixed at two points, or at one.
   Cut either end and the rest hangs from the other (`free`): `a` is then always
   the end that's still tied and `b` is wherever the loose end has got to.
   A rope has one length. With somebody on it, the place he's holding can be
   anywhere that's within reach of both ends at once, so swinging, sagging and
   the way it goes tight near the ends all come out of the physics.
   ====================================================================== */
const ROPE_N = 22;
function createRopes(W) {
  const { sim, V } = W; sim.ropes = []; sim.fallen = []; sim.ropeNews = -99;      // when somebody last rearranged them
  /* slack: 1 is bar-tight, 1.3 is a deep loop */
  sim.addRope = (ax, ay, bx, by, slack = 1.05) => {
    if (bx < ax) [ax, ay, bx, by] = [bx, by, ax, ay]; const r = { a: { x: ax, y: ay }, b: { x: bx, y: by }, slack, on: [] }; measure(r); r.pts = Array.from({ length: ROPE_N + 1 }, (_, i) => { const k = i / ROPE_N, y = lerp(ay, by, k) - 4 * k * (1 - k) * r.sag; return { x: lerp(ax, bx, k), y, px: lerp(ax, bx, k), py: y }; }); for (let i = 0; i < 60; i++) relax(r, 1 / 120); sim.ropes.push(r); while (sim.ropes.length > 8) sim.removeRope(sim.ropes[0]); return r;
  };
  function measure(r) { const d = Math.max(0.3, hyp(r.b.x - r.a.x, r.b.y - r.a.y)); r.span = d; r.len = d * r.slack + 0.04; r.sag = Math.sqrt(Math.max(0, (r.len / 2) ** 2 - (d / 2) ** 2)) * 0.85; }
  sim.removeRope = r => { const i = sim.ropes.indexOf(r); if (i < 0) return; for (const m of sim.men) m.offRope(r); sim.ropes.splice(i, 1); const p = pointAt(r, r.len / 2); sim.events.push({ type: 'poof', x: p.x, y: p.y }); };
  const flip = r => { [r.a, r.b] = [r.b, r.a]; r.pts.reverse(); };
  /* let go of one end. Anybody hanging on it goes with it. Cut the last one and the whole thing drops */
  sim.cutRope = (r, end) => {
    if (!sim.ropes.includes(r) || r.free && end === 'b') return false; const at = { ...r[end] }; sim.ropeNews = sim.time; sim.events.push({ type: 'snap', x: at.x, y: at.y });
    if (r.free) { for (const m of sim.men) m.offRope(r); sim.ropes.splice(sim.ropes.indexOf(r), 1); r.a = null; r.left = 1.8; sim.fallen.push(r); return true; }
    const other = end === 'a'; if (other) flip(r); r.free = true; r.b = { ...r.b }; r.pull = null; for (const m of sim.men) m.roper.cut(r, other); return true;
  };
  /* take hold of the loose end, and let it go again (null) */
  sim.pullRope = (r, to) => { r.pull = to && { x: clamp(to.x, 0.02, WORLD.w - 0.02), y: clamp(to.y, 0.02, WORLD.h - 0.02) }; };
  sim.tieRope = (r, x = r.b.x, y = r.b.y) => { if (!r.free) return; sim.ropeNews = sim.time; for (const m of sim.men) m.offRope(r); const d = hyp(x - r.a.x, y - r.a.y), k = d < r.len + 0.6 ? 1 : r.len / d; /* it gives a little, to reach */ r.free = false; r.pull = null; r.b = { x: lerp(r.a.x, x, k), y: Math.max(0.1, lerp(r.a.y, y, k)) }; r.slack = clamp((r.len - 0.04) / Math.max(0.3, d * k), 1.005, 6); if (r.b.x < r.a.x) flip(r); measure(r); };
  sim.tuneRope = (r, by) => { if (r.free) { r.len = clamp(r.len + by * 4, 0.8, 12); for (const m of sim.men) m.roper.rehang(r); return; } for (const m of sim.men) m.offRope(r); r.slack = clamp(r.slack + by, 1.005, 1.6); measure(r); };
  sim.moveRopeEnd = (r, end, x, y) => { sim.ropeNews = sim.time; if (r.free && end === 'b') { sim.pullRope(r, { x, y }); return; } const far = hyp(x - r[end].x, y - r[end].y); r[end].x = clamp(x, 0.02, WORLD.w - 0.02); r[end].y = clamp(y, 0.1, WORLD.h - 0.02); if (r.free) { for (const m of sim.men) far > 0.5 ? m.offRope(r) : m.roper.rehang(r); return; } measure(r); for (const m of sim.men) m.offRope(r); };
  /* the bit of it you can see: a chain of points pinned at the ends and wherever a hand or foot has hold of it */
  function relax(r, dt) {
    if (r.free) { hangLoose(r, dt); return; }
    const P = r.pts, L = r.len / ROPE_N, pin = r.on.map(o => ({ i: clamp(Math.round(o.s / L), 1, ROPE_N - 1), x: o.x, y: o.y }));
    for (const p of P) { const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - GRAV * dt * dt; }
    for (let k = 0; k < 14; k++) { P[0].x = r.a.x; P[0].y = r.a.y; P[ROPE_N].x = r.b.x; P[ROPE_N].y = r.b.y; for (const q of pin) { P[q.i].x = q.x; P[q.i].y = q.y; } for (let i = 0; i < ROPE_N; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1e-6, e = (d - L) / d / 2; a.x += dx * e; a.y += dy * e; b.x -= dx * e; b.y -= dy * e; } }
    P[0].x = r.a.x; P[0].y = r.a.y; P[ROPE_N].x = r.b.x; P[ROPE_N].y = r.b.y; for (const q of pin) { P[q.i].x = q.x; P[q.i].y = q.y; }
  }
  /* the same chain with a loose end (or two), which the floor and the walls can stop */
  function hangLoose(r, dt) {
    const P = r.pts, L = r.len / ROPE_N, pin = r.on.map(o => ({ i: clamp(Math.round(o.s / L), 1, ROPE_N - 1), x: o.x, y: o.y })), fix = () => { if (r.a) { P[0].x = r.a.x; P[0].y = r.a.y; } if (r.pull) { const q = P[ROPE_N]; q.x = r.pull.x; q.y = r.pull.y; } for (const q of pin) { P[q.i].x = q.x; P[q.i].y = q.y; } };
    for (const p of P) { let vx = (p.x - p.px) * 0.994, vy = (p.y - p.py) * 0.994; const v = hyp(vx, vy), top = 14 * dt; if (v > top) { vx *= top / v; vy *= top / v; } if (p.low) vx *= 0.8; p.px = p.x; p.py = p.y; p.x += vx; p.y += vy - GRAV * dt * dt; }
    for (let k = 0; k < 24; k++) { fix(); for (let i = 0; i < ROPE_N; i++) { const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy) || 1e-6, e = (d - L) / d / 2; a.x += dx * e; a.y += dy * e; b.x -= dx * e; b.y -= dy * e; } if (k % 6 === 5) for (const p of P) stop(p); } fix();
    const q = P[ROPE_N]; r.b.x = q.x; r.b.y = q.y;
  }
  function stop(p) {
    p.x = clamp(p.x, 0.03, WORLD.w - 0.03); p.low = p.y < 0.03; if (p.low) p.y = 0.03;
    for (const s of SOLIDS) if (p.x > s.x0 && p.x < s.x1 && p.y > s.y0 && p.y < s.y1 + 0.03) { const up = s.y1 + 0.03 - p.y, l = p.x - s.x0, r = s.x1 - p.x, dn = s.y0 > 0 ? p.y - s.y0 : 9, m = Math.min(up, l, r, dn); if (m === up) { p.y = s.y1 + 0.03; p.low = true; } else if (m === dn) p.y = s.y0; else p.x = m === l ? s.x0 : s.x1; }
  }
  let tick = 0; W.stepRopes = dt => { if (!sim.ropes.length && !sim.fallen.length || ++tick % 2) return; for (const r of sim.ropes) relax(r, dt * 2); for (const r of sim.fallen.slice()) { hangLoose(r, dt * 2); if ((r.left -= dt * 2) < 0) { sim.fallen.splice(sim.fallen.indexOf(r), 1); const p = r.pts[ROPE_N >> 1]; sim.events.push({ type: 'poof', x: p.x, y: p.y }); } } };
  const pointAt = W.ropePoint = (r, s) => { const k = clamp(s / r.len, 0, 1) * ROPE_N, i = Math.min(ROPE_N - 1, Math.floor(k)), a = r.pts[i], b = r.pts[i + 1], u = k - i; return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }; };
  /* the closest bit of rope to a point */
  W.ropeNear = (r, x, y) => { let best = null; for (let i = 0; i < ROPE_N; i++) { const a = r.pts[i], b = r.pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, u = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), px = a.x + dx * u, py = a.y + dy * u, d = hyp(px - x, py - y); if (!best || d < best.d) best = { d, x: px, y: py, s: (i + u) / ROPE_N * r.len }; } return best; };
  /* where the rope goes when somebody's weight is on it at this x: the lowest point that both halves can still reach */
  W.ropeLoaded = (r, x) => { const f = y => hyp(x - r.a.x, y - r.a.y) + hyp(x - r.b.x, y - r.b.y) - r.len; const k = clamp((x - r.a.x) / (r.b.x - r.a.x || 1), 0, 1); let hi = lerp(r.a.y, r.b.y, k), lo = hi - r.len; if (f(hi) > 0) return hi; for (let i = 0; i < 18; i++) { const m = (hi + lo) / 2; f(m) > 0 ? lo = m : hi = m; } return hi; };
  sim.ropeAt = (x, y, slack = 0.16) => { let best = null; for (const r of sim.ropes) { for (const e of ['a', 'b']) { const d = hyp(r[e].x - x, r[e].y - y); if (d < Math.max(0.2, slack) && (!best || d < best.d)) best = { r, end: e, d: d * 0.5 }; } const n = W.ropeNear(r, x, y); if (n.d < slack && (!best || n.d + 0.1 < best.d)) best = { r, d: n.d + 0.1 }; } return best; };      /* a knot wins over the rope next to it */
}

/* ---------- one man on a rope ---------- */
function createRoper(a) {
  const { man, W, B, S, say, go, setAct, setFacing, armTo, arm, legTo, leg, upright, drive, limp, pull, pos, at, handPos, anklePos, shoulderPos, headPos, kneePos, groundAt, rayHit, toStand, ego, M, scare } = a, { sim, V, world, planck, ground } = W, me = () => pos(man.pelvis); B.rope = null;
  const held = [null, null];
  function letGo(i) { const h = held[i]; if (!h) return; for (const j of h.j) if (j) world.destroyJoint(j); h.r.on.splice(h.r.on.indexOf(h.mark), 1); held[i] = null; }
  const offAll = () => { letGo(0); letGo(1); const K = B.rope; if (K && K.mark) K.r.on.splice(K.r.on.indexOf(K.mark), 1); B.rope = null; };
  man.offRope = r => { if (B.rope && (!r || B.rope.r === r)) { offAll(); if (B.st === 'rope') { go('fall'); B.noStand = 0.2; B.ropeCd = 0.6; } } };
  /* two leashes, one to each end, as long as the rope on that side */
  function hold(i, r, s) {
    letGo(i); s = clamp(s, 0.06, r.len - 0.06); const b = man.arms[i].fa.b, mk = (p, l) => world.createJoint(planck.RopeJoint({ bodyA: ground, bodyB: b, localAnchorA: V(p.x, p.y), localAnchorB: V(0, -FARM), maxLength: Math.max(0.03, l), collideConnected: true }));
    const q = handPos(i), mark = { s, x: q.x, y: q.y }; held[i] = { r, s, mark, j: [mk(r.a, s), r.free ? null : mk(r.b, r.len - s)] }; r.on.push(mark);
  }
  const ropeDir = (r, dir) => dir > 0 ? r.b : r.a;
  /* the end he's facing has just been cut, or the knot has moved, with him on it */
  const rehang = r => { if (B.rope && B.rope.r === r) for (const i of [0, 1]) if (held[i]) hold(i, r, held[i].s); };
  function cut(r, other) {
    const K = B.rope; if (!K || K.r !== r) return; if (K.mode === 'walk') { offAll(); go('fall'); B.trip = true; B.ropeCd = 0.15; scare(1); say('slip', 4, 1.2); return; }
    for (const i of [0, 1]) if (held[i]) hold(i, r, other ? r.len - held[i].s : held[i].s); K.reach = undefined; K.dir = -1; K.mode = 'swing'; K.goal = null; K.T = K.t + rand(3, 5.5); scare(1); say('ropeCut', 4, 1.3);
  }
  const slope = r => r.free ? -1.5 : Math.atan2(r.b.y - r.a.y, r.b.x - r.a.x);      // up to the right is positive

  /* ---------- getting on ---------- */
  function start(r, s, mode, dir, extra) {
    offAll(); for (const q of man.parts) a.ghostOff(q); go('rope'); const K = B.rope = { r, s, mode, dir, t: 0, next: 0, tilt: 0, tiltV: rand(-0.3, 0.3), from: { x: me().x, y: me().y, pp: B.pp, cp: B.cp }, ...extra }; B.act = { name: 'rope', t: 0, dur: 99 }; B.bal.length = 0;
    if (mode === 'walk') { K.mark = { s, x: 0, y: 0 }; r.on.push(K.mark); say('ropeWalk', 2, 1.5); } else { for (const i of [0, 1]) hold(i, r, clamp(s + (i ? -0.11 : 0.11) * (dir || 1), 0.08, r.len - 0.08)); if (mode !== 'catch') say(mode === 'swing' ? 'ropeSwing' : 'ropeGrab', 2, 1.2); } if (mode === 'catch') K.mode = 'hang'; return K;
  }
  /* falling past one? grab it */
  function snatch() {
    if (!sim.ropes.length || B.ropeCd > 0 || B.held || B.koT > 0 || B.limpT > 0 || B.tr || B.fly || B.cling || B.speed > 9.5 || B.bal.length) return false; const want = B.ropeJump; if (!want && (B.v.y > -0.3 || B.dropping || B.hop > 0 || B.jumping > 0)) return false;
    for (const r of want ? [want] : sim.ropes) { if (!sim.ropes.includes(r)) continue; const s = shoulderPos();
      if (want && B.ropePlan && B.ropePlan.hop) {                // from one rope to the next: reach for it, and grab it as it goes by
        const P = B.ropePlan, n = W.ropeNear(r, s.x, s.y + 0.35); for (const i of [0, 1]) armTo(i, n.x, n.y, 1, 120); B.look = { x: n.x, y: n.y }; const last = P.d === undefined ? 9 : P.d; P.d = n.d; if (n.s < 0.3 || n.s > r.len - 0.12 || n.d > 0.62 || n.d > 0.2 && n.d < last) continue;
        if (Math.random() < (ego.thrill ? 0.12 : ego.poise === undefined ? 0 : 0.07)) { B.ropeJump = B.ropePlan = null; B.ropeCd = 1.5; B.trip = true; scare(1); say('slip', 4, 1.2); return false; }      // fingertips. Not this time
        B.ropeJump = B.ropePlan = null; B.missed = 0; const K = start(r, n.s, 'catch', P.dir); Object.assign(K, P, { hop: false, d: undefined }); S.vaults++; B.stunt = { t: sim.time, kind: 'flip' }; B.relief = 0.6; a.wants().feel('fun', -0.15); a.wants().feel('pride', -0.15); say('ropeHopGot', 4, 1.1); sim.events.push({ type: 'grip', x: n.x, y: n.y }); return true;
      }
      if (want && B.ropePlan && B.ropePlan.at) { const q = W.ropePoint(r, B.ropePlan.at); for (const i of [0, 1]) armTo(i, q.x, q.y, 1, 200); if (hyp(q.x - s.x, q.y - s.y) > ARM + 0.1) continue; const plan = B.ropePlan; B.ropeJump = B.ropePlan = null; Object.assign(start(r, plan.at, 'swing', plan.dir), plan); return true; }      // a leap for a particular bit of it
      const n = W.ropeNear(r, s.x, s.y + 0.3); if (n.d > (want ? 0.62 : 0.55) || n.s < 0.12 || n.s > r.len - 0.12) continue; if (!want && Math.random() > 0.25) continue; B.ropeJump = null; const K = start(r, n.s, 'catch', man.f); if (!want) { say('ropeCaught', 4, 1.2); scare(0.6); K.mode = 'hang'; K.until = 1; } else Object.assign(K, B.ropePlan || { mode: 'hang' }); B.ropePlan = null; return true; } return false;
  }

  /* ---------- on it ---------- */
  function step(dt) {
    const K = B.rope, T = sim.time; if (!K || !sim.ropes.includes(K.r)) { offAll(); go('fall'); return; } K.t += dt; B.act.t = K.t; if (B.held || B.koT > 0) { offAll(); go('fall'); return; }
    if (K.t > 45) { drop(); return; } if (K.mode === 'walk') walk(K, dt); else dangle(K, dt);
  }
  function drop(line) { offAll(); go('fall'); B.noStand = 0.1; B.ropeCd = 1.2; B.trip = false; if (line) say(line, 3, 1.2); }
  const below = () => { const p = me(), g = groundAt(p.x, p.y + 0.1, 8); return g ? p.y - g.y : 9; };

  /* hanging: still, hand over hand, or swinging */
  function dangle(K, dt) {
    const { r } = K, T = sim.time, p = me(), n = held.filter(Boolean).length; if (!n) { drop('slip'); return; } for (const i of [0, 1]) if (held[i]) { const q = handPos(i); held[i].mark.x = q.x; held[i].mark.y = q.y; }
    const g = { x: 0, y: 0 }; for (const h of held) if (h) { g.x += h.mark.x / n; g.y += h.mark.y / n; } const s = held.filter(Boolean).reduce((t, h) => t + h.s, 0) / n; K.s = s; B.refY = p.y - HIP_H; B.effort = K.mode === 'swing' ? 0 : 0.2; B.look = { x: g.x + (K.dir || man.f) * 0.6, y: g.y + (K.mode === 'swing' ? -0.6 : 0.1) };
    const steep = Math.abs(slope(r)), v = man.chest.b.getLinearVelocity();
    // the arms do some of the work, but only by pulling down on the rope: his whole weight still hangs from it
    const level = K.mode !== 'swing' && steep <= 0.9, lift = K.mode === 'swing' ? 0.2 : level ? 0.4 : 0.62, want = g.y - (K.mode === 'swing' ? 0.82 : steep > 0.9 ? 0.7 : 1.04 - 0.1 * Math.sin(Math.PI * clamp((K.rt || 0) / 0.4, 0, 1))), fy = r.free && K.mode === 'swing' ? 0 : clamp(M * lift * GRAV + M * 34 * (want - p.y) - M * 7 * v.y, 0, M * GRAV * 1.25); for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(0, fy / 2), q.b.getWorldCenter(), true); for (const i of [0, 1]) if (held[i]) man.arms[i].fa.b.applyForce(V(0, -fy / n), at(man.arms[i].fa, 0, -FARM), true);
    for (const i of [0, 1]) if (held[i]) { const A = man.arms[i]; limp(A.jS, 0.1); drive(A.jE, K.mode === 'swing' ? 0.12 : level ? 0.25 : 0.75, 0.35, 8); held[i].age = (held[i].age || 0) + dt; }
    if (K.mode === 'hang' && r.free) { K.mode = 'swing'; K.T = K.t + rand(2.5, 5); }
    if (K.mode === 'swing') { r.free ? vine(K, p, g, dt) : swing(K, p, g, dt); return; }
    const w = K.mode === 'hang' ? 3 : 8, tuck = level && below() < 1.0; for (const i of [0, 1]) if (tuck) leg(i, 1.35 + 0.15 * Math.sin(T * w + i * Math.PI), -1.5, 0.6, 12); /* knees up over a roof */ else leg(i, steep > 0.9 ? 0.9 + 0.35 * Math.sin(T * w + i * Math.PI) : 0.35 + 0.3 * Math.sin(T * w + i * Math.PI), steep > 0.9 ? -1.1 : -0.6, 0.35); drive(man.jWaist, 0, 0.4); drive(man.jNeck, 0.3, 0.5); upright(man.chest, 0.05, 90, 12, 45);
    if (K.mode === 'hang') {                                   // what now? along it, or down
      if (K.t > (K.until || 0.8)) { const low = below() < 2.3, d = r.b.y > r.a.y + 0.3 ? 1 : r.a.y > r.b.y + 0.3 ? -1 : Math.sign(r.len / 2 - s) || 1, to = [d, -d].find(d => landing(r, d)); if (low && Math.random() < 0.6 || !to) { if (below() < 4.2) drop('ropeDrop'); else { K.mode = 'go'; K.dir = d; } } else { K.mode = 'go'; K.dir = to; } } return;
    }
    if (K.upTo && (K.s <= K.upTo + 0.1 || K.s < 0.95)) { K.mode = 'swing'; K.upTo = 0; K.dir = K.way; K.reach = undefined; for (const i of [0, 1]) if (!held[i]) hold(i, r, held[1 - i].s + 0.2); return; }
    // hand over hand
    const dir = K.dir, end = dir > 0 ? r.len : 0; if (man.f !== dir && steep < 1.1) setFacing(dir); if (K.reach === undefined) { const back = !held[0] ? 0 : !held[1] ? 1 : (held[0].s - held[1].s) * dir < 0 ? 0 : 1; K.reach = back; K.rt = 0; letGo(back); }
    const i = K.reach, o = held[1 - i]; K.rt += dt; if (!o) { drop('slip'); return; } const ahead = clamp(o.s + dir * (steep > 0.9 ? 0.3 : 0.34), 0.07, r.len - 0.07), E = ropeDir(r, dir), dx = E.x - o.mark.x, dy = E.y - o.mark.y, d = hyp(dx, dy) || 1, step = Math.abs(ahead - o.s), tx = o.mark.x + dx / d * step, ty = o.mark.y + dy / d * step, u = clamp(K.rt / 0.3, 0, 1);
    armTo(i, tx, ty + 0.05, 1.1, 170); const along = M * 5.5 * u; for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(clamp(along * Math.sign(tx - p.x + dir * 0.05) - M * 1.8 * v.x, -M * 6, M * 6) / 2, steep > 0.5 ? M * 3 * Math.max(0, dy / d) * u / 2 : 0), q.b.getWorldCenter(), true);
    const L = lip(r, dir); if (L && p.y < L.y - 0.1) for (const q of [man.pelvis, man.chest, man.head]) { const c = q.b.getWorldCenter(), gap = 0.24 - (c.x - L.x) * L.out; if (gap > 0 && gap < 0.8) q.b.applyForce(V(L.out * q.mass * (150 * gap - 14 * q.b.getLinearVelocity().x * L.out), 0), c, true); }      // keep out from under the edge he's climbing to
    const h = handPos(i); if (hyp(h.x - tx, h.y - ty) < 0.13 || K.rt > 0.5) { hold(i, r, ahead); K.reach = undefined; sim.events.push({ type: 'step', x: tx, y: ty, hard: false }); B.sta = Math.max(0, B.sta - 0.008); if (Math.random() < 0.1) say('climb', 1, 1); }
    if (Math.abs(end - o.s) < 0.42) { const low = L && L.y - man.chest.b.getWorldCenter().y; if (low > 0.66 && low < 1.4 && (K.top = (K.top || 0) + dt) < 0.9) return; /* one more pull: the edge is still too high to reach */ arrive(K, dir); }
    else if (K.down && below() < 2.1) drop('ropeDrop');
  }
  /* is there anywhere to stand at that end? */
  function landing(r, dir) { const E = ropeDir(r, dir); let best = null; for (const k of [0.35, 0.6, -0.35, -0.6, 0.1]) { const g = groundAt(E.x + k, E.y + 0.7, 3.2); if (g && E.y - g.y < 2.5 && (!best || E.y - g.y < best.up - 0.05) && !rayHit(E.x + k, g.y + 0.2, E.x + k, g.y + 1.8, false)) best = { x: E.x + k, y: g.y, up: E.y - g.y }; } return best; }
  /* the edge at that end, if it's one he'd have to climb up over */
  const lip = (r, dir) => { const E = ropeDir(r, dir); return LEDGES.find(L => hyp(L.x - E.x, L.y - E.y) < 0.7) || null; };
  function arrive(K, dir) {
    const K0 = K.r, l = landing(K0, dir), p = me(); S.climbs++; B.relief = 1; if (K0.free && dir > 0) { drop('ropeDrop'); return; } if (K0.free && !l) { K.mode = 'swing'; K.T = K.t + 3; return; } if (!l) { if (below() < 4.5) drop('ropeDrop'); else { K.dir = -dir; K.reach = undefined; } return; }
    offAll(); B.ropeCd = 1.5; const d = Math.sign(l.x - p.x) || dir; setFacing(d); if (p.y - l.y > 0.45) { go('fall'); B.noStand = 0.05; for (const q of man.parts) q.b.setLinearVelocity(V(clamp((l.x - p.x) * 2.2, -2, 2), 0.6)); say('ropeDone', 2, 1.4); }      // step down onto it
    else {
      const L = lip(K0, dir), c = man.chest.b.getWorldCenter(), under = L && p.y < L.y; go('fall'); B.jumping = 1; B.ledgeCd = 0; B.noStand = 0.3;
      const vx = under ? clamp((L.x + L.out * 0.16 - c.x) * 4, -1.4, 1.4) : d * 0.9, vy = under ? Math.sqrt(2 * GRAV * clamp(L.y - 0.5 - c.y, 0.1, 0.5)) : 1.6; for (const q of man.parts) q.b.setLinearVelocity(V(vx, vy));
    }                                                                                                             // grab the ledge and climb up
  }
  /* pump, pump, pump… and away */
  function swing(K, p, g, dt) {
    const v = B.v.x, T = sim.time, dir = Math.sign(v) || man.f, off = p.x - g.x; if (Math.abs(v) > 0.5 && dir !== man.f && Math.abs(off) < 0.12) setFacing(dir); const push = K.t < K.T ? 3.4 : 0; for (const q of man.parts) q.b.applyForce(V(clamp(dir * push, -4, 4) * q.mass * (Math.abs(off) < 0.75 ? 1 : 0), 0), q.b.getWorldCenter(), true);
    const fwd = v * man.f > 0 ? clamp(Math.abs(v) / 2, 0, 1) : -0.3; for (const i of [0, 1]) leg(i, 0.3 + 1.1 * Math.max(0, fwd), fwd > 0 ? -0.25 : -1.1, 0.5, 12); drive(man.jWaist, fwd > 0 ? -0.3 : 0.15, 0.4); drive(man.jNeck, 0.1, 0.4); B.joy = ego.thrill ? 1 : B.joy;
    if (Math.abs(v) > 1.6 && !(K.whee > T)) { K.whee = T + 2.2; say('ropeWhee', 3, 1.1); B.stunt = { t: T, kind: 'flip' }; }
    if (K.tour && K.tour.hops > 0 && Math.abs(v) > 1 && (K.seek = (K.seek || 0) + 1) % 4 === 0) { const s = shoulderPos(); for (const q of sim.ropes) if (q !== K.r && !shut(q)) { const f = flyBy(s.x, s.y + 0.35, v, B.v.y, q); if (f && f.d < 0.18 && clear(s.x, s.y + 0.35, f) > 1.6) { K.aim = { r: q, dir: Math.sign(v), y: f.y }; K.seek = 2; if (leapTo(K, v)) return; K.aim = null; } } }
    if (K.t > K.T && (Math.abs(v) > 1.4 && B.v.y > 0.15 && off * v > 0 || K.t > K.T + 3)) { S.vaults++; a.wants().feel('fun', -0.35); for (const q of man.parts) { const u = q.b.getLinearVelocity(); q.b.setLinearVelocity(V(u.x * 1.15, u.y + 0.6)); } drop('ropeFly'); }
  }

  /* ---------- Tarzan ----------
     Hanging from one knot. He throws his legs about to go higher, and lets go when it'll carry him to the far side,
     or once he's had enough: one of them flings himself off the top, the other waits for it to stop. */
  function vine(K, p, g, dt) {
    if (K.tour === undefined) K.tour = !K.goal && (ego.thrill || ego.poise === undefined) ? { hops: pick([2, 3, 4]), did: 0 } : null;
    if (K.tour && K.aim === undefined && K.t > 0.25) { lineUp(K); if (K.mode !== 'swing') return; }
    const A = K.r.a, R = Math.max(0.6, hyp(p.x - A.x, p.y - A.y)), off = p.x - A.x, lean = off / R, v = B.v.x, T = sim.time, bold = ego.thrill || ego.poise === undefined, done = K.t > K.T && !K.goal && !K.aim, d = Math.abs(v) > 0.15 ? Math.sign(v) : Math.abs(lean) > 0.1 ? -Math.sign(lean) : K.dir || man.f;
    const high = K.goal || K.aim ? 0.8 : bold ? 0.76 : 0.5, energy = (B.v.x ** 2 + B.v.y ** 2) / 2 + GRAV * (p.y - A.y + R), most = GRAV * R * (1 - Math.sqrt(1 - high * high)), push = done && !bold ? -2.2 : energy < most ? 3 : 0; for (const q of man.parts) q.b.applyForce(V(d * push * q.mass, 0), q.b.getWorldCenter(), true);
    if (d !== man.f && Math.abs(v) > 0.6 && Math.abs(lean) < 0.25) setFacing(d);
    const fwd = v * man.f > 0 ? clamp(Math.abs(v) / 2.2, 0, 1) : -0.3; for (const i of [0, 1]) leg(i, 0.35 + 1.05 * Math.max(0, fwd) - i * 0.18, fwd > 0 ? -0.45 - i * 0.25 : -1.2, 0.5, 12); drive(man.jWaist, fwd > 0 ? -0.25 : 0.15, 0.4); drive(man.jNeck, 0.1, 0.4); if (bold) B.joy = 1;
    if (Math.abs(v) > 2 && !(K.whee > T)) { K.whee = T + 2.4; say('ropeWhee', 3, 1.1); B.stunt = { t: T, kind: 'flip' }; }
    if (K.aim) { if (leapTo(K, v)) return; if (K.t > K.T + 9) { K.aim = null; K.tour = null; K.goal = across(K.r, K.s, 1) || across(K.r, K.s, -1); K.T = K.t; } return; }
    if (K.goal) { const G = K.goal, t = flight(p.y, B.v.y, G.y); if (v * G.dir > 0.8 && t > 0) { const x = (p.x + v * t - G.x) * G.dir; if (x > 0.35 && x < G.deep - 0.3) { away(); B.dropping = { o: { x: G.x + G.dir * x, y: G.y }, then: null, t: 2 }; a.wants().feel('pride', -0.35); return; } } if (K.t > K.T + 6) K.goal = null; return; }
    if (done && (bold ? Math.abs(v) > 1.4 && B.v.y > 0.3 && off * v > 0 : Math.abs(v) < 0.7 && Math.abs(lean) < 0.2 && below() < 3) || K.t > K.T + 5) { if (bold) { for (const q of man.parts) { const u = q.b.getLinearVelocity(); q.b.setLinearVelocity(V(u.x * 1.1, u.y + 0.5)); } away(); } else drop('ropeDrop'); }
  }
  /* ---------- from rope to rope ----------
     A tour is a few hops. On each rope he works out which other one a swing would reach and how high up to hold on for it,
     climbs to there, swings, and lets go when he'd fly past the next one within arm's reach. */
  const shut = r => r.pull || r.len < 1 || sim.men.some(m => m !== man && (m.B.rope && m.B.rope.r === r || m.B.ropeJump === r));
  /* flying from x, y: how close do his hands get to that rope, where and how high? */
  function flyBy(x, y, vx, vy, r) {
    let best = null; for (let t = 0.12; t < 1.3; t += 0.045) { const hx = x + vx * t, hy = y + vy * t - GRAV * t * t / 2; if (hy < 1 || hx < 0.3 || hx > WORLD.w - 0.3) break; const n = W.ropeNear(r, hx, hy); if (n.s < 0.45 || n.s > r.len - 0.3) continue; if (!best || n.d < best.d) best = { d: n.d, t, s: n.s, x: hx, y: hy }; else if (best.d < 0.3) break; } return best;
  }
  const clear = (x, y, to) => { const g = groundAt(to.x, to.y, 9), up = g ? to.y - g.y : 9; return rayHit(x, y - 0.4, to.x, to.y - 0.4, false) || rayHit(x, y - 1.2, to.x, to.y - 1.1, false) ? 0 : up; };      // how far off the ground he'd be when he caught it
  function hopFrom(r, s, dir) {
    if (!r.free) return null; const A = r.a, R = s + 1.05, h = s + 0.5; let best = null;
    for (const q of sim.ropes) if (q !== r && !shut(q)) { const ends = (q.free ? [q.a] : [q.a, q.b]).map(e => (e.x - A.x) * dir); if (Math.max(...ends) < 0.5 || Math.min(...ends) > 5.5) continue;
      for (let th = 0.2; th < 0.85; th += 0.1) { const v = Math.sqrt(Math.max(0, 2 * GRAV * R * (Math.cos(th) - 0.64))), x = A.x + dir * h * Math.sin(th), y = A.y - h * Math.cos(th) + 0.35, f = v > 0.9 && flyBy(x, y, dir * v * Math.cos(th), v * Math.sin(th), q); if (!f || f.d > 0.2 || (f.x - A.x) * dir < 0.5) continue; const up = clear(x, y, f); if (up > 1.75 && (!best || up > best.up)) best = { r: q, dir, up, y: f.y, s }; } } return best;
  }
  function lineUp(K) {
    const way = K.way || K.dir || man.f; K.aim = null; K.goal = null; if (K.tour.hops > 0) for (const dir of [way, -way]) { for (let s = K.s; s > 0.95; s -= 0.3) { const f = hopFrom(K.r, s, dir); if (f && (!K.aim || Math.min(f.up, 3.2) - (K.s - s) * 0.12 > Math.min(K.aim.up, 3.2) - (K.s - K.aim.s) * 0.12 + 0.05)) K.aim = f; } if (K.aim) break; }
    if (K.aim) { K.way = K.dir = K.aim.dir; K.T = K.t + 3; K.seek = 0; if (K.s - K.aim.s > 0.2) { K.upTo = K.aim.s; K.mode = 'go'; K.dir = -1; K.reach = undefined; } return; }
    if (K.tour.did) { K.goal = across(K.r, K.s, way) || across(K.r, K.s, -way); K.T = K.t + rand(1.5, 3); B.bow = sim.time + 14; }      // and that was the last one: off to a ledge, or just off
  }
  function leapTo(K, v) {
    const N = K.aim; if (!sim.ropes.includes(N.r) || shut(N.r)) { K.aim = undefined; K.tour.hops--; return false; } K.seek += 1; if (v * N.dir < 0.8 || K.seek % 3) return false; const mid = N.r.pts[ROPE_N >> 1], fuss = clamp((K.t - K.T) / 5, 0, 1); if (hyp(mid.x - mid.px, mid.y - mid.py) * 120 > 1 + fuss * 2) return false;      // wait for it to stop waving about
    const s = shoulderPos(), f = flyBy(s.x, s.y + 0.35, v, B.v.y, N.r); if (!f || f.d > 0.16 + fuss * 0.16 || f.y < N.y - 0.3 - fuss * 0.5 || clear(s.x, s.y + 0.35, f) < 1.75 - fuss * 0.4) return false;
    const free = N.r.free || N.r.sag > 0.35, tour = { hops: K.tour.hops - 1, did: K.tour.did + 1 }; S.vaults++; drop('ropeHop'); B.noStand = 0.4; B.ropeCd = 0; B.ledgeCd = 0.7; B.ropeJump = N.r; B.ropePlan = { hop: true, mode: free ? 'swing' : 'go', dir: N.dir, way: N.dir, T: rand(3, 5), tour }; B.missed = (B.missed || 0) + 1; B.missedAt = sim.time; return true;
  }
  /* on his feet with nothing to do: take a bow, have another go, or try out what's just been put up */
  function eager() {
    const T = sim.time, bold = ego.thrill || ego.poise === undefined, act = () => options().find(o => o.verb === 'trapeze');
    if (B.bow > T) { B.bow = 0; sim.toured = { who: man, t: T }; B.missed = 0; say('trapezeDone', 3, 1.8); a.wants().feel('pride', -0.4); B.joy = 1.5; setAct(bold ? 'flex' : 'hips', 1.9); return true; }
    if (B.missed && T - B.missedAt < 25) { const o = B.missed < (bold ? 4 : 2) && act(); if (o) { B.missedAt = -99; say('ropeAgain', 3, 1.5); o.go(); return true; } } else if (B.missed && T - B.missedAt > 60) B.missed = 0;
    const show = sim.toured; if (!bold && show && show.who !== man && T - show.t < 30 && B.showSeen !== show.t) { const o = act(); if (o) { B.showSeen = show.t; if (Math.random() < 0.45) { say('ropeDare', 3, 1.8); o.go(); return true; } } }      // he's not having THAT
    if (bold && T - sim.ropeNews < 45 && T - sim.ropeNews > 1 && B.newsSeen !== sim.ropeNews) { const o = act(); if (o) { B.newsSeen = sim.ropeNews; say('ropeIdea', 3, 1.5); o.go(); return true; } } return false;
  }
  const away = () => { S.vaults++; a.wants().feel('fun', -0.4); drop('ropeFly'); B.ropeCd = 2; };
  const flight = (y, vy, to) => { const q = vy * vy + 2 * GRAV * (y - to - HIP_H); return q > 0 ? (vy + Math.sqrt(q)) / GRAV : -1; };
  /* is there a ledge over there that a good swing would reach? */
  function across(r, s, dir, here) {
    const A = r.a, R = s + 1.05, top = 0.8, reach = y => { let far = -9; for (let th = 0.1; th < 0.85; th += 0.08) { const v = Math.sqrt(Math.max(0, 2 * GRAV * R * (Math.cos(th) - Math.sqrt(1 - top * top)))), t = flight(A.y - R * Math.cos(th), v * Math.sin(th), y); if (t > 0) far = Math.max(far, R * Math.sin(th) + v * Math.cos(th) * t); } return far; };
    const L = LEDGES.filter(L => L.out === -dir && (L.x - A.x) * dir > 0.2 && (L.x - A.x) * dir + 0.45 < reach(L.y) && zone(L.x + dir * 0.3, L.y + 0.8) !== here && !rayHit(L.x + dir * 0.6, L.y + 0.15, L.x + dir * 0.6, L.y + 1.8)).sort((a, b) => b.y - a.y)[0];
    if (!L) return null; let deep = 0.6; while (deep < 2.6 && (g => g && Math.abs(g.y - L.y) < 0.05)(groundAt(L.x + dir * (deep + 0.2), L.y + 0.5, 1))) deep += 0.2; return { x: L.x, y: L.y, dir, deep };
  }
  const canHop = (r, s, dir) => { for (const d of [dir, -dir]) for (let q = s; q > 0.95; q -= 0.6) if (hopFrom(r, q, d)) return true; return false; };
  /* a hanging one: leap for it off the floor or off a ledge, or climb it */
  function vineOptions(r, out, here) {
    const A = r.a, p = me(), h0 = A.y - B.refY, at = (h, lo) => { const s = clamp(h0 - h, 0.55, r.len - 0.15); return s >= 0.55 && h0 - s >= lo && h0 - s <= 2.5 ? s : 0; }, set = (verb, x, dir, s, goal) => out.push({ verb, r, x, dir, to: goal ? zone(goal.x + dir * 0.3, goal.y + 0.8) : null, go: () => setAct('toRope', 12, { r, x, dir, how: 'vine', at: s, goal, tour: verb === 'trapeze' }) });
    if (r.pull || r.len < 0.8 || hyp(r.b.x - r.pts[ROPE_N].px, r.b.y - r.pts[ROPE_N].py) > 0.03) return;
    for (const L of LEDGES) if (Math.abs(L.y - B.refY) < 0.1 && zone(L.x - L.out * 0.2, L.y + 0.8) === here) {                // off a ledge, over the drop
      const gap = (A.x - L.x) * L.out, s = gap > 0.15 && gap < 1.5 && at(1.95, 1.3); if (!s || rayHit(L.x - L.out * 0.2, L.y + 1.2, A.x, L.y + 1.2)) continue; const goal = across(r, s, L.out, here); set(goal ? 'tarzan' : 'swing', L.x - L.out * 0.22, L.out, s, goal); if (canHop(r, s, L.out)) set('trapeze', L.x - L.out * 0.22, L.out, s, null);
    }
    const g = groundAt(A.x, B.refY + 0.6, 1.2); if (!g || Math.abs(g.y - B.refY) > 0.12 || zone(A.x, B.refY + 0.8) !== here) return;
    const s = at(2.4, 2.05), mine = Math.sign(A.x - p.x) || man.f; if (s) for (const dir of [mine, -mine]) { const x = A.x - dir * 0.8, f = groundAt(x, B.refY + 0.5, 1); if (!f || Math.abs(f.y - B.refY) > 0.1 || [0.5, 1.3].some(y => rayHit(x, B.refY + y, A.x + dir * 0.9, B.refY + y))) continue; const goal = across(r, s, dir, here); set(goal ? 'tarzan' : 'swing', x, dir, s, goal); if (canHop(r, s, dir)) set('trapeze', x, dir, s, null); break; }
    const l = landing(r, -1), q = at(2.2, 1.5); if (l && q && l.y > B.refY + 1) { const x = A.x; out.push({ verb: 'shimmy', r, x, dir: -1, to: zone(l.x, l.y + 0.8), go: () => setAct('toRope', 10, { r, x, dir: -1, how: 'grab' }) }); }
  }

  /* ---------- tightrope ----------
     Arms out, tipping one way and then the other. If it gets away from him he grabs the rope, or he doesn't. */
  function walk(K, dt) {
    const { r } = K, T = sim.time, p = me(), dir = K.dir, E = ropeDir(r, dir), total = r.b.x - r.a.x || 1; if (man.f !== dir) setFacing(dir); const settle = ease(K.t / 0.6);
    K.tiltV += (3.4 * K.tilt + (ego.poise || 1) * (Math.sin(T * 2.3 + man.id) * 1.3 + rand(-13, 13) * 0.35 + (K.gust > 0 ? K.gustD * 2.4 : 0))) * dt; if (K.gust === undefined || (K.gust -= dt) < -2.6) { K.gust = K.gust === undefined ? -rand(0, 2) : rand(0.2, 0.5); K.gustD = pick([-1, 1]); }      // every so often it nearly gets away from him
    K.tiltV -= (6.2 * K.tilt + 2.1 * K.tiltV) * dt * (Math.abs(K.tilt) > 0.3 ? 0.75 : 1); K.tilt += K.tiltV * dt; const wobble = Math.abs(K.tilt);
    K.x = (K.x === undefined ? clamp(p.x, r.a.x + 0.05, r.b.x - 0.05) : K.x) + dir * dt * settle * (wobble > 0.25 ? 0.08 : 0.55 * ego.pace); const y = W.ropeLoaded(r, K.x); K.mark.s = clamp(hyp(K.x - r.a.x, y - r.a.y) , 0.02, r.len - 0.02); K.mark.x = K.x; K.mark.y = y; K.s = K.mark.s; B.refY = y;
    const tx = lerp(K.from.x, K.x + K.tilt * 0.16, settle), ty = lerp(K.from.y, y + HIP_H - 0.07 + 0.02 * Math.sin(T * 6), settle), v = man.pelvis.b.getLinearVelocity(); if (hyp(p.x - tx, p.y - ty) > 0.6) { drop('slip'); return; }
    const fy = clamp(M * (GRAV * 0.96 + 110 * (ty - p.y) - 16 * v.y), 0, M * GRAV * 2), fx = clamp(M * (95 * (tx - p.x) - 16 * v.x), -M * 9, M * 9); for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(fx / 2, fy / 2), q.b.getWorldCenter(), true); upright(man.pelvis, K.tilt * 0.5, 420, 36, 200); upright(man.chest, K.tilt * dir * 1.1 + 0.03, 430, 38, 210); drive(man.jWaist, 0, 0.5); drive(man.jNeck, -0.25, 0.5); B.look = { x: p.x + dir * 1.2, y: y + 0.2 }; if (wobble > 0.2) { scare(0.5 + wobble); }
    const ph = (K.x - r.a.x) / 0.36; for (const i of [0, 1]) { const u = ((ph * dir + i) % 2 + 2) % 2, sw = u < 1, k = sw ? ease(u) : 0, fx = sw ? lerp(K.x - dir * 0.18, K.x + dir * 0.18, k) : lerp(K.x + dir * 0.18, K.x - dir * 0.18, u - 1), gy = W.ropeLoaded(r, clamp(fx, r.a.x, r.b.x)); legTo(i, fx, Math.max(gy, y) + ANKLE + (sw ? 0.07 * Math.sin(Math.PI * u) : 0), 0.9, 0); pull(man.legs[i].ft, 0, 0, fx, Math.max(gy, y) + ANKLE + (sw ? 0.07 * Math.sin(Math.PI * u) : 0), 900, 40, 160, man.pelvis); }
    const flap = wobble > 0.22 ? 0.7 * Math.sin(T * 19) : 0.1 * Math.sin(T * 3); arm(0, 1.5 + flap + K.tilt, 0.12, 0.6, 16); arm(1, -1.45 + flap - K.tilt, 0.12, 0.6, 16);
    if (wobble > 0.24 && !(K.yell > T)) { K.yell = T + 2.2; say('ropeWobble', 3, 1.1); }
    if (wobble > 0.62) { const s = K.s; offAll(); if (Math.random() < 0.62 && !B.fallingOff) { start(r, s, 'catch', dir); B.rope.mode = 'hang'; B.rope.until = 1.1; say('ropeCaught', 4, 1.2); for (const q of man.parts) q.b.setLinearVelocity(V(0, -0.5)); } else { go('fall'); B.trip = true; B.ropeCd = 0.35; say('slip', 4, 1.2); } return; }
    if ((E.x - K.x) * dir < 0.12) { const l = landing(r, dir), q = { x: E.x, y: E.y }; offAll(); B.ropeCd = 1.5; S.climbs++; B.stunt = { t: T, kind: 'climb' }; B.relief = 1.4; a.wants().feel('pride', -0.4); if (l && l.up < 0.35) { go('fall'); for (const z of man.parts) z.b.setLinearVelocity(V(dir * 1.5, 1.2)); B.noStand = 0.1; } else go('fall'); say('ropeDone', 3, 1.5); }
  }

  /* ---------- what could he do with the ropes from here? ----------
     A list of { verb, go, x, dir, to }: `to` is the level he'd end up on. */
  function options() {
    const out = [], p = me(), here = zone(p.x, p.y); if (B.st !== 'stand') return out;
    for (const r of sim.ropes) {
      const flat = Math.abs(slope(r)) < 0.5, busy = sim.men.some(m => m !== man && m.B.rope && m.B.rope.r === r); if (busy) continue; if (r.free) { vineOptions(r, out, here); continue; }
      for (const dir of [1, -1]) {                             // an end at his feet, leading away over a drop
        const E = ropeDir(r, -dir), F = ropeDir(r, dir), g = groundAt(E.x - dir * 0.2, E.y + 0.5, 1); if (!g || Math.abs(g.y - E.y) > 0.4 || zone(E.x - dir * 0.2, g.y + 0.8) !== here || Math.abs(g.y - B.refY) > 0.5) continue; const l = landing(r, dir), to = l ? zone(l.x, l.y + 0.8) : null;
        if (flat && Math.abs(E.y - F.y) < r.span * 0.45) out.push({ verb: 'tightrope', r, x: E.x - dir * 0.24, dir, to, go: () => setAct('toRope', 10, { r, x: E.x - dir * 0.24, dir, how: 'walk' }) });
        out.push({ verb: 'monkey', r, x: E.x - dir * 0.24, dir, to, go: () => setAct('toRope', 10, { r, x: E.x - dir * 0.24, dir, how: 'under' }) });
      }
      let best = null; for (let k = 1; k < ROPE_N; k++) { const q = r.pts[k], h = q.y - B.refY; if (h < 1.5 || h > 2.62 || k / ROPE_N * r.len < 0.55 || (1 - k / ROPE_N) * r.len < 0.55 || zone(q.x, B.refY + 0.8) !== here) continue; const g = groundAt(q.x, B.refY + 0.6, 1.2); if (!g || Math.abs(g.y - B.refY) > 0.12 || rayHit(q.x, B.refY + 1, q.x, q.y, true)) continue; const d = Math.abs(q.x - p.x); if (!best || d < best.d) best = { d, x: q.x, h, s: k / ROPE_N * r.len }; }
      if (best) {                                              // overhead, within a jump
        for (const dir of [1, -1]) { const l = landing(r, dir); if (l) out.push({ verb: Math.abs(slope(r)) > 0.9 ? 'shimmy' : 'monkey', r, x: best.x, dir, to: zone(l.x, l.y + 0.8), go: () => setAct('toRope', 10, { r, x: best.x, dir, how: 'grab' }) }); }
        if (r.sag > 0.35) out.push({ verb: 'swing', r, x: best.x, dir: man.f, to: null, go: () => setAct('toRope', 10, { r, x: best.x, dir: man.f, how: 'swing' }) });
      }
    } return out;
  }
  /* walking to it and getting on. Returns true while it's busy */
  function approach(A, dt) {
    const { r } = A, p = me(); if (!sim.ropes.includes(r) || A.t > A.dur) return 'done'; const E = ropeDir(r, -A.dir); B.look = A.how === 'walk' || A.how === 'under' ? { x: E.x + A.dir, y: E.y } : { x: A.x, y: B.refY + 2.2 };
    if (!a.goTo(A, A.x, 1.1) || B.act !== A) return 'going'; if (Math.abs(B.v.x) > 0.25) return 'going'; setFacing(A.dir); if ((A.set = (A.set || 0) + dt) < 0.3) return 'set';
    if (A.how === 'walk') { start(r, 0.15, 'walk', A.dir); return 'on'; }
    if (A.how === 'under') { const s = A.dir > 0 ? 0.42 : r.len - 0.42, q = W.ropePoint(r, s); for (const z of man.parts) z.b.setLinearVelocity(V(A.dir * 1.9, 0.9)); go('fall'); B.noStand = 0.6; B.ropeJump = r; B.ropePlan = { mode: 'go', dir: A.dir }; B.ropeCd = 0; B.ledgeCd = 1; return 'on'; }
    if (A.how === 'vine') {                                    // a crouch, then a leap
      if ((A.load = (A.load || 0) + dt) < 0.24) return 'set'; const s = shoulderPos(), q = W.ropePoint(r, A.at), dx = q.x - s.x, t = clamp((Math.abs(dx) - 0.25) / 2.7, 0.2, 0.5), v = V(clamp(dx / t * 0.85, -3.6, 3.6), clamp((q.y - ARM * 0.8 - s.y) / t + GRAV * t / 2, 0.6, 4.2)); if (Math.abs(dx) > 2) return 'done';
      for (const z of man.parts) z.b.setLinearVelocity(v); go('fall'); B.noStand = 0.5; B.ropeJump = r; B.ropePlan = { mode: 'swing', at: A.at, dir: A.dir, goal: A.goal, way: A.dir, tour: A.tour ? { hops: ego.thrill || ego.poise === undefined ? pick([2, 3, 4]) : pick([1, 2]), did: 0 } : A.goal ? null : undefined, T: ego.thrill || ego.poise === undefined ? rand(4, 7) : rand(2.5, 4) }; B.ropeCd = 0; B.ledgeCd = 0.6; return 'on';
    }
    const n = W.ropeNear(r, shoulderPos().x, shoulderPos().y + 0.5), s = shoulderPos(), need = n.y - (s.y + ARM * 0.9), plan = A.how === 'swing' ? { mode: 'swing', T: rand(3.5, 6) } : { mode: 'go', dir: A.dir }; A.load = (A.load || 0) + dt; if (A.load < 0.26) return 'set';
    for (const z of man.parts) z.b.setLinearVelocity(V(clamp((n.x - s.x) * 2, -0.9, 0.9), Math.sqrt(2 * GRAV * clamp(need + 0.2, 0.06, 0.75)))); go('fall'); B.noStand = 0.4; B.ropeJump = r; B.ropePlan = plan; B.ropeCd = 0; return 'on';
  }
  return { eager, cut, rehang, step, start, snatch, options, approach, offAll, held };
}
