/* ======================================================================
   FOOD
   Health and stamina carry on after a fight and mend slowly. Food mends them
   fast, three bites at a time. They only go after what they can actually see.
   ====================================================================== */
const FOODS = {          // how much of each bar the whole thing is worth
  apple:    { hp: 0.25, sta: 0.4 },
  banana:   { hp: 0.2, sta: 0.65 },
  pizza:    { hp: 0.45, sta: 0.35 },
  burger:   { hp: 0.6, sta: 0.25 },
  doughnut: { hp: 0.15, sta: 0.85 },
  sandwich: { hp: 0.4, sta: 0.5 },
};
const BITES = 3;

function createEater(a) {
  const { man, W, B, say, setAct, setFacing, armTo, pos, headPos, shoulderPos, handPos, rayHit, goTo, zone, ego, grabbed, alive } = a, { sim, V } = W;
  const me = () => pos(man.pelvis), known = new Set(), gaveUp = new Map(); B.meal = null;
  /* line of sight: in front of him and nothing in the way, or near enough to smell */
  function sees(b) {
    const e = headPos(), q = b.getPosition(), dx = q.x - e.x, d = hyp(dx, q.y - e.y); if (d < 1.1) return true; if (d > 9 || Math.sign(dx) !== man.f && Math.abs(dx) > 0.5) return false;
    const h = rayHit(e.x, e.y, q.x, q.y + 0.05); return !h || h.f > 0.96;
  }
  const taken = b => sim.men.some(m => m !== man && m.B.meal && m.B.meal.b === b);
  let t = 0;
  /* glance about a few times a second. Once he's seen it, he remembers it's there */
  function look(dt) {
    if ((t -= dt) > 0) return; t = 0.2 + rand(0, 0.1);
    for (const b of known) if (!alive(b)) known.delete(b); for (const [b, until] of gaveUp) if (sim.time > until) gaveUp.delete(b);
    if (B.koT > 0 || B.st === 'down' || B.sitting && B.sitting.nap) return;
    for (const b of W.kind('food')) if (!known.has(b) && sees(b)) { known.add(b); if (!taken(b)) { B.thought = { icon: 'food', at: sim.time, until: sim.time + 1.6 }; say(B.brawl ? 'fightFood' : 'seeFood', 2, 1.4); B.look = { x: b.getPosition().x, y: b.getPosition().y }; } }
  }
  /* the nearest thing to eat that he knows about and can get at */
  function best(sameFloor) {
    let top = null, bd = 99; const p = me(); for (const b of known) { const q = b.getPosition(), v = b.getLinearVelocity(); if (!alive(b) || grabbed(b) || taken(b) || gaveUp.has(b) || hyp(v.x, v.y) > 2) continue; const here = zone(q.x, q.y) === zone(p.x, p.y); if (sameFloor && !here) continue; const d = Math.abs(q.x - p.x) + (here ? 0 : 6); if (d < bd) { bd = d; top = b; } } return top;
  }
  const giveUp = b => gaveUp.set(b, sim.time + 20);
  /* one step of getting there and eating it. Returns 'done' when there's nothing more to do */
  function step(A, dt, v, hurry) {
    const b = A.food, p = me(); A.arms = null; if (!alive(b) || grabbed(b) || taken(b)) { B.meal = null; if (alive(b) && taken(b) && !A.sulked) { A.sulked = true; say('missedFood', 2, 1.4); } return 'done'; }
    const q = b.getPosition(), u = b.getUserData(), side = Math.sign(q.x - p.x) || man.f;
    if (!B.meal) {
      B.look = { x: q.x, y: q.y }; A.went = (A.went || 0) + dt; if (A.went > 9) { giveUp(b); return 'done'; } const off = Math.abs(q.x - p.x), low = q.y - B.refY;
      if (off < 0.55 && low > -0.85 && low < 1.9) {             // stoop and pick it up, even off the side of a crate
        setFacing(side); A.arms = 'pick'; A.q = { x: q.x, y: q.y }; A.low = low < 0.7 ? 1 : 0; const h = handPos(0); if (hyp(h.x - q.x, h.y - q.y) < 0.26 || (A.pick = (A.pick || 0) + dt) > 0.9) { B.meal = { b, t: 0 }; u.eater = man; if (!hurry) say('gotFood', 2, 1.2); }
      } else goTo(A, q.x - side * 0.34, v); return 'going';
    }
    const K = B.meal, h = headPos(); K.t += dt; A.low = 0; const chew = Math.sin(K.t * 16) * 0.015, up = { x: h.x + man.f * 0.24, y: h.y - 0.1 + chew }; A.arms = 'eat'; A.q = up; const at = handPos(0); b.setTransform(V(at.x + man.f * 0.05, at.y + 0.04), 0); b.setLinearVelocity(V(0, 0)); b.setAngularVelocity(0); B.look = { x: up.x + man.f, y: up.y - 0.2 };
    if (K.t > (K.n ? 0 : 0.35) + (K.n || 0) * (hurry ? 0.42 : 0.75) + 0.25 && (K.n || 0) < BITES) bite(b, K);
    return alive(b) && B.meal ? 'eating' : 'done';
  }
  function feed(m, f) { const o = m.B; o.hp = Math.min(1, o.hp + f.hp / BITES); o.sta = Math.min(1, o.sta + f.sta / BITES); o.hurt = Math.max(0, o.hurt - f.hp / BITES * 1.2); o.act.gassed = false; m.wants.feel('rest', -f.sta / BITES * 0.5); m.wants.feel('fun', -0.07); m.wants.feel('calm', -0.05); o.joy = 1.2; o.fed = sim.time; }
  function bite(b, K) {
    const u = b.getUserData(), f = FOODS[u.food], m = sim.men.find(m => m !== man), q = b.getPosition(); K.n = (K.n || 0) + 1; u.left--;
    const share = u.left === 0 && m && !B.brawl && sim.bond.v > 0.25 && m.B.st === 'stand' && Math.abs(m.B.com.x - B.com.x) < 1.6 && Math.abs(m.B.refY - B.refY) < 0.3; feed(share ? m : man, f); sim.events.push({ type: 'bite', x: q.x, y: q.y, food: u.food, last: u.left <= 0 });
    if (share) { say('shareFood', 2, 1.5); m.B.speak('thanks', 2, 1.4); W.feel(man, m, 0.09); } if (u.left <= 0) { sim.remove(b, true); B.meal = null; if (!share) say('yum', 2, 1.5); }
  }
  function arms(i, A) {
    if (A.arms === 'pick') { if (i) return false; armTo(0, A.q.x, A.q.y + 0.03, 1, 120); return true; } if (A.arms === 'eat') { if (i) return false; armTo(0, A.q.x, A.q.y, 1.1, 160); return true; } return false;
  }
  /* knocked over, or somebody's taken it: it drops */
  function check() { if (B.meal && (B.st !== 'stand' || B.held || !alive(B.meal.b) || !(B.act.name === 'food' || B.act.name === 'fight' && B.act.mode === 'snack'))) B.meal = null; if (!B.brawl) { B.hp = Math.min(1, B.hp + 0.0000417 * 1); B.sta = Math.min(1, B.sta + 0.0002); } }
  return { look, best, step, arms, check, sees, known, giveUp, feed };
}
