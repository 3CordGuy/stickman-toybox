/* ======================================================================
   THE BRAIN: senses, balance, reflexes, and deciding what to do.
   One of these per stickman; everything in here is about `man`.
   ====================================================================== */
function createMan(W, id, spawnX) {
  const { planck, V, world, ground, sim, groundAt, rayHit, alive, grabbed, kind, crates, soft, passThrough, stringEnd, ladderAt, hookLadder, flight, CAT_WORLD, CAT_MAN, CAT_PROP } = W;
  const man = createBody(W, id, spawnX); man.spawnX = spawnX;
  const { M, joints, pos, at, handPos, anklePos, kneePos, shoulderPos, headPos, pitchOf, drive, spin, limp, ik, pull, ahead, armTo, legTo, arm, leg, upright, applyLimits, setFacing, footShape, ghost, remask, overCrate } = man;

  const ego = man.who = W.plain ? PLAIN : Object.assign({}, PLAIN, PEOPLE[id % PEOPLE.length]), like = k => ego.likes[k] === undefined ? 1 : ego.likes[k];
  const B = man.B = {
    st: 'stand', t: 0, f: 1,
    com: { x: 0, y: 0 }, v: { x: 0, y: 0 },
    limpT: 0, koT: 0, slumps: 0, dizzy: 0, pain: 0, fear: 0, anger: 0, relief: 0, effort: 0, joy: 0,
    throws: 0, airT: 0, downT: 0.5, worst: 0,
    plant: [null, null], hy: HIP_H, low: 0, rise: 1, crouch: 0, lean: 0, stagger: 0, teeter: 0, stanceK: 0.18,
    grips: [null, null], ledge: null, ledgeCd: 0, climb: -1,
    act: { name: 'idle', t: 0, dur: 1.5 }, walkV: 0, walkTo: null, blockT: 0,
    look: { x: 9, y: 1.6 }, say: null, heldT: 0, held: null, spinT: 0, shake: 0, gestureT: 0,
    face: 'calm', blink: 0, bal: [], sad: 0,
  };
  const S = B.story = { throws: 0, drop: 0, kos: 0, falls: 0, vaults: 0, kicks: 0, tosses: 0, catches: 0, climbs: 0, bonks: 0 };
  const say = B.speak = createVoice(sim, B, S, W.recent, id, ego);

  const scare = x => { B.fear = Math.max(B.fear, Math.min(1, x * ego.fear)); };

  function go(st) { B.st = st; B.t = 0; B.kick = null; if (st !== 'stand') B.teeter = 0; }

  /* ---------- senses ---------- */
  const firm = b => { if (!b) return false; const u = b.getUserData(); return !(u.ball || u.balloon || u.tramp); };     // things he can stand or lie on
  function sense(dt) {
    let x = 0, y = 0, vx = 0, vy = 0;
    for (const p of man.parts) {
      const c = p.b.getWorldCenter(), v = p.b.getLinearVelocity();
      x += c.x * p.mass; y += c.y * p.mass; vx += v.x * p.mass; vy += v.y * p.mass;
      p.touch = null;
      for (let e = p.b.getContactList(); e; e = e.next) if (e.contact.isTouching()) { p.touch = e.other; if (firm(e.other)) break; }
    }
    B.com.x = x / M; B.com.y = y / M; B.v.x = vx / M; B.v.y = vy / M;
    B.speed = hyp(B.v.x, B.v.y);
    B.pp = pitchOf(man.pelvis); B.cp = pitchOf(man.chest);
    B.footDown = [0, 1].map(i => { const t = man.legs[i].ft.touch; return firm(t) && !t.getUserData().part; });
    B.anyTouch = man.parts.some(p => firm(p.touch));
    const g = sim.grab;
    B.held = g && g.part && g.part.man === man ? g.part : null;
    if (B.held && !B.heldT) B.heldN = (B.heldN || 0) + 1;
    B.heldT = B.held ? B.heldT + dt : 0;
    if (Math.abs(man.chest.b.getAngularVelocity()) > 7) B.spinT += dt; else B.spinT = Math.max(0, B.spinT - dt * 0.7);
    if (B.spinT > 0.9) B.dizzy = Math.max(B.dizzy, 2.6);
  }

  /* ---------- pain ---------- */
  B.onHit = (p, vn, x, y, nx, ny, other) => {
    const u = other.getUserData();
    let k = 1;
    if (!u.solid) { const m = other.getMass(); k = m / (m + 7) * (u.ball ? 0.6 : 1); }
    let sev = vn * k * PAIN[p.kind];
    if (B.dropping || B.softLand > sim.time) sev *= 0.3;         // braced for it
    // getting the hands out first really does save the head
    if ((p.kind === 'head' || p.kind === 'chest') && B.koT <= 0 && man.arms.some(a => sim.time - a.fa.hitAt < 0.3)) sev *= 0.6;
    if (vn * k > 1.6 && sim.time - p.hitAt > 0.12) sim.events.push({ type: 'impact', x, y, nx, ny, v: vn * k, part: p.kind, sev, wall: Math.abs(nx) > 0.7, ball: !!u.ball });
    p.hitAt = sim.time; social.hitBy(other, sev, vn, p);
    if (sev < 1.3) return;
    if (B.brawl && sev > 3 && u.solid) social.fight.wound(man, B.brawl, sev * 0.011, social.mate());
    const climbing = B.st === 'hang';
    if (sev > 1.3) B.pain = Math.max(B.pain, clamp(sev * 0.22, 0.25, 1.6));
    B.worst = Math.max(B.worst, sev);
    if (p.kind === 'head' && sev > (climbing ? 11 : 8)) { B.koT = Math.max(B.koT, clamp(sev * 0.13, 1, 2.2)); S.kos++; B.dizzy = Math.max(B.dizzy, 4.2); sim.events.push({ type: 'stars', x, y }); }
    if (sev > 4 && !climbing) B.limpT = Math.max(B.limpT, clamp(sev * 0.05, 0.15, 0.7));
    if (sev > 2) {
      S.drop = Math.max(0, (B.peak || 0) - B.com.y);
      if (p.kind === 'head') { S.bonks++; say('owHead', 4, 1.3); }
      else if (Math.abs(nx) > 0.7 && u.solid && sev > 3) say('wall', 4, 1.5);
      else say(sev > 4.5 ? 'owBig' : 'ow', sev > 4.5 ? 4 : 3, 1.1);
      B.anger = clamp(B.anger + sev * 0.025 * ego.temper, 0, 1); B.joy = 0;
    }
    if ((B.st === 'stand' || B.st === 'vault' || B.st === 'ladder' || B.st === 'sit' || B.st === 'rope') && sev > (B.st === 'rope' && B.rope && B.rope.mode !== 'walk' ? 6 : 3.4)) { B.sitting = null; if (B.st === 'rope') roper.offAll(); knock(); }
    if (B.st === 'getup' && sev > 3.4) { B.downT = 0.5; go('down'); }
    if (climbing && sev > 10) { releaseGrips(); go('fall'); }
  };
  function knock() { go('fall'); B.trip = true; B.noStand = 0.4; }

  /* ---------- feet ---------- */
  function footGround(x, refY) { return groundAt(x, refY + 0.5, 1.0); }
  function plantHere(i) {
    const a = anklePos(i), g = groundAt(a.x, a.y + 0.25, 0.8);
    return { x: a.x, y: g ? g.y : a.y - ANKLE, sw: false, t: 0, T: 0.3 };
  }
  function startStep(i, tx, T, lift) {
    const p = B.plant[i], a = anklePos(i);
    p.sw = true; p.t = 0; p.px = undefined; p.T = T; p.lift = lift; p.fx = a.x; p.fy = Math.max(p.y, a.y - ANKLE); aimStep(i, tx);
  }
  /* keep the target on real ground: walk it back from edges and obstacles */
  function aimStep(i, tx) {
    const p = B.plant[i], ref = B.refY, dir = Math.sign(tx - pos(man.pelvis).x) || 1;
    const far = B.ran > 0 ? 0.95 : 0.62; tx = clamp(tx, pos(man.pelvis).x - far, pos(man.pelvis).x + far);
    tx = clamp(tx, 0.1, WORLD.w - 0.1);
    p.edge = false;
    if (ref > 0.3) { const g = footGround(tx, ref); if (!g || ref - g.y >= 0.42) for (const k of [0.08, 0.16, 0.24, 0.32]) { const n = footGround(tx + dir * (k + 0.05), ref); if (n && n.body.getUserData().crate && Math.abs(n.y - ref) < 0.1 && Math.abs(tx + dir * (k + 0.05) - pos(man.pelvis).x) < 0.7) { tx += dir * (k + 0.05); break; } } }
    for (let n = 0; n < 20; n++) {
      const g = footGround(tx, ref);
      if (g && g.y - ref < 0.34 && ref - g.y < 0.42) {
        for (let k = 0; k < 9; k++) {   // toes need room: shuffle back from the next riser
          const toe = groundAt(tx + man.f * 0.18, g.y + 0.5, 0.6), here = groundAt(tx - man.f * 0.02, g.y + 0.3, 0.4);
          if (!toe || toe.y < g.y + 0.04 || !here || Math.abs(here.y - g.y) > 0.02) break; tx -= man.f * 0.02;
        }
        p.tx = tx; p.ty = g.y; if (n && p.edge) p.tx -= dir * 0.05; return;
      }
      p.edge = !g || ref - g.y >= 0.42; tx -= dir * 0.05;
    }
    p.tx = p.fx; p.ty = p.fy;
  }
  function toStand(riseFrom) {
    go('stand'); B.plant = [plantHere(0), plantHere(1)];
    B.refY = Math.max(B.plant[0].y, B.plant[1].y);
    B.hy = pos(man.pelvis).y; B.low = Math.min(B.plant[0].y, B.plant[1].y); B.rise = riseFrom ? 0 : 1; B.risePitch = [B.pp, B.cp];
    B.airT = 0; B.stagger = 0; B.teeter = 0; B.walkV = 0; B.trip = false; B.lowT = 0;
    B.act = { name: 'idle', t: 0, dur: rand(0.8, 1.8) };
  }

  /* ====================================================================
     STANDING, WALKING, STAGGERING
     The legs are planted with IK; a limited "ground reaction" acting on
     the trunk is only available while a foot really touches something.
     ==================================================================== */
  function stand(dt) {
    const f = man.f, pel = pos(man.pelvis), heldFoot = B.held && (B.held.kind === 'ft' || B.held.kind === 'sh') ? B.held.side : -1;
    const down = B.footDown;
    B.airT = (down[0] || down[1]) ? 0 : B.airT + dt;
    if (man.flipT > 0 && pel.y - B.refY < HIP_H + 0.12 && pel.y - B.refY > 0.4) B.airT = Math.min(B.airT, 0.1);   // turning on the spot unloads both feet for a moment; that isn't falling
    if (B.airT > (B.walkV || B.rise < 1 || pel.y - B.refY < HIP_H + 0.1 ? (B.crouch > 0.08 || Math.abs(B.plant[0].y - B.plant[1].y) > 0.05 ? 0.5 : 0.28) : 0.14)) { go('fall'); B.airT = 0; return; }
    if (B.koT > 0) { knock(); return; }
    if (Math.abs(B.cp) > 1.25 && B.rise >= 1) { knock(); return; }
    if (B.bal.length > 2 && B.balT > 0.5 && !B.held) { for (const p of man.parts) { const v = p.b.getLinearVelocity(); p.b.setLinearVelocity(V(v.x, Math.max(v.y, 0.9))); } B.noStand = 0.5; B.floatT = 0; go('fall'); return; }

    // where are my feet?
    if (B.kick && (B.held || B.stagger > 0.5)) B.kick = null;
    const live = [0, 1].filter(i => i !== heldFoot && !(B.kick && B.kick.i === i));
    const fixed = live.filter(i => !B.plant[i].sw);
    const base = fixed.length ? fixed : live;
    const sxm = base.reduce((s, i) => s + B.plant[i].x, 0) / base.length + 0.03 * f;
    B.refY = base.reduce((s, i) => s + B.plant[i].y, 0) / base.length;
    B.low = Math.min(...live.map(i => B.plant[i].sw ? Infinity : B.plant[i].y)); if (B.low === Infinity) B.low = B.refY;
    const xc = B.com.x + B.v.x * 0.3;           // capture point: where he'd tip to
    const walking = Math.abs(B.walkV) > 0.05 && B.rise >= 1;
    const e = xc - sxm;
    const run = walking && Math.abs(B.walkV) > 1.45; B.ran = run ? 0.5 : Math.max(0, (B.ran || 0) - dt);      // flat out: quicker, longer steps
    if (Math.abs(e) > (B.ran > 0 ? 1.75 : walking ? 1.15 : 0.85) || (B.limpT > 0 && Math.abs(e) > 0.25)) { if (B.teeter > 0.2) say('slip', 4); else say('stagger', 2, 0.9); knock(); return; }

    // --- decide on steps
    const swinging = live.some(i => B.plant[i].sw);
    if (live.length === 2 && !swinging) {
      if (walking) {
        const d = Math.sign(B.walkV), tr = (B.plant[0].x - B.plant[1].x) * d < 0 ? 0 : 1, v = Math.abs(B.v.x);
        if ((pel.x - B.plant[tr].x) * d > 0.13) {
          const T = run ? 0.25 - 0.02 * clamp(v - 1.5, 0, 1.5) : 0.38 - 0.05 * clamp(v, 0, 1.4); startStep(tr, pel.x + d * (v * T + 0.1 + v * T * 0.42), T, run ? 0.13 : 0.075);
        }
      } else if (Math.abs(e) > 0.15) {
        const d = Math.sign(e), tr = (B.plant[0].x - B.plant[1].x) * d < 0 ? 0 : 1;
        startStep(tr, xc + d * 0.14, clamp(0.26 - Math.abs(e) * 0.12, 0.16, 0.26), 0.09);
        if (!(BALLWORK[B.act.name] && Math.abs(B.v.x) < (B.act.name === 'fight' ? 2.4 : 0.8))) B.stagger = Math.min(1, B.stagger + 0.35 + Math.abs(e)); if (B.stagger > 0.8 && Math.abs(B.v.x) > 0.9) say('stagger', 2, 0.8);
      } else {
        const gap = Math.abs(B.plant[0].x - B.plant[1].x);
        if ((gap < 0.14 || gap > 0.36) && B.speed < 0.35 && B.rise > 0.6) {
          const back = (B.plant[0].x - B.plant[1].x) * f < 0 ? 0 : 1, i = gap < 0.14 ? 1 - back : (Math.abs(B.plant[back].x - B.com.x) > Math.abs(B.plant[1 - back].x - B.com.x) ? back : 1 - back);
          startStep(i, gap < 0.14 ? B.plant[back].x + f * 0.22 : B.com.x + (i === back ? -1 : 1) * f * 0.11, 0.3, 0.06);
        }
      }
    }
    // a lone foot hops after the balance point
    if (live.length === 1 && !swinging && Math.abs(e) > (B.kick ? 0.34 : 0.14)) startStep(live[0], xc + Math.sign(e) * 0.05, 0.2, 0.06);

    // --- teetering on an edge
    const dirE = Math.sign(e) || f;
    const probe = groundAt(sxm + dirE * 0.24, B.refY + 0.3, 1.0);
    const edgeNear = !['hopDown', 'lower', 'toRope'].includes(B.act.name) && (!probe || B.low - probe.y > 0.5);      // if he's going over on purpose it isn't teetering
    if (edgeNear && !walking && Math.abs(e) > 0.07 && B.rise >= 1) {
      if (B.teeter <= 0) say('teeter', 3, 1.2);
      B.teeter = Math.min(1.2, B.teeter + dt * 5); scare(0.9);
    } else B.teeter = Math.max(0, B.teeter - dt * 1.4);
    /* While he's wobbling he can't think, and a wobble can feed itself. After a few seconds he pulls himself together. */
    B.sure = Math.max(0, (B.sure || 0) - dt); if (B.sure > 0) { B.teeter = 0; B.stagger = 0; }
    B.wob = (B.teeter > 0 || B.stagger > 0.3) && !B.held && B.rise >= 1 ? (B.wob || 0) + dt : Math.max(0, (B.wob || 0) - dt * 0.4);
    if (B.wob > (stuckFor() > 6 ? 0.5 : 3) && !B.held && B.rise >= 1) { B.wob = 0; const o = dropAhead(dirE) || dropAhead(-dirE); if (o) { const d = Math.sign(o.x - pel.x) || dirE; setFacing(d); leap(o, d, null); return; } findFeet(); }

    // --- feet
    const level = Math.abs(B.plant[0].y - B.plant[1].y) < 0.05;
    for (const i of live) {
      const p = B.plant[i], a = anklePos(i);
      let ax, ay, fp = 0;
      if (p.sw) {
        p.t += dt; const u = clamp(p.t / p.T, 0, 1);
        if (!walking && B.stagger > 0 && u < 0.6) aimStep(i, xc + Math.sign(e) * 0.13);
        if (Math.abs(p.ty - p.fy) > 0.05) { ghost(man.legs[i].ft, true); ghost(man.legs[i].sh, true); }
        const up = p.ty > p.fy + 0.05, dn = p.ty < p.fy - 0.05;
        const uy = up ? clamp(u * 1.9, 0, 1) : dn ? clamp(u * 1.8 - 0.8, 0, 1) : u;
        ax = lerp(p.fx, p.tx, ease(up ? clamp(u * 1.4 - 0.4, 0, 1) : u)); ay = lerp(p.fy, p.ty, ease(uy)) + p.lift * Math.sin(Math.PI * u);
        fp = -0.5 * Math.sin(Math.PI * clamp(u * 1.6, 0, 1)) * (1 - u) + 0.22 * ease(u * 2 - 1) * (1 - ease(u * 5 - 4));
        const vx = p.px === undefined ? 0 : clamp((ax - p.px) / dt, -6, 6), vy = p.px === undefined ? 0 : clamp((ay - p.py) / dt, -6, 6); p.px = ax; p.py = ay;
        legTo(i, ax, ay + ANKLE, 1, fp, vx, vy);
        pull(man.legs[i].ft, 0, 0, ax, ay + ANKLE, 1200, 45, 200, man.pelvis, vx, vy);
        if (u >= 1) { p.sw = false; p.x = p.tx; p.y = p.ty; if (walking || B.stagger) sim.events.push({ type: 'step', x: p.x, y: p.y, hard: B.stagger > 0.4 }); }
      } else {
        // if the foot got dragged, accept where it ended up
        if (hyp(a.x - p.x, a.y - ANKLE - p.y) > 0.13 && (down[i] || hyp(pel.x - p.x, pel.y - p.y) > 0.98)) Object.assign(p, plantHere(i));
        legTo(i, p.x, p.y + ANKLE, B.stanceK, walking && (pel.x - p.x) * f > 0.2 ? -0.35 * clamp(((pel.x - p.x) * f - 0.2) * 5, 0, 1) : 0, 0, 0, level ? clamp(B.hy - pel.y, -0.08, 0.05) : 0);
        if (down[i]) pull(man.legs[i].ft, 0, 0, p.x, p.y + ANKLE, 1400, 70, 260);
        else pull(man.legs[i].ft, 0, 0, p.x, p.y + ANKLE, 900, 40, 160, man.pelvis);   // keep the soles down in a squat
      }
    }

    if (B.kick) kickLeg(dt);

    // --- trunk: height, balance, posture
    let h = HIP_H;
    for (const i of base) { const p = B.plant[i], dx = clamp(Math.abs(pel.x - p.x), 0, 0.55); h = Math.min(h, p.y - B.refY + ANKLE + Math.sqrt(0.778 ** 2 - dx * dx)); }
    h = clamp(h, 0.5, HIP_H) - B.crouch - B.stagger * 0.04;
    if (B.rise < 1) {
      B.rise = Math.min(1, B.rise + dt / 0.75);
      const hy = B.refY + h; B.hy = B.rise < 0.05 ? B.hy : lerp(B.hy, lerp(Math.min(B.hy, hy), hy, ease(B.rise * 1.1)), dt * 10);
    } else B.hy += clamp(B.refY + h - B.hy, -2.6 * dt, 1.9 * dt);
    const air = B.airT > 0.02 ? 0.5 : 1, tone = B.limpT > 0 ? 0.25 : 1;
    const heldHard = B.held ? 0.75 : 1;
    const fy = clamp(M * (GRAV * 0.68 + 260 * (B.hy - pel.y) - 24 * man.pelvis.b.getLinearVelocity().y), 0, M * GRAV * 2.1) * air * tone;
    let ax;
    if (walking) ax = clamp(11 * (B.walkV - B.v.x), -4.5, 4.5);
    else ax = clamp(16 * (sxm - B.com.x) - 6.5 * B.v.x, -3.4, 3.4);
    // Muscles can only push against ground that's under him. Once the balance
    // point leaves his feet, that help fades: he has to step, or he goes over.
    const front = Math.max(...base.map(i => B.plant[i].x * dirE)), over = B.com.x * dirE - front - 0.1;
    if (over > 0 && !walking && B.rise >= 1) ax *= clamp(1 - over / (edgeNear ? 0.16 : 0.3), Math.abs(B.v.x) < 0.55 ? 0.6 : 0, 1);
    if (edgeNear && !walking && B.rise >= 1 && over > 0.2 && B.v.x * dirE > -0.1) { say('slip', 4, 1.2); scare(1); knock(); B.slipOff = 0.75; B.slipDir = dirE; return; }
    // shuffling on the spot with nowhere left to step: gravity wins
    B.lowT = (B.stagger > 0.3 || B.teeter > 0.6) && B.speed < 0.7 && !walking && B.rise >= 1 ? (B.lowT || 0) + dt : Math.max(0, (B.lowT || 0) - dt * 0.4);
    if (B.lowT > 1.4 && !B.held) {
      B.lowT = 0.4; const o = dropAhead(dirE, sxm);              // short drop? just step off
      if (o) { if (dirE !== f) setFacing(dirE); leap(o, dirE, null); return; }
      if (over > 0.02) { say('slip', 4, 1.2); knock(); B.slipOff = 0.75; B.slipDir = dirE; return; }
    }
    const fx = M * ax * air * tone * heldHard;
    for (const [p, k] of [[man.pelvis, 0.5], [man.chest, 0.5]]) p.b.applyForce(V(fx * k, fy * k), p.b.getWorldCenter(), true);
    for (const i of base) { const o = man.legs[i].ft.touch; if (o && o.isDynamic()) o.applyForce(V(-fx / base.length * 0.5, -fy / base.length), anklePos(i), true); }

    let lean = B.lean + (walking ? 0.05 + Math.abs(B.v.x) * 0.07 : 0);
    if (B.teeter > 0) lean += -dirE * f * 0.3 * Math.min(1, B.teeter);
    else if (B.stagger > 0.1) lean += clamp(-e * f * 0.9, -0.35, 0.35);
    let tp = lean * 0.4, tc = lean;
    if (B.rise < 1) { const k = ease(B.rise * 1.15 - 0.15); tp = lerp(B.risePitch[0], tp, k); tc = lerp(B.risePitch[1], tc, ease(B.rise * 1.05 - 0.1)); }
    if (walking) tp += 0.03 * Math.sin(sim.time * 8);
    const sway = B.dizzy > 0 ? Math.sin(sim.time * 2.7) * 0.16 * clamp(B.dizzy, 0, 1) : Math.sin(sim.time * 1.3) * 0.012;
    upright(man.pelvis, tp + sway * 0.5, 600 * tone, 44, 300); upright(man.chest, tc + sway, 700 * tone, 60, 300);
    drive(man.jWaist, -(tc - tp), 0.6 * tone, 14);

    B.stagger = Math.max(0, B.stagger - dt * 0.9);

    // --- arms
    standArms(dt, walking, e, dirE);
    if (!B.held && B.rise >= 1 && B.stagger < 0.1 && B.teeter <= 0) { think(dt); mindTheStep(); } else { B.walkV = B.held ? 0 : B.walkV * 0.9; B.lean *= 0.95; B.crouch *= 0.95; if (B.held || B.teeter > 0 || B.stagger > (BALLWORK[B.act.name] ? 0.7 : 0.3)) B.act = { name: 'idle', t: 0, dur: rand(0.6, 1.4) }; }
  }

  /* ====================================================================
     TOYS: balloons, ladders and the trampoline
     ==================================================================== */
  function holdBalloon(b) { if (B.bal.includes(b)) return; B.bal.push(b); B.balT = 0; B.joy = 2; B.sad = 0; say(B.bal.length > 2 ? 'float' : 'gotBalloon', 3, 1.4); }
  function dropBalloons(n = 9) { B.bal.splice(0, n); }
  /* Balloons he's holding carry part of his weight: one is a parachute, three are a lift. */
  function balloonPhysics(dt) {
    B.bal = B.bal.filter(alive); B.balT = (B.balT || 0) + dt; if (B.koT > 0) dropBalloons();
    const hand = handPos(0);
    for (const b of kind('balloon')) {
      const q = b.getPosition(), v = b.getLinearVelocity(), m = b.getMass(), i = B.bal.indexOf(b);
      if (i < 0) continue;
      const fan = (i - (B.bal.length - 1) / 2) * 0.34, dx = q.x - hand.x, dy = q.y - hand.y, d = hyp(dx, dy) || 1, L = STRING + 0.21;
      b.applyForce(V(m * (14 * (hand.x + fan - q.x)), m * (GRAV + 9)), q, true); passThrough(b, 0.3);
      if (d > L) {
        const hv = man.fa0.b.getLinearVelocityFromWorldPoint(V(hand.x, hand.y)), rel = ((v.x - hv.x) * dx + (v.y - hv.y) * dy) / d, F = clamp(2600 * (d - L) + 22 * rel, 0, 2400);
        b.applyForce(V(-dx / d * F, -dy / d * F), q, true);
        if (grabbed(b)) { man.fa0.b.applyForce(V(dx / d * F, dy / d * F), V(hand.x, hand.y), true); if (d > L + 0.75) { dropBalloons(); say('slip', 4, 1); return; } }
      }
    }
    const n = B.bal.length; if (!n || B.st === 'down' || B.st === 'getup') return;
    const ground = B.st === 'stand' && n < 3 ? 0.25 : 1, c = B.v.y < 0 ? 3.2 * n : 0.9, up = LIFT * GRAV * n * ground - c * B.v.y * (B.st === 'stand' ? 0 : 1);
    for (const p of man.parts) p.b.applyForce(V(B.st === 'fall' ? -0.5 * n * B.v.x * p.mass : 0, up * p.mass), p.b.getWorldCenter(), true);
  }

  function startLadder(b, up) {
    const L = b.getUserData().hook; dropBalloons(); go('ladder'); setFacing(-L.out);
    const p = pos(man.pelvis); B.lc = { b, L, up, h: up ? 0 : L.y, ph: 'on', t: 0, from: { x: p.x, y: p.y }, foot: [0, 1].map(i => ({ x: anklePos(i).x, y: anklePos(i).y })), hand: [0, 1].map(i => ({ x: handPos(i).x, y: handPos(i).y })) };
    for (const p of man.parts) ghost(p, true); say(up ? 'ladderUp' : 'ladderDown', 1, 1.5);
  }
  function ladder(dt) {
    const K = B.lc, L = K.L, o = L.out, lx = hookX(L), p = pos(man.pelvis), T = sim.time; K.t += dt; B.effort = K.up ? 0.1 : 0;
    if (!alive(K.b) || K.b.getUserData().hook !== L) { say('ladderGone', 4, 1.3); scare(1); knock(); return; }
    if (B.held || B.koT > 0) { knock(); return; }
    const chase = (a, x, y, v) => { const dx = x - a.x, dy = y - a.y, d = hyp(dx, dy), k = d > v * dt ? v * dt / d : 1; a.x += dx * k; a.y += dy * k; };
    let tx, ty, pitch = 0.04;
    if (K.ph === 'off' || (K.ph === 'on' && !K.up)) {                                // between ladder and ledge
      const on = K.ph === 'on', u = ease(K.t / 0.55), a = on ? K.from : { x: lx, y: L.y + 0.8 }, b = on ? { x: lx, y: L.y + 0.78 } : { x: L.x - o * 0.3, y: L.y + HIP_H - 0.02 };
      tx = lerp(a.x, b.x, u); ty = lerp(a.y, b.y, u) + 0.04 * Math.sin(Math.PI * u); pitch = 0.2 * Math.sin(Math.PI * u);
      for (const i of [0, 1]) {
        const late = on ? i * 0.22 : (1 - i) * 0.22; if (K.t > late) chase(K.foot[i], on ? lx + (i ? 0.08 : -0.08) : L.x - o * (0.2 + 0.2 * i), (on ? Math.floor(L.y / RUNG - i) * RUNG : L.y) + ANKLE + (K.t < late + 0.18 ? 0.14 : 0), 3);
        chase(K.hand[i], lx + (i ? 0.16 : -0.16), Math.min(L.y + 1.2, 2 * LAD_HH - 0.12), 3);
      }
      if (K.t > 0.62) { if (on) { K.ph = 'climb'; K.t = 0; } else { toStand(false); if (K.up) { B.relief = 1; if (Math.random() < 0.65) say('ladderTop', 1, 1.5); } return; } }
    } else {
      if (K.ph === 'on') { if (K.t > 0.3) { K.ph = 'climb'; K.t = 0; } }
      else K.h = clamp(K.h + (K.up ? 0.85 : -1.0) * dt, 0, L.y);
      tx = lerp(K.from.x, lx, K.ph === 'on' ? ease(K.t / 0.3) : 1); ty = K.h + 0.8 + 0.015 * Math.sin(K.h / RUNG * Math.PI);
      const f = K.h / RUNG;
      for (const i of [0, 1]) {
        const r = i ? 2 * Math.floor(f / 2) + 1 : 2 * Math.floor(f / 2 + 0.5), hr = (i ? 2 * Math.floor(f / 2 + 0.5) : 2 * Math.floor(f / 2) + 1) + 5;
        chase(K.foot[i], lx + (i ? 0.09 : -0.09), Math.max(0, Math.min(r * RUNG, L.y)) + ANKLE, 2.8); chase(K.hand[i], lx + (i ? 0.17 : -0.17), Math.min(hr * RUNG, 2 * LAD_HH - 0.1), 2.8);
      }
      if (K.ph === 'climb' && K.up && K.h >= L.y) { K.ph = 'off'; K.t = 0; }
      if (K.ph === 'climb' && !K.up && K.h <= 0) { toStand(false); return; }
    }
    if (hyp(p.x - tx, p.y - ty) > 0.55) { knock(); return; }
    const v = man.pelvis.b.getLinearVelocity(), fy = clamp(M * (GRAV * 0.95 + 110 * (ty - p.y) - 15 * (v.y - (K.ph === 'climb' ? (K.up ? 0.85 : -1) : 0))), 0, M * GRAV * 2), fx = clamp(M * (90 * (tx - p.x) - 15 * v.x), -M * 8, M * 8);
    for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(fx / 2, fy / 2), q.b.getWorldCenter(), true);
    upright(man.pelvis, pitch, 420, 36, 200); upright(man.chest, pitch, 460, 40, 230); drive(man.jWaist, 0, 0.6, 12); drive(man.jNeck, K.up ? 0.3 : -0.3, 0.7);
    B.look = { x: lx + man.f * 0.5, y: K.up ? p.y + 2 : p.y - 2 };
    for (const i of [0, 1]) { armTo(i, K.hand[i].x, K.hand[i].y, 0.8, 70); legTo(i, K.foot[i].x, K.foot[i].y, 0.8, 0); pull(man.legs[i].ft, 0, 0, K.foot[i].x, K.foot[i].y, 900, 42, 170, man.pelvis); }
  }

  /* ---------- the trampoline: a soft field, so a whole ragdoll bounces as one ---------- */
  function trampPhysics(dt) {
    if (B.bored > sim.time) { B.offTramp = 0.6; B.noRim = 0.3; }                       // sick of trampolines: sinks straight through and walks off
    B.bed = null; B.noRim = Math.max(0, (B.noRim || 0) - dt); B.offTramp = Math.max(0, (B.offTramp || 0) - dt);
    for (const b of kind('tramp')) {
      const u = b.getUserData(), q = b.getPosition(), a = wrap(b.getAngle()), top = q.y + BED_HH;
      if (Math.abs(a) > 0.4) continue;
      const inside = x => Math.abs(x - q.x) < BED_HW - 0.02;
      if (!(B.offTramp > 0.35) && B.com.y > top - 0.1 && Math.abs(B.com.x - q.x) < BED_HW + 0.15) {
        let low = 9; for (const p of man.parts) { const t = tips[p.kind]; for (const k of [0, 1]) { const w = at(p, 0, lerp(t[0], t[1], k)); if (inside(w.x)) low = Math.min(low, w.y - t[2]); } }
        const d = top - low; if (d > 0 && d < 0.75) {
          u.sag = Math.max(u.sag, Math.min(d, BED_HH * 1.9)); B.bed = b; const F = Math.max(0, 330 * Math.min(d, 0.44) - (B.tr ? 0.5 : B.v.y > 0 ? 7 : 1.5) * B.v.y);      // a limp body loses height, a bouncing one doesn't
          for (const p of man.parts) p.b.applyForce(V(-1.5 * B.v.x * p.mass, F * p.mass), p.b.getWorldCenter(), true);
        }
      }
    }
  }
  /* lying on the bed is not lying on the floor: come round, then bounce off the side */
  function offBed() {
    if (!B.bed || (B.st !== 'down' && B.st !== 'getup') || B.koT > 0 || B.held || B.t < 0.35) return;
    B.limpT = 0; B.tr = { b: B.bed, n: 9, plan: 0, was: true, T: 1, air: 0 }; B.offTramp = 0; go('fall'); for (const p of man.parts) { const v = p.b.getLinearVelocity(); p.b.setLinearVelocity(V(v.x, Math.max(v.y, 1.5))); }
  }
  const TRICKS = ['star', 'tuck', 'flip', 'back', 'pike'];
  const lowRoof = b => { const q = b.getPosition(); return [-0.6, 0, 0.6].some(d => rayHit(q.x + d, q.y + BED_HH + 0.1, q.x + d, q.y + BED_HH + 3, false)); };      // no room to bounce
  /* Bouncing on purpose. Returns false when he isn't. */
  function bounce(dt) {
    if (B.held || B.limpT > 0 || B.koT > 0) { B.tr = null; return false; }
    if (!B.tr) { if (!B.bed || B.offTramp > 0) return false; B.tr = { b: B.bed, n: 0, plan: Math.round(rand(4, 8) * ego.bounces), trick: null, air: 0, was: true }; if (B.tramped && sim.time - B.tramped.t < 3 && B.released !== sim.time) Object.assign(B.tr, { n: B.tramped.n, life: B.tramped.life, plan: B.tramped.plan }); /* knocked out of his rhythm: carry on, don't start over */ B.act = { name: 'idle', t: 0, dur: 1 }; say('boing', 3, 1.1); }
    const R = B.tr, b = R.b; R.life = (R.life || 0) + dt; B.tramped = { t: sim.time, n: R.n, life: R.life, plan: R.plan }; if (B.lastOff && sim.time - B.lastOff.t < 4) { R.plan = 0; R.n = 9; R.exit = -B.lastOff.d; }      // landed back on it: try the other side
    if (!alive(b) || Math.abs(B.com.x - b.getPosition().x) > 1.3) { B.tr = null; return false; }
    const q = b.getPosition(), on = B.bed === b, T = sim.time; B.joy = 1; B.fear = 0; B.noRim = 0.3; B.trip = false; B.restT = 0;
    const ax = clamp(9 * (q.x - B.com.x) - 4 * B.v.x, -5, 5); for (const p of man.parts) p.b.applyForce(V(ax * p.mass, 0), p.b.getWorldCenter(), true);
    if (on) {
      R.air = 0; if (R.low === undefined) R.low = lowRoof(b); const out = R.low || R.n >= R.plan || R.life > 13 * Math.min(1.4, Math.max(1, ego.bounces)), goal = out ? 3.6 : Math.min(2.8 + R.n * 0.5, 5.4);
      if (B.v.y > 0) for (const p of man.parts) p.b.applyForce(V(0, p.mass * clamp(34 * (goal - B.v.y), -20, 26)), p.b.getWorldCenter(), true);
      if (out && (B.v.y > 2.6 || R.life > 15 * Math.min(1.4, Math.max(1, ego.bounces)) || (R.low && R.life > 0.4))) {                                   // last one: hop off whichever side is clear
        const d = R.exit || [1, -1].sort(() => Math.random() - 0.5).find(d => { const x = q.x + d * (BED_HW + 0.45), g = groundAt(x, q.y + 0.5, 1.2); return g && Math.abs(g.y - (q.y - BED_HH)) < 0.15 && !rayHit(q.x, q.y + 0.3, x + d * 0.25, q.y + 0.3, false); }) || -1;
        const land = q.x + d * (BED_HW + 0.45); for (const p of man.parts) { p.b.setLinearVelocity(R.low ? V((land - B.com.x) / 0.46, 1.5) : V((land - B.com.x) / 0.74, 3.1)); p.b.setAngularVelocity(0); } B.dropping = { o: { x: land, y: q.y - BED_HH }, then: null, t: 2 }; B.tr = null; B.offTramp = 0.9; B.noRim = 0.7; B.offRun = B.lastOff && sim.time - B.lastOff.t < 5 ? (B.offRun || 0) + 1 : 0; B.lastOff = { t: sim.time, d }; if (B.offRun >= 3) { B.bored = sim.time + 18; B.offRun = 0; } /* ping-ponging between two of them: enough */ if (d !== man.f) setFacing(d); B.ledgeCd = 1; say('offTramp', 2, 1.4); return false;
      }
    } else {
      if (R.was && B.v.y > 1) { R.n++; R.T = 2 * B.v.y / GRAV; R.trick = R.n > 2 && R.n < R.plan && Math.random() < ego.tricks ? pick(TRICKS) : 'easy'; if ((R.trick === 'flip' || R.trick === 'back') && (R.T < 0.75 || rayHit(B.com.x, B.com.y, B.com.x + 1.05, B.com.y, false) || rayHit(B.com.x, B.com.y, B.com.x - 1.05, B.com.y, false))) R.trick = 'star'; if (R.trick === 'flip' || R.trick === 'back') { say('flip', 3, 1); B.stunt = { t: sim.time, kind: 'flip' }; } else if (Math.random() < 0.35) say('boing', 2, 1); sim.events.push({ type: 'boing', x: q.x, y: q.y + BED_HH, v: B.v.y }); }
      R.air += dt; R.idle = B.speed < 0.6 && B.anyTouch ? (R.idle || 0) + dt : 0;
      if (R.air > 2.5 || R.idle > 0.5) { B.tr = null; B.offTramp = 2; return false; }      // hung up on something: that's not bouncing
    }
    R.was = on;
    const u = clamp(R.air / (R.T || 1), 0, 1), k = Math.sin(Math.PI * u), tr = on ? 'land' : R.trick, spin = (tr === 'flip' ? 1 : tr === 'back' ? -1 : 0) * TAU * ease((u - 0.08) / 0.8);
    upright(man.chest, spin, 420, 36, 260); upright(man.pelvis, spin, 360, 32, 230); drive(man.jNeck, 0.1, 0.5); B.look = { x: B.com.x + man.f * 2, y: B.com.y + 0.5 };
    const P = { land: [0.15, -0.3, 1.6, 0.3], easy: [0.25, -0.45, 1.4 + 0.5 * Math.sin(T * 9), 0.4], star: [0.1, -0.05, 2.1, 0.05], tuck: [0.3 + 1.6 * k, -0.4 - 1.8 * k, 0.9, 0.9], flip: [0.3 + 1.5 * k, -0.4 - 1.7 * k, 1.1, 1.1], back: [0.3 + 1.4 * k, -0.4 - 1.6 * k, 1.1, 1.1], pike: [0.2 + 1.5 * k, -0.1, 1.3, 0.1] }[tr] || [0.2, -0.4, 1.4, 0.4];
    for (const i of [0, 1]) { const s = tr === 'star' ? (i ? -1 : 1) : 0; leg(i, P[0] + s * 0.5 * k, P[1], 0.8, 16); arm(i, tr === 'star' ? (i ? -1.9 : 1.9) * k + 0.2 : P[2], P[3], 0.5, 14); }
    drive(man.jWaist, tr === 'tuck' || tr === 'pike' ? -0.5 * k : 0, 0.5);
    return true;
  }

  /* ---------- drifting under balloons ---------- */
  function drift(dt) {
    if (!B.bal.length || B.limpT > 0 || B.koT > 0 || B.held) return false;
    const n = B.bal.length, T = sim.time, g = groundAt(pos(man.pelvis).x, pos(man.pelvis).y, 9), high = B.com.y - (g ? g.y : 0); B.trip = false; if (n > 2) B.restT = -0.2;
    if (n > 2) { B.noStand = 0.2; B.floatT = (B.floatT || 0) + dt; } else B.floatT = 0;
    S.high = B.com.y > WORLD.h - 2.4;
    if (high > 2.4) { scare(0.75); B.look = { x: B.com.x + man.f * 0.4, y: 0 }; if (n > 2 && !(B.chatT > T)) { B.chatT = T + 4; say('floatHigh', 2, 1.8); } } else { B.joy = Math.max(B.joy, 0.4); B.look = { x: B.com.x + man.f, y: B.com.y + 0.8 }; }
    upright(man.chest, 0.06 * Math.sin(T * 1.7), 160, 20, 90); upright(man.pelvis, 0.1 * Math.sin(T * 1.7 + 0.5), 120, 16, 70);
    const s = shoulderPos(); armTo(0, s.x + man.f * 0.34, s.y + 0.4, 0.8, 60); arm(1, high > 2.4 ? 1.2 + 0.4 * Math.sin(T * 7) : 0.5 + 0.2 * Math.sin(T * 2), 0.5, 0.3);
    const w = high > 2.4 ? 7 : 3; for (const i of [0, 1]) leg(i, 0.3 + 0.35 * Math.sin(T * w + i * Math.PI), -0.5 + 0.3 * Math.cos(T * w + i * Math.PI), 0.3);
    drive(man.jWaist, 0, 0.4); drive(man.jNeck, 0.05, 0.5);
    if (n > 2 && (B.floatT > 7 || (B.com.y > WORLD.h - 1.6 && B.floatT > 4))) { say('letGo', 3, 1.4); dropBalloons(1); B.floatT = 0; }       // come down by letting them go one by one
    return true;
  }

  /* ---------- crates raise the floor ----------
     He only cares how far it is to whatever he'd land on. 2.4 m to the floor is a no;
     1.7 m to the top of a crate is fine. Same going up: from a crate, high ledges are in reach. */
  const DROP_OK = ego.drop, REACH_UP = [1.7, 2.75];
  /* how long he's been more or less on this spot */
  const stuckFor = () => sim.time - (B.spot ? B.spot.t : sim.time);
  /* back to the middle of whatever he's standing on */
  function findFeet() { const g = [B.com.x, B.plant[0].x, B.plant[1].x].map(x => groundAt(x, B.refY + 0.2, 0.4)).find(g => g && g.body.getUserData().crate); B.sure = 1.6; B.teeter = B.stagger = 0; setAct('walk', 1.6, { x: g ? g.body.getPosition().x : pos(man.pelvis).x - (Math.sign(B.com.x - (B.plant[0].x + B.plant[1].x) / 2) || 1) * 0.35, v: 0.7, steady: true }); }
  const fits = (x, y) => { const l = rayHit(x, y + 0.35, x - 0.8, y + 0.35), q = rayHit(x, y + 0.35, x + 0.8, y + 0.35); return (l ? x - l.x : 0.8) + (q ? q.x - x : 0.8) > (stuckFor() > 7 ? 0.48 : 0.58); };      // room for a person between whatever's either side
  /* standing on crates, a crack he can simply step across */
  const bridged = (x, d) => B.refY > 0.3 && [0.1, 0.2, 0.3].some(k => { const g = groundAt(x + d * k, B.refY + 0.3, 0.6); return g && g.body.getUserData().crate && Math.abs(g.y - B.refY) < 0.1 && roomAbove(x + d * k, g.y) > TALL; });
  function dropAhead(d, from = pos(man.pelvis).x, far = 0) {
    let best = null, pit = false;
    for (const k of [0.45, 0.6, 0.75, 0.9, 1.05]) {
      const x = from + d * k, g = groundAt(x, B.refY + 0.3, 4); if (rayHit(from, B.refY + 0.9, x + d * 0.12, B.refY + 0.9)) break;
      if (!g) continue; const h = B.refY - g.y; if (h < 0.3) { if (!best && pit && Math.abs(h) < 0.1 && roomAbove(x + d * 0.16, g.y) > TALL) { const c = g.body.getUserData().crate, cx = g.body.getPosition().x; return { x: c ? cx : x + d * 0.16, y: g.y, h: 0, crate: c ? g.body : null }; } if (!best && k < 0.6) return null; continue; } pit = true;
      if (h > 0.3 && B.refY > 0.3 && !fits(x, g.y)) continue;                                                         // a crack between crates is not a landing spot
      const c = g.body.getUserData().crate, v = g.body.getLinearVelocity(); if (c && (hyp(v.x, v.y) > 0.3 || Math.abs(wrap(g.body.getAngle() * 4)) / 4 > 0.15)) continue;
      const o = { x: c ? clamp(x, g.body.getPosition().x - 0.12, g.body.getPosition().x + 0.12) : x + d * 0.1, y: g.y, h, crate: c ? g.body : null };
      if (h <= Math.max(DROP_OK, far) && (!best || (o.crate && !best.crate))) best = o;
    }
    return best;
  }
  /* too far to jump, so hang from the edge by the fingers first and drop from there */
  function lowerAct(A, dt) {
    const L = A.L, p = pos(man.pelvis); B.look = { x: L.x + L.out, y: L.y - 1 }; if (A.t > A.dur || ladderAt(L)) { setAct('idle', 0.6); return; }
    if (goTo(A, L.x - L.out * 0.2, 0.8) && B.act === A) { setFacing(L.out); B.crouch = lerp(B.crouch, 0.3, dt * 6); B.lean = lerp(B.lean, 0.3, dt * 6); if ((A.set = (A.set || 0) + dt) > 0.7) { say('lower', 2, 1.4); B.letDown = sim.time + 4; knock(); B.slipOff = 0.75; B.slipDir = L.out; B.ledgeCd = 0; } }
  }
  function hopDown(o, d, then) { setAct('hopDown', 4, { o, d, then }); if (o.crate && o.h > 1) say('crateStep', 2, 1.5); else if (o.h > 1.2 || Math.random() < 0.4) say('dropOk', 1, 1.2); }
  function hopAct(A, dt) {
    const o = A.o, p = pos(man.pelvis); setFacing(A.d); B.look = { x: o.x, y: o.y };
    B.lean = lerp(B.lean, 0.22, dt * 8); B.crouch = lerp(B.crouch, 0.3, dt * 12);
    if (o.crate && (!alive(o.crate) || Math.abs(o.crate.getPosition().x - o.x) > 0.3)) { setAct('idle', 0.6); return; }
    if (!A.set) {                                              // shuffle up to the brink first
      const g = groundAt(p.x + A.d * 0.17, B.refY + 0.3, 0.6); if (g && A.t < 1.3) { B.walkV = A.d * 0.42; B.crouch = lerp(B.crouch, 0, dt * 14); return; } A.set = A.t;
    }
    if (A.t > A.set + 0.36) leap(o, A.d, A.then);
  }
  function leap(o, d, then) {
    const vy = o.h < 1 ? 1.7 : 2.1, t = (vy + Math.sqrt(vy * vy + 2 * GRAV * Math.max(0.1, o.h))) / GRAV; if (!o.crate) { const g = groundAt(B.com.x + d * 1.15, o.y + 0.3, 0.6); o.x = Math.max(o.x * d, (B.com.x + d * (g || o.h > 0.9 ? 0.72 : 0.5)) * d) * d; if (!g && o.h < 0.9) o.x = B.com.x + d * 0.5; }      // clear the corner, but not so far that he goes over the next edge
    for (const m of man.parts) m.b.setLinearVelocity(V(clamp((o.x - B.com.x) / t, -2.2, 2.2), vy));
    if (o.h > 1.2) B.stunt = { t: sim.time, kind: 'leap' };
    if (onCrate()) B.noRim = o.h < 0.2 ? 0.18 : 0.32;      // don't catch a heel on the crate he's leaving
    B.crouch = 0; B.dropping = { o, then, t: 1.6 }; B.ledgeCd = 1.4; B.hop = 0; B.noStand = 0.25; B.stagger = 0; go('fall');
  }
  /* ledges he could only reach by standing on this crate */
  function perchFor(c) {
    const q = c.getPosition(), top = q.y + c.getUserData().s / 2, v = c.getLinearVelocity();
    if (Math.abs(wrap(c.getAngle() * 4)) / 4 > 0.12 || hyp(v.x, v.y) > 0.3 || top > CLIMB || crown(c) !== c) return null;
    return LEDGES.find(L => Math.abs(q.x - (L.x + L.out * 0.3)) < 0.5 && (q.x - L.x) * L.out > 0.1 && L.y - top > REACH_UP[0] && L.y - top < REACH_UP[1] && !ladderAt(L) && !rayHit(q.x, top + 0.05, q.x, top + 2.1)) || null;
  }

  /* ---------- deciding to use them ---------- */
  function goTo(A, x, v = 1.1) {
    const p = pos(man.pelvis), far = Math.abs(x - p.x), d = Math.sign(x - p.x) || man.f; if (far < 0.06) return true;
    const rush = A.mode === 'flee' || A.mode === 'chase'; if (far > 0.15) setFacing(d); if (!canStep(d, rush ? 0.55 : 0.4) && far > 0.3) { const o = dropAhead(d); if (o) { hopDown(o, d, A); return false; } A.jam = (A.jam || 0) + 1 / 240; if (A.jam > (rush ? 0.06 : 0.5)) { if (rush) { A.vaulted = 0; A.jam = 0; } const w = rayHit(p.x, B.refY + 0.3, p.x + d * 0.55, B.refY + 0.3); if (w && w.body.getUserData().crate && !A.vaulted) { A.vaulted = 1; setAct('ponder', rush ? 0.12 : 0.5, { crate: w.body, dir: d, then: Object.assign(A, { x }) }); } else if (!rush) setAct('idle', 0.7); } return false; }
    B.walkV = d * Math.min(v, far * 3 + 0.12); return false;
  }
  const sameLevel = (x, y) => zone(x, y) === zone(pos(man.pelvis).x, pos(man.pelvis).y);
  const openLedges = () => LEDGES.filter(L => L.ladder && !ladderAt(L));
  function toyAct(A, dt) {
    const p = pos(man.pelvis), s = shoulderPos(), b = A.b; A.arms = null; let lean = 0, crouch = 0;
    if (A.name === 'toSeat' && A.seat.kind === 'edge') {
      const L = A.seat.L; if (A.t > A.dur) { setAct('idle', 0.6); return; } B.look = { x: L.x + L.out, y: L.y };
      if (goTo(A, L.x - L.out * 0.26, 0.9) && B.act === A) { setFacing(L.out); if ((A.set = (A.set || 0) + dt) > 0.35 && Math.abs(B.v.x) < 0.2) { startSit(A.seat); return; } } B.lean = lerp(B.lean, 0, dt * 6); B.crouch = lerp(B.crouch, 0, dt * 6); return;
    }
    if (!alive(b) || grabbed(b) || A.t > A.dur) { setAct('idle', 0.6); return; }
    const q = b.getPosition(), u = b.getUserData();
    if (A.name === 'toBalloon') {
      const e = stringEnd(b); B.look = { x: q.x, y: q.y }; A.q = e;
      if (Math.abs(e.x - p.x) < 0.5) {
        A.arms = 'up'; if (Math.abs(e.x - p.x) > 0.12) B.walkV = Math.sign(e.x - p.x) * 0.35;
        const h = handPos(0); if (hyp(h.x - e.x, h.y - e.y) < 0.24 || (Math.abs(h.x - e.x) < 0.2 && h.y > e.y)) { holdBalloon(b); setAct('idle', rand(0.8, 1.6)); return; }
        if (e.y > s.y + ARM * 0.9 && A.t > 1.2) { crouch = 0.2; A.load = (A.load || 0) + dt; if (A.load > 0.24) { A.load = -1; for (const m of man.parts) m.b.setLinearVelocity(V(clamp(e.x - p.x, -0.5, 0.5), 2.6)); B.hop = 0.7; B.hopBall = b; B.crouch = 0; go('fall'); return; } }
      } else goTo(A, e.x);
    } else if (A.name === 'toLadder') {
      const L = u.hook; if (!L) { setAct('idle', 0.6); return; } B.look = { x: hookX(L), y: A.up ? L.y : 0 };
      if (goTo(A, A.up ? hookX(L) : L.x - L.out * 0.3) && Math.abs(B.v.x) < 0.5) { startLadder(b, A.up); return; }
    } else if (A.name === 'toDrop') {
      const L = A.L; B.look = { x: L.x + L.out * 0.4, y: 0.7 };
      if (goTo(A, L.x - L.out * 0.28, 0.9) && Math.abs(B.v.x) < 0.4) { const o = dropAhead(L.out); if (o && o.crate) hopDown(o, L.out); else setAct('peek', 2.1); return; }
    } else if (A.name === 'toCrate') {
      const side = A.side = A.side || Math.sign(q.x - p.x) || 1; B.look = { x: q.x, y: q.y + 1 };
      if (goTo(A, q.x - side * 0.76) && Math.abs(B.v.x) < 0.4) { if (perchFor(b) === A.L) startVault(b, side, {}, A.L); else setAct('idle', 0.6); return; }
    } else if (A.name === 'toTramp') {
      const side = A.side = A.side || Math.sign(q.x - p.x) || 1; B.look = { x: q.x, y: q.y + 0.3 };
      const dx = Math.abs(q.x - p.x), cramped = A.cramped = A.cramped || (A.t > 1.2 && dx < BED_HW + 0.45 && Math.abs(B.v.x) < 0.1);      // squeezed in beside it: no run-up, just go
      if ((cramped || goTo(A, q.x - side * (BED_HW + 0.4))) && Math.abs(B.v.x) < 0.4) {
        setFacing(side); crouch = 0.28; A.load = (A.load || 0) + dt;
        if (A.load > 0.3) { for (const m of man.parts) m.b.setLinearVelocity(V(side * 2.05 * (cramped ? clamp(dx / 1.12, 0.5, 1) : 1), 3.7)); B.crouch = 0; B.noRim = 0.8; B.ledgeCd = 0.8; B.noStand = 0.4; B.hop = 0; go('fall'); say('tramp', 2, 1.1); return; }
      }
    } else if (A.name === 'haul') {
      A.pt = (A.pt || 0) + dt; const f = man.f;
      if (A.ph === 'go') { B.look = { x: q.x, y: q.y }; if (goTo(A, clamp(q.x - (Math.sign(q.x - p.x) || 1) * 0.3, ARENA.open[0] + 0.3, ARENA.open[1] - 0.5))) { A.ph = 'lift'; A.pt = 0; A.from = { x: q.x, y: q.y, a: b.getAngle() }; setFacing(Math.sign(q.x - p.x) || f); u.hauled = true; b.setStatic(); say('haul', 1, 1.5); } }
      else {
        const hold = { x: p.x + f * 0.3, y: B.refY + LAD_HH + 0.1 };
        if (A.ph === 'lift') {
          const k = ease((A.pt - 0.25) / 0.9), up = Math.round(A.from.a / Math.PI) * Math.PI; crouch = 0.34 * (1 - k); lean = 0.5 * (1 - k); B.effort = 0.1;
          b.setTransform(V(lerp(A.from.x, hold.x, k), lerp(A.from.y, hold.y, k)), lerp(A.from.a, up, k)); if (A.pt > 1.3) { A.ph = 'carry'; A.pt = 0; A.L = openLedges().sort((a, c) => Math.abs(hookX(a) - p.x) - Math.abs(hookX(c) - p.x))[0]; }
        } else if (A.ph === 'carry') {
          const L = A.L; if (!L || ladderAt(L)) { setAct('idle', 0.5); return; } lean = -0.06; B.look = { x: hookX(L), y: L.y };
          A.off = lerp(A.off === undefined ? f * 0.3 : A.off, f * 0.3, dt * 6); b.setTransform(V(p.x + A.off, hold.y + 0.015 * Math.sin(sim.time * 7)), lerp(b.getAngle(), Math.round(b.getAngle() / Math.PI) * Math.PI + 0.03 * Math.sin(sim.time * 4), 0.2));
          if (goTo(A, hookX(L) - Math.sign(hookX(L) - p.x) * 0.0, 0.8) || Math.abs(q.x - hookX(L)) < 0.07) { hookLadder(b, L); say('placed', 2, 1.4); B.joy = 1.4; B.wantProp = b; setAct('hips', 1.1); return; }
        }
        A.arms = 'ladder'; A.q = { x: b.getPosition().x, y: 0 };
        if (A.ph === 'lift' && A.pt < 0.5) A.q.low = 1 - A.pt;
      }
    } else if (A.name === 'toTop') {
      if (goTo(A, q.x - A.side * (u.s / 2 + 0.36), 1) && B.act === A && Math.abs(B.v.x) < 0.4) { if (canMount(b, A.side)) climbOver(b, A.side, null, 'mount'); else setAct('idle', 0.6); return; }
    } else if (A.name === 'toSeat') {
      const d = A.seat.d, x = q.x + d * (u.s / 2 + 0.24); B.look = { x: q.x, y: q.y };
      if (goTo(A, x, 1) && B.act === A) { setFacing(d); if ((A.set = (A.set || 0) + dt) > 0.4 && Math.abs(B.v.x) < 0.25) { if (Math.abs(p.x - x) < 0.2) startSit(A.seat); else setAct('idle', 0.5); return; } }
    } else if (A.name === 'hide') {                            // if I can't see it, it can't see me
      const x = q.x + A.side * (u.s / 2 + 0.28);
      if (!A.on) { if (goTo(A, x, 1.35) && B.act === A) { A.on = A.t; say('hide', 2, 1.5); } }
      else { const up = (A.t - A.on) % 2.6 > 2; setFacing(-A.side); crouch = up ? 0.16 : 0.38; lean = up ? 0.25 : 0.5; B.look = { x: q.x - A.side * 3, y: q.y + 1 }; if (A.t - A.on > 3 && B.needs.calm < 0.3 || A.t - A.on > 9) { setAct('idle', 0.6); return; } }
    } else if (A.name === 'inspect') {                          // run a hand along it, tut, move on
      const q = A.b.getPosition(), h = A.b.getUserData().s / 2; if (A.side === undefined) A.side = Math.sign(p.x - q.x) || 1;
      if (!A.on) { if (goTo(A, q.x + A.side * (h + 0.34), 0.9) && B.act === A) { A.on = A.t; setFacing(-A.side); } }
      else { const u = A.t - A.on; setFacing(-A.side); B.look = { x: q.x, y: q.y + 0.1 }; lean = 0.5; crouch = 0.1; A.arms = 'pat'; A.q = { x: q.x + A.side * (h * 0.7 - 0.08 * Math.sin(u * 5)), y: q.y + h + 0.05 + 0.03 * Math.abs(Math.sin(u * 10)) }; if (u > 0.7 && !A.said) { A.said = 1; say(A.confide ? 'confide' : 'inspect', 1, A.confide ? 2.2 : 1.6); } if (u > (A.confide ? 4.2 : 2.4)) { B.relief = 0.8; setAct('idle', 0.8); return; } }
    } else if (A.name === 'moonhop') {
      crouch = 0.22; if (A.t > 0.28) { for (const m of man.parts) m.b.setLinearVelocity(V(man.f * 0.9, 3.4)); B.crouch = 0; go('fall'); if (Math.random() < 0.6) say('moon', 1, 1.5); return; }
    }
    B.lean = lerp(B.lean, lean, dt * 8); B.crouch = lerp(B.crouch, crouch, dt * 12);
  }
  man.showHim = b => { B.wantProp = b; B.wantUntil = sim.time + 15; };
  const TOYWORK = { toSeat: 1, hide: 1, inspect: 1, toTop: 1, toBalloon: 1, toLadder: 1, toTramp: 1, haul: 1, moonhop: 1, toDrop: 1, toCrate: 1 };

  /* ---------- playing with the ball ---------- */
  const BALLWORK = { food: 1, lower: 1, toRope: 1, kick: 1, throw: 1, toBall: 1, ponder: 1, push: 1, watch: 1, toSeat: 1, hide: 1, inspect: 1, toTop: 1, toBalloon: 1, toLadder: 1, toTramp: 1, haul: 1, toDrop: 1, toCrate: 1, hopDown: 1, jump: 1, catch: 1, ...Object.fromEntries([...SOCIAL].map(k => [k, 1])) };   // acts where he steps on purpose
  function playable(b) {
    if (!b || !sim.props.includes(b) || (sim.grab && sim.grab.body === b)) return false;
    if (B.lostBall && B.lostBall.b === b && sim.time - B.lostBall.t < 20 && Math.abs(b.getPosition().x - B.lostBall.x) < 0.4) return false;
    if (sim.men.some(m => m !== man && (m.B.carry === b || (m.B.kick && m.B.kick.ball === b)))) return false;      // the other one's got it
    const q = b.getPosition(), p = pos(man.pelvis), v = b.getLinearVelocity();
    if (zone(q.x, q.y) !== zone(p.x, p.y) || hyp(v.x, v.y) > 3) return false;
    if (onStairs(q.x, 0.15, -0.11)) return false;   // wedged on the stairs
    // boxed in behind a crate he can't get over?
    const side = Math.sign(p.x - q.x); if (crates().some(c => { const x = (c.getPosition().x - q.x) * side; return x > 0 && x < 0.95 && Math.abs(c.getPosition().y - q.y) < 0.6 && !canVault(c, -side) && !canScramble(c, -side) && !(canMount(c, -side) && !rayHit(q.x, q.y, q.x - side * 0.9, q.y, false) && !rayHit(q.x, q.y, q.x + side * 0.2, q.y, false)); })) return false;
    const g = groundAt(q.x, q.y, 1.2); return !!g && q.y - g.y < radius(b) + 0.35;
  }
  function findBall() {
    if (B.bal.length) return null;                     // hands full
    const p = pos(man.pelvis); let best = null, bd = 99;
    for (const b of sim.props) if (b.getUserData().ball && playable(b)) { const d = Math.abs(b.getPosition().x - p.x); if (d < bd) { bd = d; best = b; } }
    return best;
  }
  man.askToPlay = () => { B.wantBall = sim.time + 20; return !!findBall(); };
  /* Swing: wind up behind, sweep low through the ball, follow through. */
  function kickLeg(dt) {
    const K = B.kick, f = man.f, p = pos(man.pelvis), g = B.refY, L = man.legs[K.i]; K.t += dt;
    if (K.foe) {                                               // chamber the knee, snap it out, bring it home
      const { W, S, E, h } = K, H = K.H || 0, up = { x: p.x + f * (K.short ? -0.16 : h > 0.5 ? 0.14 : -0.2), y: g + (K.short ? 0.3 : h > 0.5 ? 0.46 : 0.16) }, out = { x: p.x + f * (K.short ? 0.2 : h > 0.5 ? 0.76 : 0.88), y: g + (K.short ? 0.56 : h) }; let x, y, fp = 0.2;
      if (K.t < W) { const u = ease(K.t / W); x = lerp(K.x, up.x, u); y = lerp(K.y, up.y, u); } else if (K.t < W + S) { const u = (K.t - W) / S; x = lerp(up.x, out.x, u); y = lerp(up.y, out.y, Math.min(1, u * 1.2)); } else { const u = ease((K.t - W - S - H) / E); x = lerp(out.x, p.x + f * 0.16, u); y = lerp(out.y, g + 0.16, u); }
      const vx = K.px === undefined ? 0 : clamp((x - K.px) / dt, -9, 9), vy = K.px === undefined ? 0 : clamp((y - K.py) / dt, -9, 9); K.px = x; K.py = y; legTo(K.i, x, y, 1, fp, vx, vy); pull(L.ft, 0, 0, x, y, 1500, 50, 330, man.pelvis, vx, vy);
      if (K.t > W + S + H + E) { B.kick = null; B.plant[K.i] = plantHere(K.i); startStep(K.i, p.x + f * 0.13, 0.2, 0.02); } return;
    }
    const W = 0.3, S = 0.13, E = 0.3, back = { x: p.x - f * 0.36, y: g + 0.4 }, thru = { x: p.x + f * 0.5, y: g + 0.32 };
    let x, y, fp;
    if (K.t < W) { const u = ease(K.t / W); x = lerp(K.x, back.x, u); y = lerp(K.y, back.y, u); fp = -0.6 * u; }
    else if (K.t < W + S) { const u = (K.t - W) / S, a = 1 - u; x = a * a * back.x + 2 * a * u * (p.x + f * 0.06) + u * u * thru.x; y = Math.max(g + 0.11, a * a * back.y + 2 * a * u * (g - 0.06) + u * u * thru.y); fp = -0.15; }
    else { const u = ease((K.t - W - S) / E); x = thru.x - f * 0.08 * u; y = thru.y + 0.16 * Math.sin(Math.PI * Math.min(1, u * 1.3)) - 0.12 * u; fp = 0.1; }
    const vx = K.px === undefined ? 0 : clamp((x - K.px) / dt, -9, 9), vy = K.px === undefined ? 0 : clamp((y - K.py) / dt, -9, 9); K.px = x; K.py = y;
    legTo(K.i, x, y, 1, fp, vx, vy); pull(L.ft, 0, 0, x, y, 1500, 50, 320, man.pelvis, vx, vy);
    const b = K.ball;
    if (!K.hit && K.t > W && K.t < W + S + 0.08 && sim.props.includes(b)) {
      const q = b.getPosition(), toe = at(L.ft, 0.14 * f, -0.02);
      if (hyp(q.x - toe.x, q.y - toe.y) < radius(b) + 0.1) {
        K.hit = true; S.kicks++; b.setLinearVelocity(V(K.vx, K.vy)); b.setAngularVelocity(-f * 9); passThrough(b, 0.3);
        sim.events.push({ type: 'kick', x: toe.x, y: toe.y, f, v: hyp(K.vx, K.vy) });
      }
    }
    if (K.t > W + S + E) { B.kick = null; const i = K.i; B.plant[i] = plantHere(i); startStep(i, p.x + f * 0.13, 0.24, 0.02); }
  }
  function ballPhysics(dt) {
    const b = B.carry;
    if (b && (B.st !== 'stand' || B.held || (B.act.name !== 'throw' && !(B.act.name === 'fight' && B.act.mode === 'armed')) || !sim.props.includes(b) || (sim.grab && sim.grab.body === b))) { B.carry = null; if (sim.props.includes(b)) passThrough(b, 0.25); }
    if (B.carry) {
      const q = b.getPosition(), v = b.getLinearVelocity(), c = man.chest.b.getLinearVelocity(), T = B.carryT, m = b.getMass();
      const hard = B.act.ph === 'fling' || B.act.wpn && B.act.wpn.ph === 'fling', k = hard ? 3000 : 420, d = hard ? 80 : 34, cap = hard ? 900 : 130;
      let ax = k * (T.x - q.x) - d * (v.x - c.x), ay = k * (T.y - q.y) - d * (v.y - c.y) + GRAV; const a = hyp(ax, ay); if (a > cap) { ax *= cap / a; ay *= cap / a; }
      b.applyForce(V(ax * m, ay * m), b.getWorldCenter(), true); const back = hard ? 0.12 : 0.6; man.chest.b.applyForce(V(-ax * m * back, -ay * m * back), man.chest.b.getWorldCenter(), true);
      b.setAngularVelocity(b.getUserData().crate ? -wrap(b.getAngle() * 4) / 4 * 8 : b.getAngularVelocity() * 0.97);
    }
  }
  /* Try every arc from a flat fastball to a rainbow; keep the quickest one that gets there.
     If nothing does, return whatever comes closest. */
  function aimShot(x, y, tx, ty, vmax, r, side = 0, low = -40, style = '') {
    const dx = Math.abs(tx - x), dy = ty - y, d = side || Math.sign(tx - x) || man.f; let best = null, near = null;
    for (let a = low; a <= 87; a += 3) {
      const th = a * Math.PI / 180, den = 2 * Math.cos(th) ** 2 * (Math.max(dx, 0.05) * Math.tan(th) - dy);
      const v = den > 0 ? Math.sqrt(GRAV * Math.max(dx, 0.05) ** 2 / den) : Infinity;
      for (const sp of v <= vmax && v > 2 ? [v, v * 1.02] : [vmax]) {
        const vx = d * Math.cos(th) * sp, vy = Math.sin(th) * sp, f = flight(x, y, vx, vy, tx, ty, r), o = { x: vx, y: vy, miss: f.miss };
        if (f.miss < 0.2) { o.cost = style === 'gentle' ? Math.sqrt(Math.max(0, sp * sp - 2 * GRAV * dy)) + f.at * 1.5 : f.at + sp * (style ? 0 : 0.04) + f.miss; if (!best || o.cost < best.cost) best = o; } else if (!near || f.miss < near.miss) near = o;
      }
    }
    return best || near;
  }
  const THROW_V = 12;
  /* His throw leaves 0.3 m in front of the hips at 1.73 m. A spot only counts if the shot
     still works from a hand's width either side, because he never stops exactly on the mark. */
  const shotFrom = (x, tx, ty, b, slack = 0.1) => {
    const d = Math.abs(tx - x) < 0.3 ? man.f : Math.sign(tx - x); let worst = null;
    for (const o of slack ? [0, -slack, slack] : [0]) { const v = aimShot(x + o + d * 0.3, B.refY + 1.73, tx, ty, THROW_V, radius(b)); if (!worst || v.miss > worst.miss) worst = v; if (worst.miss > 0.2 && slack) break; }
    return worst;
  };
  /* Is there open, level floor one step that way? */
  /* up on a crate, his head can meet things it never would from the floor */
  const lowAhead = (x, d) => B.refY > 0.3 && B.refY < 2.3 && !!rayHit(x + d * 0.36, B.refY + 1.0, x + d * 0.36, B.refY + 1.84, false);
  function canStep(d, dist = 0.42) {
    const x = pos(man.pelvis).x, g = groundAt(x + d * dist, B.refY + 0.5, 1.0);
    return ((!!g && Math.abs(g.y - B.refY) < 0.3) || bridged(x + d * dist, d)) && !lowAhead(x, d) && !rayHit(x, B.refY + 0.3, x + d * dist, B.refY + 0.3) && !rayHit(x, B.refY + 0.95, x + d * dist, B.refY + 0.95);
  }
  /* Nearest place on this floor with a clean line to the target. */
  function findSpot(tx, ty, b) {
    const x0 = pos(man.pelvis).x, spots = [];
    for (const d of [-1, 1]) for (let k = 1; k < 40; k++) {
      const x = x0 + d * k * 0.2, g = groundAt(x + d * 0.3, B.refY + 0.4, 0.8);
      if (!g || Math.abs(g.y - B.refY) > 0.05 || rayHit(x - d * 0.2, B.refY + 0.3, x + d * 0.3, B.refY + 0.3) || rayHit(x - d * 0.2, B.refY + 0.95, x + d * 0.3, B.refY + 0.95)) break;
      if (Math.abs(tx - x) > 0.45) spots.push({ x, k });
    }
    spots.sort((a, b) => a.k - b.k);
    let near = null;
    for (const o of spots.slice(0, 26)) { const v = shotFrom(o.x, tx, ty, b); if (v.miss < 0.2) return { x: o.x, miss: v.miss }; if (!near || v.miss < near.miss) near = { x: o.x, miss: v.miss }; }
    return near;
  }
  function takeBall(b) {
    const q = b.getPosition(), s = shoulderPos(); setAct('throw', 9, { ball: b, ph: 'lift', pt: 0, from: { x: q.x - s.x, y: q.y - s.y }, up: B.crouch });
    social.caught(b); S.catches++; B.carry = b; passThrough(b, 9); B.carryT = { x: q.x, y: q.y };
  }
  function throwAct(A, dt) {
    const b = A.ball, p = pos(man.pelvis), s = shoulderPos(), q = sim.props.includes(b) && b.getPosition(), ptr = sim.pointer;
    let lean = 0, crouch = 0, quick = 7; A.pt += dt;
    const next = ph => { A.ph = ph; A.pt = 0; };
    const swing = (a, R) => ({ x: s.x + man.f * Math.sin(a) * R, y: s.y + Math.cos(a) * R });
    if (!q || (A.ph !== 'reach' && A.ph !== 'done' && !B.carry)) { setAct('idle', 0.8); return; }
    if (A.ph !== 'done') B.look = { x: q.x, y: q.y };
    if (A.ph === 'reach') passThrough(b, 0.25);
    if (A.ph === 'reach') {                                    // squat and get both hands on it
      crouch = 0.4; lean = 0.62; B.effort = 0.15;
      if (Math.abs(q.x - p.x) > 0.95) { setAct('idle', 0.4); return; }
      const near = [0, 1].every(i => { const h = handPos(i); return hyp(h.x - q.x, h.y - q.y) < radius(b) + 0.07; });
      if (near && A.pt > 0.3) { B.carry = b; passThrough(b, 9); A.from = { x: q.x - s.x, y: q.y - s.y }; B.carryT = { x: q.x, y: q.y }; next('lift'); }
      else if (A.pt > 1.7) { setAct('idle', 0.8); return; }
    } else if (A.ph === 'lift') {
      const u = ease(A.pt / 0.55), T = swing(2.15, 0.42); crouch = (A.up === undefined ? 0.4 : A.up) * (1 - u); lean = (A.up === undefined ? 0.62 : 0.1) * (1 - u) - 0.05;
      B.carryT = { x: lerp(s.x + A.from.x, T.x, u), y: lerp(s.y + A.from.y, T.y, u) };
      if (A.pt > 0.75) {
        const pal = social.target(A); A.aimed = !!pal || (ptr.active && !sim.grab);
        if (A.aimed) {
          A.tx = pal ? pal.x : ptr.x; A.ty = pal ? pal.y : ptr.y;
          if (shotFrom(p.x, A.tx, A.ty, b).miss > 0.2) {           // something's in the way: find a better spot
            const o = findSpot(A.tx, A.ty, b); if (o && o.miss < shotFrom(p.x, A.tx, A.ty, b).miss - 0.3) { A.spot = o.x; A.re = 0.5; next('move'); return; }
          }
        } else {
          const open = p.x > WORLD.w / 2 ? -1 : 1;
          for (let n = 0; n < 10; n++) { const d = A.blocked ? -man.f : Math.random() < 0.7 ? open : -open; A.tx = clamp(p.x + d * rand(2, 6.5), 0.4, WORLD.w - 0.4); A.ty = B.refY + rand(0.5, 4); if (shotFrom(p.x, A.tx, A.ty, b).miss < 0.2) break; }
        }
        const d = Math.sign(A.tx - p.x) || man.f; A.turned = d !== man.f; setFacing(d); next('aim');
      }
    } else if (A.ph === 'move') {                              // carry it to where the shot is on
      const d = Math.sign(A.spot - p.x), far = Math.abs(A.spot - p.x), T = swing(2.15, 0.42); setFacing(d || man.f); B.carryT = T; B.look = { x: A.tx, y: A.ty };
      const to = A.pal ? social.target(A) : ptr.active && ptr;
      if (to && (A.re -= dt) < 0 && hyp(to.x - A.tx, to.y - A.ty) > 0.4) {
        A.re = 0.4; A.tx = to.x; A.ty = to.y; if (shotFrom(p.x, A.tx, A.ty, b).miss < 0.2) A.spot = p.x; else { const o = findSpot(A.tx, A.ty, b); if (o) A.spot = o.x; }
      }
      if (far < 0.08 || A.pt > 7 || !canStep(d, 0.34)) { const e = Math.sign(A.tx - p.x) || man.f; A.turned = e !== man.f; setFacing(e); next('aim'); }
      else B.walkV = d * Math.min(1.05, far * 3 + 0.15);
    } else if (A.ph === 'aim') {
      const u = A.turned ? ease(A.pt / 0.35) : 1, T = swing(2.15, 0.42); B.carryT = { x: lerp(s.x - (T.x - s.x), T.x, u), y: T.y };
      const to = A.pal ? social.target(A) : A.aimed && ptr.active && ptr; if (to) { A.tx = to.x; A.ty = to.y; } B.look = { x: A.tx, y: A.ty };
      if (A.pt > (A.turned ? 0.6 : 0.3)) next('wind');
    } else if (A.ph === 'wind') {                              // up and over, behind the head
      const u = ease(A.pt / 0.42); B.carryT = swing(lerp(2.15, -0.7, u), lerp(0.42, 0.56, u)); lean = -0.24 * u; crouch = 0.1 * u; B.look = { x: A.tx, y: A.ty };
      if (A.pt > 0.5) { next('fling'); if (A.pal) { const to = social.target(A); if (to) { A.tx = to.x; A.ty = to.y; } } say(A.mad || (A.pal && A.pal.hard) ? 'tossMad' : 'toss', 3, 1); }
    } else if (A.ph === 'fling') {
      const u = A.pt / 0.13; B.carryT = swing(lerp(-0.7, 0.75, Math.min(1, u)), 0.6); lean = 0.45; quick = 18; B.look = { x: A.tx, y: A.ty };
      if (u >= 1.1) {
        const P = A.pal, v = aimShot(q.x, q.y, A.tx, A.ty, P ? (P.hard ? 14 : 10.5) : THROW_V + 0.5, radius(b), 0, -40, P ? (P.hard ? 'fast' : 'gentle') : ''); b.getUserData().by = P ? man : null; b.getUserData().at = sim.time; B.carry = null; passThrough(b, 0.3); b.setLinearVelocity(V(v.x, v.y)); b.setAngularVelocity(-man.f * 7);
        S.tosses++; sim.events.push({ type: 'throw', x: q.x, y: q.y }); B.wantBall = 0; next('done');
      }
    } else {
      lean = A.pt < 0.25 ? 0.4 : 0; B.look = { x: q.x, y: q.y };
      if (A.pt > 0.9) { B.anger *= 0.4; B.joy = 1.6; if (Math.random() < 0.6) say('proud', 1, 1.6); setAct('idle', rand(0.8, 1.6)); }
    }
    B.lean = lerp(B.lean, lean, dt * quick); B.crouch = lerp(B.crouch, crouch, dt * 8);
  }
  /* Something is in the big hand. A ball he wants; a crate he does not. */
  function watchAct(A, dt) {
    const G = sim.grab, b = G && !G.part ? G.body : null, p = pos(man.pelvis), s = shoulderPos(), f = man.f;
    if (!b) { letGo(A); return; }
    const u = b.getUserData(), q = b.getPosition(), v = b.getLinearVelocity(), dx = q.x - p.x, ad = Math.abs(dx), side = Math.sign(dx) || f, hgt = q.y - B.refY, sp = hyp(v.x, v.y);
    let lean = 0, crouch = 0; A.b = b; A.arms = null; A.q = { x: q.x, y: q.y }; A.turnCd = (A.turnCd || 0) - dt; A.sayT = (A.sayT === undefined ? 0.25 : A.sayT) - dt; B.hopCd = Math.max(0, (B.hopCd || 0) - dt);
    const chat = (key, prio, gap) => { if (A.sayT <= 0) { say(key, prio, 1.4); A.sayT = gap + rand(0, 1.5); } };
    if (side !== f && ad > 0.2 && A.turnCd <= 0) { setFacing(side); A.turnCd = 0.4; }
    B.look = { x: q.x, y: q.y };

    if (u.food) {                                                 // mouth open, and if you bring it close enough he'll take a bite
      const h = headPos(), dh = hyp(q.x - h.x, q.y - h.y); B.joy = Math.max(B.joy, 0.4); eater.known.add(b); if (dh < 0.5) { A.arms = null; lean = 0.12; if ((A.chomp = (A.chomp || 0) + dt) > 0.45) { A.chomp = 0; const f = u.food; u.left--; eater.feed(man, FOODS[f]); sim.events.push({ type: 'bite', x: q.x, y: q.y, food: f, last: u.left <= 0 }); say(u.left <= 0 ? 'yum' : 'handFed', 2, 1.4); if (u.left <= 0) { sim.remove(b, true); setAct('idle', 0.6); return; } } }
      else if (ad < 4.5) { if (ad > 0.45 && canStep(side)) B.walkV = side * clamp((ad - 0.3) * 1.6, 0.2, 1.25); A.arms = ad < 2 ? (hgt > 1.75 ? 'up' : 'out') : null; chat('wantFood', 1, 3); }
    } else if (u.balloon) {                                              // reach for the string; if he gets it, he's coming with you
      const e = stringEnd(b); B.joy = Math.max(B.joy, 0.4); A.q = e; if (B.bal.includes(b)) return;
      if (Math.abs(e.x - p.x) < 0.9 && e.y - B.refY < 2.15) { A.arms = 'up'; if (Math.abs(e.x - p.x) > 0.15 && canStep(Math.sign(e.x - p.x))) B.walkV = Math.sign(e.x - p.x) * 0.6; const h = handPos(0); if (hyp(h.x - e.x, h.y - e.y) < 0.24 || (hyp(h.x - e.x) < 0.2 && h.y > e.y && h.y < q.y)) holdBalloon(b); }
      else if (ad < 4.5) { if (ad > 0.3 && canStep(side)) B.walkV = side * clamp(ad * 1.4, 0.2, 1.2); A.arms = ad < 1.6 ? 'out' : null; }
      chat('wantBalloon', 1, 3.4);
    } else if (u.ladder || (u.tramp && hgt < 1.5 && ad > 1.3)) { if (ad < 6) chat(u.ladder ? 'ladderFar' : 'trampFar', 1, 4.5); }
    else if (u.ball) {
      const ds = hyp(q.x - s.x, q.y - s.y); B.joy = Math.max(B.joy, 0.3);
      if (ds < 1.3 && sp < 9) passThrough(b, 0.15);               // offered, not thrown: he takes it on the hands, not the nose
      if (ds < 0.9 && sp < 9) {                                   // in reach: hands on it, and pull
        A.arms = 'grab'; lean = hgt < 0.9 ? 0.45 : 0.1; crouch = hgt < 0.8 ? 0.28 : 0.05;
        const on = [0, 1].filter(i => { const h = handPos(i); return hyp(h.x - q.x, h.y - q.y) < u.r + 0.1; }).length;
        if (on) { const T = { x: s.x + f * 0.36, y: s.y - 0.22 }, n = hyp(T.x - q.x, T.y - q.y) || 1, F = 75 * on * Math.min(1, n * 4); b.applyForce(V((T.x - q.x) / n * F, (T.y - q.y) / n * F), q, true); man.chest.b.applyForce(V(-(T.x - q.x) / n * F * 0.8, -(T.y - q.y) / n * F * 0.5), s, true); if (n > 0.25) B.effort = 0.12; lean -= 0.2; A.sayT -= dt; chat('tug', 2, 2.5); passThrough(b, 0.2); }
        else chat('want', 1, 3);
      } else if (hgt > 1.75 && ad < 0.75) {                       // dangled overhead: jump for it
        A.arms = 'up'; const need = q.y - u.r - (s.y + ARM * 0.95);
        if (B.hopCd <= 0.3 && need < 1.1 && sp < 4 && !rayHit(p.x, s.y + 0.3, p.x, s.y + 0.6 + clamp(need, 0.1, 0.6) + 0.25)) {
          crouch = 0.26; A.load = (A.load || 0) + dt;
          if (A.load > 0.24 && (B.footDown[0] || B.footDown[1])) {
            const vy = Math.sqrt(2 * GRAV * clamp(need + 0.1, 0.12, 0.62)), vx = clamp(dx * 1.5, -0.7, 0.7);
            for (const m of man.parts) m.b.setLinearVelocity(V(vx, vy)); B.crouch = 0; B.hop = 0.9; B.hopBall = b; B.hopCd = rand(0.9, 1.8); if (Math.random() < 0.55) say('hop', 2, 1); go('fall'); return;
          }
        } else A.load = 0;
        chat('want', 1, 3);
      } else if (ad < 4.5) {                                      // trot after it like a puppy
        if (ad > 0.62 && canStep(side)) B.walkV = side * clamp((ad - 0.45) * 1.6, 0.2, 1.2);
        A.arms = ad < 2 ? 'out' : null; chat('want', 1, 3.2);
      }
    } else {
      const half = u.hw || u.s / 2, gap = ad - half, flee = -side;
      if (hgt > 1.5 && gap < 0.55) {                              // it's over my head
        A.arms = 'cover'; scare(0.85); A.dir = A.dir && canStep(A.dir) ? A.dir : canStep(flee) ? flee : canStep(side) ? side : 0;
        if (A.dir) B.walkV = A.dir * 1.2; else crouch = 0.34; lean = 0.2; chat('under', 2, 2.2);
      } else if (gap < 0.9 && hgt < 1.9) {                        // coming at me: back off, or get my hands up
        A.dir = 0; scare(0.6); lean = -0.12;
        if (gap < 0.42) { A.arms = 'brace'; A.face = q.x - side * half; lean = 0.22; } else A.arms = 'ward';
        if ((gap < 0.6 || -v.x * side > 0.4) && canStep(flee)) B.walkV = flee * clamp(0.6 - Math.min(0, v.x * side), 0.6, 1.2);
        chat('crateNear', 2, 2.6);
      } else { A.dir = 0; if (ad < 5) { scare(0.25); chat('crateFar', 1, 4.5); } }
    }
    B.lean = lerp(B.lean, lean, dt * 8); B.crouch = lerp(B.crouch, crouch, dt * 12);
  }
  /* The hand let go of it. */
  function letGo(A) {
    const b = A.b; if (!b || !sim.props.includes(b)) { setAct('idle', 0.6); return; }
    const u = b.getUserData(), q = b.getPosition(), v = b.getLinearVelocity(), s = shoulderPos(), p = pos(man.pelvis);
    if (u.ball) {
      if ([0, 1].some(i => { const h = handPos(i); return hyp(h.x - q.x, h.y - q.y) < u.r + 0.14; }) && hyp(v.x, v.y) < 6) { takeBall(b); say('snatch', 3, 1.1); return; }
      B.wantBall = sim.time + 7; setAct('idle', 0.6);             // fetch!
    } else if (u.balloon || u.ladder || u.tramp) { if (!B.bal.includes(b)) sim.showHim(b); setAct('idle', 0.6); }
    else {
      if (q.y > p.y + 0.5 && Math.abs(q.x - p.x) < u.s / 2 + 0.3) { B.duck = 0.6; scare(1); } else if (B.fear > 0.5 && Math.random() < 0.7) { say('phew', 1, 1.5); B.relief = 1; B.fear = 0.2; }
      setAct('idle', 0.9);
    }
  }
  /* A ball in the air is an invitation. He reads the arc, gets under it and takes it;
     only something properly flung makes him cover up. */
  const CATCH_V = ego.catchV;
  function planCatch(b) {
    const q = b.getPosition(), v = b.getLinearVelocity(), r = radius(b), px = pos(man.pelvis).x, sh = shoulderPos().y, h = 0.04; let x = q.x, y = q.y, vx = v.x, vy = v.y, hops = 0;
    if (Math.abs(x - px) > 6 || (hyp(vx, vy) < 0.8 && y < B.refY + 0.6)) return null;
    for (let t = 0; t < 1.7; t += h) {
      const sp = hyp(vx, vy);
      if (y > B.refY + (hops || vy < 0 ? 0.42 : 0.55) && y < sh + 0.62 && sp < CATCH_V && Math.abs(x - px) - 0.5 <= 1.2 * Math.max(0, t - 0.1)) return { x, y, t, sp };
      vy -= GRAV * h; x += vx * h; y += vy * h;
      const hit = SOLIDS.find(s => x > s.x0 - r * 0.9 && x < s.x1 + r * 0.9 && y > s.y0 - r * 0.9 && y < s.y1 + r * 0.95);
      if (hit) { if (hops++ || vy > 0 || y < hit.y1) return null; y = hit.y1 + r; vy *= -0.6; vx *= 0.85; if (vy < 1) return null; }      // play it off one bounce
    }
    return null;
  }
  function findCatch() {
    if (B.bal.length) return null; let best = null;
    for (const b of sim.props) if (b.getUserData().ball && !sim.men.some(m => m.B.carry === b) && !grabbed(b) && !soft.some(o => o.b === b)) { const p = planCatch(b); if (p && (!best || p.t < best.p.t)) best = { b, p }; }
    return best;
  }
  function catchAct(A, dt) {
    const b = A.b, p = pos(man.pelvis), s = shoulderPos(); A.arms = null;
    if (!alive(b) || grabbed(b)) { setAct('idle', 0.4); return; }
    const q = b.getPosition(), v = b.getLinearVelocity(), d = hyp(q.x - s.x, q.y - s.y), sp = hyp(v.x, v.y); B.look = { x: q.x, y: q.y }; A.q = { x: q.x, y: q.y }; A.near = Math.min(A.near === undefined ? 9 : A.near, d);
    const inHands = [0, 1].some(i => { const h = handPos(i); return hyp(h.x - q.x, h.y - q.y) < radius(b) + 0.06; });
    if (d < 1.15 && sp < CATCH_V + 1.5) passThrough(b, 0.12);                     // it lands in his hands, it doesn't bounce off them
    if ((d < 0.62 || (inHands && d < 0.85)) && sp < CATCH_V + 1.5) { const side = Math.sign(q.x - p.x); if (side && side !== man.f && Math.abs(q.x - p.x) > 0.12) setFacing(side); takeBall(b); say('snatch', 3, 1.1); B.joy = 1.5; B.fear = Math.min(B.fear, 0.2); return; }
    if ((A.re = (A.re || 0) - dt) < 0) { A.re = 0.05; A.p = planCatch(b); if (A.p) A.lost = 0; }
    if (!A.p) { A.lost = (A.lost || 0) + dt; if (A.lost > 0.3) { if (A.near < 1.3 && Math.random() < 0.7) say('missed', 2, 1.3); B.wantBall = sim.time + 6; setAct('idle', 0.5); return; } }
    else {
      const side = Math.sign(q.x - p.x) || man.f; if (side !== man.f && Math.abs(q.x - p.x) > 0.3 && man.flipT <= 0) setFacing(side);
      const goal = A.p.x - side * 0.26, far = Math.abs(goal - p.x), dir = Math.sign(goal - p.x); if (far > 0.08 && canStep(dir, 0.34)) B.walkV = dir * Math.min(1.35, far / Math.max(0.15, A.p.t) * 1.25);
      B.crouch = lerp(B.crouch, A.p.y < B.refY + 0.95 ? 0.28 : 0, dt * 12);
    }
    A.arms = d < 1.7 ? 'reach' : 'ready'; B.lean = lerp(B.lean, 0.05, dt * 8); B.joy = Math.max(B.joy, 0.2); B.fear = Math.max(0, B.fear - dt * 0.8);
  }
  function kickAct(A, dt) {
    const b = A.ball, f = man.f, p = pos(man.pelvis);
    if (!A.K || !A.K.hit) passThrough(b, 0.3);
    if (!A.begun) {
      A.begun = true; const i = B.plant[0].x * f < B.plant[1].x * f ? 0 : 1, a = anklePos(i), w = A.mad ? 1.15 : 1, ang = rand(0.3, 0.95), v = rand(6, 9) * w;
      B.kick = { i, ball: b, t: 0, x: a.x, y: a.y, vx: f * Math.cos(ang) * v, vy: Math.sin(ang) * v, hit: false }; A.K = B.kick;
      if (A.shot) { B.kick.vx = A.shot.x; B.kick.vy = A.shot.y; }
    }
    if (sim.props.includes(b)) { const q = b.getPosition(); B.look = { x: q.x, y: q.y }; }
    const lean = A.t < 0.3 ? 0.14 : A.t < 0.7 ? -0.22 : 0; B.lean = lerp(B.lean, lean, dt * 12); B.crouch = lerp(B.crouch, 0.04, dt * 8);
    if (A.K.hit && !A.said) { A.said = 1; say('boot', 3, 0.9); B.wantBall = 0; }
    if (A.t > 1.35) { if (A.K.hit) { B.joy = 1.6; if (Math.random() < 0.6) say('proud', 1, 1.6); } else say('whiff', 2, 1.7); setAct('idle', rand(0.8, 1.6)); }
  }
  function goForBall(b) {
    const mad = B.anger > 0.5 && B.throws > 1; B.playN = (B.playN || 0) + 1;
    setAct('toBall', 10, { ball: b, x: b.getPosition().x, v: 1.15, mad, how: (mad && sim.pointer.active) || (social.mate() && Math.random() < 0.88) ? 'throw' : B.playN % 2 ? 'kick' : 'throw' }); if (!mad) { say('play', 1, 1.4); B.joy = 1.2; }
  }

  /* However keen he is, he slows down for stairs and drops. */
  function mindTheStep() {
    const d = Math.sign(B.walkV), x = pos(man.pelvis).x; if (!d || B.st !== 'stand') return;
    if (Math.abs(B.walkV) > 0.7) B.walkV *= ['catch', 'help', 'grabLeg'].includes(B.act.name) ? Math.max(1, ego.pace) : ego.pace * (1 - 0.5 * Math.max(0, B.needs.rest - 0.6));      // some things he hurries for
    let top = 9; if (ahead0(x, d) || ahead0(x + d * 0.4, d)) top = 0.8; if (!groundAt(x + d * 0.85, B.refY + 1.3, 2.2)) top = Math.min(top, 0.55);
    B.walkV = d * Math.min(Math.abs(B.walkV), top);
  }
  function standArms(dt, walking, e, dirE) {
    const f = man.f, A = B.act, T = sim.time, sh = shoulderPos();
    for (const i of [0, 1]) {
      if (B.held && B.held.side === i && (B.held.kind === 'fa' || B.held.kind === 'ua')) { limp(man.arms[i].jS, 0.12); drive(man.arms[i].jE, 0.5, 0.35); continue; }
      const front = i === 0 ? 1 : -1;
      if (i === 0 && B.bal.length) { armTo(0, sh.x + f * 0.36, sh.y + 0.34 + 0.02 * Math.sin(T * 2), 0.6, 50); continue; }      // hanging on to the string
      if (B.teeter > 0.15) {  // windmill!
        spin(man.arms[i].jS, dirE * f * (11 + i * 1.5) , 0.55); drive(man.arms[i].jE, 0.25, 0.5); continue;
      }
      // reach for a wall or crate he's about to hit, or lean on one while groggy
      if (B.stagger > 0.25) {
        const dir = Math.sign(B.v.x) || 1, w = rayHit(sh.x, sh.y - 0.1, sh.x + dir * 0.75, sh.y - 0.1);
        if (w && Math.abs(B.v.x) > 0.3) { armTo(i, w.x - dir * 0.06, sh.y - 0.05 + i * 0.12, 0.7, 60); continue; }
        arm(i, front * 1.2 + Math.sin(T * 13 + i * 2) * 0.5, 0.35, 0.45, 14); continue;
      }
      if (B.rise < 0.95 && i === 1) { const h = social.hand(); if (h) { armTo(1, h.x, h.y, 0.9, 80); continue; } }      // somebody's pulling him up
      if (B.rise < 0.75 && B.handsOnKnee) {  // push off the thigh
        const k = kneePos(i), p = pos(man.pelvis); armTo(i, lerp(k.x, p.x, 0.15), lerp(k.y, p.y, 0.15) + 0.05, 0.7, 50); continue;
      }
      if (A.name === 'throw' && A.ball && A.ph !== 'done') { const q = A.ball.getPosition(); armTo(i, q.x + f * (i ? 0.07 : -0.07), q.y + (B.carry ? -0.05 : 0.04), 1, 120); continue; }
      if (A.name === 'watch' && A.arms && !(B.duck > 0)) {
        const hd = headPos(), q = A.q;
        if (A.arms === 'grab') armTo(i, q.x + f * (i ? 0.08 : -0.08), q.y - 0.04, 0.9, 80);
        else if (A.arms === 'up') armTo(i, q.x + (i ? 0.1 : -0.1), q.y, 0.7, 40);
        else if (A.arms === 'out') arm(i, 1.45 + 0.22 * Math.sin(T * 10 + i * 2.4), 0.35 + 0.25 * Math.sin(T * 10 + i * 2.4), 0.45, 14);
        else if (A.arms === 'cover') armTo(i, hd.x + (i ? 0.16 : -0.12), hd.y + 0.27, 0.8, 60);
        else if (A.arms === 'ward') arm(i, 1.5 + i * 0.15, 0.35, 0.55, 14);
        else armTo(i, A.face, clamp(q.y + (i ? -0.1 : 0.14), sh.y - 0.45, sh.y + 0.2), 0.95, 90);
        continue;
      }
      if (A.name === 'food' && A.arms && !(B.duck > 0) && eater.arms(i, A)) continue;
      if (SOCIAL.has(A.name) && A.arms && !(B.duck > 0) && social.arms(i, A)) continue;
      if (TOYWORK[A.name] && A.arms) {
        if (A.arms === 'pat') { if (i === 0) armTo(0, A.q.x, A.q.y, 0.8, 50); else { const p = pos(man.pelvis); armTo(1, p.x - f * 0.12, p.y + 0.12, 0.5, 30); } }
        else if (A.arms === 'up') { if (i === 0) armTo(0, A.q.x, A.q.y + 0.03, 0.8, 60); else arm(1, 0.5, 0.5, 0.3); }
        else armTo(i, A.q.x + (i ? 0.12 : -0.12), A.q.low ? lerp(sh.y, 0.25, A.q.low) : sh.y - 0.2 + i * 0.3, 0.8, 60);
        continue;
      }
      if (A.name === 'throw') { arm(i, A.pt < 0.3 ? 1.0 + i * 0.2 : 0.3, 0.3, 0.5, 14); continue; }
      if (A.name === 'kick') { const back = A.t < 0.3; arm(i, (i === (A.K ? A.K.i : 0)) === back ? -0.9 : 1.25, 0.45, 0.5, 14); continue; }
      if (A.name === 'catch' && A.arms && !(B.duck > 0)) { if (A.arms === 'reach') armTo(i, A.q.x + f * (i ? 0.08 : -0.08), A.q.y + (i ? 0.06 : -0.06), 0.9, 80); else arm(i, 1.5 + i * 0.2, 0.75, 0.5, 14); continue; }
      if (B.duck > 0) { const hd = headPos(); armTo(i, hd.x + f * 0.2, hd.y + (i ? -0.08 : 0.1), 0.9, 70); continue; }
      if (A.name === 'push' && B.pushX != null) { armTo(i, B.pushX, Math.min(sh.y - 0.15, B.pushY - i * 0.1), 0.9, 80); continue; }
      if (A.name === 'wave' && i === 0) { arm(0, 2.55 + 0.1 * Math.sin(T * 9), 0.35 + 0.45 * (1 + Math.sin(T * 11)), 0.6, 16); continue; }
      if (A.name === 'fist' && i === 0) { arm(0, 1.9 + 0.12 * Math.sin(T * 16), 1.1 + 0.4 * Math.sin(T * 16), 0.7, 20); continue; }
      if (A.name === 'scratch' && i === 0) { const hd = headPos(); armTo(0, hd.x - f * 0.12 + Math.sin(T * 22) * 0.03, hd.y + 0.17, 0.7, 40); continue; }
      if (A.name === 'rub' && i === 0) { const p = pos(man.chest); armTo(0, p.x - f * 0.1, p.y - 0.12 + Math.sin(T * 9) * 0.04, 0.7, 40); continue; }
      if (A.name === 'stretch') { const k = ease(A.t / 0.7) * (1 - ease((A.t - A.dur + 0.5) / 0.5)); arm(i, 2.95 * k + 0.1, 0.35 + 0.5 * (1 - k), 0.6, 9); continue; }
      if (A.name === 'hips') { const p = pos(man.pelvis); armTo(i, p.x + (i ? -0.02 : 0.05) * f, p.y + 0.1, 0.5, 30); continue; }
      if (A.name === 'jump') { arm(i, A.up ? 3.0 : -0.7, 0.2, 0.9, 22); continue; }
      if (A.name === 'wary') { arm(i, 1.35 + i * 0.15, 0.7, 0.5, 14); continue; }
      if (A.name === 'cross') { const q = i ? [0.15, -0.2] : [0.2, -0.28]; armTo(i, sh.x + f * q[0], sh.y + q[1], 0.6, 40); continue; }
      if (A.name === 'dance') { arm(i, 1.7 + 0.95 * Math.sin(T * 6 + i * Math.PI), 1.25, 0.6, 14); continue; }
      if (A.name === 'flex') { const k = 0.25 * Math.sin(T * 9); if (i === 0) arm(0, 1.75, 1.15 + k, 0.7, 14); else { const p = pos(man.pelvis); armTo(1, p.x - f * 0.02, p.y + 0.1, 0.5, 30); } continue; }
      if (A.name === 'encore') { arm(i, (i ? -2.15 : 2.05) + 0.22 * Math.sin(T * 13), 0.1, 0.7, 16); continue; }      // a big V
      if (ego.pose === 'back' && (A.name === 'walk' || A.name === 'idle') && B.fear < 0.35 && B.stagger < 0.05 && B.refY < 9) { const p = pos(man.pelvis); armTo(i, p.x - f * (0.15 + i * 0.03), p.y + 0.1 + i * 0.03, 0.5, 30); continue; }      // hands clasped behind him
      if (walking) {
        const d = (anklePos(i).x - pos(man.pelvis).x) * f;
        arm(i, -d * 1.5 * ego.swing + 0.05, 0.42 * (ego.swing > 1 ? 1.5 : 1) + clamp(-d, -0.1, 0.4) * 0.8, 0.3, 12);
      } else if (ego.pose === 'loose' && B.fear < 0.4) arm(i, i ? -0.35 : 0.22, 0.55 + 0.12 * Math.sin(T * 8 + i), 0.25, 9);      // ready for anything
      else arm(i, 0.05 + front * 0.07 + Math.sin(T * 1.6 + i) * 0.02 + (B.fear > 0.5 ? 0.5 : 0), 0.22 + (B.fear > 0.5 ? 0.8 : 0), 0.22, 9);
    }
  }

  /* ---------- deciding what to do when nothing hurts ---------- */
  function setAct(name, dur, extra) { B.act = Object.assign({ name, t: 0, dur }, extra); }
  function face2(x) { const d = Math.sign(x - pos(man.pelvis).x); if (d) setFacing(d); }
  function think(dt) {
    const A = B.act, pel = pos(man.pelvis), ptr = sim.pointer, f = man.f;
    A.t += dt; B.walkV = 0; B.duck = Math.max(0, (B.duck || 0) - dt);
    let lean = 0, crouch = 0;

    // something flying at me?
    for (const b of sim.props) {
      if (soft.some(o => o.b === b)) continue;
      const mine = sim.grab && sim.grab.body === b, toy = b.getUserData().ball;
      const ub = b.getUserData(); if (ub.balloon || ub.ladder || ub.tramp || ub.food) continue;
      const p = b.getPosition(), v = b.getLinearVelocity(), dx = pel.x - p.x, dy = pel.y + 0.4 - p.y, d = hyp(dx, dy), vs = (v.x * dx + v.y * dy) / (d || 1);
      if (vs > (toy ? CATCH_V : 4) && d / vs < (mine ? 0.3 : 0.45) && d < 4) { if (!(B.duck > 0)) { face2(p.x); say('ball', 3, 0.9); } B.duck = 0.4; scare(0.8); }
    }
    if (!(B.duck > 0) && !['throw', 'kick', 'jump', 'hopDown', 'haul', 'watch', 'catch'].includes(A.name) && !(B.brawl && (B.brawl.rally || 0) >= 2)) {
      const c = findCatch(); if (c) { setAct('catch', 4, { b: c.b, p: c.p }); if (c.p.t > 0.35 && Math.random() < 0.6) say('catchCall', 2, 0.9); }
    }
    if (B.duck > 0) {   // cover up and hold still until it's over
      B.lean = lerp(B.lean, 0.35, dt * 14); B.crouch = lerp(B.crouch, 0.22, dt * 14); A.t -= dt; return;
    }

    // what has the big hand got?
    const held = sim.grab && !sim.grab.part ? sim.grab.body : null;
    if (held && A.name !== 'watch' && A.name !== 'kick' && A.name !== 'jump' && !SOCIAL.has(A.name) && !B.carry) {
      const q = held.getPosition(); if (hyp(q.x - pel.x, q.y - pel.y) < 5.5) { const robbed = A.name === 'throw' && A.ball === held; if (!B.bal.includes(held)) setAct('watch', 99, { sayT: robbed ? 3 : undefined }); if (robbed) say('robbed', 3, 1.4); }
    }
    if (B.act.name === 'watch') { watchAct(B.act, dt); return; }
    if (B.act.name === 'catch') { catchAct(B.act, dt); return; }
    if (social.react(dt)) return;
    if (SOCIAL.has(B.act.name)) { social.act(B.act, dt); return; }

    // the big hand in the sky
    const pd = hyp(ptr.x - pel.x, ptr.y - pel.y - 0.5), ps = hyp(ptr.vx, ptr.vy);
    if (ptr.active && !sim.grab && pd < 1.1 && B.throws >= ego.wary && B.fear > 0.25 && A.name !== 'wary') { face2(ptr.x); setAct('wary', rand(1.4, 2.2)); say('wary', 2); }
    if (ptr.active && !sim.grab && pd < 0.9 && ps > 14 && !(B.duck > 0) && !(sim.time - (sim.tossT || -9) < 1.5)) { B.duck = 0.45; scare(0.6); }

    // you asked for this, so it comes before whatever he was off to do
    if (B.wantBall > sim.time && !['toBall', 'jump', 'hopDown', 'throw', 'kick', 'ponder', 'push'].includes(A.name) && !(A.name === 'haul' && A.ph !== 'go') && !A.way) { if (B.bal.length) dropBalloons(); const b = findBall(); if (b) { goForBall(b); return; } }
    if (A.name === 'hopDown') { hopAct(A, dt); return; }
    if (A.name === 'lower') { lowerAct(A, dt); return; }
    if (A.name === 'toRope') { const r = roper.approach(A, dt); if (r === 'done') setAct('idle', 0.6); else if (B.act === A) { const low = r === 'set' && A.how !== 'walk'; B.crouch = lerp(B.crouch, low ? 0.28 : 0, dt * 10); B.lean = lerp(B.lean, 0, dt * 8); } return; }
    if (TOYWORK[A.name]) { toyAct(A, dt); return; }
    if (A.name === 'food') {                                    // something to eat!
      const r = eater.step(A, dt, 1.35 * (B.hp < 0.5 ? 1.2 : 1), false); if (r === 'done') setAct('idle', 0.6); else if (B.act === A) { B.lean = lerp(B.lean, A.low ? 0.7 : 0.05, dt * 7); B.crouch = lerp(B.crouch, A.low ? 0.36 : 0, dt * 8); } return;
    }
    if (!B.carry && !B.wantBall && LOOSE.has(A.name) && A.name !== 'encore' && A.name !== 'ponder' && (B.foodT = (B.foodT || 0) - dt) < 0) {      // he's seen food. Everything else can wait
      B.foodT = 0.3; const near = eater.best(true), far = !near && !(B.routeT > sim.time) && eater.best(false); if (near) { if (B.bal.length) dropBalloons(); setAct('food', 14, { food: near }); return; }
      if (far) { B.routeT = sim.time + 6; if ((B.routes = (B.routes || 0) + 1) > 4) { B.routes = 0; eater.giveUp(far); } else { const q = far.getPosition(); man.comeTo({ B: { com: { x: q.x, y: q.y } } }); return; } }
    }
    if (B.wantProp && (A.name === 'idle' || A.name === 'walk' || A.name === 'hips') && A.t > 0.5) {       // somebody just gave him something
      const o = alive(B.wantProp) && wants.useFor(B.wantProp); if (o || !alive(B.wantProp) || sim.time > (B.wantUntil || 0)) { const b = B.wantProp; B.wantProp = null; if (o) { o(); return; } }
    }
    if (A.name === 'ponder') {                                  // size it up, then commit
      const c = A.crate, ok = sim.props.includes(c); if (!ok) { resume(A.then); return; }
      const q = c.getPosition(); setFacing(A.dir); if (A.t < 0.35) B.walkV = A.dir * 0.5 * (1 - A.t / 0.35); B.look = { x: q.x, y: q.y + (A.t > 0.5 ? 0.6 : 0) };
      if (!A.said) { A.said = 1; if (Math.random() < 0.7) say('ponder', 1, 1.3); }
      B.lean = lerp(B.lean, 0.14, dt * 5); B.crouch = lerp(B.crouch, 0, dt * 5);
      if (A.t > A.dur && Math.abs(B.v.x) < 0.25) decide(A);
      return;
    }
    if (A.name === 'throw') { throwAct(A, dt); return; }
    if (A.name === 'kick') { kickAct(A, dt); return; }
    if (A.name === 'toBall') {
      const b = A.ball; if (!playable(b)) { setAct('idle', 0.7); return; }
      const q = b.getPosition(), bv = b.getLinearVelocity().x, side = A.side = Math.abs(q.x - pel.x) < 0.3 && A.side ? A.side : Math.sign(q.x - pel.x) || f, gap = Math.abs(q.x - pel.x);
      if (gap < 0.9) passThrough(b, 0.25);      // line up without toe-poking it away
      const reach = A.how === 'kick' ? 0.5 : 0.42; A.x = q.x - side * reach; B.look = { x: q.x, y: q.y };
      if (Math.abs(gap - reach) < 0.09 && Math.abs(bv) < 0.35 && Math.abs(B.v.x) < 0.75 && Math.abs(q.y - radius(b) - B.refY) < 0.12) {
        setFacing(side); const blocked = !!rayHit(q.x, q.y, q.x + side * 1.1, q.y);
        if (man.flipT > 0) return;
        let shot = null;                                        // only kick if the kick can actually get there
        if (A.how === 'kick' && !blocked) {
          const t = sim.pointer;
          if (t.active && !sim.grab) { if ((t.x - q.x) * side > 0.5) { const v = aimShot(q.x, q.y, t.x, t.y, 11.5, radius(b), side, 10); if (v.miss < 0.3) shot = v; } }
          else for (let n = 0; n < 14 && !shot; n++) { const an = rand(0.25, 1), v = rand(6, 9), o = { x: side * Math.cos(an) * v, y: Math.sin(an) * v }; if (flight(q.x, q.y, o.x, o.y, 0, 0, radius(b)).end > 0.75) shot = o; }
        }
        { if (shot) setAct('kick', 2, { ball: b, mad: A.mad, shot }); else setAct('throw', 9, { ball: b, mad: A.mad, blocked, ph: 'reach', pt: 0 }); }
        return;
      }
    }
    if (A.name === 'walk' || A.name === 'push' || A.name === 'toLedge' || A.name === 'toBall') {
      const d = Math.sign(A.x - pel.x), far = Math.abs(A.x - pel.x);
      setFacing(A.name === 'toBall' && far < 0.8 ? A.side : d || f);
      let v = A.v; if (ahead0(pel.x, d)) v = Math.min(v, 0.8);
      const hi = rayHit(pel.x, B.refY + 0.95, pel.x + d * 0.45, B.refY + 0.95);
      const ahead = groundAt(pel.x + d * 0.42, B.refY + 1.3, 2.7), under = groundAt(pel.x, B.refY + 0.5, 1.3), ahead2 = groundAt(pel.x + d * 0.2, B.refY + 0.5, 1.3), ref = Math.min(B.low, under ? under.y : B.low);
      const edge = (!ahead || ref - ahead.y > 0.5 || !ahead2) && !(bridged(pel.x + d * 0.42, d) && B.blockT < 0.35) && !(hi && hi.solid);      // a wall isn't a drop
      const lo = rayHit(pel.x, B.refY + 0.3, pel.x + d * 0.5, B.refY + 0.3);
      const wall = hi || (lo && !lo.solid ? lo : null);
      const crate = wall && !wall.solid && !(B.bored > sim.time && wall.body.getUserData().tramp);
      if (crate && wall.body.getUserData().tramp) { setAct('toTramp', 8, { b: wall.body, way: A.name === 'toBall' }); return; }
      if (crate && A.name !== 'push' && !(A.settled > sim.time)) { setAct('ponder', A.out ? 0.45 : 1.0, { crate: wall.body, dir: d, then: A }); return; }
      if (A.name === 'push') {
        if (A.c && wall && !wall.solid && wall.body !== A.c && A.t > 0.5) { B.pushX = null; if (A.then && A.then.name) { A.then.settled = 0; B.act = A.then; A.then.t = Math.min(A.then.t, A.then.dur - 4); } else setAct('idle', 0.5); return; }      // that one's gone; now there's the next
        if (wall && !wall.solid) { B.pushX = wall.x - d * 0.03; B.pushY = wall.body.getPosition().y + 0.27; lean = 0.52; crouch = 0.12; v = 0.5; B.effort = 0.3; A.lost = 0; wall.body.applyForce(V(d * (A.F || 72), 8), V(wall.x, wall.y), true); if (A.F > 100) { B.effort = 0.5; lean = 0.62; } }
        else { B.pushX = null; A.lost = (A.lost || 0) + dt; if (A.lost > 0.3) A.name = 'walk'; }
        if (A.t > A.dur) {
          B.relief = 0.8; B.pushX = null;
          if (A.then && (A.then.out || A.then.name !== 'walk' && Math.random() < 0.6)) resume(A.then); else setAct('idle', 1); return;
        }
      }
      const L = A.name !== 'push' && edgeUp(d); if (L && (L.x - pel.x) * d < 0.55) { startVault(asBlock(L), d, A, true); return; }
      if (lowAhead(pel.x, d)) { const o = dropAhead(-d); if (o) hopDown(o, -d, null); else setAct('idle', rand(0.5, 1), { turn: -d }); return; }
      if (wall && wall.solid && A.name !== 'toBall') { setAct('idle', rand(0.5, 1.2), { turn: -d }); return; }
      if (edge) { const o = dropAhead(d); if (o) { hopDown(o, d, A.name === 'walk' || A.name === 'toBall' ? A : null); return; }
        setAct(Math.random() < 0.75 ? 'peek' : 'idle', 2.1); return; }
      if (A.name === 'toBall' && A.t < A.dur) { /* keep after it */ }
      else if (far < 0.07 || A.t > A.dur) { if (A.name === 'toLedge' && far < 0.12) { setFacing(-A.L.out); setAct('jump', 1.2, { L: A.L }); } else setAct('idle', rand(0.8, 2.2)); return; }
      B.walkV = d * Math.min(v, far * (A.name === 'toBall' ? 2.2 : 4) + 0.15);
      if (A.name !== 'toBall') B.look = { x: pel.x + d * 3, y: B.refY + 1.4 };
      if (far > 0.2 && Math.abs(B.v.x) < 0.12 && A.t > 0.8) { B.blockT += dt; if (B.blockT > 0.8) { B.blockT = 0; setAct('idle', 0.7, { turn: -d }); } } else B.blockT = 0;
    } else if (A.name === 'peek') {
      const k = ease(A.t / 0.6) * (1 - ease((A.t - 1.5) / 0.5)); lean = 0.5 * k;
      B.look = { x: pel.x + f * 0.6, y: B.refY - 1.5 }; scare(0.35 * k);
      if (A.t > 0.6 && !A.said) { A.said = 1; say('peek', 1, 1.8); }
      if (A.t > A.dur) setAct('walk', rand(2, 5), { x: clamp(pel.x - f * rand(1, 3), 0.4, WORLD.w - 0.4), v: 1.0 });
    } else if (A.name === 'wary') {
      const away = Math.sign(pel.x - ptr.x) || 1; setFacing(-away);
      const g = groundAt(pel.x + away * 0.4, B.refY + 0.5, 1.0), w = rayHit(pel.x, B.refY + 0.5, pel.x + away * 0.45, B.refY + 0.5);
      if (pd < 1.7 && g && !w) B.walkV = away * 0.75;
      lean = -0.15; scare(0.6); B.look = { x: ptr.x, y: ptr.y };
      if (A.t > A.dur && pd > 1.4) setAct('idle', 0.8); else if (A.t > 4) setAct('idle', 1);
    } else if (A.name === 'jump') {
      const L = A.L; B.look = { x: L.x, y: L.y };
      if (A.t < 0.32) crouch = 0.3 * ease(A.t / 0.26);
      else if (!A.up) {
        A.up = true; say('jump', 2, 0.7);
        const need = Math.max(0.15, L.y - (pos(man.chest).y + SHOULDER + ARM * 0.82)), vy = Math.sqrt(2 * GRAV * (need + 0.12));
        const ht = vy / GRAV; const vx = clamp((L.x + L.out * 0.2 - B.com.x) / ht, -1, 1);
        for (const p of man.parts) p.b.setLinearVelocity(V(vx, vy));
        go('fall'); B.jumping = 1.0; B.crouch = 0; B.ledgeCd = 0; return;
      }
    } else {
      if (A.turn && A.t > 0.35) { setFacing(A.turn); A.turn = 0; }
      const interesting = ptr.active && pd < 4.5;
      if (interesting) { B.look = { x: ptr.x, y: ptr.y }; if ((ptr.x - pel.x) * f < -0.5) { A.back = (A.back || 0) + dt; if (A.back > 0.9) { setFacing(-f); A.back = 0; } } }
      else if (A.t < dt * 2 || Math.random() < dt * 0.4) B.look = { x: pel.x + f * rand(1, 4), y: B.refY + rand(0.6, 2.8) };
      const hemmed = A.name === 'idle' && A.t > 0.5 && (B.hemT = (B.hemT || 0) - dt) < 0 && (B.hemT = 0.4, boxedIn());      // no standing about in a trap
      if (hemmed || A.t > A.dur * (A.name === 'idle' ? ego.rest : 1)) nextAct(interesting, pel);
    }
    if (A.name === 'idle' || A.name === 'walk') { lean += ego.lean + 0.1 * Math.max(0, B.needs.rest - 0.6); if (A.name === 'idle' && ego.bob && B.fear < 0.4) crouch += ego.bob * (1 + Math.sin(sim.time * 8)); }      // how he carries himself
    else if (A.name === 'dance') { lean = 0.16 * Math.sin(sim.time * 6); crouch = 0.07 * (1 + Math.sin(sim.time * 12)); B.joy = 1; }
    else if (A.name === 'flex') { lean = -0.1; B.joy = 1; }
    else if (A.name === 'cross') lean = -0.05;
    else if (A.name === 'encore') { crouch = 0.08 * (1 + Math.sin(sim.time * 13)); lean = -0.06; B.joy = 1; B.look = { x: ptr.x, y: ptr.y }; }
    B.lean = lerp(B.lean, lean, dt * 6); B.crouch = lerp(B.crouch, crouch, dt * (A.name === 'jump' || B.duck > 0 ? 14 : A.name === 'dance' || A.name === 'encore' || ego.bob ? 16 : 5));
  }
  const ahead0 = (x, d) => { const a = groundAt(x + d * 0.35, B.refY + 1, 1.8); return Math.abs(B.plant[0].y - B.plant[1].y) > 0.05 || (a && Math.abs(a.y - B.refY) > 0.1 && Math.abs(a.y - B.refY) < 0.5); };
  function resume(a) { if (a && (a.name !== 'toBall' || playable(a.ball))) { B.act = a; a.settled = sim.time + 0.6; a.t = Math.min(a.t, a.dur - 4); } else setAct('idle', 0.6); }
  /* ---------- something's in the way ----------
     1. Over it: vault, climb up, or scramble across, whichever fits (wayOver).
     2. Through it: shove it. If there's a pile, that means toppling the top off.
     3. Neither, or it didn't budge last time: remember that, and try the other side.
     4. Nowhere left to turn: put his back into it. Each go at the same crate is harder than the last. */
  const pileOn = c => { const q = c.getPosition(); return crates().filter(b => b !== c && Math.abs(b.getPosition().x - q.x) < 0.5 && b.getPosition().y > q.y + 0.3); };
  const triedOn = (c, d) => { const p = (B.pushed || []).find(p => p.c === c && p.d === d); return p && Math.abs(p.x - c.getPosition().x) < 0.25 && sim.time - p.t < 25 ? p.n : 0; };
  /* how he could get past this crate: { way, peak } to go over, push: true if it can be shoved */
  function optionsFor(c, d) {
    const q = c.getPosition(), half = c.getUserData().s / 2, raised = q.y - half > B.refY + 0.3;
    // measure walls from the crate's middle: if it's flush against one, a ray from its edge would start inside
    const train = [c]; let end = q.x + d * half; for (let n = 0; n < 4; n++) { const b = crates().find(o => !train.includes(o) && Math.abs(o.getPosition().y - q.y) < 0.3 && (o.getPosition().x - end) * d > 0 && (o.getPosition().x - end) * d < o.getUserData().s / 2 + 0.14); if (!b) break; train.push(b); end = b.getPosition().x + d * b.getUserData().s / 2; }      // everything that would move if he shoved this one
    const room = rayHit(end - d * half, q.y, end + d * 1.2, q.y, false) || rayHit(end + d * 0.02, q.y, end + d * 1.2, q.y), gap = room ? Math.abs(room.x - end) : 9;
    const crest = crown(c), peak = wayOver(crest, d) ? crest : c, way = wayOver(peak, d);
    const foot = groundAt(q.x - d * (half + 0.15), B.refY + 0.2, 0.6), reach = !!foot && Math.abs(foot.y - B.refY) < 0.15;      // and get close enough to shove it
    return { way, peak, load: [...new Set(train.flatMap(b => [b, ...pileOn(b)]))].filter(b => b !== c), raised, push: reach && gap > (raised ? 0.2 : 0.35) && !inCrate(end + d * 0.12, q.y) && (raised || !!groundAt(end + d * 0.3, B.refY + 0.5, 1.0)) };
  }
  function decide(A) {
    const c = A.crate, d = A.dir, q = c.getPosition(), half = c.getUserData().s / 2, T = A.then || {}, o = optionsFor(c, d), tries = triedOn(c, d), way = o.way;
    const beyond = ((T.x === undefined ? q.x : T.x) - q.x) * d;            // how much trip is left past the crate
    const pins = way && (T.name === 'toBall' && T.ball || T.food) && beyond > 0 && beyond < 2.6;                                  // shoving it would only squash the ball against something
    const push = o.push && !pins && !(way && tries) && !(way && B.refY > 0.3 && onCrate());
    let pOver = (beyond > 1.2 ? 0.7 : 0.4) + ego.over; if (B.anger > 0.35) pOver -= 0.3; if (T.name === 'toBall' || T.name === 'toLedge' || T.food) pOver += 0.15; if (way && way !== 'vault') pOver += 0.2; if (o.load.length) pOver += 0.4;
    if (way && (!push || Math.random() < pOver)) { climbOver(o.peak, d, T, way); return; }
    const there = tries > 0 && !T.forced ? sideFor(-d) : null, here = sideFor(d), elsewhere = there !== null && there < (here === null ? 9 : here);               // it didn't budge last time: is the other way any better?
    if (push && !elsewhere) { shoveIt(c, d, T, o, tries); return; }
    B.nope = { d, x: pos(man.pelvis).x, t: sim.time }; if (T.ball) B.lostBall = { b: T.ball, x: T.ball.getPosition().x, t: sim.time };      // can't get to it. leave it until it moves
    if (elsewhere || sideFor(-d)) { headOut(-d); return; }
    if (inCrate(q.x, q.y) && stuckFor() > 4) { shoveIt(c, d, T, o, tries + 2); return; }     // nothing works. shove it anyway, as hard as he can
    setAct('idle', 0.9, { turn: -d });
  }
  function shoveIt(c, d, T, o, tries) {
    const weight = [c, ...o.load].reduce((s, b) => s + b.getMass(), 0);
    B.pushed = [{ c, d, x: c.getPosition().x, t: sim.time, n: tries + 1 }, ...(B.pushed || []).filter(p => p.c !== c || p.d !== d)].slice(0, 6);      // what he's tried, so he doesn't go round in circles
    setAct('push', rand(2, 3.2) + (o.load.length || tries ? 1 : 0), { c, x: T.x === undefined ? c.getPosition().x + d * 2 : d * Math.max(T.x * d, c.getPosition().x * d + 1.2), v: 0.6, then: T, F: Math.min(380, (o.load.length ? Math.max(72, weight * GRAV * 0.55 * 1.3) : 72) * (1 + 0.4 * tries)) });
    say(tries || o.load.length ? 'heave' : B.anger > 0.35 || Math.random() < 0.4 ? 'shove' : 'push', 2, 1.4);
  }
  /* what's that way? null for open floor, else how far off it is and whether it's a crate */
  function blockAt(d, reach = 1.7) {
    const p = pos(man.pelvis), hits = [0.3, 0.95].map(h => rayHit(p.x, B.refY + h, p.x + d * reach, B.refY + h)).filter(h => h && !(h.solid && h.solid.kind === 'stair') && !h.body.getUserData().tramp); if (!hits.length) return null;
    const h = hits.reduce((a, b) => Math.abs(a.x - p.x) < Math.abs(b.x - p.x) ? a : b), far = Math.abs(h.x - p.x), up = hits.find(o => o !== h && o.body.getUserData().crate && Math.abs(o.x - h.x) < 0.2 && o.y > h.y); return { far, crate: h.solid ? null : (up || h).body };
  }
  /* could he get out that way? a number, smaller is easier; 0 is open floor. null if there's no chance */
  function sideFor(d) {
    const b = blockAt(d, 4.5); if (!b) return canStep(d) || dropAhead(d) ? 0.01 : null; if (!b.crate) return null;
    const o = optionsFor(b.crate, d), tries = triedOn(b.crate, d); if (o.way) return 1 + b.far * 0.3 + (o.way === 'mount' ? 0.4 : 0) - ego.over * 0.5; return o.push && tries < 2 ? 2 + b.far * 0.3 + o.load.length * 0.5 + tries * 2 : null;
  }
  const boxedIn = () => { const l = blockAt(-1), r = l && blockAt(1); return !!(l && r && (l.crate || r.crate)); };
  /* get out on that side, and don't be distracted */
  function headOut(d) { const b = blockAt(d), x = b && b.crate ? b.crate.getPosition().x + d * 1.7 : pos(man.pelvis).x + d * rand(2, 4); setAct('walk', 7, { x: clamp(x, 0.4, WORLD.w - 0.4), v: 1.1, out: true }); }
  function escape() {
    const a = sideFor(-1), b = sideFor(1), old = B.nope && sim.time - B.nope.t < 12 && Math.abs(B.nope.x - pos(man.pelvis).x) < 1.2 ? B.nope.d : 0, cost = (v, d) => v === null ? 9 : v + (old === d ? 1.5 : 0);
    const d = cost(a, -1) === cost(b, 1) ? (man.f > 0 ? 1 : -1) : cost(a, -1) < cost(b, 1) ? -1 : 1, side = blockAt(d) && blockAt(d).crate ? d : -d;
    if (!(B.boxCd > sim.time)) { B.boxCd = sim.time + 15; say('boxed', 2, 1.6); } headOut(side); if (a === null && b === null) B.act.forced = true;
  }
  const onCrate = () => [B.com.x, B.plant[0].x, B.plant[1].x].some(x => { const g = groundAt(x, B.refY + 0.2, 0.3); return g && g.body.getUserData().crate; });
  function canVault(c, d) {
    const q = c.getPosition(), half = c.getUserData().s / 2, v = c.getLinearVelocity(), tilt = Math.abs(wrap(c.getAngle() * 4)) / 4, top = q.y + half - B.refY;
    if (tilt > 0.12 || hyp(v.x, v.y) > 0.4 || top < 0.4 || top > 0.85) return false;
    if ([0.06, 0.4, 0.7].some(k => inCrate(q.x + d * (half + k), B.refY + 0.35))) return false;                        // another one right behind it
    if (inCrate(q.x, q.y + half + 0.08) || rayHit(q.x, q.y + half + 0.05, q.x, q.y + half + 1.25)) return false;                                      // headroom, nothing stacked on it
    const land = groundAt(q.x + d * (half + 0.4), B.refY + 0.6, 1.1), wall = rayHit(q.x, B.refY + 0.35, q.x + d * (half + 0.8), B.refY + 0.35, false) || rayHit(q.x + d * (half + 0.02), B.refY + 0.35, q.x + d * (half + 0.8), B.refY + 0.35);
    return !!land && Math.abs(land.y - B.refY) < 0.1 && !wall;
  }

  /* ====================================================================
     CRATES ARE PART OF THE WORLD
     One crate with floor behind it: vault it. A row: climb up and walk along the
     top, or scramble across on hands and feet if there's no headroom. A stack up
     to 1.5 m: pull himself up. Once he's up there it's just floor, so the next
     crate along (or on top) is the same question again.
     ==================================================================== */
  const settled = c => { const v = c.getLinearVelocity(); return Math.abs(wrap(c.getAngle() * 4)) / 4 <= 0.12 && hyp(v.x, v.y) <= 0.4; };
  const topOf = c => c.getPosition().y + c.getUserData().s / 2;
  const inCrate = (x, y) => crates().some(c => { const l = c.getLocalPoint(V(x, y)), h = c.getUserData().s / 2; return Math.abs(l.x) < h && Math.abs(l.y) < h; });
  /* the top of the pile this crate is in */
  function crown(c) { for (let n = 0; n < 6; n++) { const q = c.getPosition(), h = c.getUserData().s / 2, up = crates().find(o => { const p = o.getPosition(), k = o.getUserData().s / 2; return o !== c && Math.abs(p.x - q.x) < (h + k) * 0.8 && Math.abs(p.y - k - (q.y + h)) < 0.12; }); if (!up) break; c = up; } return c; }
  const roomAbove = (x, y) => { if (inCrate(x, y + 0.04)) return 0; const h = rayHit(x, y + 0.04, x, y + 2); return h ? h.y - y : 2; };
  const CLIMB = 1.5, GAP = 0.45, TALL = 1.9;
  /* this crate and every one that carries straight on from it at the same height */
  function rowFrom(c, d) {
    const top = topOf(c), h = o => o.getUserData().s / 2, row = [c]; let far = c.getPosition().x + d * h(c);
    for (;;) { const n = crates().find(o => { if (row.includes(o) || !settled(o) || Math.abs(topOf(o) - top) > 0.08) return false; const gap = (o.getPosition().x - d * h(o) - far) * d; return gap > -0.15 && gap < GAP; }); if (!n) break; row.push(n); far = n.getPosition().x + d * h(n); }
    return { row, top, far, near: c.getPosition().x - d * h(c) };
  }
  /* where he'd stand: the middle if it's clear, or whatever's sticking out from under the next crate up */
  function perch(c, d) { const x = c.getPosition().x, h = c.getUserData().s / 2, y = topOf(c), ok = (m, w) => [-w, 0, w].every(k => roomAbove(m + k, y) > TALL); return ok(x, h * 0.6) ? x : ok(x - d * (h - 0.16), 0.13) ? x - d * (h - 0.16) : null; }
  /* on his feet, on top */
  function canMount(c, d) {
    if (!settled(c) || grabbed(c)) return false; const q = c.getPosition(), h = c.getUserData().s / 2, top = q.y + h, rel = top - B.refY; if (rel < 0.35 || rel > CLIMB) return false;
    return perch(c, d) !== null && roomAbove(q.x - d * (h + 0.2), B.refY) > TALL;
  }
  /* on hands and feet, along the whole row and down the far side */
  function canScramble(c, d) {
    if (!settled(c) || grabbed(c)) return false; const R = rowFrom(c, d), rel = R.top - B.refY; if (rel < 0.4 || rel > 0.85) return false;
    for (let x = R.near + d * 0.05; (R.far - x) * d > 0; x += d * 0.16) if (roomAbove(x, R.top) < 1.25) return false;
    return landing(R.far, d);
  }
  /* from the top of a crate, the edge of a platform can be low enough to climb the same way */
  const asBlock = L => ({ edge: L, getPosition: () => ({ x: L.x - L.out * 0.34, y: L.y - 0.34 }), getUserData: () => ({ s: 0.68 }), getAngle: () => 0, getLinearVelocity: () => ({ x: 0, y: 0 }), applyForce() {} });
  const edgeUp = d => LEDGES.find(L => (B.refY > 0.3 || L.low) && L.out === -d && Math.abs(L.x - B.com.x) < 0.8 && L.y - B.refY > 0.35 && L.y - B.refY < CLIMB && roomAbove(L.x + d * 0.3, L.y) > TALL);
  const landing = (far, d) => { const land = groundAt(far + d * 0.4, B.refY + 0.6, 1.1); return !!land && Math.abs(land.y - B.refY) < 0.1 && ![0.06, 0.4, 0.7].some(k => inCrate(far + d * k, B.refY + 0.35)) && !rayHit(far + d * 0.02, B.refY + 0.35, far + d * 0.8, B.refY + 0.35); };
  /* the best way past: 'vault', 'mount', 'scramble', or nothing */
  function wayOver(c, d) {
    if (canVault(c, d)) return 'vault'; const up = canMount(c, d), across = canScramble(c, d); if (!up) return across ? 'scramble' : null; if (!across) return 'mount';
    const R = rowFrom(c, d); for (let x = R.near + d * 0.05; (R.far - x) * d > 0; x += d * 0.16) if (roomAbove(x, R.top) < TALL) return 'scramble'; return 'mount';
  }
  function climbOver(c, d, then, way) { startVault(c, d, then, way === 'mount' ? true : undefined, way); }
  function startVault(c, d, then, mount, way = mount ? 'mount' : 'vault') {
    const R = way === 'scramble' ? rowFrom(c, d) : { row: [c], near: 0, far: 0 }, tall = topOf(c) - B.refY > 0.9;
    dropBalloons(); setFacing(d); go('vault'); B.vl = { c, d, then, mount, way, row: R.row.map(c => ({ c, x: c.getPosition().x })), far: R.far, g: B.refY, x: c.getPosition().x, spot: mount ? (c.edge ? c.getPosition().x : perch(c, d) ?? c.getPosition().x) : 0, ph: -1, n: -1, hands: [null, null], feet: [null, null],
      plan: way === 'scramble' ? [0, 1, 'crawl', 3, 4] : mount ? (tall ? [0, 'press', 'knee', 2] : [0, 1, 2]) : [0, 1, 2, 3, 4] };
    for (const p of man.parts) { overCrate(p, true); if (c.edge) ghost(p, true); }
    say(tall ? 'climb' : 'vault', 2, 1.3); vaultPhase(0);
  }
  function vaultPhase(n) {
    const K = B.vl, d = K.d, q = K.c.getPosition(), h = K.c.getUserData().s / 2, top = q.y + h, near = q.x - d * h, far = K.way === 'scramble' ? K.far : q.x + d * h, p = pos(man.pelvis), step = K.plan[n]; K.n = n; K.ph = step === 'press' || step === 'knee' ? 1 : step === 'crawl' ? 2 : step; K.step = step; K.t = 0; K.top = top;
    K.from = { x: p.x, y: p.y, pp: B.pp, cp: B.cp }; K.sh = [0, 1].map(i => ({ ...V(handPos(i).x, handPos(i).y) })); K.sf = [0, 1].map(i => ({ ...V(anklePos(i).x, anklePos(i).y) }));
    const to = (x, y, pp, cp, dur) => Object.assign(K, { to: { x, y, pp, cp }, dur });
    const A = 0, b = 1;                       // near leg leads, far leg follows
    if (step === 0) { to(near - d * 0.24, K.g + 0.74, 0.25, 0.75, 0.42); K.hands = [{ x: near + d * 0.1, y: top + 0.05 }, { x: near + d * 0.24, y: top + 0.05 }]; K.feet = [0, 1].map(i => ({ x: K.sf[i].x, y: K.g + ANKLE })); if (top - K.g > 0.9) K.to.cp = 0.35; }
    if (step === 'press') { to(near - d * 0.17, top - 0.08, 0.1, 0.45, 0.62); K.feet = [{ x: near - d * 0.12, y: top - 0.72, hang: 1 }, { x: near - d * 0.3, y: top - 0.85, hang: 1 }]; }      // up on straight arms
    if (step === 'knee') { to(near - d * 0.02, top + 0.34, 0.6, 1.05, 0.5); K.feet[A] = { x: near + d * 0.2, y: top + ANKLE, arc: 0.1 }; K.feet[b] = { x: near - d * 0.28, y: top - 0.4, hang: 1 }; }
    if (K.mount && top - K.g > 0.9 && (rayHit(K.spot, top + 0.5, K.spot + d * 0.8, top + 0.5, false) || rayHit(K.spot, top + 0.9, K.spot + d * 0.8, top + 0.9, false))) { K.to.cp = Math.min(K.to.cp, 0.12); K.to.pp = Math.min(K.to.pp, 0.15); if (!K.back) { K.back = true; K.spot -= d * 0.1; } }      // wall in front: keep his head out of it
    if (step === 1) { to(near - d * 0.1, top + 0.36, 0.5, 0.95, 0.5); K.feet[A] = { x: near + d * 0.22, y: top + ANKLE, arc: 0.12 }; K.feet[b] = { x: near - d * 0.3, y: K.g + 0.3, hang: 1 }; }
    if (step === 2) { to(q.x + d * 0.08, top + 0.46, 0.45, 0.8, 0.42); K.feet[b] = { x: far + d * 0.05, y: top + 0.14, arc: 0.1 }; K.hands = [{ x: q.x + d * 0.1, y: top + 0.05 }, null]; }
    if (step === 2 && K.mount) { const m = K.spot; to(m, top + HIP_H - 0.03, 0.15, 0.3, 0.6); K.feet[A] = { x: m - d * 0.1, y: top + ANKLE }; K.feet[b] = { x: m + d * (m === q.x ? 0.12 : 0.04), y: top + ANKLE, arc: 0.1 }; K.hands = [null, null]; }
    if (step === 'crawl') {                   // opposite hand and foot, like a bear
      const i = K.paw = 1 - (K.paw === undefined ? 0 : K.paw), x = d * Math.min((p.x + d * 0.3) * d, (far - d * 0.16) * d), on = v => { const g = groundAt(v, top + 0.3, 0.5); if (g) return v; for (const k of [0.1, -0.1, 0.2, -0.2, 0.3, -0.3]) if (groundAt(v + k, top + 0.3, 0.5)) return v + k + Math.sign(k) * 0.04; return v; };
      to(x, top + 0.4, 0.85, 1.2, 0.36); K.feet[i] = { x: on(x - d * (i ? 0.02 : 0.1)), y: top + ANKLE, arc: 0.09 }; K.hands[1 - i] = { x: on(d * Math.min((x + d * 0.52) * d, (far - d * 0.03) * d)), y: top + 0.05 }; K.hands[i] = K.hands[i] || { x: on(x + d * 0.3), y: top + 0.05 };
    }
    if (step === 3) { to(far + d * 0.2, K.g + 0.8, 0.12, 0.3, 0.42); K.feet[b] = { x: far + d * 0.4, y: K.g + ANKLE }; K.feet[A] = { x: far - d * 0.1, y: top + ANKLE }; K.hands = [{ x: far - d * 0.14, y: top + 0.05 }, null]; }
    if (step === 4) { to(far + d * 0.42, K.g + HIP_H - 0.04, 0.05, 0.12, 0.34); K.feet[A] = { x: far + d * 0.56, y: K.g + ANKLE, arc: 0.14 }; K.hands = [null, null]; }
  }
  function vault(dt) {
    const K = B.vl, c = K.c, p = pos(man.pelvis), f = man.f; K.t += dt;
    const moved = o => o.c.edge ? false : !sim.props.includes(o.c) || (sim.grab && sim.grab.body === o.c) || Math.abs(o.c.getPosition().x - o.x) > 0.3, gone = K.row.some(moved) || c.getPosition().y + c.getUserData().s / 2 < K.top - 0.12;
    if (B.held || B.koT > 0 || gone) { if (gone) say('slip', 4, 1.1); knock(); return; }
    const u = ease(K.t / K.dur), a = K.from, b = K.to, tx = lerp(a.x, b.x, u), ty = lerp(a.y, b.y, u) + (K.ph === 3 ? 0.05 * Math.sin(Math.PI * u) : 0);
    if (hyp(p.x - tx, p.y - ty) > 0.55) { knock(); return; }
    const v = man.pelvis.b.getLinearVelocity(), pp = lerp(a.pp, b.pp, u), cp = lerp(a.cp, b.cp, u);
    const fy = clamp(M * (GRAV * 0.9 + 110 * (ty - p.y) - 16 * v.y), 0, M * GRAV * 1.9), fx = clamp(M * (90 * (tx - p.x) - 15 * v.x), -M * 8, M * 8);
    for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(fx / 2, fy / 2), q.b.getWorldCenter(), true);
    const under = K.row.length > 1 ? K.row.reduce((m, o) => Math.abs(o.c.getPosition().x - p.x) < Math.abs(m.c.getPosition().x - p.x) ? o : m) : K.row[0];
    if (K.ph > 0 && K.ph < 4) under.c.applyForce(V(0, -fy * 0.6), V(clamp(p.x, under.x - 0.2, under.x + 0.2), K.top), true);       // the crate really carries him
    upright(man.pelvis, pp, 420, 36, 200); upright(man.chest, cp, 460, 40, 230); drive(man.jWaist, -(cp - pp), 0.6, 12);
    B.look = K.step === 'crawl' ? { x: p.x + K.d * 1.6, y: K.top + 0.4 } : { x: K.x + K.d * (K.ph < 2 ? 0.2 : 1.6), y: K.ph < 2 ? K.top : K.g + 0.4 }; if (K.ph === 1) B.effort = 0.15;
    for (const i of [0, 1]) {
      const H = K.hands[i], s = K.sh[i], k = ease(K.t / 0.24);
      if (H) armTo(i, lerp(s.x, H.x, k), lerp(s.y, H.y, k) + 0.08 * Math.sin(Math.PI * k), 0.8, 90); else arm(i, K.ph >= 3 ? 0.9 + i * 0.4 : 0.6, 0.4, 0.4, 12);
      const F = K.feet[i], q = K.sf[i], w = ease(K.t / (K.dur * 0.85)), up = F.y > q.y + 0.1, dn = F.y < q.y - 0.1;
      const ax = lerp(q.x, F.x, up ? ease(w * 1.5 - 0.5) : dn ? ease(w * 1.5) : w), ay = lerp(q.y, F.y, up ? ease(w * 1.5) : dn ? ease(w * 1.6 - 0.6) : w) + (F.arc || 0) * Math.sin(Math.PI * w);
      legTo(i, ax, ay, 0.8, F.hang ? -0.6 : 0); pull(man.legs[i].ft, 0, 0, ax, ay, 900, 42, 190, man.pelvis);
    }
    if (K.t <= K.dur + 0.03) return;
    if (K.step === 'crawl' && (K.far - p.x) * K.d > 0.3) { vaultPhase(K.n); return; }                                   // not there yet
    if (K.n < K.plan.length - 1) { vaultPhase(K.n + 1); return; }
    const t = K.then; toStand(false);
    if (K.mount && K.mount !== true) { const L = K.mount; setFacing(-L.out); setAct('jump', 1.2, { L }); return; }
    S.vaults++; B.stunt = { t: sim.time, kind: 'vault' }; B.relief = 0.5; if (K.quiet) { S.vaults--; B.stunt = null; setAct('idle', 0.8); return; } if (K.mount) { if (t && t.name) resume(t); else atop(); return; }
    if (Math.random() < 0.6) { B.joy = 1.4; say('vaulted', 1, 1.4); } if (t && t.name && (t.x - p.x) * K.d > 0.4) resume(t);
  }
  /* what you do when you've climbed on something for the sake of it */
  function atop() { setAct(ego.thrill ? pick(['flex', 'dance']) : 'hips', 2); B.joy = 1.5; say('onTop', 2, 1.6); }
  function encore() { setAct('encore', 1.8); face2(sim.pointer.x); say('encore', 2, 1.6); }      // that was brilliant, do it again
  /* ====================================================================
     SITTING DOWN: on a crate, on an edge with his legs dangling, or on the floor
     ==================================================================== */
  function startSit(seat) {
    const p = pos(man.pelvis), d = seat.d, K = { ...seat, t: 0, calm: 0, from: { x: p.x, y: p.y, pp: B.pp, cp: B.cp }, g: B.refY, long: rand(14, 26) };
    if (seat.kind === 'crate') { const q = seat.c.getPosition(), h = seat.c.getUserData().s / 2; K.cx = q.x; K.x = q.x + d * (h - 0.1); K.y = q.y + h + 0.085; K.top = q.y + h; }
    else if (seat.kind === 'edge') { K.x = seat.L.x - d * 0.1; K.y = seat.L.y + 0.085; }
    else { K.x = p.x - d * 0.12; K.y = B.refY + 0.1; }
    setFacing(d); go('sit'); B.sitting = K; B.act = { name: 'sit', t: 0, dur: 99 }; for (const q of man.parts) { if (seat.kind === 'crate') overCrate(q, true); if (seat.kind === 'edge' && (q.kind === 'th' || q.kind === 'sh' || q.kind === 'ft')) ghost(q, true); }
    say(seat.kind === 'edge' ? 'sitEdge' : 'sit', 1, 1.6);
  }
  function sit(dt) {
    const K = B.sitting, p = pos(man.pelvis), f = man.f, T = sim.time, d = K.d; K.t += dt; B.act.t = K.t;
    const leave = () => { B.sitting = null; };
    if (K.c && (!alive(K.c) || grabbed(K.c) || Math.abs(K.c.getPosition().x - K.cx) > 0.12 || Math.abs(K.c.getPosition().y + K.c.getUserData().s / 2 - K.top) > 0.12)) { leave(); say('slip', 4, 1.1); knock(); return; }
    if (B.held || B.koT > 0 || B.limpT > 0) { leave(); go('fall'); return; }
    if (hyp(p.x - K.x, p.y - K.y) > 0.6 && K.t > (K.kind === 'floor' ? 2.6 : 1.2) && !K.up) { leave(); knock(); return; }
    // ---- what gets him up again
    const N = B.needs, m = social.mate(), hand = sim.grab && !sim.grab.part ? sim.grab.body.getPosition() : null;
    let why = null; if (K.t > 1.4 && !K.up) {
      if (B.wantBall > T || B.wantProp || sim.wantFight > T || !K.nap && eater.best(false)) why = 'asked'; else if (hand && hyp(hand.x - p.x, hand.y - p.y) < 2.6) why = 'look';
      else if (m && (m.B.held && m.B.heldT > 0.3 || m.B.st === 'down') && B.sawHeld !== m.B.heldN && sim.bond.v > -0.2 && !K.nap) why = 'friend';
      else if (N.rest < 0.1 && K.t > 5) why = 'rested'; else if (N.fun > 0.85 && N.rest < 0.5) why = 'bored'; else if (K.t > (K.nap ? 45 : K.long)) why = 'enough';
      if (!K.nap && K.t > 5 && K.rest0 > 0.6 && N.rest > 0.4 && B.fear < 0.2) { K.nap = true; say('dozeOff', 1, 1.8); }
      if (K.nap && (B.fear > 0.5 || why)) { if (B.fear > 0.5 || why !== 'rested') say('wake', 2, 1.4); K.nap = false; if (B.fear > 0.5) why = 'fright'; }
    }
    if (K.rest0 === undefined) K.rest0 = N.rest;
    if (why) {
      K.up = K.t;
      if (K.kind === 'floor') { leave(); B.gentleUp = true; B.downT = 0; B.slumps = 0; go('down'); return; }
      if (K.kind === 'edge') { const L = K.L, o = ego.drop > L.y - 0.1 && Math.random() < 0.6 ? dropAhead(d, p.x) : null; leave(); if (o) { B.plant = [plantHere(0), plantHere(1)]; leap(o, d, null); return; } standFromEdge(L); return; }
    }
    // ---- holding the pose
    const u = ease(K.t / 0.85), s = K.up ? ease((K.t - K.up) / 0.5) : 0; let tx = lerp(K.from.x, K.x, u), ty = lerp(K.from.y, K.y, u) + (K.kind === 'crate' ? 0.07 * Math.sin(Math.PI * u) : 0);
    if (K.up) { tx = lerp(K.x, K.x + d * 0.34, s); ty = lerp(K.y, K.g + HIP_H - 0.05, s); }
    const v = man.pelvis.b.getLinearVelocity(), fy = clamp(M * (GRAV * 0.92 + 95 * (ty - p.y) - 16 * v.y), 0, M * GRAV * 1.8), fx = clamp(M * (85 * (tx - p.x) - 15 * v.x), -M * 7, M * 7);
    for (const q of [man.pelvis, man.chest]) q.b.applyForce(V(fx / 2, fy / 2), q.b.getWorldCenter(), true); if (K.c) K.c.applyForce(V(0, -fy * 0.5), K.c.getWorldCenter(), true);
    const breathe = 0.02 * Math.sin(T * 1.6), slump = K.nap ? 0.3 : 0.1 * N.rest, back = K.kind === 'floor' ? -0.22 : 0.04, tc = (K.up ? 0.25 * (1 - s) : back + slump) + breathe + (K.t < 0.85 ? 0.35 * Math.sin(Math.PI * u) : 0);
    upright(man.pelvis, K.kind === 'floor' ? -0.15 : 0.02, 420, 36, 200); upright(man.chest, tc, 420, 38, 220); drive(man.jWaist, -tc * 0.6, 0.5, 12);
    if (K.nap) drive(man.jNeck, 0.1 - 0.75 * (0.75 + 0.25 * Math.sin(T * 1.6)), 0.35, 6); else { B.look = m && Math.abs(m.B.com.x - p.x) < 5 && T % 7 < 3 ? { x: m.headPos().x, y: m.headPos().y } : sim.pointer.active && hyp(sim.pointer.x - p.x, sim.pointer.y - p.y) < 4 ? { x: sim.pointer.x, y: sim.pointer.y } : { x: p.x + f * 3, y: p.y + 0.5 + 0.4 * Math.sin(T * 0.5) }; gazeNeck(); }
    for (const i of [0, 1]) {
      const swing = K.nap ? 0 : 0.24 * Math.sin(T * 2.6 + i * 2.4) * (ego.thrill ? 1.6 : 0.8);
      if (K.up || K.kind === 'crate' && K.t < 0.5) { const x = (K.up ? K.x + d * 0.4 : K.from.x) + d * (i ? -0.02 : 0.1); legTo(i, x, K.g + ANKLE, 0.7, 0); }
      else if (K.kind === 'floor') { const x = K.x + d * (0.52 + i * 0.12); if (K.t < 1.5) { leg(i, 1.5 * u, -1.15 * u, 0.35, 12); pull(man.legs[i].ft, 0, 0, lerp(K.from.x, x, u), K.g + ANKLE + 0.06 * Math.sin(Math.PI * u), 800, 40, 170); } else legTo(i, x, K.g + ANKLE, 0.5, 0); }      // feet out in front, and down he goes
      else leg(i, 1.45 - i * 0.08, -1.3 + swing, 0.5, 10);
      if (K.kind === 'floor' && !K.nap) armTo(i, p.x - f * (0.2 + i * 0.07), K.g + 0.06, 0.5, 30);      // propped up on his hands
      else { const k = kneePos(i); armTo(i, lerp(p.x, k.x, 0.55), lerp(p.y, k.y, 0.55) + 0.09, 0.45, 25); }
    }
    if (!K.nap && K.t > 3 && !(K.said > T)) { K.said = T + rand(9, 16); const beside = m && m.B.sitting && Math.abs(m.B.com.x - p.x) < 1.4; say(beside ? 'sitTogether' : 'muse', 0, 2); }
    if (K.up && s >= 1) { leave(); toStand(false); B.sure = 0.5; setAct('idle', rand(0.5, 1)); }
  }
  /* sitting on an edge: swing the legs back in and get up facing the room */
  function standFromEdge(L) { const c = asBlock(L), d = -L.out; setFacing(d); B.refY = L.y; go('vault'); B.vl = { c, d, then: null, mount: true, way: 'mount', row: [{ c, x: c.getPosition().x }], far: 0, g: L.y - 0.6, x: c.getPosition().x, spot: c.getPosition().x - d * 0.02, ph: -1, n: -1, hands: [null, null], feet: [null, null], plan: ['knee', 2], quiet: true }; for (const q of man.parts) ghost(q, true); vaultPhase(0); }
  function spring(vx, vy) { for (const m of man.parts) m.b.setLinearVelocity(V(vx, vy)); B.crouch = 0; B.hop = 0.7; B.hopBall = null; B.ledgeCd = 0.8; go('fall'); }
  /* somebody's just shouted BOO behind him */
  man.startle = d => { if (!(B.st === 'stand' && B.rise >= 1 || B.st === 'sit') || B.held) return false; B.sitting = null; if (B.act.ball) B.act.ball = null; dropBalloons(); scare(1); B.joy = 0; B.anger = Math.min(1, B.anger + 0.12 * ego.spat); say('startled', 4, 1.3); spring(d * 0.8, 2.3); return true; };
  function nextAct(interesting, pel) {
    const st = onStairs(pel.x, 0.1, -0.1), top = st ? (st.y || 0) + Math.round(Math.abs(st.x1 - st.x0) / STEP_RUN) * STEP_RISE : 0;
    if (st ? Math.abs(B.plant[0].y - B.plant[1].y) > 0.1 || B.refY < top - 0.1 && B.refY > (st.y || 0) + 0.05 : Math.abs(B.plant[0].y - B.plant[1].y) > 0.1 && ARENA.stairs.length) {
      const s = st || ARENA.stairs.slice().sort((a, b) => Math.abs((a.x0 + a.x1) / 2 - pel.x) - Math.abs((b.x0 + b.x1) / 2 - pel.x))[0], up = man.f === s.up, to = up ? s.high : s.low; setAct('walk', 9, { x: rand(to[0], to[1]), v: 0.85 }); return;   // stairs are no place to dawdle
    }
    const toy = B.anger > 0.55 && findBall();
    if (toy && B.anger > 0.55 && B.throws > 1 && Math.random() < 0.6) { goForBall(toy); return; }
    if (B.anger > 0.55 && B.throws > 1) { B.anger *= 0.4; setAct('fist', 1.7); face2(sim.pointer.x); say('fist', 2, 1.8); return; }
    if (B.dizzy > 0.5) { setAct('idle', 1); return; }
    if (boxedIn()) { escape(); return; }
    if (!(B.nextMuse > sim.time)) { if (B.nextMuse) say('muse', 0, 2); B.nextMuse = sim.time + rand(9, 18) / ego.talk; }
    if (B.bal.length && B.balT > 22 && Math.random() < 0.4) { say('bye', 2, 1.5); dropBalloons(1); setAct('wave', 1.4); return; }
    wants.choose();
  }

  /* ====================================================================
     IN THE AIR  (thrown, dropped, dangling from the cursor, tripping)
     ==================================================================== */
  function predict() {
    let x = B.com.x, y = B.com.y, vx = B.v.x, vy = B.v.y; const h = 0.05;
    for (let t = 0; t < 1.3; t += h) {
      const nx = x + vx * h, ny = y + vy * h - GRAV * h * h / 2; vy -= GRAV * h;
      const r = rayHit(x, y, nx, ny);
      if (r) return { t: t + h * r.f, x: r.x, y: r.y, nx: r.nx, ny: r.ny, v: hyp(vx, vy), vy };
      x = nx; y = ny;
    }
    return null;
  }
  function findLedge() {
    if (B.cling || B.leap) return null;
    if (B.ledgeCd > 0 || B.limpT > 0 || B.koT > 0 || B.tr || (B.bal.length && !B.jumping)) return null;
    if (B.held && (B.heldT < 0.35 || B.speed > 2.5)) return null;
    const s = shoulderPos();
    for (const L of LEDGES) {
      const out = (man.chest.b.getWorldCenter().x - L.x) * L.out, d = hyp(L.x - s.x, L.y - s.y);
      if (out < -0.12 || d > ARM + (B.slipOff > 0 ? 0.6 : 0.32) || s.y - L.y > (B.slipOff > 0 ? 1.0 : 0.45)) continue;
      if (B.speed > 8.5 || (B.v.y > 1.2 && !B.jumping && !B.held)) continue;
      if (!B.held && B.anyTouch && B.v.y > -0.4 && pos(man.pelvis).y > L.y - 0.1 && !(B.slipOff > 0)) continue;   // just lying on top
      const g = groundAt(s.x + L.out * 0.05, s.y, 3); if (g && pos(man.pelvis).y - g.y < 0.75 && !B.jumping) continue;
      return L;
    }
    return null;
  }
  function grip(i, L) {
    const h = handPos(i), T = V(L.x - L.out * (0.035 + 0.07 * i), L.y + 0.03);
    const j = world.createJoint(planck.MouseJoint({ maxForce: 3000, frequencyHz: 16, dampingRatio: 1 }, ground, man.arms[i].fa.b, h));
    j.setTarget(T); B.grips[i] = { j, T, age: 0 };
    ghost(man.arms[i].fa, true); ghost(man.arms[i].ua, true);
  }
  function releaseGrips(i) {
    for (const k of i === undefined ? [0, 1] : [i]) if (B.grips[k]) { world.destroyJoint(B.grips[k].j); B.grips[k] = null; }
  }
  /* segments only become solid again once they're clear of the geometry */
  function unghost() {
    if (B.noRim > 0) { for (const p of man.parts) overCrate(p, true); } else if (B.st !== 'vault') for (const p of man.parts) if (p.over) {
      const t = tips[p.kind]; let clear = true;
      for (const k of [0, 0.5, 1]) { const w = at(p, 0, lerp(t[0], t[1], k)); for (const b of sim.props) { const u = b.getUserData(); if (!u.crate && !u.tramp) continue; const l = b.getLocalPoint(w), e = t[2] * 0.7; if (Math.abs(l.x) < (u.hw || u.s / 2) + e && Math.abs(l.y) < (u.hh || u.s / 2) + e) clear = false; } }
      if (clear) overCrate(p, false);
    }
    for (const p of man.parts) if (p.ghost && !(B.st === 'stand' && (p.kind === 'ft' || p.kind === 'sh') && B.plant[p.side].sw)) {
      const t = tips[p.kind]; let clear = true;
      for (const k of [0, 0.5, 1]) {
        const w = at(p, 0, lerp(t[0], t[1], k));
        for (const s of SOLIDS) if (w.x > s.x0 - t[2] * 0.8 && w.x < s.x1 + t[2] * 0.8 && w.y > s.y0 - t[2] * 0.8 && w.y < s.y1 + t[2] * 0.5) clear = false;
      }
      if (clear) ghost(p, false);
    }
  }

  function fall(dt) {
    const f = man.f, T = sim.time, s = shoulderPos();
    B.jumping = Math.max(0, (B.jumping || 0) - dt); B.noStand = Math.max(0, (B.noStand || 0) - dt); B.hop = Math.max(0, (B.hop || 0) - dt);
    B.ropeCd = Math.max(0, (B.ropeCd || 0) - dt); if (B.ropeJump && B.t > (B.ropePlan && B.ropePlan.hop ? 1.5 : 1)) B.ropeJump = B.ropePlan = null; if (roper.snatch()) return;
    const alive = B.limpT <= 0 && B.koT <= 0;
    const airborne = !B.anyTouch; if (B.t < 0.02) B.peak = B.com.y; B.peak = Math.max(B.peak || 0, B.com.y);
    B.airT = airborne ? B.airT + dt : 0;

    if (B.slump > 0) {
      B.slump -= dt; if (!B.held) for (const p of man.parts) p.b.applyForce(V(B.slumpDir * p.mass * 7, p.mass * (B.slumpProp ? 5 : 2)), p.b.getWorldCenter(), true);
      const q = B.slumpProp; if (q && sim.props.includes(q) && B.speed < 3) q.applyForce(V(-B.slumpDir * (q.getMass() * 9 + 25), 0), q.getWorldCenter(), true);
    }
    if (B.dropping && (B.dropping.t -= dt) < 0) B.dropping = null;
    if (bounce(dt)) return;
    // --- going over an edge: kill the outward drift with the last of the footing,
    //     so he drops close to the wall where his hands can still find the corner
    if (B.slipOff > 0) {
      B.slipOff -= dt; const vo = B.v.x * B.slipDir;
      if (alive && !B.held && vo > 0.12 && pos(man.pelvis).y > 1.2) for (const p of [man.pelvis, man.chest]) p.b.applyForce(V(-B.slipDir * Math.min(9 * vo, 5.5) * M / 2, 0), p.b.getWorldCenter(), true);
    }
    // --- grab a ledge on the way past
    const L = alive && findLedge();
    if (L) {
      if (man.f !== -L.out) setFacing(-L.out);
      scare(1); B.look = { x: L.x, y: L.y };
      for (const i of [0, 1]) {
        const tx = L.x - L.out * (0.035 + 0.07 * i), ty = L.y + 0.04, h = handPos(i);
        ghost(man.arms[i].fa, true);
        armTo(i, tx, ty, 1, 220);
        if (hyp(h.x - tx, h.y - ty) < (hyp(s.x - L.x, s.y - L.y) < 0.36 ? 0.45 : 0.13)) {
          grip(i, L); B.ledge = L; B.climb = -1; B.hangT = 0; go('hang');
          if (!B.jumping) say('caught', 4, 1.5); sim.events.push({ type: 'grip', x: tx, y: ty }); B.jumping = 0; return;
        }
      }
      for (const i of [0, 1]) leg(i, 0.5 + 0.5 * Math.sin(T * 12 + i * 3), -0.8, 0.4);
      drive(man.jWaist, 0, 0.5); drive(man.jNeck, 0.3, 0.6); return;
    }

    if (!alive) { for (const o of joints) limp(o, 0.035); }
    else if (B.held) dangle(dt);
    else if (social.air(dt)) { /* reaching for, or hanging off, the other one */ }
    else if (!(B.hop > 0) && drift(dt)) { /* under a balloon */ }
    else {
      if (!B.pred || (B.predN = (B.predN || 0) + 1) % 4 === 0) B.pred = predict();
      const P = B.pred, feetFirst = Math.abs(wrap(B.pp)) < 0.65 && Math.abs(B.cp) < 0.8;
      const tImp = P ? Math.max(0, P.t - 0.5 / Math.max(P.v, 1)) : 9;
      const tipping = B.trip || Math.abs(B.cp) > 0.6;
      if (P && P.ny > 0.6 && feetFirst && !B.trip) {
        // legs reach for the ground and stay springy
        B.mode = 'legs';
        const near = tImp < 0.3;
        if (B.dropping && pos(man.pelvis).y - B.dropping.o.y > 1.5) for (const i of [0, 1]) leg(i, 1.1 + i * 0.2, -1.5, 0.8, 16);      // tuck the feet over the edge
        else for (const i of [0, 1]) leg(i, near ? 0.3 + i * 0.12 : 0.7 + 0.35 * Math.sin(T * 9 + i * Math.PI), near ? -0.42 : -0.9, near ? 0.8 : 0.4, 14);
        if (B.hop > 0 && sim.props.includes(B.hopBall)) {
          const q = B.hopBall.getPosition(); B.look = { x: q.x, y: q.y }; for (const i of [0, 1]) armTo(i, q.x + (i ? 0.1 : -0.1), q.y, 0.9, 60);
        } else for (const i of [0, 1]) arm(i, 1.5 + (i ? 0.5 : -0.4) + Math.sin(T * 14 + i * 2) * 0.35, 0.4, 0.4, 14);
        drive(man.jWaist, -0.15, 0.6); if (!(B.hop > 0)) B.look = { x: P.x, y: P.y };
      } else if (P && tImp < (tipping ? 0.6 : 0.42)) {
        // brace: get the hands between me and whatever is coming
        B.mode = 'brace'; B.look = { x: P.x, y: P.y };
        for (const i of [0, 1]) {
          let tx, ty;
          if (P.ny > 0.6) {
            const side = Math.sign(Math.sin(-man.chest.b.getAngle())) || f;
            tx = s.x + side * (0.2 + i * 0.12) + B.v.x * 0.1; const g = groundAt(tx, s.y + 0.1, 3); ty = (g ? g.y : P.y) + 0.05;
          } else { tx = P.x + P.nx * 0.06; ty = s.y + B.v.y * tImp * 0.6 + (i ? -0.12 : 0.14); }
          if (man.arms[i].fa.touch) { drive(man.arms[i].jS, man.f * man.arms[i].jS.j.getJointAngle(), 0.35, 4); drive(man.arms[i].jE, 1.1, 0.3, 5); }  // give, absorb
          else armTo(i, tx, ty, 0.85, 45);
        }
        for (const i of [0, 1]) leg(i, 0.5 + i * 0.35, -0.7 - i * 0.3, 0.35);
        drive(man.jWaist, -0.3, 0.5); drive(man.jNeck, B.cp > 0 ? 0.4 : -0.5, 1);   // chin away from the floor
      } else {
        // nothing to hold on to: flail
        B.mode = 'flail';
        const w = clamp(B.speed * 1.6, 5, 13);
        for (const i of [0, 1]) {
          spin(man.arms[i].jS, (i ? -1 : 1) * w, 0.3); drive(man.arms[i].jE, 0.5 + 0.4 * Math.sin(T * 10 + i), 0.3);
          leg(i, 0.6 + 0.6 * Math.sin(T * 9 + i * Math.PI), -0.8 + 0.5 * Math.cos(T * 9 + i * Math.PI), 0.35);
        }
        drive(man.jWaist, -0.1 + 0.15 * Math.sin(T * 6), 0.4); if (P) B.look = { x: P.x, y: P.y };
      }
      if (B.mode !== 'brace') drive(man.jNeck, 0.1, 0.5);
      if (airborne && !B.trip) {  // a cat he is not, but he tries to get his feet under him
        upright(man.chest, 0.1, 26, 5, 20); upright(man.pelvis, 0.1, 18, 4, 14);
      }
      if (B.airT > 0.3 && B.speed > 5.5 && !B.dropping) { scare(1); say('thrown', 3, 1.4); }
    }

    // --- did I land on my feet?
    const pel = pos(man.pelvis), g = groundAt(pel.x, pel.y, 1.1);
    const feet = B.footDown[0] || B.footDown[1];
    if (alive && feet && g && !(B.noStand > 0) && !(B.dropping && Math.abs(g.y - B.dropping.o.y) > 0.3) && Math.abs(B.cp) < (B.held ? 0.9 : 0.6) && Math.abs(B.pp) < 0.8 && pel.y - g.y > 0.5 && B.v.y > (B.dropping ? -8 : -6.2) && B.v.y < 1.5 && !B.jumping) {
      const mid = (anklePos(0).x + anklePos(1).x) / 2;
      if (Math.abs(B.com.x + B.v.x * 0.3 - mid) < 0.7) {
        const hard = -B.v.y, D = B.dropping; B.dropping = null; if (D) B.softLand = sim.time + 0.3;
        if (D) for (const p of man.parts) { const v = p.b.getLinearVelocity(); p.b.setLinearVelocity(V(v.x * 0.35, v.y)); }     // he meant to land here, so he sticks it
        toStand(false);
        if (D) { B.crouch = clamp(hard * 0.07, 0, 0.4); if (D.then && Math.random() < 0.8) resume(D.then); else setAct('idle', rand(0.7, 1.4)); return; }
        if (hard > 2) { B.crouch = clamp(hard * 0.06, 0, 0.36); B.stagger = 0.4; }
        if (!B.held && B.released && sim.time - B.released < 1 && B.relSpeed < 1.6) { say('gentle', 1, 1.2); B.relief = 1; }
        return;
      }
    }
    // --- or on everything else?
    if (B.bed && B.speed < 0.9 && !B.held && alive && B.offTramp <= 0) { B.tr = { b: B.bed, n: 9, plan: 0, was: true, T: 1 }; }
    B.restT = (B.anyTouch && B.speed < 1.4 && !B.held && !(B.slipOff > 0) && !(B.slump > 0) && !B.dropping) ? (B.restT || 0) + dt : 0;
    if (B.restT > 0.18) {
      B.downT = clamp(0.3 + B.worst * 0.11, 0.35, 1.6) * ego.lie; if (social.mate()) B.downT = Math.max(B.downT, 0.6);      // give the other one a chance to come over
      go('down'); S.falls++; if (B.worst > 3) say('groan', 1, 1.6); B.restT = 0;
    }
  }

  /* hanging from the cursor */
  function dangle(dt) {
    const T = sim.time, h = B.held, f = man.f, gp = sim.grab.point();
    const calm = B.heldT > 3.5 && B.speed < 1;
    const kick = calm ? 0.12 : clamp(0.35 + B.speed * 0.12, 0, 0.9), w = calm ? 2 : 9;
    for (const i of [0, 1]) {
      if (!(h.side === i && (h.kind === 'ft' || h.kind === 'sh' || h.kind === 'th'))) leg(i, 0.25 + kick * Math.sin(T * w + i * Math.PI), -0.5 + kick * 0.8 * Math.cos(T * w + i * Math.PI), calm ? 0.15 : 0.3);
      else { limp(man.legs[i].jH, 0.1); limp(man.legs[i].jK, 0.08); limp(man.legs[i].jA, 0.1); }
      const myArm = h.side === i && (h.kind === 'ua' || h.kind === 'fa');
      if (myArm) { drive(man.arms[i].jE, 0.3, 0.2); limp(man.arms[i].jS, 0.1); }
      else if (calm) arm(i, 0.1, 0.3, 0.12);
      else if (h.kind === 'ua' || h.kind === 'fa' || h.kind === 'head' || (h.kind === 'chest')) armTo(i, gp.x, gp.y + (i ? 0.02 : -0.03), 0.5, 25);       // hold on to the hand holding me
      else if (B.speed < 2.5 && (Math.floor(T * 0.6) % 2)) armTo(i, gp.x, gp.y, 0.45, 15);                                       // curl up toward the trapped leg
      else arm(i, 2.6 + 0.5 * Math.sin(T * 8 + i * 2.5), 0.4, 0.3);
    }
    drive(man.jWaist, (h.kind === 'ft' || h.kind === 'sh') && !calm ? -0.5 : 0, 0.4); drive(man.jNeck, 0.1, 0.5);
    if (h.kind === 'head') for (const p of [man.chest]) upright(p, 0, 20, 6, 15);
    B.look = { x: sim.pointer.x, y: sim.pointer.y };
    scare(calm ? 0.1 : 0.7);
    const v = B.v.x; if (Math.sign(v) !== B.lastV && Math.abs(v) > 1.6) { B.shake += 0.3; B.lastV = Math.sign(v); }
    if (B.shake > 1.5) { say('shake', 3, 1.2); B.dizzy = Math.max(B.dizzy, 2); B.shake = 0.4; }
    if (B.heldT > 4.2 && B.speed < 1 && !(B.saidLong > sim.time)) { B.saidLong = sim.time + 7; say(Math.abs(wrap(B.cp)) > 2 ? 'heldUpside' : 'heldLong', 2, 2.2); }
  }

  /* ---------- flat out ---------- */
  function downState(dt) {
    const T = sim.time;
    for (const o of joints) limp(o, B.koT > 0 ? 0.03 : 0.06);
    if (B.koT <= 0 && B.t > 0.4) drive(man.jNeck, 0.15 * Math.sin(T * 3), 0.25, 4);
    if (B.held || (!B.anyTouch && B.v.y < -1.5)) { go('fall'); return; }
    // sliding off an edge?
    if (B.speed > 0.6 && findLedge()) { go('fall'); return; }
    if (B.koT <= 0 && B.t > 0.5 && social.waiting()) { const c = pos(man.chest); armTo(1, c.x + 0.1, c.y + 0.5, 0.5, 30); return; }
    if (B.t > (social.hand() ? Math.min(B.downT, 0.5) : B.downT) && B.koT <= 0 && B.speed < 0.8 && B.anyTouch) startGetup();
  }

  /* ====================================================================
     GETTING UP — a chain of poses with hands and feet planted on the floor
     ==================================================================== */
  function startGetup() {
    const p0 = pos(man.pelvis), gr = groundAt(p0.x, p0.y, 3);
    B.tries = sim.time - (B.lastTry || -9) < 3.2 ? (B.tries || 0) + 1 : 0; B.lastTry = sim.time;
    // hips propped up high (legs up a wall, draped over a ball): slide off first
    const propped = gr && p0.y - gr.y > 0.42 && Math.abs(B.cp) > 0.9;
    if ((propped && B.slumps < 4) || (B.tries >= 2 && !B.slumps)) {
      B.slumps++;
      const L = rayHit(p0.x, p0.y, p0.x - 1.3, p0.y, false), R = rayHit(p0.x, p0.y, p0.x + 1.3, p0.y, false);
      B.slumpDir = L && !R ? 1 : R && !L ? -1 : L && R ? (L.f > R.f ? -1 : 1) : pick([-1, 1]);
      // lying on a prop? wriggle off one side and shove it out the other
      const under = man.parts.map(p => p.touch).find(b => b && b.isDynamic()); B.slumpProp = null;
      if (under) {
        const q = under.getPosition(); B.slumpProp = under; B.slumpDir = Math.sign(B.com.x - q.x) || 1;
        if (rayHit(B.com.x, p0.y, B.com.x + B.slumpDir * 0.9, p0.y, false)) B.slumpDir *= -1;
        if (B.slumps >= 3) B.slumpDir *= -1; say('push', 2, 1);
      }
      B.slump = 0.55; B.trip = true; B.noStand = 0.5; B.effort = 0.5; go('fall'); return;
    }
    B.slumps = 0; go('getup'); B.gu = { phase: null, t: 0, bad: 0 }; B.worst = 0;
    if (Math.abs(B.cp) < 0.75) guPhase('lean');
    else if (B.cp > 0) guPhase('press');
    else if (Math.random() < 0.4) { setFacing(-man.f); B.pp = pitchOf(man.pelvis); B.cp = pitchOf(man.chest); say('roll', 1, 1.2); guPhase('rollover'); }
    else guPhase('tuck');
  }
  function gy(x) { const p = pos(man.pelvis), g = groundAt(x, Math.max(p.y, pos(man.chest).y) + 0.35, 2.2); return g ? g.y : null; }
  function guPhase(name) {
    const G = B.gu, f = man.f, p = pos(man.pelvis), s = shoulderPos(), g0 = gy(p.x) ?? p.y - 0.1;
    G.phase = name; G.t = 0; G.g = g0; G.from = { x: p.x, y: p.y, pp: B.pp, cp: B.cp };
    const slow = (1 + clamp(B.dizzy * 0.12, 0, 0.5)) * (social.hand() ? 0.68 : 1);
    const hand = (i, x) => { const y = gy(x); G.hands = G.hands || [null, null]; G.hands[i] = y === null || Math.abs(y - g0) > 0.45 ? null : { x, y: y + 0.05 }; };
    const foot = (i, x) => { G.feet = G.feet || [null, null]; const y = gy(x); G.feet[i] = y === null || Math.abs(y - g0) > 0.4 ? null : { x, y: y + ANKLE }; };
    const to = (x, y, pp, cp, dur) => { G.to = { x, y: g0 + y, pp, cp }; G.dur = dur * slow; };
    G.legs = null; G.knee = false;
    switch (name) {
      case 'rollover': G.hands = null; G.feet = null; G.legs = [[0.3, -0.5], [0.1, -0.3]]; to(p.x, 0.12, 1.5, 1.5, 0.5); break;
      // face down: hands under the shoulders, press the chest up
      case 'press': hand(0, s.x + f * 0.05); hand(1, s.x + f * 0.13); G.feet = null; G.legs = [[0.05, -0.15], [0.0, -0.1]]; to(p.x, 0.13, 1.32, 1.0, 0.62); B.effort = 0.8; break;
      // hips back, knees under: all fours
      case 'fours': { const hx = G.hands && G.hands[0] ? G.hands[0].x : s.x; to(hx - f * 0.46, 0.47, 1.25, 1.25, 0.55); foot(0, hx - f * 0.84); foot(1, hx - f * 0.78); for (const F of G.feet) if (F) F.y += 0.07; G.knee = true; B.effort = 0.6; break; }
      // one foot forward, one hand still on the floor
      case 'lunge': { foot(0, p.x + f * 0.24); foot(1, p.x - f * 0.36); if (G.feet[1]) G.feet[1].y += 0.07; if (G.hands) G.hands[0] = null; G.onKnee = true; to(p.x + f * 0.05, 0.53, 0.75, 0.75, 0.5); break; }
      // on the back: knees up, hands behind, sit
      case 'tuck': hand(0, p.x - f * 0.3); hand(1, p.x - f * 0.38); foot(0, p.x + f * 0.46); foot(1, p.x + f * 0.36); to(p.x, 0.1, -0.75, -0.55, 0.6); B.effort = 0.8; break;
      // rock forward over the feet, hands pushing beside the hips
      case 'lean': hand(0, p.x - f * 0.12); hand(1, p.x - f * 0.2); foot(0, p.x + f * 0.36); foot(1, p.x + f * 0.26); to(p.x + f * 0.03, 0.14, 0.1, 0.65, 0.4); break;
      // squat, hands catching the floor in front
      case 'squat': { const fx = G.feet && G.feet[1] ? G.feet[1].x : p.x + f * 0.2; hand(0, fx + f * 0.36); hand(1, fx + f * 0.28); to(fx - f * 0.1, 0.4, 0.75, 1.0, 0.45); B.effort = 0.5; break; }
    }
    G.startHands = [0, 1].map(i => { const h = handPos(i); return { x: h.x, y: h.y }; });
    G.startFeet = [0, 1].map(i => { const h = anklePos(i); return { x: h.x, y: h.y }; });
  }
  function getup(dt) {
    const G = B.gu, f = man.f, pel = pos(man.pelvis), T = sim.time;
    if (B.koT > 0) { go('down'); return; }
    G.t += dt; G.bad = B.anyTouch ? 0 : G.bad + dt;
    if (G.bad > 0.3) { go('fall'); return; }
    const u = ease(G.t / G.dur), to = G.to, fr = G.from;
    const tx = lerp(fr.x, to.x, u), ty = lerp(fr.y, to.y, u), pp = fr.pp + wrap(to.pp - fr.pp) * u, cp = fr.cp + wrap(to.cp - fr.cp) * u;
    if (B.held && hyp(pel.x - tx, pel.y - ty) > 0.3) { go('fall'); return; }
    if (hyp(pel.x - tx, pel.y - ty) > 0.6) { B.downT = 0.35; go('down'); return; }

    const v = man.pelvis.b.getLinearVelocity();
    const sup = G.phase === 'rollover' ? 0.3 : G.phase === 'press' || G.phase === 'tuck' || G.phase === 'lean' ? 0.62 : 0.9;
    const fy = clamp(M * (GRAV * sup * clamp(G.t * 5, 0, 1) + 85 * (ty - pel.y) - 13 * v.y), -M * 3, M * GRAV * 1.7), fx = clamp(M * (80 * (tx - pel.x) - 13 * v.x), -M * 7, M * 7);
    man.pelvis.b.applyForce(V(fx * 0.65, fy * 0.55), man.pelvis.b.getWorldCenter(), true);
    man.chest.b.applyForce(V(fx * 0.35, fy * 0.45), man.chest.b.getWorldCenter(), true);
    upright(man.pelvis, pp, 330, 30, 170); upright(man.chest, cp, 380, 34, 210);
    drive(man.jWaist, -wrap(cp - pp), 0.6, 12);
    drive(man.jNeck, clamp(cp * 0.45, -0.6, 0.6), 0.7, 9);

    for (const i of [0, 1]) {
      const k = ease(G.t / 0.28), H = G.hands && G.hands[i], S = G.startHands[i];
      const help = i === 1 && G.phase !== 'press' && G.phase !== 'rollover' ? social.hand() : null;
      if (help && hyp(help.x - shoulderPos().x, help.y - shoulderPos().y) < 0.75) armTo(1, help.x, help.y, 0.9, 80);
      else if (H) {
        const lift = 0.1 * Math.sin(Math.PI * k) * (hyp(S.x - H.x, S.y - H.y) > 0.1 ? 1 : 0);
        armTo(i, lerp(S.x, H.x, k), lerp(S.y, H.y, k) + lift, 1, 110);
      } else if (G.onKnee && i === 0) { const kn = kneePos(0); armTo(0, kn.x, kn.y + 0.07, 0.8, 60); }
      else arm(i, 0.6, 0.9, 0.3);
      const F = G.feet && G.feet[i], Q = G.startFeet[i];
      if (F) {
        const k2 = ease(G.t / (G.dur * 0.8)), step = hyp(Q.x - F.x, Q.y - F.y) > 0.12 ? 0.1 : 0;
        const ax = lerp(Q.x, F.x, k2), ay = lerp(Q.y, F.y, k2) + step * Math.sin(Math.PI * k2);
        legTo(i, ax, ay, 0.45, G.knee || (G.phase === 'lunge' && i === 1) ? -0.75 : 0);
        pull(man.legs[i].ft, 0, 0, ax, ay, 700, 40, 130, man.pelvis);
      } else if (G.legs) leg(i, G.legs[i][0], G.legs[i][1], 0.4, 8);
      else leg(i, 0.4, -0.6, 0.3, 8);
    }
    if (G.t > G.dur + 0.06) {
      const next = { rollover: 'press', press: 'fours', fours: 'lunge', lunge: 'done', tuck: 'lean', lean: 'squat', squat: 'done' }[G.phase];
      if (next !== 'done') guPhase(next);
      else if (pel.y - G.g < 0.27) { B.downT = 0.3; go('down'); }
      else {
        toStand(true); B.handsOnKnee = true;
        B.upAt = sim.time; B.effort = 0.5; B.afterUp = true;
      }
    }
  }

  /* ====================================================================
     HANGING AND CLIMBING
     ==================================================================== */
  function hang(dt) {
    const L = B.ledge, T = sim.time, f = -L.out, pel = pos(man.pelvis), out = L.out;
    B.hangT += dt; B.effort = 0.3; B.look = { x: L.x, y: L.y + 0.2 };
    let n = 0;
    for (const i of [0, 1]) {
      const G = B.grips[i];
      if (G) {
        G.age += dt; const h = handPos(i), d = hyp(h.x - G.T.x, h.y - G.T.y);
        if (G.age > 0.12 && d > (G.age < 0.6 ? 0.32 : 0.22)) { releaseGrips(i); B.slipT = 0.5; } else n++;
      } else if (B.climb < 2) {
        B.slipT = (B.slipT || 0) - dt;
        const tx = L.x - out * (0.035 + 0.07 * i), ty = L.y + 0.04, h = handPos(i);
        ghost(man.arms[i].fa, true); armTo(i, tx, ty, 1, 90);
        if (B.slipT <= 0 && hyp(h.x - tx, h.y - ty) < 0.12) { grip(i, L); n++; }
      }
    }
    if (!n && B.climb < 3) { say('slip', 5, 1.3); B.ledgeCd = 0.8; B.climb = -1; go('fall'); return; }
    if (B.climb < 0 && B.letDown > T && B.hangT > 0.75 && n) { B.letDown = 0; releaseGrips(); B.ledgeCd = 2.5; B.climb = -1; B.ropeCd = 1.5; say('lowerGo', 2, 1.1); go('fall'); B.softLand = T + 1.2; return; }
    if (B.climb < 0) {                                     // dangling
      const w = B.hangT < 1.2 ? 9 : 3, a = B.hangT < 1.2 ? 0.5 : 0.2;
      for (const i of [0, 1]) { if (B.grips[i]) { limp(man.arms[i].jS, 0.1); drive(man.arms[i].jE, 0.15, 0.5); } leg(i, 0.25 + a * Math.sin(T * w + i * Math.PI), -0.5 + a * Math.cos(T * w + i * Math.PI), 0.3); }
      drive(man.jWaist, 0, 0.4); drive(man.jNeck, 0.45, 0.7);
      // keep the body outside the corner so the head clears it
      for (const [p, k] of [[man.pelvis, 0.22], [man.chest, 0.29]]) { const w = p.b.getWorldCenter(); p.b.applyForce(V(clamp(900 * (L.x + out * k - w.x), -330, 330) - p.b.getLinearVelocity().x * 90, 0), w, true); }
      const clear = (headPos().x - L.x) * out > HEADR * 0.8;
      if (!B.held && (clear || B.hangT > 3) && B.hangT > 0.95 && (B.hangT > 5 || (Math.abs(B.v.x) < 1.1 && Math.abs(B.v.y) < 0.8)) && (n === 2 || B.hangT > 2.5)) { climbPhase(0); say('climb', 3, 1.6); }
      if (B.hangT > 14) { releaseGrips(); B.ledgeCd = 1; say('slip', 5); go('fall'); }
      return;
    }
    // climbing: pull, mantle, knee over, stand
    const C = B.cl; C.t += dt; const u = ease(C.t / C.dur);
    const tx = lerp(C.fx, C.tx, u), ty = lerp(C.fy, C.ty, u);
    if (hyp(pel.x - tx, pel.y - ty) > 0.45) { if (B.held) { releaseGrips(); go('fall'); B.climb = -1; return; } C.t -= dt * 0.9; C.stuck = (C.stuck || 0) + dt; if (C.stuck > 1.2) { releaseGrips(); B.ledgeCd = 1; B.climb = -1; go('fall'); say('slip', 4); return; } }
    const v = man.pelvis.b.getLinearVelocity(), pow = B.climb < 3 ? n / 2 * 0.4 + 0.6 : 1;
    const fy = clamp(M * (GRAV * 0.98 + 90 * (ty - pel.y) - 15 * v.y), 0, M * GRAV * 1.9) * pow, fx = clamp(M * (80 * (tx - pel.x) - 14 * v.x), -M * 8, M * 8);
    for (const p of [man.pelvis, man.chest]) p.b.applyForce(V(fx / 2, fy / 2), p.b.getWorldCenter(), true);
    upright(man.pelvis, lerp(C.pp, C.tpp, u), 300, 30, 160); upright(man.chest, lerp(C.cp, C.tcp, u), 340, 32, 190);
    drive(man.jWaist, -(lerp(C.cp, C.tcp, u) - lerp(C.pp, C.tpp, u)), 0.6, 12); drive(man.jNeck, 0.35, 0.7);
    B.effort = 0.5;
    for (const i of [0, 1]) {
      const hx = L.x - out * (0.035 + 0.07 * i + (B.climb >= 2 ? 0.12 : 0));
      if (B.grips[i]) {   // a servo that only tracks the pose would lock the elbows; aim for where the pull is going
        const s = shoulderPos(), r = ik({ x: s.x + (tx - pel.x) * 0.8, y: s.y + (ty - pel.y) * 0.8 + 0.06 }, B.grips[i].T.x, B.grips[i].T.y, UARM, FARM, -man.f), A = man.arms[i];
        drive(A.jS, man.f * wrap(r.a1 - man.chest.b.getAngle()), 0.35, 14); drive(A.jE, r.bend, 0.5, 14);
      } else if (B.climb >= 2) armTo(i, hx, L.y + 0.05, 0.8, 80);
    }
    if (B.climb === 0) for (const i of [0, 1]) leg(i, 0.7 + 0.6 * Math.sin(T * 8 + i * Math.PI), -1.1 + 0.5 * Math.cos(T * 8 + i * Math.PI), 0.4);
    else if (B.climb === 1) { leg(0, 1.5, -1.9, 0.7); leg(1, 0.2, -0.5, 0.4); }
    else {
      const k = ease(C.t / (C.dur * 0.7));
      legTo(0, L.x - out * 0.34, L.y + ANKLE + 0.06 * (1 - k), 1, 0); pull(man.legs[0].ft, 0, 0, L.x - out * 0.34, L.y + ANKLE + 0.05 * (1 - k), 900, 40, 160, man.pelvis);
      if (B.climb === 3) { legTo(1, L.x - out * 0.14, L.y + ANKLE, 1, 0); pull(man.legs[1].ft, 0, 0, L.x - out * 0.14, L.y + ANKLE + 0.12 * (1 - u), 900, 40, 170, man.pelvis); }
      else leg(1, 0.1, -0.9, 0.5);
    }
    if (C.t > C.dur) {
      if (B.climb < 3) climbPhase(B.climb + 1);
      else { releaseGrips(); B.climb = -1; B.ledgeCd = 1.2; toStand(true); B.handsOnKnee = true; S.climbs++; B.stunt = { t: sim.time, kind: 'climb' }; B.relief = 1.4; B.fear = 0.2; say('climbed', 3, 1.5); B.act.dur = 1.6; }
    }
  }
  function climbPhase(n) {
    const L = B.ledge, o = L.out, p = pos(man.pelvis); B.climb = n;
    const C = B.cl = { t: 0, fx: p.x, fy: p.y, pp: B.pp, cp: B.cp };
    for (const q of man.parts) ghost(q, true);
    if (n === 0) Object.assign(C, { tx: L.x + o * 0.3, ty: L.y - 0.56, tpp: -0.05, tcp: -0.05, dur: 0.85 });
    if (n === 1) Object.assign(C, { tx: L.x + o * 0.22, ty: L.y - 0.06, tpp: 0.35, tcp: 0.85, dur: 0.6 });
    if (n === 2) { Object.assign(C, { tx: L.x - o * 0.03, ty: L.y + 0.3, tpp: 0.8, tcp: 1.15, dur: 0.5 }); say('climb', 2, 1); }
    if (n === 3) { releaseGrips(); Object.assign(C, { tx: L.x - o * 0.2, ty: L.y + 0.46, tpp: 0.6, tcp: 0.95, dur: 0.42 }); }
  }


  /* ---------- what his face is doing ---------- */
  function emote(dt) {
    for (const k of ['limpT', 'koT', 'dizzy', 'pain', 'relief', 'effort', 'joy', 'ledgeCd', 'sad']) B[k] = Math.max(0, B[k] - dt);
    B.hurt = Math.max(0, (B.hurt || 0) - dt * 0.012); if (B.fly && B.st !== 'fall') B.fly = null;
    B.fear = Math.max(0, B.fear - dt * 0.16 * ego.calm); B.anger = Math.max(0, B.anger - dt * 0.03 * ego.cool); B.shake = Math.max(0, B.shake - dt * 0.5);
    B.throwsCool = (B.throwsCool || 0) + dt; if (B.throwsCool > 25) { B.throwsCool = 0; B.throws = Math.max(0, B.throws - 1); }
    let F = 'calm'; const fun = ego.thrill && B.anger < 0.6;
    if (B.koT > 0) F = 'ko';
    else if (B.pain > 0) F = 'pain';
    else if (B.tr) F = 'happy';
    else if (B.dropping) F = B.speed > 4.5 ? 'effort' : 'calm';
    else if (B.st === 'fall' && B.bal.length && !B.held) F = B.fear > 0.6 ? 'scared' : 'happy';
    else if (B.sad > 0 && B.st === 'stand') F = 'sad';
    else if (B.st === 'fall' && !B.held && B.speed > 4) F = fun ? 'whee' : 'scream';
    else if (B.teeter > 0.1) F = fun ? 'whee' : 'scream';
    else if (B.st === 'rope') F = !B.rope ? 'scared' : B.rope.mode === 'walk' ? (Math.abs(B.rope.tilt) > 0.24 ? (fun ? 'whee' : 'scream') : fun ? 'smug' : 'scared') : B.rope.mode === 'swing' ? (B.speed > 1.6 ? (fun ? 'whee' : 'scream') : fun ? 'happy' : 'scared') : 'effort';
    else if (B.st === 'hang') F = B.climb >= 0 ? 'effort' : fun ? 'happy' : B.hangT < 0.5 ? 'scream' : 'scared';
    else if (B.st === 'sit' && B.sitting) F = B.sitting.nap ? 'sleep' : B.fear > 0.45 ? 'scared' : B.joy > 0 ? 'happy' : B.needs.rest > 0.5 ? 'weary' : 'calm';
    else if (B.st === 'down') F = B.dizzy > 0 ? 'dizzy' : 'groan';
    else if (B.effort > 0 && B.st !== 'fall') F = 'effort';
    else if (B.dizzy > 0) F = 'dizzy';
    else if (B.held) F = B.heldT > 3.5 && B.speed < 1 ? 'bored' : B.speed > 4.5 ? (fun ? 'whee' : 'scream') : fun ? 'happy' : 'scared';
    else if (B.act.name === 'fist') F = 'angry';
    else if (B.act.name === 'fight' && B.st === 'stand') F = B.act.mode === 'flee' ? 'scream' : B.act.move ? 'effort' : B.brawl && B.brawl.play ? 'smug' : 'angry';
    else if (B.act.name === 'puffed') F = 'weary'; else if (B.act.name === 'beg') F = 'scared';
    else if (B.act.name === 'cross' || B.act.name === 'tut') F = 'tut';
    else if (B.act.name === 'flex') F = 'smug';
    else if (B.relief > 0) F = 'relief';
    else if (B.fear > 0.45) F = 'scared';
    else if (B.joy > 0) F = 'happy';
    else if (B.anger > 0.3) F = 'angry';
    else if (B.needs.rest > 0.72) F = 'weary';
    else if (B.needs.company > 0.8 || B.needs.pride > 0.88) F = 'sad';
    else if (B.needs.fun > 0.8) F = 'bored';
    B.face = F;
    if (ego.thrill && S.throws && B.flights !== S.throws && B.st === 'stand' && B.rise >= 1 && !B.held && B.dizzy <= 0.3 && LOOSE.has(B.act.name) && B.act.t > 0.4) { B.flights = S.throws; B.afterUp = false; if (B.anger < 0.5 && !B.bal.length) { encore(); return; } }
    if (B.afterUp && B.st === 'stand' && B.rise >= 1) {
      B.afterUp = false; if (B.dizzy <= 0.5) say(B.anger > 0.3 ? 'upAngry' : 'up', 2, 1.5);
      setAct(B.anger > 0.6 ? 'fist' : pick(['rub', 'scratch', 'hips']), 1.5); if (B.act.name === 'fist') { face2(sim.pointer.x); B.anger *= 0.5; }
    }
  }
  function gazeNeck() {
    const h = headPos(), dx = B.look.x - h.x, dy = B.look.y - h.y, el = clamp(Math.atan2(dy, Math.abs(dx) + 0.3), -0.9, 1);
    drive(man.jNeck, man.f * wrap(man.f * el * 0.45 - man.chest.b.getAngle()), 0.7, 9);
  }

  /* Pile up enough props and he can get wedged. If he's been going nowhere for a while, he squirms loose. */
  function wriggle(dt) {
    B.still = B.st === 'fall' && !B.held && !B.bal.length && B.koT <= 0 && B.speed < 0.6 ? (B.still || 0) + dt : 0;
    B.hung = B.st === 'hang' ? (B.hung || 0) + dt : B.st === 'stand' ? Math.max(0, (B.hung || 0) - dt * 3) : B.hung || 0;
    // ages without getting up? if he's jammed inside something solid, let him fall out of it; otherwise squirm
    const flat = (B.st === 'down' || B.st === 'getup' || B.st === 'fall') && !B.held && !B.tr && (!B.bal.length || (B.bal.length < 3 && B.speed < 0.6)) && B.koT <= 0 && !B.cling; B.flat = flat ? (B.flat || 0) + dt : 0;
    if (B.flat > 7) {
      const p = pos(man.pelvis), c = pos(man.chest), h = headPos(), spine = [p, c, h, ...[0.2, 0.4, 0.6, 0.8].map(k => ({ x: lerp(c.x, h.x, k), y: lerp(c.y, h.y, k) })), { x: (p.x + c.x) / 2, y: (p.y + c.y) / 2 }], s = SOLIDS.find(s => spine.some(q => q.x > s.x0 && q.x < s.x1 && q.y > s.y0 + 0.02 && q.y < s.y1 - 0.02));
      if (s) { B.flat = 4; const up = s.kind !== 'platform'; go('fall'); B.noStand = 0.5; B.ledgeCd = 2; for (const q of man.parts) { ghost(q, true); q.b.setLinearVelocity(up ? V(0, 5) : V(0, -2.5)); } return; }
      if (B.flat > 12) { B.flat = 4; B.still = 9; }
    }
    if (B.still < 2 && B.hung < 18) return;
    const d = B.st === 'hang' ? B.ledge.out : pick([-1, 1]); if (B.st === 'hang') { releaseGrips(); B.climb = -1; go('fall'); }
    B.still = B.hung = 0; B.tr = null; B.ledgeCd = 5; B.offTramp = 1.5; B.noRim = 0.9; B.effort = 0.8; say('stagger', 2, 1);
    for (const p of man.parts) p.b.setLinearVelocity(V(d * 2.2, 3));
  }
  const STEP = { stand, fall, down: downState, getup, hang, vault, ladder, sit, rope: dt => roper.step(dt) };
  man.step = (dt, hits) => {
    B.t += dt; if (!B.spot || Math.abs(B.com.x - B.spot.x) > 0.7 || Math.abs(B.com.y - B.spot.y) > 0.5 || B.held || B.tr) B.spot = { x: B.com.x, y: B.com.y, t: sim.time };
    if (man.flipT > 0) { man.flipT = Math.max(0, man.flipT - dt); applyLimits(); }
    sense(dt); wants.live(dt); eater.check(); eater.look(dt);
    for (const h of hits) if (h[0].man === man) B.onHit(...h);
    emote(dt);
    STEP[B.st](dt);
    wriggle(dt);
    if (B.st === 'stand') gazeNeck();
    ballPhysics(dt); balloonPhysics(dt); trampPhysics(dt); social.clingStep(dt);
  };
  man.settle = () => {
    offBed();
    if (B.st !== 'hang' && B.st !== 'ladder' && !(B.st === 'vault' && B.vl.c.edge)) { if (B.grips[0] || B.grips[1]) releaseGrips(); if (B.st !== 'fall' || !findLedge()) unghost(); }
  };
  man.place = (x, y, vx = 0, vy = 0, ang = 0) => {
    sim.release(); releaseGrips(); roper.offAll(); B.ropeJump = null; social.letGoOfHim();
    const c = Math.cos(ang), s = Math.sin(ang), o = { x: pos(man.pelvis).x, y: pos(man.pelvis).y };
    man.f = 1; man.flipT = 0; footShape(1); applyLimits();
    const hipY = LEG + ANKLE, rel = { pelvis: 0, chest: PEL, head: PEL + CHEST, ua: PEL + SHOULDER, fa: PEL + SHOULDER - UARM, th: 0, sh: -THIGH, ft: -LEG };
    for (const p of man.parts) {
      const r = rel[p.kind]; p.b.setTransform(V(x - s * r, y + hipY + c * r), ang); p.b.setLinearVelocity(V(vx, vy)); p.b.setAngularVelocity(0); ghost(p, false); overCrate(p, false);
    }
    Object.assign(B, { limpT: 0, koT: 0, dizzy: 0, pain: 0, worst: 0, trip: false, jumping: 0, airT: 0, climb: -1, ledgeCd: 0, restT: 0, pred: null, crouch: 0, lean: 0, duck: 0, slump: 0, slipOff: 0, noStand: 0, tries: 0, wantBall: 0, kick: null, hop: 0, hopCd: 0, bal: [], tr: null, dropping: null, sitting: null, brawl: null, fly: null, meal: null, hp: 1, sta: 1, sad: 0, noRim: 0, offTramp: 0, floatT: 0, wantProp: null });
    go('fall');
  };
  /* Getting about between levels. Which ledge is the next one on the way from one zone to another, and is it up or down? */
  function wayTo(from, to) {
    const seen = { [from]: null }, queue = [from]; while (queue.length) {
      const z = queue.shift(); if (z === to) { let s = seen[z]; while (s && s.from !== from) s = seen[s.from]; return s; }
      for (const L of LEDGES.slice().sort((a, b) => Math.abs(a.x - B.com.x) - Math.abs(b.x - B.com.x))) {
        const rise = L.y - L.baseY, lad = ladderAt(L); if (L.base === z && seen[L.zone] === undefined && (lad || rise < 1.5 || rise > 1.7 && rise < 2.75)) { seen[L.zone] = { L, up: true, from: z }; queue.push(L.zone); }
        if (L.zone === z && seen[L.base] === undefined && (lad || rise < 3.4)) { seen[L.base] = { L, up: false, from: z }; queue.push(L.base); }
      }
    } return null;
  }
  /* go to somebody, or something, by whatever mixture of walking, ladders, climbing and dropping it takes */
  man.comeTo = o => {
    const p = pos(man.pelvis), q = o.B.com, mine = zone(p.x, p.y), his = zone(q.x, q.y); if (['toLadder', 'toLedge', 'jump', 'hopDown', 'ponder', 'push', 'toDrop', 'lower', 'toRope'].includes(B.act.name)) return;
    if (mine === his) { setAct('walk', 8, { x: q.x - Math.sign(q.x - p.x) * 0.9, v: 1.35, out: true }); return; }
    const line = roper.options().filter(o => o.to === his && o.verb !== 'swing'); if (line.length && (!wayTo(mine, his) || Math.random() < 0.6)) { const t = ego.poise === undefined ? pick(line) : (line.find(o => o.verb === (ego.thrill ? 'tightrope' : 'monkey')) || line[0]); t.go(); return; }
    const hop = wayTo(mine, his); if (!hop) return; const { L, up } = hop, lad = ladderAt(L);
    if (lad) setAct('toLadder', 10, { b: lad, up }); else if (!up) L.y - L.baseY <= ego.drop ? setAct('walk', 7, { x: L.x + L.out * 0.8, v: 1.1, out: true }) : setAct('lower', 9, { L }); else if (L.low) setAct('walk', 7, { x: L.x - L.out * 0.5, v: 1.1, out: true }); else setAct('toLedge', 9, { x: L.x + L.out * 0.27, v: 1.15, L });
  };
  man.home = () => { const g = groundAt(man.spawnX, WORLD.h - 0.2, 8); man.place(man.spawnX, (g ? g.y : 0) + 0.05); sense(0); toStand(false); };
  man.begin = () => { sense(0); toStand(false); };
  const roper = createRoper({ man, W, B, S, say, go, setAct, setFacing, armTo, arm, legTo, leg, upright, drive, limp, pull, pos, at, handPos, anklePos, shoulderPos, headPos, kneePos, groundAt, rayHit, toStand, ego, M, scare, goTo, ghostOff: p => { ghost(p, false); overCrate(p, false); }, wants: () => wants });
  const eater = createEater({ man, W, B, say, setAct, setFacing, armTo, pos, headPos, shoulderPos, handPos, rayHit, goTo, zone, ego, grabbed, alive });
  const social = createSocial({ eater, man, W, B, S, say, setAct, go, goTo, canStep, setFacing, armTo, arm, leg, upright, drive, pull, pos, at, handPos, headPos, shoulderPos, anklePos, holdBalloon, takeBall, findBall, goForBall, zone, M, ego, like, scare, spring, crates, crown, settled, passThrough, aimShot, roomAbove, grabbed, wants: () => wants });
  const wants = createWants({ man, W, B, S, say, ego, like, setAct, face2, pos, rayHit, groundAt, sameLevel, goForBall, findBall, crates, crown, canMount, settled, perchFor, dropAhead, edgeUp, lowRoof, openLedges, stringEnd, ladderAt, grabbed, soft, boxedIn, escape, spring, startSit, dropBalloons, social, zone, encore, roper });
  Object.assign(man, { setAct, social, knock, scare, wants, roper, sitDown: startSit, lift: () => { releaseGrips(); B.kick = null; B.sitting = null; dropBalloons(); go('fall'); B.trip = true; B.noStand = 0.5; B.airT = 0.2; } });
  return man;
}
