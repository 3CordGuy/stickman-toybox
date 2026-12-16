/* ======================================================================
   WHAT HE WANTS
   Nobody is told what to do next. Each man has five needs that build up,
   and everything in the room advertises what it's good for. He looks
   around, weighs it all up, and does whatever would help most right now.

   A need is 0 when it's satisfied and 1 when he can't stand it any more.
   ====================================================================== */
const NEEDS = {
  fun:     { word: 'Bored',   rise: 1 / 80 },
  company: { word: 'Lonely',  rise: 1 / 110 },
  rest:    { word: 'Tired',   rise: 1 / 260 },      // mostly comes from doing things, below
  pride:   { word: 'Unsung', rise: 1 / 150 },
  calm:    { word: 'Nervous', rise: -1 / 70 },      // settles by itself; frights push it up
};
/* What each thing on offer is good for. `effort` puts him off when he's tired, `risk` when he's nervous. */
const WORTH = {
  // props
  ball:     { fun: 1.05, pride: 0.25, effort: 0.2, icon: 'ball' },
  hold:     { fun: 0.5, calm: 0.2, icon: 'balloon' },
  bounce:   { fun: 0.95, pride: 0.25, effort: 0.5, risk: 0.35, icon: 'tramp' },
  rungs:    { fun: 0.2, pride: 0.2, effort: 0.2, risk: 0.05, icon: 'ladder' },
  haul:     { calm: 0.3, pride: 0.35, fun: 0.1, effort: 0.3, icon: 'ladder' },
  step:     { fun: 0.3, pride: 0.3, effort: 0.2, risk: 0.1, icon: 'crate' },
  top:      { pride: 0.55, fun: 0.2, effort: 0.3, risk: 0.2, icon: 'crate' },
  seat:     { rest: 0.85, calm: 0.15, icon: 'sleep' },
  inspect:  { calm: 0.4, pride: 0.1, fun: 0.05, icon: 'crate' },
  hide:     { calm: 0.75, risk: 0, icon: 'fright' },
  confide:  { company: 0.35, calm: 0.1, icon: 'crate' },
  // places
  ledge:    { pride: 0.65, fun: 0.2, effort: 0.6, risk: 0.45, icon: 'star' },
  lookout:  { rest: 0.6, fun: 0.25, risk: 0.5, icon: 'sleep' },
  tightrope:{ pride: 0.8, fun: 0.5, risk: 0.65, effort: 0.2, icon: 'star' },
  monkey:   { fun: 0.45, pride: 0.4, risk: 0.2, effort: 0.45, icon: 'star' },
  shimmy:   { pride: 0.5, fun: 0.3, risk: 0.25, effort: 0.5, icon: 'star' },
  swing:    { fun: 1, risk: 0.3, effort: 0.25, icon: 'star' },
  trapeze:  { fun: 1.15, pride: 0.9, risk: 0.45, effort: 0.3, icon: 'star' },
  tarzan:   { fun: 1, pride: 0.6, risk: 0.35, effort: 0.2, icon: 'star' },
  // what he can do anywhere
  floor:    { rest: 0.6, icon: 'sleep' },
  stretch:  { rest: 0.14, fun: 0.04 },
  wander:   { fun: 0.16, company: 0.03 },
  join:     { company: 0.5, icon: 'friend' },
  dance:    { fun: 0.36, pride: 0.1, effort: 0.2 },
  flex:     { pride: 0.36 },
  hop:      { fun: 0.22, effort: 0.1 },
  cross:    { calm: 0.25, pride: 0.05 },
  moonhop:  { fun: 0.4 },
  // the other one
  chat:     { company: 0.6, fun: 0.1, icon: 'friend' },
  high5:    { company: 0.4, pride: 0.2, icon: 'friend' },
  ask:      { fun: 0.45, company: 0.1, icon: 'balloon' },
  tug:      { fun: 0.4, pride: 0.15, spite: 0.5, icon: 'balloon' },
  shove:    { spite: 1, fun: 0.14, icon: 'storm' },
  boo:      { fun: 0.6, spite: 0.2, icon: 'fright' },
  sorry:    { company: 0.8, calm: 0.2, icon: 'friend' },
  // the hand
  wave:     { company: 0.3, icon: 'hand' },
  encore:   { fun: 0.9, icon: 'hand' },
};
/* What things really do for him, per second, while he's doing them. Negative is good. */
const DOING = {
  chat: { company: -0.085 }, high5: { company: -0.16, pride: -0.04 }, receive: { company: -0.04, fun: -0.03 }, help: { company: -0.07, pride: -0.05 }, laugh: { fun: -0.09 }, cheer: { company: -0.07, fun: -0.03 }, boo: { fun: -0.03 }, tug: { fun: -0.08 }, ask: { company: -0.04 },
  dance: { fun: -0.1, pride: -0.03 }, flex: { pride: -0.14 }, hips: { rest: -0.02 }, cross: { calm: -0.07 }, inspect: { calm: -0.09, pride: -0.02 }, confide: { company: -0.08, calm: -0.03 }, hide: { calm: -0.11 }, stretch: { rest: -0.06, fun: -0.02 }, wave: { company: -0.13 }, encore: { fun: -0.03 }, peek: { fun: -0.04 }, walk: { fun: -0.012 }, push: { rest: 0.02, pride: -0.02 }, haul: { calm: -0.03, pride: -0.04, rest: 0.01 }, idle: { rest: -0.008 }, fight: { rest: 0.004, fun: -0.015 }, puffed: { rest: -0.03 }, food: { fun: -0.01 }, tut: { pride: -0.06 }, cantLook: { calm: 0.05 },
};

function createWants(a) {
  const { man, W, B, S, say, ego, like, setAct, face2, pos, rayHit, groundAt, sameLevel, goForBall, findBall, crates, crown, canMount, settled, perchFor, dropAhead, edgeUp, lowRoof, openLedges, stringEnd, ladderAt, grabbed, soft, boxedIn, escape, spring, startSit, dropBalloons, social, zone, roper } = a;
  Object.assign(WORTH, MOOD_FOR); const { sim, kind } = W, N = B.needs = {}, stale = B.stale = {};
  for (const n in NEEDS) N[n] = ego.start[n] === undefined ? 0.3 : ego.start[n];
  const rate = n => ego.needs[n] === undefined ? 1 : ego.needs[n];
  /* dv > 0 makes it worse, dv < 0 better */
  const feel = (n, dv) => { N[n] = clamp(N[n] + dv * (dv > 0 ? rate(n) : 1), 0, 1); };

  /* ---------- living ---------- */
  let was = null;
  function live(dt) {
    const z = zone(B.com.x, B.com.y); B.zoneFor = z === B.zoneNow ? (B.zoneFor || 0) + dt : 0; B.zoneNow = z;
    for (const n in NEEDS) feel(n, NEEDS[n].rise * dt);
    const doing = B.st === 'stand' && DOING[B.act.name === 'inspect' && B.act.confide ? 'confide' : B.act.name]; if (doing) for (const n in doing) feel(n, doing[n] * dt);
    if (B.st === 'stand' && Math.abs(B.walkV) > 0.1) feel('rest', Math.abs(B.walkV) * 0.006 * dt);
    if (B.st === 'sit') { feel('rest', (B.sitting.nap ? -0.085 : -0.05) * dt); feel('calm', -0.02 * dt); const m = social.mate(); if (m && m.B.st === 'sit' && Math.abs(m.B.com.x - B.com.x) < 1.4) feel('company', -0.05 * dt); }
    if (B.st === 'hang' || B.st === 'rope') feel('rest', 0.012 * dt); if (B.st === 'rope') feel('fun', -0.03 * dt); if (B.bal.length) { feel('fun', -0.02 * dt); feel('calm', -0.01 * dt); }
    if (B.fear > 0.35 && !ego.thrill) feel('calm', B.fear * 0.05 * dt);
    // the things that just happen to him
    const now = { kicks: S.kicks, tosses: S.tosses, catches: S.catches, climbs: S.climbs, vaults: S.vaults, falls: S.falls, throws: S.throws, bonks: S.bonks, hops: B.tr ? B.tr.n : 0, stunt: B.stunt };
    if (was) {
      const up = k => now[k] > was[k];
      if (up('kicks')) { feel('fun', -0.14); feel('pride', -0.14); } if (up('tosses')) { feel('fun', -0.12); feel('pride', -0.06); feel('rest', 0.02); } if (up('catches')) { feel('fun', -0.14); feel('pride', -0.12); if (social.mate()) feel('company', -0.07); }
      if (up('climbs')) { feel('pride', -0.5); feel('fun', -0.12); feel('rest', 0.15); } if (up('vaults')) { feel('pride', -0.16); feel('fun', -0.08); feel('rest', 0.04); }
      if (up('hops')) { feel('fun', -0.09); feel('rest', 0.025); } if (now.stunt !== was.stunt && now.stunt) { if (now.stunt.kind === 'flip') feel('pride', -0.12); if (now.stunt.kind === 'leap') feel(ego.thrill ? 'fun' : 'calm', ego.thrill ? -0.15 : 0.08); }
      if (up('falls')) { feel('calm', 0.06); feel('pride', 0.07); feel('rest', 0.03); } if (up('bonks')) feel('calm', 0.05); if (up('throws')) ego.thrill ? feel('fun', -0.5) : feel('calm', 0.25);
    }
    was = now;
    for (const k in stale) if ((stale[k] -= dt / 75) <= 0) delete stale[k];
  }

  /* ---------- what each verb needs, and how to start it ----------
     Each takes a prop (or place) and returns what to do, or null if it isn't possible right now. */
  const P = () => pos(man.pelvis), near = (b, r) => Math.abs(b.getPosition().x - P().x) < r, free = () => !B.bal.length;
  const onMyFloor = c => { const q = c.getPosition(); return sameLevel(q.x, q.y) && Math.abs(q.y - c.getUserData().s / 2 - B.refY) < 0.1 && near(c, 6) && settled(c) && !grabbed(c) && !soft.some(o => o.b === c); };
  const VERBS = {
    ball: b => free() && b === findBall() ? () => goForBall(b) : null,
    hold: b => { const q = b.getPosition(), e = stringEnd(b); return !sim.men.some(m => m.B.bal.includes(b)) && !grabbed(b) && near(b, 6) && B.bal.length < 3 && e.y - B.refY < 2.3 && e.y - B.refY > 0.6 && sameLevel(q.x, B.refY + 1) && !onStairs(q.x, 0.2) ? () => setAct('toBalloon', 9, { b }) : null; },
    rungs: b => { const L = b.getUserData().hook, p = P(); if (!L || !free()) return null; const up = zone(p.x, p.y) === L.base && B.refY < L.baseY + 0.3, top = L.zone === zone(p.x, p.y); return up || top ? () => setAct('toLadder', 10, { b, up }) : null; },
    haul: b => { const q = b.getPosition(), p = P(), v = b.getLinearVelocity(); return !b.getUserData().hook && free() && !grabbed(b) && zone(p.x, p.y) === 'floor' && q.x > ARENA.open[0] && q.x < ARENA.open[1] && q.y < 1.9 && openLedges().length && hyp(v.x, v.y) < 0.3 ? () => setAct('haul', 14, { b, ph: 'go' }) : null; },
    bounce: b => { const q = b.getPosition(); return free() && !(B.bored > sim.time) && !grabbed(b) && Math.abs(wrap(b.getAngle())) < 0.2 && !lowRoof(b) && sameLevel(q.x, q.y + 0.4) && near(b, 8) ? () => setAct('toTramp', 12, { b }) : null; },
    step: c => { const p = P(), L = free() && zone(p.x, p.y) === 'floor' && B.refY < 0.3 && !grabbed(c) && perchFor(c); return L && L.y - B.refY > 2.75 ? () => setAct('toCrate', 10, { b: c, L }) : null; },
    top: c => { const q = c.getPosition(), side = Math.sign(q.x - P().x) || 1; return free() && near(c, 5) && crown(c) === c && sameLevel(q.x, q.y) && groundAt(q.x - side * (c.getUserData().s / 2 + 0.3), B.refY + 0.4, 0.8) && canMount(c, side) ? () => setAct('toTop', 9, { b: c, side }) : null; },
    inspect: c => onMyFloor(c) ? () => setAct('inspect', 9, { b: c }) : null,
    confide: c => onMyFloor(c) && N.company > 0.55 && !(social.mate() && Math.abs(social.mate().B.com.x - P().x) < 3) ? () => setAct('inspect', 9, { b: c, confide: true }) : null,
    hide: c => { if (!onMyFloor(c) || N.calm < 0.35) return null; const q = c.getPosition(), from = sim.pointer.active ? sim.pointer.x : social.mate() ? social.mate().B.com.x : q.x - 1, side = Math.sign(q.x - from) || 1; return groundAt(q.x + side * 0.7, B.refY + 0.4, 0.8) && !rayHit(q.x + side * 0.36, B.refY + 0.3, q.x + side * 0.9, B.refY + 0.3) ? () => setAct('hide', 14, { b: c, side }) : null; },
    seat: c => {
      if (!onMyFloor(c) || crown(c) !== c) return null; const q = c.getPosition(), h = c.getUserData().s / 2, top = q.y + h; if (top - B.refY < 0.5 || top - B.refY > 0.85 || rayHit(q.x, top + 0.05, q.x, top + 1.15)) return null;
      const taken = d => sim.men.some(m => m !== man && m.B.sitting && m.B.sitting.c === c && m.B.sitting.d === d), ok = d => !taken(d) && !!groundAt(q.x + d * (h + 0.4), B.refY + 0.4, 0.6) && !rayHit(q.x + d * (h + 0.04), B.refY + 0.3, q.x + d * (h + 0.75), B.refY + 0.3);
      const mine = Math.sign(P().x - q.x) || 1, d = [mine, -mine].find(ok); return d ? () => setAct('toSeat', 10, { b: c, seat: { c, d, kind: 'crate' } }) : null;
    },
    ledge: L => L.y - B.refY > 1.7 && L.y - B.refY < 2.75 && Math.abs(L.x - P().x) < 6 && free() && L.base === zone(P().x, P().y) ? () => setAct('toLedge', 9, { x: L.x + L.out * 0.27, v: 1.15, L }) : null,
    lookout: L => Math.abs(B.refY - L.y) < 0.1 && zone(L.x - L.out * 0.2, L.y + 0.8) === zone(P().x, P().y) && !ladderAt(L) && free() && !sim.men.some(m => m !== man && m.B.sitting && m.B.sitting.L === L) ? () => setAct('toSeat', 10, { seat: { L, d: L.out, kind: 'edge' } }) : null,
    down: L => { if (!free() || ladderAt(L) || L.zone !== zone(P().x, P().y)) return null; const o = B.refY >= 2 && dropAhead(L.out, L.x - L.out * 0.28); if (o && o.crate) return () => setAct('toDrop', 9, { b: o.crate, L }); return L.y - L.baseY < 3.4 && (B.zoneFor || 0) > 25 ? () => (L.y - L.baseY <= ego.drop ? setAct('walk', 8, { x: L.x + L.out * 0.8, v: 1, out: true }) : setAct('lower', 9, { L })) : null; },      // been up here long enough: he'll risk the drop
    up: L => { const d = -L.out, E = free() && edgeUp(d); return E === L ? () => setAct('walk', 4, { x: L.x + d * 0.6, v: 1 }) : null; },
  };
  WORTH.down = WORTH.down || { fun: 0.3, pride: 0.2, risk: 0.15, icon: 'crate' }; WORTH.up = WORTH.up || { pride: 0.6, fun: 0.2, effort: 0.3, icon: 'star' };
  const flat = () => { const p = P(); return [0.45, -0.45].every(d => { const g = groundAt(p.x + d, B.refY + 0.4, 0.8); return g && Math.abs(g.y - B.refY) < 0.04; }); };
  const SELF = {
    floor: () => N.rest > 0.45 && flat() && free() ? () => startSit({ kind: 'floor', d: man.f }) : null,
    stretch: () => () => { setAct('stretch', 2.0); if (Math.random() < 0.7) say('stretch', 1, 1.6); },
    wander,
    join: () => { const m = social.mate(), p = P(); if (!m || m.B.held || zone(m.B.com.x, m.B.com.y) !== zone(p.x, p.y)) return null; const d = m.B.com.x - p.x; return Math.abs(d) > 1.7 && Math.abs(d) < 9 ? () => { B.socialCd = 0; setAct('walk', 8, { x: clamp(m.B.com.x - Math.sign(d) * 1.15, 0.5, WORLD.w - 0.5), v: 1.2 }); } : null; },
    dance: () => flat() && free() ? () => { setAct('dance', rand(2, 3.2)); say('dance', 1, 1.6); } : null,
    flex: () => free() ? () => { setAct('flex', 1.9); say('flex', 1, 1.6); } : null,
    hop: () => { const p = P(); return free() && flat() && !rayHit(p.x, p.y + 0.5, p.x, p.y + 1.9) ? () => { say('hopSpot', 1, 1.4); feel('fun', -0.1); spring(0, 2.5); } : null; },
    cross: () => free() ? () => { setAct('cross', rand(2.2, 3.4)); if (Math.random() < 0.7) say('cross', 1, 1.6); } : null,
    moonhop: () => B.bal.length ? () => { feel('fun', -0.12); setAct('moonhop', 2, { b: B.bal[0] }); } : null,
    wave: () => sim.pointer.active && Math.hypot(sim.pointer.x - P().x, sim.pointer.y - P().y) < 4.5 && B.fear < 0.3 && B.anger < 0.3 ? () => { setAct('wave', 1.6); B.joy = 1.6; face2(sim.pointer.x); say('wave', 1, 1.5); } : null,
    encore: () => ego.thrill && S.throws && free() && sim.pointer.active && Math.hypot(sim.pointer.x - P().x, sim.pointer.y - P().y) < 4.5 ? () => a.encore() : null,
  };
  function wander() {
    const p = P(); let x = clamp(p.x + pick([-1, 1]) * rand(1.2, 5), 0.5, WORLD.w - 0.5); const m = social.mate();
    if (m && N.company > 0.5 && zone(m.B.com.x, m.B.com.y) === zone(p.x, p.y) && Math.abs(m.B.com.x - p.x) > 2) x = m.B.com.x + (Math.sign(p.x - m.B.com.x) || 1) * rand(1, 1.6);      // drifts over towards the other one
    return () => { setAct('walk', rand(3, 7), { x, v: rand(0.8, 1.3) }); if (Math.random() < 0.35) { say('hum', 0, 2); B.joy = 1.5; } };
  }

  /* ---------- looking around ---------- */
  function survey() {
    const out = [], add = (verb, go, at, drive = 1, key = verb) => { if (go && WORTH[verb]) out.push({ verb, key, go, far: at === undefined ? 0 : Math.abs(at - P().x), drive }); };
    for (const b of sim.props) for (const v of b.getUserData().offers || []) if (VERBS[v]) add(v, VERBS[v](b), b.getPosition().x, 1);
    for (const L of LEDGES) for (const v of L.offers) if (VERBS[v]) add(v, VERBS[v](L), L.x, 1);
    if (free()) for (const o of roper.options()) add(o.verb, o.go, o.x, 1);
    for (const v in SELF) add(v, SELF[v]());
    for (const [w, go, verb] of social.ideas()) add(verb, go, social.mate().B.com.x, w);
    return out;
  }
  const THING = { ball: 'ball', hold: 'balloon', moonhop: 'balloon', bounce: 'tramp', rungs: 'ladder', haul: 'haul', step: 'crate', down: 'crate', inspect: 'crate', seat: 'rest', floor: 'rest', lookout: 'rest' };
  /* how much good would that do me? */
  function score(o) {
    const w = WORTH[o.verb]; let s = 0, top = 0, why = null; const want = n => n === 'spite' ? Math.max(B.grudge || 0, social.mate() ? -sim.bond.v - 0.05 : 0, 0) : N[n];
    for (const n in w) if (NEEDS[n] || n === 'spite') { let g = w[n] * want(n) ** 1.6; if (o.verb === 'ball' && n === 'fun' && social.mate()) g *= 1.15; s += g; if (g > top) { top = g; why = n; } }
    if (o.verb === 'ball' && social.mate() && social.free(social.mate())) s += 0.45 * N.company ** 1.6;                        // better with two
    if ((o.verb === 'seat' || o.verb === 'floor' || o.verb === 'lookout') && social.mate() && social.mate().B.sitting && Math.abs(social.mate().B.com.x - P().x) < 3) s += 0.4 * N.company ** 1.6;      // so is a sit-down
    o.why = why; s *= o.drive * like(THING[o.verb] || o.verb) * (1 - 0.8 * Math.min(1, stale[o.key] || 0));
    return s - o.far * 0.008 - (w.effort || 0) * N.rest ** 2 * 0.35 - (w.risk || 0) * (N.calm * 0.5 + Math.max(0, ego.fear - 0.6) * 0.14);
  }
  function choose() {
    if (roper.eager()) return;
    // did the last thing help? if not, he's off it for a while
    if (B.quest) { const q = B.quest, got = q.had - (N[q.why] || 0); if (N[q.why] !== undefined && got < q.hoped * 0.2) stale[q.key] = Math.min(1.5, (stale[q.key] || 0) + 0.45); B.quest = null; }
    const all = survey(); for (const o of all) o.s = score(o) + rand(0, 0.025); all.sort((x, y) => y.s - x.s); B.options = all.slice(0, 6).map(o => ({ verb: o.verb, why: o.why, s: o.s }));
    const best = all[0]; if (!best || best.s < 0.028) { potter(); return; }                                                        // nothing much wrong with the world
    const good = all.filter(o => o.s > best.s * 0.72); let w = Math.random() * good.reduce((t, o) => t + o.s * o.s, 0), o = good.find(o => (w -= o.s * o.s) <= 0) || best;
    stale[o.key] = Math.min(1.5, (stale[o.key] || 0) + 0.5); B.quest = { key: o.key, why: o.why, had: N[o.why], hoped: WORTH[o.verb][o.why] * 0.5 };
    const need = N[o.why] || 0, icon = WORTH[o.verb].icon;
    if (icon && need > 0.35) B.thought = { icon, why: o.why, at: sim.time, until: sim.time + 1.7 };
    if (need > 0.62 && sim.time > (B.moanAt || 0)) { B.moanAt = sim.time + rand(14, 24) / ego.talk; say('need:' + o.why, 1, 1.6); }
    o.go();
  }
  function potter() { const r = Math.random(); if (r < 0.3) setAct('hips', 1.8); else if (r < 0.5) setAct('scratch', 1.3); else if (r < 0.75) setAct('idle', rand(1.5, 3)); else wander()(); }
  /* someone's just given him this: what's the best thing to do with it? */
  function useFor(b) { const list = (b.getUserData().offers || []).filter(v => VERBS[v] && !['seat', 'hide', 'confide', 'inspect'].includes(v)).map(v => ({ v, go: VERBS[v](b) })).filter(o => o.go); if (!list.length) return null; list.sort((x, y) => (WORTH[y.v].fun || 0) - (WORTH[x.v].fun || 0)); return list[0].go; }
  const worst = () => Object.keys(N).reduce((x, y) => N[y] > N[x] ? y : x);
  return { live, choose, feel, useFor, worst, survey, score };
}
