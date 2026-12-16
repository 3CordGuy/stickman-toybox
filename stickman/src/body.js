/* ======================================================================
   THE BODY: thirteen rigid segments, twelve joints, and the muscles.
   ====================================================================== */
function createBody(W, id, spawnX) {
  const { planck, V, world, CAT_WORLD, CAT_MAN, CAT_PROP } = W;

  /* ====================================================================
     THE BODY
     Every segment's origin sits at its proximal joint. Limbs hang along
     local -y, spine segments rise along local +y, so in a relaxed
     standing pose every angle in the body is zero.
     ==================================================================== */
  const man = { id, parts: [], f: 1, group: -(id + 1) };
  function part(name, kind, x, y, side) {
    const b = world.createBody({ type: 'dynamic', position: V(x, y), bullet: true, allowSleep: false, linearDamping: 0.02, angularDamping: 0.4 });
    const p = { man, name, kind, side, b, touch: null, hitAt: -9, ghost: false };
    b.setUserData({ part: p }); man.parts.push(p); man[name] = p; return p;
  }
  function fix(p, shape, mass, friction, restitution = 0.05) {
    const f = p.b.createFixture({ shape, density: 1, friction, restitution, filterCategoryBits: CAT_MAN, filterMaskBits: CAT_WORLD | CAT_PROP, filterGroupIndex: man.group });
    f._mass = mass; return f;
  }
  function settleMass(p, total) {
    p.b.resetMassData(); const k = total / p.b.getMass();
    for (let f = p.b.getFixtureList(); f; f = f.getNext()) f.setDensity(k);
    p.b.resetMassData(); p.mass = total;
  }
  const limbShape = (p, len, r, mass, fr, tip = r) => {
    fix(p, planck.Box(r * 0.9, len / 2, V(0, -len / 2), 0), 0, fr);
    fix(p, planck.Circle(V(0, -len), tip), 0, fr);
    settleMass(p, mass);
  };
  function footShape(f) {
    const p0 = [man.ft0, man.ft1];
    for (const p of p0) {
      for (let x = p.b.getFixtureList(); x;) { const n = x.getNext(); p.b.destroyFixture(x); x = n; }
      const a = -0.07 * f, b = 0.17 * f, l = Math.min(a, b), r = Math.max(a, b);
      fix(p, planck.Polygon([V(l, -ANKLE), V(r, -ANKLE), V(f > 0 ? r : r - 0.02, -0.035), V(0.03, 0.02), V(-0.03, 0.02), V(f > 0 ? l + 0.02 : l, -0.035)]), 0, 1.0, 0);
      settleMass(p, 1.4); if (p.ghost || p.over || man.clash) remask(p);
    }
  }
    (function build(x, y) {
    const hipY = y + ANKLE + LEG;
    part('pelvis', 'pelvis', x, hipY); fix(man.pelvis, planck.Box(0.06, PEL / 2, V(0, PEL / 2), 0), 0, 0.5); fix(man.pelvis, planck.Circle(V(0, 0), 0.075), 0, 0.5); settleMass(man.pelvis, 15);
    part('chest', 'chest', x, hipY + PEL); fix(man.chest, planck.Box(0.065, CHEST / 2, V(0, CHEST / 2), 0), 0, 0.5); fix(man.chest, planck.Circle(V(0, SHOULDER - 0.02), 0.085), 0, 0.5); settleMass(man.chest, 18);
    part('head', 'head', x, hipY + PEL + CHEST); fix(man.head, planck.Circle(V(0, NECK + HEADR), HEADR), 0, 0.4, 0.22); settleMass(man.head, 5);
    for (const i of [0, 1]) {
      const shY = hipY + PEL + SHOULDER;
      part('ua' + i, 'ua', x, shY, i); limbShape(man['ua' + i], UARM, 0.04, 2.4, 0.5);
      part('fa' + i, 'fa', x, shY - UARM, i); limbShape(man['fa' + i], FARM, 0.038, 2.0, 0.9, 0.052);
      part('th' + i, 'th', x, hipY, i); limbShape(man['th' + i], THIGH, 0.052, 8, 0.5);
      part('sh' + i, 'sh', x, hipY - THIGH, i); limbShape(man['sh' + i], SHIN, 0.044, 4, 0.6);
      part('ft' + i, 'ft', x, hipY - LEG, i);
    }
    footShape(1);
  })(spawnX, 0);
  man.arms = [0, 1].map(i => ({ ua: man['ua' + i], fa: man['fa' + i] }));
  man.legs = [0, 1].map(i => ({ th: man['th' + i], sh: man['sh' + i], ft: man['ft' + i] }));
  man.mass = man.parts.reduce((s, p) => s + p.mass, 0);
  const M = man.mass;

  const joints = [];
  function joint(type, a, b, i) {
    const j = world.createJoint(planck.RevoluteJoint({ enableMotor: true, maxMotorTorque: 5, enableLimit: type !== 'shoulder', lowerAngle: -0.1, upperAngle: 0.1 }, a.b, b.b, b.b.getPosition()));
    const o = { type, i, j }; joints.push(o); return o;
  }
  man.jWaist = joint('waist', man.pelvis, man.chest);
  man.jNeck = joint('neck', man.chest, man.head);
  for (const i of [0, 1]) {
    const A = man.arms[i], L = man.legs[i];
    A.jS = joint('shoulder', man.chest, A.ua, i); A.jE = joint('elbow', A.ua, A.fa, i);
    L.jH = joint('hip', man.pelvis, L.th, i); L.jK = joint('knee', L.th, L.sh, i); L.jA = joint('ankle', L.sh, L.ft, i);
  }
  /* Turning around mirrors every joint range. Let both ranges through for a
     moment so the knees pass through straight rather than snapping. */
  man.flipT = 0;
  function applyLimits() {
    const k = clamp(man.flipT / 0.3, 0, 1);
    for (const o of joints) {
      const r = RANGE[o.type]; if (!r) continue;
      let lo = man.f > 0 ? r[0] : -r[1], hi = man.f > 0 ? r[1] : -r[0];
      if (k > 0) { const a = o.j.getJointAngle(); if (a < lo) lo = a - 0.02; if (a > hi) hi = a + 0.02; }
      if (lo !== o.lo || hi !== o.hi) { o.lo = lo; o.hi = hi; o.j.setLimits(Math.min(lo, hi), Math.max(lo, hi)); }
    }
  }
  function setFacing(f) {
    if (f === man.f) return;
    man.f = f; man.flipT = 0.45; footShape(f);
  }
  applyLimits();

  /* ---------- geometry helpers ---------- */
  const pos = p => p.b.getPosition();
  const at = (p, lx, ly) => p.b.getWorldPoint(V(lx, ly));
  const handPos = i => at(man.arms[i].fa, 0, -FARM);
  const anklePos = i => pos(man.legs[i].ft);
  const kneePos = i => pos(man.legs[i].sh);
  const shoulderPos = () => at(man.chest, 0, SHOULDER);
  const headPos = () => at(man.head, 0, NECK + HEADR);
  Object.assign(man, { handPos, anklePos, kneePos, shoulderPos, headPos, pos, at });
  const pitchOf = p => wrap(-man.f * p.b.getAngle());   // 0 upright, + leaning forward, ±PI/2 lying

  /* ---------- muscles ---------- */
  function drive(o, target, strength = 1, gain = 20, vmax = 16) {
    // target is anatomical; the motor is a speed servo with a torque ceiling
    const a = o.j.getJointAngle();
    let t = man.f * target;
    let err;
    if (o.type === 'shoulder') err = wrap(t - a);
    else { const r = RANGE[o.type]; t = man.f * clamp(target, r[0], r[1]); err = t - a; }
    o.j.setMotorSpeed(clamp(err * gain, -vmax, vmax));
    o.j.setMaxMotorTorque(MUSCLE[o.type] * strength);
  }
  const spin = (o, speed, strength) => { o.j.setMotorSpeed(man.f * speed); o.j.setMaxMotorTorque(MUSCLE[o.type] * strength); };
  const limp = (o, k = 0.03) => { o.j.setMotorSpeed(0); o.j.setMaxMotorTorque(MUSCLE[o.type] * k); };

  function ik(root, tx, ty, l1, l2, sign) {
    const vx = tx - root.x, vy = ty - root.y;
    const D = clamp(hyp(vx, vy), Math.abs(l1 - l2) + 0.03, l1 + l2 - 0.004);
    const th = Math.atan2(vx, -vy);
    const a = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1));
    const b = Math.acos(clamp((l2 * l2 + D * D - l1 * l1) / (2 * l2 * D), -1, 1));
    return { a1: th + sign * a, bend: a + b };
  }
  /* Pull a point on a segment toward a target. The reaction goes into `from`,
     so a limb cannot lift its own body unless it is really braced on something. */
  function pull(p, lx, ly, tx, ty, k, c, max, from, tvx = 0, tvy = 0) {
    const w = at(p, lx, ly), v = p.b.getLinearVelocityFromWorldPoint(w);
    let fx = k * (tx - w.x) - c * (v.x - tvx), fy = k * (ty - w.y) - c * (v.y - tvy);
    const m = hyp(fx, fy); if (m > max) { fx *= max / m; fy *= max / m; }
    p.b.applyForce(V(fx, fy), w, true);
    if (from) from.b.applyForce(V(-fx, -fy), from.b.getWorldCenter(), true);
  }
  /* Where a joint will be one servo time-constant from now. Aiming from there
     gives the motors velocity feed-forward, so a planted limb follows the body
     instead of dragging on it like a brake. */
  const ahead = (b, w, tau) => { const v = b.getLinearVelocityFromWorldPoint(w); return { x: w.x + v.x * tau, y: w.y + v.y * tau }; };
  function armTo(i, x, y, strength = 1, assist = 60) {
    const A = man.arms[i], r = ik(ahead(man.chest.b, shoulderPos(), 1 / 22), x, y, UARM, FARM, -man.f);
    drive(A.jS, man.f * wrap(r.a1 - man.chest.b.getAngle() - man.chest.b.getAngularVelocity() / 22), strength, 22);
    drive(A.jE, r.bend, strength, 22);
    if (assist) pull(A.fa, 0, -FARM, x, y, 700, 30, assist * strength, man.chest);
  }
  /* `rise` is how far the hips still have to travel: without it a planted leg
     just holds whatever height it has, and he can never squat. */
  function legTo(i, x, y, strength = 1, footPitch = 0, tvx = 0, tvy = 0, rise = 0) {
    const L = man.legs[i], r = ik(ahead(man.pelvis.b, pos(man.pelvis), 1 / 26), x + tvx / 26, y + tvy / 26 - rise, THIGH, SHIN, man.f);
    drive(L.jH, man.f * wrap(r.a1 - man.pelvis.b.getAngle() - man.pelvis.b.getAngularVelocity() / 26), strength, 26);
    drive(L.jK, -r.bend, strength, 26);
    drive(L.jA, man.f * wrap(man.f * footPitch - L.sh.b.getAngle()), 1, 22);
  }
  function arm(i, s, e, k = 0.3, gain = 12) { drive(man.arms[i].jS, s, k, gain); drive(man.arms[i].jE, e, k, gain); }
  function leg(i, h, k, st = 0.4, gain = 12) { drive(man.legs[i].jH, h, st, gain); drive(man.legs[i].jK, k, st, gain); drive(man.legs[i].jA, 0, 0.3); }
  function upright(p, pitch, kp, kd, cap) {
    const err = wrap(-man.f * pitch - p.b.getAngle());
    p.b.applyTorque(clamp(kp * err - kd * p.b.getAngularVelocity(), -cap, cap), true);
  }

  /* ---------- what it bumps into ---------- */
  function ghost(p, on) {
    if (p.ghost === on) return; p.ghost = on; remask(p);
  }
  function remask(p) {
    for (let f = p.b.getFixtureList(); f; f = f.getNext()) f.setFilterData({ groupIndex: man.group, categoryBits: CAT_MAN, maskBits: (p.ghost ? 0 : CAT_WORLD) | (p.over ? 0 : CAT_PROP) | (man.clash ? CAT_MAN : 0) });
  }
  const overCrate = (p, on) => { if (!!p.over !== on) { p.over = on; remask(p); } };

  function segs() {
    const s = shoulderPos(), p = pos(man.pelvis), out = [];
    for (const i of [0, 1]) {
      out.push([man['ua' + i], s, pos(man['fa' + i])], [man['fa' + i], pos(man['fa' + i]), handPos(i)]);
      out.push([man['th' + i], p, kneePos(i)], [man['sh' + i], kneePos(i), anklePos(i)], [man['ft' + i], anklePos(i), at(man['ft' + i], 0.12 * man.f, -0.04)]);
    }
    out.push([man.pelvis, p, pos(man.chest)], [man.chest, pos(man.chest), pos(man.head)]); return out;
  }
  Object.assign(man, { M, joints, drive, spin, limp, ik, pull, ahead, armTo, legTo, arm, leg, upright, applyLimits, setFacing, footShape, pitchOf, ghost, remask, overCrate, segs });
  return man;
}
