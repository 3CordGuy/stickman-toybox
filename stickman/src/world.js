/* ======================================================================
   THE WORLD: the room, the props, the cursor's grip, and time.
   Whoever lives in it is in sim.men.
   ====================================================================== */
function createSim(planck, opts = {}) {
  const V = (x, y) => new planck.Vec2(x, y);
  // The stock collision skin is 2 cm, which at this scale is a visible gap under his feet.
  planck.Settings.linearSlop = 0.001;
  const world = new planck.World({ gravity: V(0, -GRAV) });
  const ground = world.createBody();
  const sim = { world, time: 0, events: [], props: [], men: [], pointer: { x: 7, y: 5, vx: 0, vy: 0, active: false }, grab: null, hits: [] };

  const CAT_WORLD = 1, CAT_MAN = 2, CAT_PROP = 4;
  /* ---------- the arena's solid parts ---------- */
  let bones = [];
  function buildArena(id) {
    for (const b of bones) world.destroyBody(b); bones = []; useArena(id); for (const s of SOLIDS) bones.push(solidBody(s));
  }
  function solidBody(s) {
    const b = world.createBody({ position: V((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2) });
    b.createFixture({ shape: planck.Box((s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2), friction: 0.8, filterCategoryBits: CAT_WORLD });
    b.setUserData({ solid: s }); return b;
  }

  buildArena(opts.arena);

  /* Height of the first surface at x, looking down from yTop. Balls are not a floor. */
  function groundAt(x, yTop, depth = 6) {
    let best = null;
    world.rayCast(V(x, yTop), V(x, yTop - depth), (fix, p, n, frac) => {
      const u = fix.getBody().getUserData();
      if (!u || u.part || u.ball || u.food || u.balloon || u.ladder || u.tramp || n.y < 0.6) return -1;
      if (u.solid && SOLIDS.some(s => p.x > s.x0 && p.x < s.x1 && p.y + 0.01 > s.y0 && p.y + 0.01 < s.y1)) return -1;   // buried inside the stairs or cliff
      best = { y: p.y, body: fix.getBody(), solid: u.solid };
      return frac;
    });
    return best;
  }
  function rayHit(x0, y0, x1, y1, crates = true) {
    let best = null;
    if (hyp(x1 - x0, y1 - y0) < 1e-4) return null;
    world.rayCast(V(x0, y0), V(x1, y1), (fix, p, n, frac) => {
      const u = fix.getBody().getUserData();
      if (!u || u.part || (!u.solid && !crates) || u.ball || u.food || u.balloon || u.ladder) return -1;
      best = { x: p.x, y: p.y, nx: n.x, ny: n.y, f: frac, body: fix.getBody(), solid: u.solid };
      return frac;
    });
    return best;
  }
  sim.groundAt = groundAt;

  /* ---------- props ---------- */
  sim.addCrate = (x, y, s = 0.68) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), angle: rand(-0.2, 0.2) });
    b.createFixture({ shape: planck.Box(s / 2, s / 2), density: 12 / (s * s), friction: 0.55, restitution: 0.08, filterCategoryBits: CAT_PROP });
    b.setUserData({ crate: true, s, offers: ['seat', 'top', 'step', 'inspect', 'hide', 'confide'] }); sim.props.push(b); trimProps(); return b;
  };
  sim.addBall = (x, y, r = 0.23) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), bullet: true, angularDamping: 0.6, linearDamping: 0.05 });
    b.createFixture({ shape: planck.Circle(r), density: 2.2 / (Math.PI * r * r), friction: 0.6, restitution: 0.62, filterCategoryBits: CAT_PROP });
    b.setUserData({ ball: true, r, offers: ['ball'] }); sim.props.push(b); trimProps(); return b;
  };
  /* something to eat, chosen at random unless you say */
  sim.addFood = (x, y, kind = pick(Object.keys(FOODS))) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), angularDamping: 5, linearDamping: 0.1 });
    b.createFixture({ shape: planck.Circle(0.13), density: 0.4 / (Math.PI * 0.0169), friction: 0.95, restitution: 0.25, filterCategoryBits: CAT_PROP, filterMaskBits: CAT_WORLD | CAT_PROP });
    b.setUserData({ food: kind, r: 0.15, left: BITES, offers: [] }); sim.props.push(b); trimProps(); return b;
  };
  function trimProps() {
    while (sim.props.length > 30) {
      const b = sim.props.find(p => !sim.grab || sim.grab.body !== p);
      sim.props.splice(sim.props.indexOf(b), 1); world.destroyBody(b);
    }
  }

  /* ---------- things that can be held pass through people for a moment ---------- */
  const soft = [];
  function passThrough(b, t) { for (let f = b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: CAT_PROP, maskBits: CAT_WORLD | CAT_PROP }); const o = soft.find(o => o.b === b); if (o) o.t = t; else soft.push({ b, t }); }
  /* just thrown: it can hit anybody except whoever threw it */
  const flung = [];
  function throwFrom(b, m, t) { const i = soft.findIndex(o => o.b === b); if (i >= 0) soft.splice(i, 1); for (let f = b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: m.group, categoryBits: CAT_PROP, maskBits: 0xffff }); flung.push({ b, t }); }
  function softPhysics(dt) {
    for (let i = flung.length - 1; i >= 0; i--) { const o = flung[i]; if ((o.t -= dt) > 0 && sim.props.includes(o.b) && !soft.some(s => s.b === o.b)) continue; flung.splice(i, 1); if (sim.props.includes(o.b) && !soft.some(s => s.b === o.b)) for (let f = o.b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: CAT_PROP, maskBits: 0xffff }); }
    for (let i = soft.length - 1; i >= 0; i--) {
      const o = soft[i]; if (sim.men.some(m => m.B.carry === o.b)) continue; o.t -= dt; if (!sim.props.includes(o.b)) { soft.splice(i, 1); continue; }
      if (o.t <= 0) { for (let f = o.b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: 0, categoryBits: CAT_PROP, maskBits: 0xffff }); soft.splice(i, 1); }
    }
  }

  /* ---------- balloons, ladders, trampolines ---------- */
  const alive = b => b && sim.props.includes(b), grabbed = b => sim.grab && sim.grab.body === b, kind = k => sim.props.filter(b => b.getUserData()[k]);
  sim.addBalloon = (x, y) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), linearDamping: 1.3, angularDamping: 3 });
    b.createFixture({ shape: planck.Circle(0.21), density: 0.3 / (Math.PI * 0.21 * 0.21), friction: 0.2, restitution: 0.5, filterCategoryBits: CAT_PROP });
    b.setUserData({ balloon: true, offers: ['hold'], r: 0.21, hue: sim.hue = ((sim.hue || 0) + 1) % 3 }); sim.props.push(b); trimProps(); return b;
  };
  sim.addLadder = (x, y, ang = 0) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), angle: ang, angularDamping: 0.5 });
    b.createFixture({ shape: planck.Box(LAD_HW, LAD_HH), density: 9 / (4 * LAD_HW * LAD_HH), friction: 0.7, restitution: 0.1, filterCategoryBits: CAT_PROP, filterMaskBits: CAT_WORLD });
    b.setUserData({ ladder: true, offers: ['rungs', 'haul'], hw: LAD_HW, hh: LAD_HH, hook: null, want: 1.2 }); sim.props.push(b); trimProps(); return b;
  };
  sim.addTrampoline = (x, y) => {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), angularDamping: 2 }), o = { density: 1, friction: 0.9, restitution: 0.05, filterCategoryBits: CAT_PROP };
    for (const s of [-1, 1]) b.createFixture({ ...o, shape: planck.Box(0.045, BED_HH, V(s * BED_HW, 0), 0) });
    b.createFixture({ ...o, shape: planck.Box(BED_HW, 0.02, V(0, -BED_HH + 0.02), 0) });
    b.resetMassData(); const k = 26 / b.getMass(); for (let f = b.getFixtureList(); f; f = f.getNext()) f.setDensity(k); b.resetMassData();
    b.setUserData({ tramp: true, offers: ['bounce'], hw: BED_HW + 0.05, hh: BED_HH, sag: 0 }); sim.props.push(b); trimProps(); return b;
  };
  const nameOf = u => u.food ? u.food : u.balloon ? 'balloon' : u.ladder ? 'ladder' : u.tramp ? 'trampoline' : u.ball ? 'ball' : 'crate';
  sim.nameOf = b => nameOf(b.getUserData());
  sim.remove = (b, eaten) => {
    if (!alive(b)) return; const q = b.getPosition(), at = { x: q.x, y: q.y }; if (grabbed(b)) sim.release();
    for (const { B } of sim.men) B.bal = B.bal.filter(o => o !== b); sim.props.splice(sim.props.indexOf(b), 1); world.destroyBody(b);
    if (eaten) return; sim.events.push({ type: 'poof', x: at.x, y: at.y });
    for (const { B } of sim.men) if (hyp(at.x - B.com.x, at.y - B.com.y) < 3.5 && B.st === 'stand' && B.koT <= 0) { B.look = at; B.speak('vanished', 2, 1.4); }
  };
  sim.duplicate = b => {
    if (!alive(b)) return null; const u = b.getUserData(), q = b.getPosition(), a = b.getAngle(), w = u.hw || u.r || u.s / 2; let n;
    const free = (x, y) => x > w + 0.05 && x < WORLD.w - w - 0.05 && y < WORLD.h - 0.3 && !SOLIDS.some(s => x + w * 0.9 > s.x0 && x - w * 0.9 < s.x1 && y > s.y0 - 0.1 && y < s.y1 + 0.05) && !sim.props.some(o => o !== b && !o.getUserData().ladder && hyp(o.getPosition().x - x, o.getPosition().y - y) < w * 1.5);
    const spot = [[2.15 * w + 0.05, 0.05], [-2.15 * w - 0.05, 0.05], [0, 2.2 * (u.hh || w) + 0.08]].map(d => ({ x: q.x + d[0], y: q.y + d[1] })).find(p => free(p.x, p.y)) || { x: clamp(q.x, w + 0.1, WORLD.w - w - 0.1), y: Math.min(q.y + 2.2 * (u.hh || w), WORLD.h - 0.5) };
    if (u.ladder) { const L = LEDGES.filter(L => L.ladder && !ladderAt(L)).sort((a, c) => Math.abs(a.x - q.x) - Math.abs(c.x - q.x))[0]; n = L ? sim.addLadder(hookX(L), 2.3, 0.04) : sim.addLadder(clamp(q.x + 0.7, 0.5, WORLD.w - 0.5), q.y + 0.4, a + 0.3); }
    else if (u.tramp) {                                          // needs level floor under both feet
      const level = x => { const a = groundAt(x - BED_HW, WORLD.h - 0.2, 9), c = groundAt(x + BED_HW, WORLD.h - 0.2, 9); return a && c && Math.abs(a.y - c.y) < 0.03 && !kind('tramp').some(o => Math.abs(o.getPosition().x - x) < 1.6) ? a.y : null; };
      const x = [q.x - 1.65, q.x + 1.65, 6, 12.35, 1.1, 3.5].find(x => x > 0.85 && x < WORLD.w - 0.85 && level(x) !== null); n = x === undefined ? sim.addTrampoline(spot.x, spot.y) : sim.addTrampoline(x, level(x) + BED_HH + 0.25);
    } else if (u.food) n = sim.addFood(spot.x, spot.y, u.food); else if (u.balloon) n = sim.addBalloon(spot.x, spot.y); else if (u.ball) n = sim.addBall(spot.x, spot.y); else { n = sim.addCrate(spot.x, spot.y, u.s); n.setAngle(a); }
    if (!u.ladder) n.setLinearVelocity(b.getLinearVelocity()); const p = n.getPosition(); sim.events.push({ type: 'poof', x: p.x, y: p.y });
    for (const { B } of sim.men) if (hyp(p.x - B.com.x, p.y - B.com.y) < 3.5 && B.st === 'stand' && Math.random() < 0.7) { B.look = { x: p.x, y: p.y }; B.speak('doubled', 2, 1.4); }
    return n;
  };
  sim.pop = b => {
    if (!alive(b)) return; const q = b.getPosition(), at = { x: q.x, y: q.y }, owner = sim.men.find(m => m.B.bal.includes(b)); sim.events.push({ type: 'pop', x: at.x, y: at.y, hue: b.getUserData().hue });
    if (grabbed(b)) sim.release(); if (owner) owner.B.bal = owner.B.bal.filter(o => o !== b); sim.props.splice(sim.props.indexOf(b), 1); world.destroyBody(b);
    for (const m of sim.men) {
      const B = m.B;
      if (m === owner) { B.sad = 2.6; B.joy = 0; B.speak('popped', 4, 1.6); }
      else if (hyp(at.x - B.com.x, at.y - B.com.y) < 3.5 && B.koT <= 0) { m.scare(0.8); if (B.st === 'stand') B.duck = 0.45; B.speak('popNear', 3, 1.1); }
    }
  };
  const stringEnd = b => { const q = b.getPosition(), v = b.getLinearVelocity(); return { x: q.x - clamp(v.x * 0.12, -0.3, 0.3), y: q.y - 0.21 - STRING }; };
  /* a balloon nobody is holding hovers with its string in reach */
  function looseBalloon(b) {
    const q = b.getPosition(), m = b.getMass(), g = groundAt(q.x, q.y, 9), hover = (g ? g.y : 0) + 2.72 + 0.08 * Math.sin(sim.time * 1.7 + b.getUserData().hue * 2);
    b.applyForce(V(m * 0.25 * Math.sin(sim.time * 0.6 + b.getUserData().hue * 3), m * (GRAV + clamp(5 * (hover - q.y), -2.2, 2.2))), q, true);
  }
  /* ---------- ladders hook onto ledges ---------- */
  const ladderAt = L => kind('ladder').find(b => b.getUserData().hook === L);
  function ladderPhysics(dt) {
    for (const b of kind('ladder')) {
      const u = b.getUserData(), q = b.getPosition();
      if (u.hauled && !(sim.men.some(({ B }) => B.st === 'stand' && B.act.name === 'haul' && B.act.b === b) && !grabbed(b))) { u.hauled = false; b.setDynamic(); b.setAwake(true); }
      if (grabbed(b)) { if (u.hook || !b.isDynamic()) { u.hook = null; b.setDynamic(); } u.want = 1.2; continue; }
      if (u.hook) { const k = Math.min(1, dt * 22), L = u.hook; b.setTransform(V(lerp(q.x, hookX(L), k), lerp(q.y, LAD_HH, k)), lerp(b.getAngle(), Math.round(b.getAngle() / Math.PI) * Math.PI, k)); continue; }
      if (u.hauled || !((u.want -= dt) > 0)) continue;
      const tilt = Math.abs(b.getAngle() - Math.round(b.getAngle() / Math.PI) * Math.PI), v = b.getLinearVelocity();
      const L = LEDGES.find(L => L.ladder && Math.abs(q.x - hookX(L)) < 0.75 && !ladderAt(L)); if (L && tilt < 0.65 && Math.abs(q.y - LAD_HH) < 1.1 && hyp(v.x, v.y) < 5) hookLadder(b, L);
    }
  }
  function hookLadder(b, L) { const u = b.getUserData(); u.hook = L; u.hauled = false; b.setStatic(); sim.events.push({ type: 'hook', x: hookX(L), y: L.y }); }
  /* the trampoline's effect on itself and on other props; people are handled by their own brains */
  const crates = () => sim.props.filter(b => b.getUserData().crate);
  function trampProps() {
    for (const b of kind('tramp')) {
      const u = b.getUserData(), q = b.getPosition(), a = wrap(b.getAngle()), top = q.y + BED_HH;
      if (!grabbed(b) && Math.abs(a) > 0.06) b.applyTorque(-a * 160 - b.getAngularVelocity() * 22, true);      // weighted base: it rights itself
      if (Math.abs(a) > 0.4) continue;
      for (const o of sim.props) if (o !== b && !o.getUserData().ladder && !o.getUserData().balloon) {
        const w = o.getPosition(), h = o.getUserData().r || o.getUserData().s / 2 || 0.2, d = top - (w.y - h); if (Math.abs(w.x - q.x) >= BED_HW - 0.02 || d <= 0 || d > 0.6 || w.y < top - 0.35) continue;
        u.sag = Math.max(u.sag, d); o.applyForce(V(0, o.getMass() * (330 * d - (o.getUserData().ball ? 0.4 : 2.5) * o.getLinearVelocity().y)), w, true);
      }
    }
  }

  /* Fly a ball along its real path and see how close it gets before it hits something. */
  let inWay = null, inWayAt = -1;      // the obstacles only move between steps, so list them once per step
  const obstacles = () => { if (inWayAt !== sim.time) { inWayAt = sim.time; inWay = SOLIDS.concat(crates().map(b => { const q = b.getPosition(), h = b.getUserData().s / 2; return { x0: q.x - h, x1: q.x + h, y0: q.y - h, y1: q.y + h }; })); } return inWay; };
  function flight(x, y, vx, vy, tx, ty, r) {
    const R = r * 0.95, walls = obstacles().filter(s => !(x > s.x0 - R && x < s.x1 + R && y > s.y0 - R && y < s.y1 + R));
    const h = 0.025, damp = 1 / (1 + h * 0.05); let miss = hyp(tx - x, ty - y), at = 0;
    for (let t = h; t < 2.6; t += h) {
      vy -= GRAV * h; vx *= damp; vy *= damp; x += vx * h; y += vy * h;
      for (const s of walls) if (x > s.x0 - R && x < s.x1 + R && y > s.y0 - R && y < s.y1 + R) return { miss, at, end: t };
      const d = hyp(tx - x, ty - y); if (d < miss) { miss = d; at = t; }
    }
    return { miss, at, end: 2.6 };
  }

  /* ====================================================================
     GRABBING WITH THE CURSOR
     ==================================================================== */
  sim.pickAt = (x, y, slack = 0.22, propsOnly = false) => {
    let best = null, bd = slack;
    if (!propsOnly) for (const m of sim.men) for (const [p, a, b] of m.segs()) {
      const dx = b.x - a.x, dy = b.y - a.y, u = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy), 0, 1), px = a.x + dx * u, py = a.y + dy * u, d = hyp(x - px, y - py);
      if (d < bd) { bd = d; best = { part: p, body: p.b, x: px, y: py }; }
    }
    if (!propsOnly) for (const man of sim.men) {
      const h = man.headPos(), dh = hyp(x - h.x, y - h.y) - HEADR;
      if (dh < Math.min(bd, slack) && (dh < 0 || !best)) { const k = Math.min(1, HEADR / (dh + HEADR)); best = { part: man.head, body: man.head.b, x: h.x + (x - h.x) * k, y: h.y + (y - h.y) * k }; bd = dh; }
    }
    for (const b of sim.props) {
      const u = b.getUserData(), l = b.getLocalPoint(V(x, y));
      const d = u.r ? hyp(l.x, l.y) - u.r : u.hw ? Math.max(Math.abs(l.x) - u.hw, Math.abs(l.y) - u.hh) : Math.max(Math.abs(l.x), Math.abs(l.y)) - u.s / 2;
      if (best && best.part && (u.ladder || u.tramp)) continue;                // he's in front of these
      if (d < (best ? 0 : 0.1) && (!best || bd > 0.12)) { best = { body: b, x, y }; bd = d; }
    }
    return best;
  };
  sim.grabAt = (x, y, slack) => {
    sim.release(); const hit = sim.pickAt(x, y, slack); if (!hit) return null;
    if (!hit.body.isDynamic()) hit.body.setDynamic();
    const local = hit.body.getLocalPoint(V(hit.x, hit.y)), m = hit.part ? hit.part.man.M : hit.body.getMass(), lifted = sim.men.some(m => m.B.bal.includes(hit.body));
    const j = world.createJoint(planck.MouseJoint({ maxForce: hit.part ? 2800 : lifted ? 2200 : m * 160, frequencyHz: hit.part ? 5 : lifted ? 45 : 6, dampingRatio: 0.9 }, ground, hit.body, V(hit.x, hit.y)));
    sim.grab = { part: hit.part, body: hit.body, j, point: () => hit.body.getWorldPoint(local) };
    sim.moveGrab(x, y);
    if (hit.part) {
      const k = hit.part.kind, B = hit.part.man.B, say = B.speak;
      B.koT = Math.min(B.koT, 0.4);
      if (B.throws >= 3 && Math.random() < 0.4) say('again', 4, 1.3);
      else say(k === 'head' ? 'grabHead' : k === 'ua' || k === 'fa' ? 'grabArm' : k === 'pelvis' || k === 'chest' ? 'grabBody' : 'grabLeg', 4, 1.3);
      sim.events.push({ type: 'grab', x, y }); B.joy = 0; B.released = 0;
    }
    return sim.grab;
  };
  sim.moveGrab = (x, y) => { if (sim.grab) sim.grab.j.setTarget(V(clamp(x, 0.05, WORLD.w - 0.05), clamp(y, 0.05, WORLD.h - 0.05))); };
  sim.release = () => {
    const g = sim.grab; if (!g) return; world.destroyJoint(g.j); sim.grab = null; if (!g.part) sim.tossT = sim.time;
    if (g.part) { const B = g.part.man.B; B.released = sim.time; B.relSpeed = B.speed; if (B.speed > 3.5) { B.throws++; B.story.throws++; B.fear = Math.min(1, B.fear + 0.5 * g.part.man.who.fear); } }
  };
  /* ---------- collisions → pain ---------- */
  world.on('begin-contact', c => {
    const fa = c.getFixtureA(), fb = c.getFixtureB(), ba = fa.getBody(), bb = fb.getBody(), ua = ba.getUserData(), ub = bb.getUserData();
    const wm = c.getWorldManifold(null); if (!wm || !wm.points || !wm.points.length) return;
    const p = wm.points[0], n = wm.normal, va = ba.getLinearVelocityFromWorldPoint(p), vb = bb.getLinearVelocityFromWorldPoint(p);
    const vn = -((vb.x - va.x) * n.x + (vb.y - va.y) * n.y);
    if (vn < 0.6) return;
    if (ua && ua.part) sim.hits.push([ua.part, vn, p.x, p.y, -n.x, -n.y, bb]);
    if (ub && ub.part) sim.hits.push([ub.part, vn, p.x, p.y, n.x, n.y, ba]);
    if (!(ua && ua.part) && !(ub && ub.part) && vn > 1.5) sim.events.push({ type: 'prop', x: p.x, y: p.y, v: vn, ball: !!((ua && ua.ball) || (ub && ub.ball)) });
  });
  /* ====================================================================
     ONE STEP OF TIME
     ==================================================================== */
  const W = { planck, V, world, ground, sim, groundAt, rayHit, alive, grabbed, kind, crates, soft, passThrough, throwFrom, stringEnd, ladderAt, hookLadder, flight, looseBalloon, recent: [], plain: !!opts.plain, CAT_WORLD, CAT_MAN, CAT_PROP };
  createRopes(W);
  let nextId = 0;
  sim.addMan = (x = 8.2) => { const m = createMan(W, nextId++, x); sim.men.push(m); m.begin(); return m; };
  sim.removeMan = m => {
    if (!sim.men.includes(m) || sim.men.length < 2) return; if (sim.grab && sim.grab.part && sim.grab.part.man === m) sim.release();
    for (const o of sim.men) { o.social.letGoOfHim(); o.B.helper = null; }
    const c = { x: m.B.com.x, y: m.B.com.y }, b = m.B.carry; sim.men.splice(sim.men.indexOf(m), 1); m.B.carry = null; if (alive(b)) passThrough(b, 0.2);
    for (const p of m.parts) world.destroyBody(p.b);
    nextId = sim.men[0].id ? 0 : 1; for (const o of sim.men) if (o.clash) { o.clash = false; for (const p of o.parts) o.remask(p); } sim.events.push({ type: 'poof', x: c.x, y: c.y });
  };

  /* ---------- the bond between them ---------- */
  sim.bond = { v: 0.12, goal: 0.12, next: 40 };
  W.feel = (a, b, dv) => {
    if (!a || !b) return; const o = sim.bond, was = o.v; o.v = clamp(o.v + dv * (1 - Math.max(0, o.v * Math.sign(dv)) * 0.6), -1, 1); o.goal = clamp(o.goal + dv * 0.5, -0.7, 0.7);
    sim.events.push({ type: 'bond', x: (a.B.com.x + b.B.com.x) / 2, y: Math.max(a.B.com.y, b.B.com.y) + 0.9, dv, was, v: o.v });
  };
  /* you've decided how they get along. It holds for a minute, then life goes on from there. */
  sim.setBond = (v, done) => {
    const o = sim.bond, was = o.from === undefined ? o.v : o.from; if (o.from === undefined) o.from = o.v; o.v = o.goal = clamp(v, -1, 1); o.hold = 60; o.next = 70; if (!done || sim.men.length < 2) { if (done) o.from = undefined; return; }
    o.from = undefined; const dv = o.v - was, [a, b] = sim.men; if (Math.abs(dv) < 0.12) return;
    for (const m of sim.men) { m.B.provoked = 0; m.B.socialCd = Math.min(m.B.socialCd || 0, sim.time + 1.5); if (o.v > 0) { m.B.grudge = 0; m.B.anger = 0; m.B.needs.company = Math.max(m.B.needs.company, 0.55); } else if (o.v < -0.35) { m.B.grudge = Math.max(m.B.grudge, 0.55); m.B.fightCd = Math.min(m.B.fightCd || 0, sim.time + 2.5); } }
    if (a.B.brawl && !a.B.brawl.play && o.v > 0.05) a.social.fight.finish(a.B.brawl, 'draw');                              // mid-swing: "…what are we doing?"
    sim.events.push({ type: 'bond', x: (a.B.com.x + b.B.com.x) / 2, y: Math.max(a.B.com.y, b.B.com.y) + 0.9, dv, was, v: o.v });
    const first = Math.random() < 0.5 ? a : b; first.B.speak(dv > 0 ? 'warmer' : 'colder', 2, 1.6); sim.reply = { m: first === a ? b : a, key: dv > 0 ? 'warmer' : 'colder', at: sim.time + 1.7 };
  };
  function drift(dt) {
    const o = sim.bond; if (sim.reply && sim.time > sim.reply.at) { const r = sim.reply; sim.reply = null; if (sim.men.includes(r.m)) r.m.B.speak(r.key, 2, 1.6); }
    if (o.hold > 0) { o.hold -= dt; return; } o.v += (o.goal - o.v) * dt / 45; o.goal += (0 - o.goal) * dt / 120;
    if ((o.next -= dt) < 0) { o.next = rand(35, 80); o.goal = clamp(o.goal + rand(-1, 0.62), -0.9, 0.75); }      // some days you just rub each other up the wrong way
  }

  /* ---------- bumping into each other ----------
     Two people walking past each other don't collide. One being thrown at the other does. */
  const wild = m => m.B.held || ((m.B.st === 'fall' || m.B.st === 'down') && m.B.speed > 1.5 && !m.B.tr && !(m.B.hop > 0) && !m.B.dropping && !(m.B.jumping > 0));
  const spots = m => { const out = []; for (const p of m.parts) { const t = tips[p.kind]; for (const k of [0, 1]) { const w = m.at(p, 0, lerp(t[0], t[1], k)); out.push([w.x, w.y, t[2]]); } } return out; };
  let calm = 0;
  function bumping(dt) {
    const [a, b] = sim.men, tied = a.B.cling || b.B.cling || a.B.leap || b.B.leap || a.B.act.name === 'grabLeg' || b.B.act.name === 'grabLeg' || sim.tied > sim.time, want = !tied && (wild(a) || wild(b)); calm = want ? 0 : calm + dt; let on = !!a.clash;
    if (want && !on) { const A = spots(a), C = spots(b); on = A.every(p => C.every(q => hyp(p[0] - q[0], p[1] - q[1]) > p[2] + q[2] + 0.09)); }      // never switch on while overlapping
    else if (!want && (calm > 0.3 || tied)) on = false;
    for (const m of [a, b]) if (!!m.clash !== on) { m.clash = on; for (const p of m.parts) m.remask(p); }
  }
  sim.step = dt => {
    sim.time += dt;
    const hits = sim.hits; sim.hits = [];
    for (const b of kind('tramp')) b.getUserData().sag *= 0.9;
    for (const m of sim.men) m.step(dt, hits);
    W.stepRopes(dt); softPhysics(dt); for (const b of kind('balloon')) if (!sim.men.some(m => m.B.bal.includes(b))) looseBalloon(b);
    ladderPhysics(dt); trampProps();
    for (const m of sim.men) m.settle(dt);
    if (sim.men.length > 1) { drift(dt); bumping(dt); pickFight(dt); }
    const g = sim.grab;
    // ease the cursor's grip when a joint starts to stretch, so limbs never turn to elastic
    if (g && g.part) {
      let gap = 0; for (const o of g.part.man.joints) { const a = o.j.getAnchorA(), b = o.j.getAnchorB(); gap = Math.max(gap, hyp(a.x - b.x, a.y - b.y)); }
      g.j.setMaxForce(2800 * clamp(1.25 - gap / 0.1, 0.15, 1));
    }
    // a prop in the hand can shove him, but it isn't a bulldozer
    if (g && !g.part) { const b = g.body, m = b.getMass(); if (!b.getUserData().balloon) g.j.setMaxForce(sim.men.some(o => o.parts.some(p => p.touch === b)) ? Math.min(300, m * 60) : m * 160); }
    // nothing in this room goes faster than a fastball
    for (const m of sim.men) for (const p of m.parts) { const v = p.b.getLinearVelocity(), s = hyp(v.x, v.y); if (s > 24) p.b.setLinearVelocity(V(v.x * 24 / s, v.y * 24 / s)); const w = p.b.getAngularVelocity(); if (Math.abs(w) > 40) p.b.setAngularVelocity(Math.sign(w) * 40); }
    world.step(dt, 20, 8);
    // safety net: never lose anyone
    for (const m of sim.men) { const p = m.pos(m.pelvis); if (!(p.x > -0.6 && p.x < WORLD.w + 0.6 && p.y > -0.6 && p.y < WORLD.h + 0.6)) { sim.resets = (sim.resets || 0) + 1; m.home(); } }
  };
  sim.lines = LINES; sim.LEDGES = LEDGES;
  sim.reset = () => { for (const m of sim.men) m.home(); };
  /* everything out, new walls in, everybody back on their feet */
  sim.setArena = id => {
    if (!ARENAS[id]) return; for (const m of sim.men) if (m.B.brawl) m.social.fight.finish(m.B.brawl, 'hand'); sim.release(); for (const b of sim.props) world.destroyBody(b); sim.props.length = 0; soft.length = 0; flung.length = 0; for (const m of sim.men) m.offRope(); sim.ropes.length = sim.fallen.length = 0;
    buildArena(id); sim.men.forEach((m, i) => { m.spawnX = ARENA.spawn[i % 2]; m.B.act = { name: 'idle', t: 0, dur: 1 }; m.B.vl = m.B.ledge = m.B.lc = null; m.home(); }); sim.startProps(); inWayAt = -1;
  };
  sim.startProps = () => { for (const [k, x, y, z, w, v] of ARENA.props) { if (k === 'rope') { sim.addRope(x, y, z, w, v); continue; } if (k === 'crate') sim.addCrate(x, y).setAngle(0); else if (k === 'ball') sim.addBall(x, y); else if (k === 'balloon') sim.addBalloon(x, y); else if (k === 'tramp') sim.addTrampoline(x, y); else if (k === 'food') sim.addFood(x, y); else if (k === 'ladder') { const L = LEDGES[x], b = sim.addLadder(hookX(L), LAD_HH); b.getUserData().hook = L; b.setStatic(); } } };
  /* who should go and look at this? whoever is nearest and free */
  const nearest = x => sim.men.slice().sort((a, b) => Math.abs(a.B.com.x - x) - Math.abs(b.B.com.x - x))[0];
  sim.showHim = b => nearest(b.getPosition().x).showHim(b);
  /* whoever's readier starts it. If they're not both on their feet and near each other, it waits until they are. */
  sim.askToFight = () => { if (sim.men.length < 2) return false; sim.wantFight = sim.time + 25; for (const m of sim.men) { m.B.wantBall = 0; m.B.sitting && (m.B.needs.rest = 0); } return true; };
  function pickFight(dt) {
    if (!(sim.wantFight > sim.time) || sim.grab) return; const [a, b] = sim.men, d = b.B.com.x - a.B.com.x, same = Math.abs(a.B.refY - b.B.refY) < 0.3, up = m => m.B.st === 'stand' && m.B.rise >= 1 && m.B.koT <= 0; if (!up(a) && !up(b)) return;
    if (up(a) && up(b) && same && Math.abs(d) < 2.2) { const first = Math.random() < 0.5 ? a : b; if (first.social.fight.asked(first === a ? b : a)) sim.wantFight = 0; return; }
    if ((sim.callT = (sim.callT || 0) - dt) > 0) return; sim.callT = 1.5; const apart = Math.abs(a.B.refY - b.B.refY) > 1.2; for (const m of apart ? [up(b) ? b : a] : [a, b]) if (up(m) && !m.B.act.out) { const o = m === a ? b : a; m.B.socialCd = sim.time + 2; m.comeTo(o); }      // square up to each other
  }
  sim.askToPlay = () => {
    const ready = m => (m.B.st === 'stand' && !m.B.cling && !m.B.held ? 0 : 10) + (m.B.bal.length ? 5 : 0);      // whoever can start soonest
    for (const m of sim.men.slice().sort((a, b) => ready(a) - ready(b))) if (m.askToPlay()) {
      for (const o of sim.men) { if (o !== m) o.B.wantBall = 0; if (sim.men.length > 1) o.social.drop(); } return true;
    }
    return false;
  };
  // the first stickman, for the console and the tests
  sim.addMan(); const one = sim.men[0]; sim.man = one; sim.brain = one.B; sim.place = one.place; sim.setAct = one.setAct; sim.setFacing = one.setFacing; sim.joints = one.joints;
  return sim;
}
