/* ======================================================================
   FIGHTING, RUNNING AWAY, AND RUNNING AFTER
   Nothing here is choreographed. Each of them keeps picking a move from how
   far away the other one is, how brave and how tired he feels, and what he
   can see coming. A punch only lands if the fist really gets there.
   A scrap between friends (`play`) is the same thing with the sting taken out.
   ====================================================================== */
const MOVES = {
  //       reach from..to  wind-up  strike  held out  pulled back  hurts   shoves     how tiring
  jab:    { near: 0.5, far: 1.0, wind: 0.11, out: 0.1, hold: 0.07, back: 0.17, dmg: 0.09, push: 0.8, up: 0.1, tire: 0.012, high: true },
  hook:   { near: 0.45, far: 0.95, wind: 0.27, out: 0.15, hold: 0.1, back: 0.26, dmg: 0.2, push: 1.9, up: 0.5, tire: 0.03, high: true },
  upper:  { near: 0.4, far: 0.85, wind: 0.3, out: 0.16, hold: 0.12, back: 0.3, dmg: 0.27, push: 1.1, up: 2.6, tire: 0.04, high: true },
  kick:   { near: 0.6, far: 1.2, wind: 0.22, out: 0.13, hold: 0.08, back: 0.28, dmg: 0.2, push: 2.3, up: 0.4, tire: 0.035, leg: 0.95 },
  sweep:  { near: 0.5, far: 0.98, wind: 0.24, out: 0.15, hold: 0.04, back: 0.3, dmg: 0.08, push: 1.2, up: 0.3, tire: 0.03, leg: 0.17, trips: true },
  grab:   { near: 0.3, far: 1.1, wind: 0.14, out: 0.28, hold: 0.05, back: 0.28, dmg: 0, push: 0, up: 0, tire: 0.02 },      // beats a block; a duck or a step back beats it
  knee:   { near: 0, far: 0.8, wind: 0.14, out: 0.1, hold: 0.08, back: 0.2, dmg: 0.2, push: 1.3, up: 0.9, tire: 0.03, leg: 0.78, short: true },
  butt:   { near: 0, far: 0.8, wind: 0.2, out: 0.08, hold: 0.1, back: 0.25, dmg: 0.17, push: 1.9, up: 0.2, tire: 0.02 },
  boot:   { near: 0.3, far: 1.2, wind: 0.2, out: 0.13, hold: 0.06, back: 0.28, dmg: 0, push: 0, up: 0, tire: 0.03, leg: 0.4, box: true },      // a crate, at him
  flying: { near: 1.4, far: 2.8, wind: 0.26, out: 0.9, hold: 0, back: 0, dmg: 0.32, push: 3.3, up: 1.3, tire: 0.06, fells: true },
};
const MOOD_FOR = { fight: { spite: 1.3, pride: 0.3, fun: 0.25, effort: 0.5, risk: 0.5, icon: 'storm' }, spar: { fun: 1, pride: 0.2, company: 0.2, effort: 0.45, icon: 'friend' } };

function createFight(a, s) {
  const { man, W, B, say, setAct, go, goTo, canStep, setFacing, armTo, arm, leg, upright, drive, pos, at, handPos, headPos, shoulderPos, anklePos, ego, like, M, findBall, crates, crown, settled, passThrough, aimShot, roomAbove, grabbed, eater } = a, { mate, dxTo, faceMate, level, relax } = s;
  const TOUGH = 1.8;       // how drawn-out fights are: a perfect punch takes 1/TOUGH of its listed damage off the health bar
  const CLOSE = 0.66;      // nearer than this they'd be inside each other
  const { sim, V } = W, me = () => pos(man.pelvis); B.hurt = 0; B.hp = B.sta = 1;
  const fighting = () => B.brawl && !B.brawl.over ? B.brawl : null;
  /* one number for fight or flight */
  const courage = G => ego.grit + (ego.thrill ? 0.35 : 0) - ego.fear * 0.35 + (B.grudge || 0) * 0.5 - B.needs.calm * 0.55 - (1 - B.hp) * 0.75 - tired() * 0.3 + (G.play ? 0.5 : 0) + (B.brave > sim.time ? 0.9 : 0);

  function start(m, play, mode) {
    const G = { a: man, b: m, play, t0: sim.time, over: null, falls: {} }; m.B.sitting = null; for (const x of [man, m]) { x.B.hp = Math.max(0.65, x.B.hp); x.B.sta = Math.max(0.7, x.B.sta); x.B.meal = null; x.B.snapped = false; x.B.brawl = G; x.B.joy = 0; x.setAct('fight', 99, { G, who: x === man ? m : man, mode: 'stance', next: sim.time + rand(0.25, 0.6), want: 1.3 }); }
    if (mode) B.act.mode = mode; sim.events.push({ type: 'fight', play }); say(mode === 'flee' ? 'runAway' : play ? 'sparStart' : 'fightStart', 3, 1.3); return G;
  }
  const ready = m => m && m.B.st === 'stand' && m.B.rise >= 1 && !m.B.held && !m.B.cling && m.B.koT <= 0 && !m.B.brawl && !B.brawl && sim.time > (B.fightCd || 0) && !B.bal.length;
  const ideas = (m, b) => {
    const out = []; if (!ready(m)) return out; if (b < 0.1 && (B.grudge > 0.35 || b < -0.5)) out.push([1 + Math.max(0, -b) * 1.8, () => start(m, false), 'fight']);
    if (b > 0.12 && !m.B.bal.length && B.needs.rest < 0.6 && m.B.needs.rest < 0.7) out.push([0.85 + b * 0.5, () => start(m, true), 'spar']); return out;
  };
  /* he's just been shoved, or hit in the face with a ball. Hit back, leave, or let it go? */
  function provoked(m, b) {
    if (!B.provoked || sim.time - B.provoked > 2.2 || !ready(m)) return false; B.provoked = 0; if (b > 0.45 && Math.random() < 0.6) return false;
    const r = Math.random(), hit = (ego.thrill ? 0.65 : 0.2) + Math.max(0, B.grudge - 0.4) * 0.7, run = ego.thrill ? 0 : 0.12 + B.needs.calm * 0.5; if (r < hit) { start(m, false); return true; } if (r < hit + run) { start(m, false, 'flee'); return true; } return false;
  }

  /* ---------- health and stamina ----------
     Health only goes down. Nobody wins until somebody's is gone.
     Stamina goes on every swing and comes back when he isn't swinging. Short of it, he hits softly, reacts late and has to back off. */
  function wound(m, G, amount, by) {
    if (!G || G.over || !m.B.brawl) return; const o = m.B; o.hp = Math.max(0, o.hp - amount / TOUGH * (G.play ? 1.75 : 1)); o.hurt = Math.max(o.hurt, (1 - o.hp) * (G.play ? 0.6 : 1.1)); if (o.hp <= 0 && by) knockout(G, by, m);
  }
  function knockout(G, w, l) {
    const d = Math.sign(l.B.com.x - w.B.com.x) || 1, C = l.B.com; if (l.B.st === 'stand' || l.B.st === 'sit') for (const p of l.parts) { const h = clamp((l.pos(p).y - l.B.refY) / 1.5, 0, 1); p.b.setLinearVelocity(V(d * (1.4 + 2.2 * h), 2 + 1.4 * h)); }
    if (l.B.st !== 'fall') l.knock(); l.B.koT = G.play ? 1.1 : 2.6; l.B.dizzy = Math.max(l.B.dizzy, G.play ? 2.5 : 5); sim.events.push({ type: 'ko', x: C.x, y: C.y, play: G.play, winner: w.id }); sim.events.push({ type: 'stars', x: l.headPos().x, y: l.headPos().y }); finish(G, 'ko', w);
  }
  const tired = () => 1 - B.sta, gassed = () => B.sta < (B.act.gassed ? 0.42 : 0.14);
  function breathe(A, dt) { const busy = A.move || A.mode === 'clinch' || A.mode === 'toss' || A.mode === 'armed', run = A.mode === 'flee' || A.mode === 'chase'; B.sta = clamp(B.sta + dt * (busy ? -0.02 : run ? 0.015 : A.gassed ? 0.19 : 0.052) * ego.wind * (0.6 + 0.4 * B.hp), 0, 1); }

  /* ---------- landing one ---------- */
  function struck(pt, m, slack = 0.1) {
    let best = null; for (const p of m.parts) { const t = tips[p.kind], u = m.at(p, 0, t[0]), w = m.at(p, 0, t[1]), dx = w.x - u.x, dy = w.y - u.y, k = clamp(((pt.x - u.x) * dx + (pt.y - u.y) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = hyp(u.x + dx * k - pt.x, u.y + dy * k - pt.y) - t[2]; if (d < slack && (!best || d < best.d)) best = { p, d }; }
    return best && best.p;
  }
  function hit(m, part, name, pt, G) {
    const mv = MOVES[name], o = m.B, A = o.act, side = Math.sign(m.B.com.x - B.com.x) || man.f, soft = G.play ? 0.5 : 1, blocked = A.name === 'fight' && A.guard && A.guard.kind === 'block' && A.guard.until > sim.time && !mv.trips && !mv.fells, k = soft * (blocked ? 0.3 : 1), dmg = mv.dmg * (B.counter > sim.time ? 1.8 : 1) * ego.punch;      // hitting back just after a dodge counts for more
    if (A.name === 'fight' && !blocked && (A.mode === 'armed' || A.mode === 'clinch' || A.mode === 'snack')) { if (A.mode === 'snack') { A.snackT = sim.time + 1.5; o.meal = null; } A.mode = 'stance'; A.wpn = null; }
    for (const p of m.parts) { const u = p.b.getLinearVelocity(), z = (p === part ? 1.7 : 0.55) * k; p.b.setLinearVelocity(V((name === 'knee' ? 0 : u.x) + side * mv.push * z, u.y + mv.up * z)); }
    sim.events.push({ type: 'punch', x: pt.x, y: pt.y, f: side, v: mv.push * 2 + mv.dmg * 14, move: name, blocked, play: G.play }); part.hitAt = sim.time;
    if (blocked) { A.shock = sim.time + 0.16; o.sta = Math.max(0, o.sta - mv.dmg * 0.35); wound(m, G, dmg * 0.12, man); o.needs.pride = Math.max(0, o.needs.pride - 0.04); return; }
    wound(m, G, dmg * (0.55 + 0.45 * B.sta), man); o.pain = Math.max(o.pain, 0.25 + mv.dmg); if (A.name === 'fight') { A.move = null; A.guard = null; A.next = sim.time + 0.3 + mv.dmg; } o.kick = null; if (B.act.name === 'fight') B.act.landed = sim.time;
    m.wants.feel('calm', G.play ? 0.01 : 0.07); m.wants.feel('pride', 0.05); a.wants().feel('pride', -0.09); a.wants().feel('fun', -0.06); if (!G.play) { W.feel(man, m, -0.018); o.grudge = Math.min(1, o.grudge + 0.06 * m.who.spat); B.grudge = Math.max(0, B.grudge - 0.07); }
    const fells = mv.fells || mv.trips || o.hp < 0.2 && mv.dmg > 0.15 && Math.random() < 0.5 || name === 'upper' && Math.random() < 0.55 * soft;
    if (fells && o.st === 'stand') {                            // off his feet: the top goes over backwards, or the legs go out from under him
      const ground = o.refY, lift = name === 'upper' ? 3.1 : name === 'flying' ? 1.8 : name === 'sweep' ? 0.9 : 1.1, shove = (name === 'upper' ? 1.3 : name === 'sweep' ? 2.6 : mv.push) * (G.play ? 0.75 : 1);
      for (const p of m.parts) { const h = clamp((m.pos(p).y - ground) / 1.5, 0, 1), along = name === 'sweep' ? side * -shove * (1 - h) * 1.2 + side * shove * 0.35 * h : side * shove * (0.45 + 0.95 * h); p.b.setLinearVelocity(V(along, lift * (name === 'sweep' ? 1.2 - h * 0.6 : 0.7 + 0.3 * h))); }
      m.knock(); G.falls[m.id] = (G.falls[m.id] || 0) + 1; } else if (A.name === 'fight') { const where = part.kind === 'head' ? 'head' : part.kind === 'chest' || part.kind === 'pelvis' || part.kind === 'ua' || part.kind === 'fa' ? 'body' : 'leg'; A.reel = { t: 0, T: (0.26 + dmg * 1.5) * (G.play ? 0.75 : 1), where: name === 'upper' ? 'chin' : where, side, power: 0.5 + dmg * 5 }; }
    else o.stagger = Math.max(o.stagger, mv.dmg * 2.2 * soft);
    const r = Math.random(); if (r < (fells ? 0.7 : 0.25)) o.speak(mv.dmg > 0.18 ? 'owBig' : 'ow', 3, 0.9); else if (r > 0.82) say('landed', 3, 0.9);
  }
  /* where the fist or foot has just been, for the swoosh */
  const trail = q => { const W = B.swing = B.swing && sim.time - B.swing.at < 0.06 ? B.swing : { pts: [] }; W.at = sim.time; W.pts.push({ x: q.x, y: q.y, t: sim.time }); while (W.pts.length && sim.time - W.pts[0].t > 0.11) W.pts.shift(); };
  function strike(A, name) { if (name === 'sweep' && Math.abs(dxTo(A.who)) > 0.98) name = 'kick'; A.move = { name, t: 0, hit: false, i: 0 }; A.guard = null; A.tell = sim.time; B.sta = Math.max(0, B.sta - MOVES[name].tire * 4.6); }
  function striking(A, m, dt) {
    const S = A.move, mv = MOVES[S.name], side = Math.sign(dxTo(m)) || man.f; S.t += dt; let lean = 0, crouch = 0.05; if (side !== man.f && S.t < mv.wind) setFacing(side);
    if (S.name === 'grab') {                                   // both hands out, and get hold of him
      const gap = Math.abs(dxTo(m)), o = m.B, O = o.act, c = m.at(m.chest, 0, 0.16); if (gap > 0.6 && canStep(side, 0.35)) B.walkV = side * 2; A.pose = S.t < mv.wind ? 'open' : 'seize'; A.q = { x: c.x, y: c.y };
      if (S.t > mv.wind && S.t < mv.wind + mv.out + mv.hold && gap < 0.82 && o.st === 'stand' && O.name === 'fight' && !(O.guard && O.guard.kind !== 'block' && O.guard.until > sim.time) && O.mode !== 'clinch') { clinch(A, m); return; }
      if (S.t > mv.wind + mv.out + mv.hold + mv.back) { A.move = null; A.next = sim.time + rand(0.1, 0.35); A.want = 1.2; } relax(0.34, 0.1, dt * 1.8); return;
    }
    if (S.name === 'butt') {
      const h = headPos(); A.pose = 'seize'; const c = m.at(m.chest, 0, 0.16); A.q = { x: c.x, y: c.y }; if (Math.abs(dxTo(m)) > 0.5) B.walkV = side * 1.2; if (!S.hit && S.t > mv.wind) { const f = { x: h.x + side * HEADR, y: h.y }, p = struck(f, m, 0.12); if (p) { S.hit = true; hit(m, m.head, 'butt', f, A.G); B.pain = Math.max(B.pain, 0.2); } }
      if (S.t > mv.wind + mv.out + mv.hold + mv.back) { A.move = null; A.next = sim.time + 0.2; A.want = 1.1; } relax(S.t < mv.wind ? -0.35 : S.t < mv.wind + mv.out + mv.hold ? 0.62 : 0.05, 0.04, dt * 3); return;
    }
    if (S.name === 'flying') {
      crouch = 0.26; lean = 0.2; A.pose = 'coil'; if (S.t > mv.wind) { const d = Math.abs(dxTo(m)); for (const p of man.parts) p.b.setLinearVelocity(V(side * clamp(d / 0.5, 2.2, 4), 2.7)); B.crouch = 0; B.hop = 0.85; B.hopBall = null; B.noStand = 0.35; B.ledgeCd = 1; B.fly = { m, t: 0, side, G: A.G }; A.move = null; go('fall'); say('flyKick', 3, 1); return; }
    } else if (mv.leg) {
      if (!S.on) { S.on = true; const i = B.plant[0].x * man.f < B.plant[1].x * man.f ? 0 : 1, q = anklePos(i); B.kick = { i, foe: true, short: mv.short, h: mv.leg, W: mv.wind, S: mv.out, H: mv.hold, E: mv.back, t: 0, x: q.x, y: q.y }; }
      const gap = Math.abs(dxTo(m)); lean = S.t < mv.wind ? (mv.short ? 0.3 : 0.04) : S.name === 'kick' ? -0.42 : mv.short ? -0.12 : 0.1; crouch = S.name === 'sweep' ? 0.3 : 0.03; A.pose = mv.short ? 'seize' : S.t < mv.wind ? 'guard' : 'balance'; if (mv.short) { const c = m.at(m.chest, 0, 0.16); A.q = { x: c.x, y: c.y }; if (gap > 0.5 && gap < 1 && (m.B.v.x * -side) < 1 && !S.hit && S.t < mv.wind + mv.out) for (const p of m.parts) p.b.applyForce(V(-side * 11 * p.mass, 0), p.b.getWorldCenter(), true); } const K = B.kick; if (K && S.t > mv.wind) trail(at(man.legs[K.i].ft, 0.12 * man.f, -0.02)); if (K && mv.box && !S.hit && S.t > mv.wind) {           // boot the crate at him
        const toe = at(man.legs[K.i].ft, 0.12 * man.f, -0.02), c = S.crate, l = sim.props.includes(c) && c.getLocalPoint(V(toe.x, toe.y)), h = c && c.getUserData().s / 2 + 0.1; if (l && Math.abs(l.x) < h && Math.abs(l.y) < h) { S.hit = true; mine(c); c.setLinearVelocity(V(side * 5.6, 1.5)); c.setAngularVelocity(-side * 2); sim.events.push({ type: 'kick', x: toe.x, y: toe.y, f: side, v: 6 }); }
      } else if (K && !S.hit && S.t > mv.wind && S.t < mv.wind + mv.out + mv.hold) { const toe = mv.short ? man.kneePos(K.i) : at(man.legs[K.i].ft, 0.12 * man.f, -0.02), p = struck({ x: toe.x, y: toe.y }, m, S.name === 'sweep' ? 0.15 : mv.short ? 0.16 : 0.08); if (p) { S.hit = true; hit(m, p, S.name, toe, A.G); } }
    } else {                                                          // fists
      const i = S.name === 'jab' ? 0 : 1, sh = shoulderPos(), gap = Math.abs(dxTo(m)); S.i = i;
      if (gap > 0.78 && S.t < mv.wind + mv.out && canStep(side, 0.35)) B.walkV = side * 1.5;                                             // steps into it
      if (S.t < mv.wind) { A.pose = S.name + 'Wind'; const u = S.t / mv.wind; lean = S.name === 'jab' ? 0.02 : -0.2 * u; crouch = S.name === 'upper' ? 0.26 * u : 0.08; S.aim = null; }
      else {
        if (!S.aim) { const h = m.headPos(), c = m.at(m.chest, 0, 0.17), low = S.name !== 'upper' && Math.random() < 0.3; S.aim = low ? c : { x: h.x, y: h.y - 0.04 }; const q = handPos(i); S.from = { x: q.x, y: q.y }; }      // where he was when it left the shoulder: he can still move
        const u = clamp((S.t - mv.wind) / mv.out, 0, 1), e = u * u * (2 - u), t = { x: S.aim.x + side * 0.1, y: S.aim.y }, via = S.name === 'hook' ? { x: sh.x + side * 0.12, y: sh.y + 0.42 } : S.name === 'upper' ? { x: t.x - side * 0.06, y: sh.y - 0.5 } : { x: (S.from.x + t.x) / 2, y: (S.from.y + t.y) / 2 };
        if (S.name === 'upper') t.y += 0.16;
        A.pose = 'punch'; A.q = { x: (1 - e) ** 2 * S.from.x + 2 * e * (1 - e) * via.x + e * e * t.x, y: (1 - e) ** 2 * S.from.y + 2 * e * (1 - e) * via.y + e * e * t.y };
        lean = S.name === 'upper' ? lerp(0.3, -0.12, u) : S.name === 'jab' ? 0.26 : 0.46; crouch = S.name === 'upper' ? 0.26 * (1 - u) : 0.05;
        const q = handPos(i); trail(q); if (!S.hit && u > 0.35 && S.t < mv.wind + mv.out + mv.hold) { const p = struck(q, m, 0.07); if (p) { S.hit = true; hit(m, p, S.name, { x: q.x, y: q.y }, A.G); } }
        if (S.t > mv.wind + mv.out + mv.hold) { A.pose = 'guard'; lean = 0.12; crouch = 0.06; }
      }
    }
    if (S.t > mv.wind + mv.out + mv.hold + mv.back || S.hit && S.name === 'jab' && S.t > mv.wind + mv.out + 0.12) {
      const hit = S.hit; A.move = null; A.missed = !hit; A.want = Math.random() < (hit ? 0.3 : 0.6) ? rand(1.25, 1.55) : rand(0.86, 0.98); A.next = sim.time + rand(0.1, 0.4) * (1 + tired());
      if (hit && (A.combo = (A.combo || 0) + 1) < ego.combo && Math.random() < 0.75) { const then = { jab: ['jab', 'hook', 'hook', 'kick'], hook: ['upper', 'jab', 'kick'], kick: ['hook', 'jab'], sweep: [], upper: [] }[S.name]; if (then && then.length) { strike(A, pick(then)); return; } } A.combo = 0;      // one, two…
    }
    relax(lean, crouch, dt * 1.8);
  }
  /* ---------- wrestling ----------
     They lock up and strain. Whoever's stronger and fresher wins it, and gets to choose what happens next. */
  function clinch(A, m) {
    const G = A.G, O = m.B.act; G.hold = { by: man, on: m, t0: sim.time, T: rand(0.6, 1.25) }; for (const X of [A, O]) { X.mode = 'clinch'; X.move = X.reel = X.guard = null; } B.kick = m.B.kick = null; sim.events.push({ type: 'grip', x: (B.com.x + m.B.com.x) / 2, y: B.refY + 1.3 }); say('grabLine', 3, 1); if (Math.random() < 0.5) m.B.speak('grabbed', 3, 1);
  }
  const strength = (o, who) => Math.sqrt(who.punch) * (0.75 + 0.4 * o.sta + 0.15 * o.hp) + rand(0, 0.75);
  function wrestling(A, m, G, dt) {
    const H = G.hold, o = m.B, T = sim.time, side = Math.sign(dxTo(m)) || man.f, gap = Math.abs(dxTo(m)); if (!H || o.act.mode !== 'clinch' || o.st !== 'stand') { A.mode = 'stance'; A.next = T + 0.2; return; }
    const heave = Math.sin((T - H.t0) * 8) * (H.by === man ? 1 : -1); A.pose = 'seize'; const c = m.at(m.chest, 0, 0.18); A.q = { x: c.x, y: c.y }; B.effort = 0.2; if (side !== man.f) setFacing(side);
    if (gap > 0.6) B.walkV = side * 0.8; else if (gap < 0.5) B.walkV = -side * 0.5; else if (canStep(side * Math.sign(heave), 0.4)) B.walkV = side * heave * 0.45; relax(0.34 + 0.14 * heave, 0.14, dt * 1.6);
    if (H.by !== man || T - H.t0 < H.T) return; G.hold = null; const me1 = strength(B, ego) + 0.15, him = strength(o, m.who); sim.events.push({ type: 'step', x: B.com.x, y: B.refY, hard: true });
    if (Math.abs(me1 - him) < 0.07) { for (const [x, d] of [[man, -side], [m, side]]) { x.B.act.mode = 'stance'; x.B.act.want = 1.6; x.B.act.next = T + rand(0.3, 0.6); for (const p of x.parts) { const u = p.b.getLinearVelocity(); p.b.setLinearVelocity(V(u.x + d * 1.3, u.y)); } } return; }      // neither gives
    const w = me1 > him ? man : m, l = w === man ? m : man; l.B.act.mode = 'stance'; l.B.act.next = T + 0.7; w.social.fight.gotHim(l);
  }
  /* won the struggle. Now what? */
  function gotHim(m, k0) {
    const A = B.act, high = roomAbove(B.com.x, B.refY) > 1.99 && B.refY + 3 < WORLD.h, w = { toss: high ? 1.4 : 0, hurl: 1.3, knee: 0.9, butt: ego.thrill ? 0.9 : 0.3 }; let r = Math.random() * Object.values(w).reduce((x, y) => x + y, 0), k = 'hurl'; for (const n in w) if ((r -= w[n]) <= 0) { k = n; break; } if (k0) k = k0;
    if (k === 'knee' || k === 'butt') { A.mode = 'stance'; strike(A, k); return; } A.mode = 'toss'; A.throw = { kind: k, m, t: 0, side: Math.sign(dxTo(m)) || man.f }; if (Math.random() < 0.6) say('throwLine', 4, 1);
  }
  /* up off his feet, round in an arc, and gone */
  function tossing(A, m, G, dt) {
    const K = A.throw, o = m.B, dip = 0.18, arc = K.kind === 'toss' ? 0.46 : 0.36, d = K.side, s = shoulderPos(), T = sim.time; K.t += dt; A.pose = 'seize'; B.effort = 0.3; sim.tied = T + 0.12;
    if (o.held || o.koT > 0 && !K.up || Math.abs(dxTo(m)) > 1.2 && !K.up) { A.mode = 'stance'; A.throw = null; return; }
    if (K.t < dip) { const c = m.at(m.chest, 0, 0.05); A.q = { x: c.x, y: c.y }; if (Math.abs(dxTo(m)) > 0.5) B.walkV = d * 0.8; relax(0.4, 0.3, dt * 3); return; }
    if (!K.up) { K.up = true; m.lift(); const a = m.pos(m.pelvis), c = m.pos(m.chest); K.from = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 }; if (!(B.say && sim.time < B.say.until)) m.B.speak('airborne', 4, 1.2); }
    const u = clamp((K.t - dip) / arc, 0, 1), e = u * u * (3 - 2 * u), P = K.kind === 'toss' ? { x: lerp(K.from.x, s.x - d * 0.35, e), y: lerp(K.from.y, s.y + 0.25, e) + 0.62 * Math.sin(Math.PI * e) } : { x: lerp(K.from.x, s.x + d * 0.42, e), y: lerp(K.from.y, s.y + 0.42, e) }, spin = K.kind === 'toss' ? d * 2.5 * e : -d * 1.25 * e, ax = { x: -Math.sin(spin), y: Math.cos(spin) };
    o.noStand = 0.35; o.trip = true; o.ledgeCd = 1; o.restT = 0; for (const [p, k] of [[m.chest, 0.26], [m.pelvis, -0.1]]) { const q = p.b.getWorldCenter(), v = p.b.getLinearVelocity(), gx = P.x + ax.x * k - q.x, gy = P.y + ax.y * k - q.y, n = m.mass / 2; let fx = 260 * gx - 22 * v.x, fy = 260 * gy - 22 * v.y + GRAV; const f = hyp(fx, fy); if (f > 75) { fx *= 75 / f; fy *= 75 / f; } p.b.applyForce(V(fx * n, fy * n), q, true); }
    const c = m.at(m.pelvis, 0, 0.12); A.q = { x: c.x, y: c.y }; relax(K.kind === 'toss' ? lerp(0.3, -0.32, e) : lerp(0.3, -0.1, e), 0.22 * (1 - e), dt * 3);
    if (u >= 1) {
      const vx = K.kind === 'toss' ? -d * 3.1 : d * 4.9, vy = K.kind === 'toss' ? 1.7 : 2.5, w = K.kind === 'toss' ? -d * 4 : d * 3, C = m.B.com, soft = G.play ? 0.75 : 1; for (const p of m.parts) { const q = p.b.getWorldCenter(); p.b.setLinearVelocity(V(vx * soft - w * (q.y - C.y) * 0.6, vy * soft + w * (q.x - C.x) * 0.6)); }
      wound(m, G, 0.24 * ego.punch, man); G.falls[m.id] = (G.falls[m.id] || 0) + 1; G.throws = (G.throws || 0) + 1; sim.events.push({ type: 'punch', x: C.x, y: C.y, f: Math.sign(vx), v: 8, move: 'toss', play: G.play }); a.wants().feel('pride', -0.2); a.wants().feel('fun', -0.1); m.wants.feel('calm', G.play ? 0 : 0.08); B.sta = Math.max(0, B.sta - 0.16); if (!G.play) W.feel(man, m, -0.03);
      A.throw = null; A.mode = 'stance'; A.want = 1.5; A.next = T + 0.5; sim.tied = T + 0.25;
    }
  }

  /* ---------- anything to hand: the ball, or a crate ---------- */
  const mine = b => { const u = b.getUserData(); u.by = man; u.at = sim.time; };
  const inReach = b => Math.abs(b.getPosition().x - me().x) < 2.7 && !grabbed(b) && !sim.men.some(m => m.B.carry === b);
  function weapon(G, d) {
    const out = {}, ball = findBall(); if (ball && inReach(ball)) out.ball = ball;
    if (!G.play) { const c = crates().filter(c => { const q = c.getPosition(), h = c.getUserData().s / 2; return inReach(c) && settled(c) && crown(c) === c && Math.abs(q.y - h - B.refY) < 0.1; }).sort((x, y) => Math.abs(x.getPosition().x - me().x) - Math.abs(y.getPosition().x - me().x))[0]; if (c) out.box = c; }
    return out;
  }
  /* a quick bite. He's wide open while he does it */
  function snack(A, m, dt) {
    A.move = A.guard = null; const r = eater.step(A, dt, 2.3 * (0.75 + 0.25 * B.sta), true); if (B.act !== A) return; if (r === 'done') { A.mode = 'stance'; A.food = null; A.went = A.pick = 0; A.next = sim.time + 0.25; A.snackT = sim.time + 3; A.arms = 'fight'; return; }
    A.pose = 'snack'; relax(A.low ? 0.7 : r === 'eating' ? 0.05 : 0.2, A.low ? 0.36 : 0.02, dt * 1.5); A.snackArms = A.arms; A.arms = 'fight';
  }
  /* a crate standing between us, close enough to kick */
  const between = m => { const side = Math.sign(dxTo(m)); return crates().find(c => { const q = c.getPosition(), h = c.getUserData().s / 2, near = (q.x - me().x) * side - h; return near > 0 && near < 0.62 && (m.B.com.x - q.x) * side > 0.5 && Math.abs(q.y - h - B.refY) < 0.1 && crown(c) === c; }); };
  function pickUp(A, b, kind) { A.G.wpnT = sim.time + (kind === 'ball' ? 8 : 5); A.G.rally = 0; A.mode = 'armed'; A.wpn = { b, box: kind === 'box', ph: 'go', pt: 0 }; if (kind === 'box') say('crateLine', 3, 1.2); }
  function armed(A, m, G, dt) {
    const K = A.wpn, b = K && K.b, T = sim.time, p = me(), s = shoulderPos(), side = Math.sign(dxTo(m)) || man.f, drop = () => { A.mode = 'stance'; A.wpn = null; A.next = T + 0.15; }; if (!K || !sim.props.includes(b) || grabbed(b)) { drop(); return; }
    const q = b.getPosition(), h = K.box ? b.getUserData().s / 2 : b.getUserData().r; K.pt += dt; let lean = 0.1, crouch = 0.05;
    if (K.ph === 'go') {
      const d = Math.sign(q.x - p.x) || man.f, want = q.x - d * (h + 0.2), off = Math.abs(want - p.x); if (K.pt > 2.6 || sim.men.some(x => x !== man && x.B.carry === b) || Math.abs(dxTo(m)) < 0.85 && m.B.act.move && K.pt > 0.3) { drop(); return; } setFacing(d); B.look = { x: q.x, y: q.y }; if (!K.box) passThrough(b, 0.2);
      if (off < 0.14) { K.ph = 'lift'; K.pt = 0; K.from = { x: q.x - s.x, y: q.y - s.y }; K.low = [0, 0.5, 1].some(k => roomAbove(p.x + side * k, B.refY + 0.75) < (K.box ? 1.95 : 1.4)); B.carry = b; B.carryT = { x: q.x, y: q.y }; passThrough(b, 9); } else B.walkV = Math.sign(want - p.x) * Math.min(2.1, off * 4 + 0.2);
    } else {
      if (B.carry !== b) { drop(); return; } const up = K.box ? (K.low ? { x: 0.5, y: -0.02 } : { x: 0.06, y: 0.9 }) : { x: -0.12, y: 0.6 }, rise = K.box ? 0.5 : 0.26;
      if (K.ph === 'lift') { const u = ease(K.pt / rise); if (u > 0.4 && side !== man.f) setFacing(side); B.carryT = { x: s.x + lerp(K.from.x, up.x * man.f, u), y: s.y + lerp(K.from.y, up.y, u) }; crouch = 0.42 * (1 - u); lean = 0.6 * (1 - u); B.effort = 0.2; if (K.pt > rise) { K.ph = 'aim'; K.pt = 0; } }
      else if (K.ph === 'aim') { if (side !== man.f) setFacing(side); B.carryT = { x: s.x + up.x * man.f, y: s.y + up.y + 0.02 * Math.sin(T * 20) }; lean = -0.14; B.effort = K.box ? 0.2 : 0; const d = Math.abs(dxTo(m)); if (K.box && !K.low && K.pt > 0.3 && aimShot(s.x + man.f * 0.45, s.y + 0.55, m.B.com.x, m.B.refY + 1.1, 8.5, h * 0.9, 0, -40, 'fast').miss > 0.35) { K.low = true; K.ph = 'lift'; K.pt = 0; K.from = { x: q.x - s.x, y: q.y - s.y }; return; } /* no way through up there: from the chest, then */ if (d > 3.2 && canStep(side, 0.4)) B.walkV = side * 1.3; else if (d < 1.15 && canStep(-side, 0.4)) B.walkV = -side * 1.1; if (K.pt > (K.box ? 0.42 : 0.22) && (d < 4.2 && d > 1 || K.pt > 1.6) && man.flipT <= 0) { K.ph = 'fling'; K.pt = 0; } }
      else if (K.ph === 'fling') {
        const u = Math.min(1, K.pt / 0.14); B.carryT = { x: s.x + man.f * lerp(up.x, 0.5, u), y: s.y + lerp(up.y, K.low ? 0.08 : K.box ? 0.55 : 0.3, u) }; lean = 0.5;
        if (K.pt > 0.15) { const c = m.B.com, v = aimShot(q.x, q.y, c.x, m.B.refY + (m.B.st === 'stand' ? (K.box ? 1.15 : 1.35) : 0.35), K.box ? 8.5 : 14, h * 0.8, 0, -40, 'fast'); B.carry = null; B.sta = Math.max(0, B.sta - (K.box ? 0.2 : 0.08)); mine(b); W.throwFrom(b, man, 0.7); b.setLinearVelocity(V(v.x, v.y)); b.setAngularVelocity(-man.f * (K.box ? 3 : 7)); if (!K.box) S0.tosses++; sim.events.push({ type: 'throw', x: q.x, y: q.y }); say(K.box ? 'boxThrow' : 'tossMad', 3, 1); drop(); A.next = T + 0.35; A.want = 1.2; }
      }
    }
    if (A.mode === 'armed' || K.ph === 'fling') relax(lean, crouch, dt * 2);
  }
  const S0 = B.story;
  /* something he threw has hit me */
  function pelted(u, vn, p) {
    const m = mate(), G = fighting(); if (!m || u.by !== m || sim.time - u.at > 2.2 || vn < (u.crate ? 1.6 : 3.2)) return; const box = u.crate, shin = p.kind === 'sh' || p.kind === 'ft' || p.kind === 'th', at0 = pos(p); if (B.peltT > sim.time) return; B.peltT = sim.time + 0.5; u.by = null;
    if (G) { wound(man, G, (box ? 0.32 : 0.14) * m.who.punch, m); sim.events.push({ type: 'punch', x: at0.x, y: at0.y, f: Math.sign(B.com.x - m.B.com.x) || 1, v: box ? 8 : 5, move: box ? 'box' : 'ball', play: G.play }); m.wants.feel('pride', -0.14); }
    if (box && B.st === 'stand' && vn > 1.8) { const d = Math.sign(B.com.x - m.B.com.x) || 1; for (const q of man.parts) { const low = clamp(1 - (pos(q).y - B.refY) / 1.4, 0, 1), v = q.b.getLinearVelocity(); q.b.setLinearVelocity(V(v.x + d * (shin ? 2.4 * low - 0.5 : 1.2 + 1.4 * (1 - low)), v.y + 0.9)); } man.knock(); if (G) G.falls[man.id] = (G.falls[man.id] || 0) + 1; }
  }

  /* he can see it coming. Can he do anything about it? */
  function react(A, m, dt) {
    const T = m.B.act, W1 = T.mode === 'armed' && T.wpn; if (W1 && W1.ph !== 'go' && A.sawW !== W1) {          // he's picked something up
      A.sawW = W1; const r = Math.random(); if (W1.box && !ego.thrill && r < 0.4) { A.mode = 'flee'; A.t0 = sim.time; A.dir = 0; say('seesBox', 3, 1.2); return; } if (r < 0.75) { A.want = 0.85; A.next = sim.time + 0.12; A.rush = sim.time + 1; } if (W1.box && Math.random() < 0.5) say('seesBox', 3, 1.2);
    }
    const S = T.name === 'fight' && T.move; if (!S || A.saw === T.tell || A.move || S.t < 0.07) return; A.saw = T.tell; const mv = MOVES[S.name]; if (Math.abs(dxTo(m)) > mv.far + 0.25) return;
    if (Math.random() > ego.guard * (0.45 + 0.55 * B.sta)) return; B.counter = sim.time + mv.wind + mv.out + 0.75; A.next = Math.min(A.next, sim.time + mv.wind + mv.out + 0.1); const side = Math.sign(dxTo(m)) || man.f, r = Math.random();
    if (S.name === 'sweep') { a.spring(-side * 0.5, 2.5); say('dodge', 2, 0.8); return; }                                    // hop over it
    if (S.name === 'flying') { A.guard = { kind: Math.random() < 0.6 ? 'duck' : 'back', until: sim.time + 0.75 }; return; }
    A.guard = { kind: r < 0.42 ? 'block' : r < 0.74 && mv.high ? 'duck' : canStep(-side, 0.5) ? 'back' : 'block', until: sim.time + mv.wind + mv.out + 0.22 }; if (A.guard.kind === 'duck' && Math.random() < 0.3) say('dodge', 2, 0.8);
  }

  /* ---------- what now? ---------- */
  function decide(A, m, G) {
    if (B.hurt > 0.45 && !B.snapped && !ego.thrill && !G.play && Math.random() < 0.45) { B.snapped = true; B.brave = sim.time + 9; say('cornered', 4, 1.4); } else if (B.hurt < 0.2) B.snapped = false;      // the quiet ones
    const d = Math.abs(dxTo(m)), o = m.B, T = sim.time, nerve = courage(G), O = o.act; if (O.name === 'fight' && O.mode === 'flee') A.next = T + 0.15; else A.next = T + rand(0.16, 0.48) * (1 + tired() * 0.8) * (o.sta < 0.25 ? 0.6 : 1);
    const floored = G.falls[man.id] || 0, shaken = floored > (G['ran' + man.id] || 0) && !(B.brave > T) && Math.random() < (ego.thrill ? 0.3 : 0.45), tease = T - G.t0 > 1.5 && O.mode !== 'flee' && d < 1.4 && Math.random() < (G.play ? 0.1 : ego.thrill ? 0.05 : 0.015);
    if (floored) G['ran' + man.id] = floored;
    if ((shaken || tease) && o.st === 'stand' && T > (A.ranAt || 0)) { A.mode = 'flee'; A.t0 = T; A.dir = 0; say(tease ? 'tease' : 'runAway', 3, 1.3); return; }
    if (nerve < 0.36 && T > (A.ranAt || 0)) { A.mode = 'flee'; A.t0 = T; A.dir = 0; say('runAway', 3, 1.3); return; }
    if (T - G.t0 > 130) { const w = B.hp >= o.hp ? man : m; knockout(G, w, w === man ? m : man); return; }                    // the last one to swing lands it
    if (O.name === 'fight' && O.mode === 'flee') { if (d > 1.1 && (ego.thrill || G.play || B.grudge > 0.3 ? Math.random() < 0.9 : Math.random() < 0.5)) { A.mode = 'chase'; A.t0 = T; say('chase', 3, 1.3); } else if (d < 1.15) strike(A, 'kick'); return; }
    if (O.mode === 'snack') { A.next = T + 0.1; if (d > 1) { A.want = 0.85; if (d > 1.4 && d < 2.7 && B.sta > 0.4 && Math.random() < 0.3) { strike(A, 'flying'); return; } } }      // he's got his mouth full
    { const hungry = Math.max(1 - B.hp, (0.6 - B.sta) * 1.2), b = hungry > 0.22 && T > (A.snackT || 0) && eater.best(true); if (b && Math.abs(b.getPosition().x - me().x) < 6 && Math.random() < hungry * 1.5) { A.mode = 'snack'; A.food = b; A.went = A.pick = 0; A.sulked = false; return; } }
    const wpn = weapon(G, d), far = d > 1.2 || o.st !== 'stand'; if (O.name === 'fight' && O.mode === 'flee' && wpn.ball && T > (G.wpnT || 0) && d > 1.3 && Math.random() < 0.35) { pickUp(A, wpn.ball, 'ball'); return; }
    if (o.st !== 'stand') { A.want = 1.4; if (T > (G.wpnT || 0) && Math.random() < 0.3 && (wpn.ball || wpn.box)) { const k = wpn.box && (!wpn.ball || Math.random() < 0.5) ? 'box' : 'ball'; pickUp(A, wpn[k], k); return; } if (Math.random() < 0.4) say('taunt', 2, 1.2); return; }
    const w = {}, easy = o.sta < 0.25 ? 1.6 : 1, put = (k, v) => { if (v > 0) w[k] = v * (like(k) || 1) * (MOVES[k] && MOVES[k].tire * 4.6 > B.sta ? 0 : 1) * (k === 'in' ? easy : 1); };
    if (d < 0.98) { put('jab', 3); put('hook', B.counter > T ? 4 : 1.8); put('upper', o.hurt > 0.35 || B.counter > T ? 1.8 : 0.6); put('sweep', 1.1); put('kick', 0.5); put('out', 0.7 + B.hurt); put('grab', O.guard && O.guard.kind === 'block' ? 3.4 : 1.7); }
    else if (d < 1.25) { put('grab', 0.9); put('kick', 1.7); put('sweep', 0.8); put('in', 2.4); put('out', 0.4); }
    else { put('in', 2.2); put('flying', d > 1.4 && d < 2.7 ? (ego.thrill ? 1.5 : 0.12) : 0); put('taunt', 0.5); put('out', 0.25 + B.hurt * 0.5); }
    if (far) { if (T > (G.wpnT || 0)) { if (wpn.ball) put('ball', 1); if (wpn.box) put('box', 1.2); } } const c = !G.play && between(m); if (c) put('boot', 2.2);
    let r = Math.random() * Object.values(w).reduce((x, y) => x + y, 0), k = 'in'; for (const n in w) if (w[n] > 0 && (r -= w[n]) <= 0) { k = n; break; }
    if (k === 'ball' || k === 'box') { pickUp(A, wpn[k], k); return; } if (k === 'boot') { strike(A, 'boot'); A.move.crate = c; return; }
    if (k === 'in') A.want = rand(0.84, 0.96); else if (k === 'out') A.want = rand(1.3, 1.7); else if (k === 'taunt') { A.pose = 'beckon'; A.beckon = T + 0.9; say('taunt', 2, 1.2); } else strike(A, k);
  }
  function step(A, dt) {
    A.arms = 'fight'; const G = A.G, m = A.who, o = m.B, T = sim.time, side = Math.sign(dxTo(m)) || man.f, d = Math.abs(dxTo(m)); let lean = 0.1, crouch = 0.06 + 0.025 * Math.sin(T * 11 + man.id);
    if (G.over || !sim.men.includes(m)) { B.brawl = null; setAct('idle', 0.6); return; }
    if (o.held) { G.t0 += dt / 2; A.move = A.guard = null; if (A.mode !== 'stance') { A.mode = 'stance'; A.wpn = null; } B.look = { x: o.com.x, y: o.com.y }; A.pose = 'guard'; A.next = T + 0.5; if (side !== man.f) setFacing(side); relax(0.05, 0.05, dt); return; }      // you've picked him up. It can wait
    B.look = { x: m.headPos().x, y: m.headPos().y }; A.pose = A.beckon > T ? 'beckon' : 'guard';
    breathe(A, dt);
    if (A.mode === 'flee') { flee(A, m, G, dt); return; } if (A.mode === 'chase') { chase(A, m, G, dt); return; }
    if (A.mode === 'clinch') { wrestling(A, m, G, dt); return; } if (A.mode === 'toss') { tossing(A, m, G, dt); return; } if (A.mode === 'snack') { snack(A, m, dt); return; } if (A.mode === 'armed') { A.move = null; armed(A, m, G, dt); return; }
    if (A.reel) {                                              // that one hurt: back, off balance, hands where it landed
      const R = A.reel; R.t += dt; const u = R.t / R.T, k = Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.15)), away = canStep(R.side, 0.4); A.pose = 'reel'; if (away && u < 0.75) B.walkV = R.side * (0.5 + R.power * 0.9) * (1 - u);
      relax(R.where === 'body' ? 0.62 * k : R.where === 'chin' ? -0.62 * k : R.where === 'head' ? -0.42 * k : 0.3 * k, R.where === 'leg' ? 0.2 * k : 0.06, dt * 3); if (u >= 1) { A.reel = null; A.want = Math.random() < 0.6 ? rand(1.25, 1.6) : 0.92; A.next = T + rand(0.08, 0.3); } return;
    }
    if (!A.move && A.mode === 'stance' && gassed()) {           // hands on knees, backing off, wide open
      if (!A.gassed) { A.gassed = true; if (Math.random() < 0.7) say('gassed', 2, 1.4); } A.pose = B.sta < 0.3 ? 'gassed' : 'guard'; if (side !== man.f) setFacing(side); if (d < 1.9 && canStep(-side, 0.4)) B.walkV = -side * 0.85; A.next = T + 0.1; relax(B.sta < 0.3 ? 0.55 + 0.05 * Math.sin(T * 7) : 0.12, 0.14, dt); return;
    } A.gassed = false;
    if (A.move) { striking(A, m, dt); if (d < CLOSE && B.st === 'stand') B.walkV = -side * 0.5; return; } if (d > 0.1 && side !== man.f) setFacing(side); react(A, m, dt); if (B.act !== A || B.st !== 'stand') return;
    let want = Math.max(A.want, 0.84) + 0.05 * Math.sin(T * 5.3 + man.id * 2); if (A.guard) { if (A.guard.until < T) A.guard = null; else { A.next = Math.max(A.next, T + 0.05); if (A.guard.kind === 'duck') { crouch = 0.36; lean = 0.6; } else if (A.guard.kind === 'back') { want = 1.45; lean = -0.22; } else { A.pose = 'block'; lean = A.shock > T ? -0.16 : 0.1; crouch = 0.1; } } }
    const off = d - want; if (Math.abs(off) > 0.06) { const dir = off > 0 ? side : -side; if (canStep(dir, 0.4)) B.walkV = dir * Math.min(off > 0 ? 1.4 : 1.25, Math.abs(off) * 3.4 + 0.15); else if (off < 0) A.want = 0.84;
      else if ((A.stall = (A.stall || 0) + dt) > 0.5) {          // there's a crate in the way: kick it at him, or go over the top
        A.stall = 0; const c = between(m) || crates().find(c => { const q = c.getPosition(), h = c.getUserData().s / 2; return (q.x - me().x) * side > 0 && (q.x - me().x) * side - h < 0.7 && Math.abs(q.y - h - B.refY) < 0.1; }); if (c && !G.play && Math.random() < 0.5 && crown(c) === c && B.sta > 0.2) { strike(A, 'boot'); A.move.crate = c; return; }
        if (c) { A.x = m.B.com.x; A.out = true; setAct('ponder', 0.12, { crate: c, dir: side, then: A }); return; }
      } }
    if (T > A.next && !A.guard) decide(A, m, G); if (B.act === A && !A.move) relax(lean, crouch, dt * 1.6);
  }
  const top = () => 2.45 * (0.7 + 0.3 * B.sta) * (1 - 0.15 * Math.min(1, B.hurt));
  /* run! Away from him, over whatever's in the way, until he gives up or there's nowhere left to go */
  function flee(A, m, G, dt) {
    const d = dxTo(m), T = sim.time, far = Math.abs(d); A.pose = 'flail'; if (!A.dir) A.dir = -(Math.sign(d) || 1); scareA(); const x = clamp(me().x + A.dir * 3, 0.45, WORLD.w - 0.45);
    if (far > 5 && T - A.t0 > 2 || T - A.t0 > 8 || B.sta > 0.75 && T - A.t0 > 4.5) { A.mode = 'stance'; A.want = 1.2; A.next = T + 0.5; A.ranAt = T + 18; B.brave = T + 6; if (Math.random() < 0.7) say('andAnother', 3, 1.4); return; }      // got his breath back, and thought of something to say
    if (canStep(A.dir, 0.45) || A.act2) { A.stuckT = 0; } else A.stuckT = (A.stuckT || 0) + dt; goTo(A, x, top()); if (B.act !== A) return; relax(0.16, 0.02, dt);
    if (A.slip > T) return; if ((A.stuckT > 0.35 || Math.abs(x - me().x) < 0.12) && far < 3) {                                                             // cornered
      const r = Math.random(); A.stuckT = 0; if (r < 0.42) { A.dir = Math.sign(d) || 1; A.slip = T + 1.6; say('slipPast', 3, 1); } else if (r < 0.7) { A.mode = 'stance'; A.next = T + 0.15; B.brave = T + 7; B.hurt *= 0.7; say('cornered', 4, 1.3); } else { A.dir = -A.dir; A.mode = 'stance'; A.ranAt = T + 18; A.next = T + 0.2; say('cornered', 4, 1.3); }
    } else if (A.stuckT > 0.35) { A.stuckT = 0; A.dir = -A.dir; }
  }
  const scareA = () => { if (!ego.thrill) a.scare(0.6); };
  function chase(A, m, G, dt) {
    const d = dxTo(m), far = Math.abs(d), side = Math.sign(d) || man.f, T = sim.time, o = m.B; A.pose = 'grabby'; if (A.move) { striking(A, m, dt); return; }
    if (T - A.t0 > 9 || B.sta < 0.1) { A.mode = 'stance'; A.next = T + 0.6; say('taunt', 2, 1.2); return; } if (o.act.mode !== 'flee' && o.st === 'stand' || o.st === 'down') { A.mode = 'stance'; A.next = T + 0.2; return; }
    if (o.st === 'stand' && far < 1.15 && T > (A.boot || 0)) { A.boot = T + 1.2; strike(A, 'kick'); return; } if (o.st === 'stand' && far > 1.3 && far < 2.3 && T > (A.leapT || 0)) { A.leapT = T + 1.5; if (Math.random() < (ego.thrill ? 0.55 : 0.12)) { strike(A, 'flying'); return; } }
    goTo(A, m.B.com.x - side * 0.7, top() * 1.02); if (B.act === A) relax(0.2, 0.02, dt);
  }

  /* ---------- how it ends ---------- */
  function finish(G, how, winner) {
    if (G.over) return; G.over = how; const loser = winner && (winner === G.a ? G.b : G.a), T = sim.time;
    for (const m of [G.a, G.b]) {
      if (!sim.men.includes(m)) continue; const o = m.B; o.brawl = null; o.kick = null; o.fought = T; o.fightCd = T + (G.play ? 35 : 50); o.grudge *= 0.15; o.anger *= 0.4; o.socialCd = T + 2.5; o.provoked = 0; if (how === 'hand') { if (o.act.name === 'fight') m.setAct('idle', 0.5); continue; }
      if (m === winner) { m.wants.feel('pride', -0.5); m.wants.feel('fun', -0.15); } else if (m === loser) { m.wants.feel('pride', 0.18); if (!G.play) m.wants.feel('calm', 0.15); } else m.wants.feel('pride', -0.2);
      if (o.st !== 'stand' || o.act.name !== 'fight' && o.act.name !== 'ponder') { if (m === loser && o.st !== 'stand') o.speak('lose', 2, 1.4); continue; }
      if (how === 'draw') { m.setAct('puffed', 2.6, { who: m === G.a ? G.b : G.a, then5: m === G.a }); o.speak(m === G.a ? 'draw' : 'puff', 2, 1.6); }
      else if (m === winner) { m.setAct(m.who.thrill ? 'flex' : 'hips', 2.2); o.speak(how === 'fled' ? 'ranOff' : how === 'mercy' ? 'spare' : 'win', 3, 1.5); o.joy = 1.6; }
      else { m.setAct(how === 'mercy' ? 'beg' : 'idle', how === 'mercy' ? 1.8 : 0.8, { who: winner }); o.speak(how === 'mercy' ? 'mercy' : how === 'fled' ? 'gotAway' : 'lose', 3, 1.4); }
    }
    if (how !== 'hand') W.feel(G.a, G.b, G.play ? 0.04 : how === 'draw' ? 0.08 : how === 'mercy' ? 0.05 : -0.06);      // nobody stays enemies over a draw
    sim.lastFight = { how, winner: winner ? winner.id : null, play: G.play, t: T - G.t0 };
  }

  /* ---------- in the air, foot first ---------- */
  function air(dt) {
    const K = B.fly; if (!K) return false; K.t += dt; if (K.t > 0.95 || B.held) { B.fly = null; return false; }
    leg(0, 1.55, -0.08, 1, 20); leg(1, 0.9, -1.9, 0.8, 18); arm(0, -0.7, 0.5, 0.6, 16); arm(1, 2.2, 0.5, 0.6, 16); upright(man.chest, -0.35, 200, 24, 120); upright(man.pelvis, -0.2, 160, 20, 90); drive(man.jWaist, 0.1, 0.5); B.look = { x: K.m.B.com.x, y: K.m.B.com.y }; B.trip = false;
    if (!K.hit && sim.men.includes(K.m)) for (const i of [0, 1]) { const toe = at(man.legs[i].ft, 0.1 * man.f, -0.03), p = struck(toe, K.m, 0.13); if (p) { K.hit = true; hit(K.m, p, 'flying', toe, K.G); for (const q of man.parts) { const u = q.b.getLinearVelocity(); q.b.setLinearVelocity(V(u.x * 0.25, u.y * 0.6 + 0.4)); } break; } }
    return true;
  }
  function arms(i, A) {
    if (A.mode === 'snack' && A.snackArms) { const was = A.arms; A.arms = A.snackArms; const r = eater.arms(i, A); A.arms = was; if (r) return true; }
    const f = man.f, T = sim.time, q = shoulderPos(), n = i === 0, S = A.move;
    if (A.mode === 'armed' && A.wpn && A.wpn.b && (B.carry || A.wpn.ph !== 'go')) { const c = A.wpn.b.getPosition(), h = A.wpn.box ? A.wpn.b.getUserData().s / 2 : 0.06; A.wpn.box && !A.wpn.low && c.y > q.y + 0.4 ? armTo(i, c.x + f * (n ? 0.2 : -0.2), c.y - h, 1.3, 220) : armTo(i, c.x - f * (A.wpn.box ? h * 0.6 : 0.06) + (n ? 0.04 : 0), c.y + (n ? -0.14 : 0.1), 1.3, 220); return true; }
    switch (A.pose) {
      case 'punch': if (S && i === S.i) { armTo(i, A.q.x, A.q.y, 1.5, 420); return true; } armTo(i, q.x + f * 0.17, q.y + 0.16, 1, 110); return true;
      case 'jabWind': armTo(i, q.x + f * (n ? 0.1 : 0.17), q.y + (n ? 0.08 : 0.17), 1.2, 160); return true;
      case 'hookWind': n ? armTo(0, q.x + f * 0.28, q.y + 0.14, 1, 120) : armTo(1, q.x - f * 0.42, q.y - 0.06, 1.4, 240); return true;
      case 'upperWind': n ? armTo(0, q.x + f * 0.26, q.y + 0.14, 1, 120) : armTo(1, q.x - f * 0.12, q.y - 0.46, 1.4, 240); return true;
      case 'block': armTo(i, q.x + f * (0.25 + i * 0.06), q.y + 0.22 + i * 0.12, 1.3, 220); return true;
      case 'balance': arm(i, n ? -0.7 : 1.5, 0.5, 0.8, 18); return true;
      case 'reel': { const R = A.reel || {}; if (R.where === 'body') { const c = pos(man.chest); armTo(i, c.x + f * 0.14, c.y + 0.02 + i * 0.08, 0.9, 90); } else if (R.where === 'leg') arm(i, 1.1 + i * 0.4, 0.5, 0.5, 14); else arm(i, n ? 1.5 : 2.1, 0.35, 0.55, 18); return true; }
      case 'gassed': { const k = man.kneePos(i); armTo(i, k.x, k.y + 0.1, 0.7, 50); return true; }
      case 'open': arm(i, 1.35 + i * 0.25, 0.25, 0.8, 18); return true;
      case 'seize': armTo(i, A.q.x - f * 0.03 * i, A.q.y - i * 0.1 + 0.04, 1.2, 160); return true;
      case 'coil': arm(i, -0.9, 0.5, 0.7, 18); return true;
      case 'flail': arm(i, 2.7 + 0.35 * Math.sin(T * 17 + i * 2.2), 0.4 + 0.3 * Math.sin(T * 15 + i), 0.7, 20); return true;
      case 'grabby': arm(i, 1.5 + 0.2 * Math.sin(T * 14 + i * 2), 0.3 + 0.15 * Math.sin(T * 13 + i), 0.6, 18); return true;
      case 'beckon': if (n) arm(0, 1.35, 0.7 + 0.5 * Math.sin(T * 13), 0.6, 18); else armTo(1, q.x + f * 0.2, q.y - 0.06, 0.8, 60); return true;
      default: armTo(i, q.x + f * ((n ? 0.33 : 0.18) + 0.02 * Math.sin(T * 11 + i)), q.y + (n ? 0.1 : 0.15) + 0.025 * Math.sin(T * 9 + i * 2), 1.1, 130); return true;      // fists up
    }
  }
  /* he's caught the ball in the middle of a fight. Send it back */
  const counterThrow = (G, m) => { G.rally = (G.rally || 0) + 1; G.wpnT = sim.time + 6; const b = B.carry, q = b.getPosition(), s = shoulderPos(); setAct('fight', 99, { G, who: m, mode: 'armed', next: sim.time + 0.3, want: 1.3, wpn: { b, box: false, ph: 'lift', pt: 0, from: { x: q.x - s.x, y: q.y - s.y } } }); };
  /* you asked for it */
  function asked(m) { if (!m || m.B.held || B.held || B.brawl) return false; B.fightCd = m.B.fightCd = 0; B.bal.length = 0; m.B.bal.length = 0; if (!ready(m)) return false; start(m, sim.bond.v > 0.05); return true; }
  return { wound, counterThrow, gotHim, pelted, pickUp, clinch, strike, asked, start, ideas, provoked, step, arms, air, fighting, finish, ready };
}
