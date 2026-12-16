// Grab, fling, copy, delete and pop everything at random, then check everyone ends up on their feet and in one piece.
//   node test/chaos.mjs [rounds] [people] [seed offset]
import { load, DT } from './load.mjs';
const rounds = +process.argv[2] || 24, people = +process.argv[3] || 2, off = +process.argv[4] || 0, arena = process.argv[5]; let errs = 0, nan = 0, resets = 0, acts = 0, slow = 0, sep = 0, chains = 0, coll = 0; const bad = [];
for (let k = 1; k <= rounds; k++) {
  const s = load(k * 13 + off); if (people > 1) s.addMan(6.6); let x = (k + off) * 7919; const R = () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; };
  s.pointer.active = true; if (arena) s.setArena(arena); else { s.addCrate(5.6, .345); s.addBall(3.4, .25); s.addLadder(7.9, 1.675); s.addTrampoline(12.35, 1.79); s.addBalloon(3.9, 2.6); }
  try {
    const N = (t, cb) => { for (let i = 0; i < t / DT; i++) { cb && cb(i * DT); const t0 = performance.now(); s.step(DT); slow = Math.max(slow, performance.now() - t0); s.events.length = 0; if (i % 30 === 0) for (const m of s.men) { const p = m.pos(m.pelvis); if (p.x !== p.x) nan++; if (m.B.cling) chains++; if (m.clash) coll++; for (const o of m.joints) { const a = o.j.getAnchorA(), b = o.j.getAnchorB(); sep = Math.max(sep, Math.hypot(a.x - b.x, a.y - b.y)); } } } };
    N(1);
    for (let t = 0; t < 22; t++) {
      const c = R(), b = s.props[Math.floor(R() * s.props.length)]; acts++;
      if (c < .03 && people > 1) { if (s.men.length > 1) s.removeMan(s.men[Math.floor(R() * 2)]); else s.addMan(6.6); N(1); continue; }
      if (b && c < .13) { s.duplicate(b); N(.5 + R()); continue; } if (b && c < .23 && s.props.length > 3) { s.remove(b); N(.5 + R()); continue; } if (b && c < .27 && b.getUserData().balloon) { s.pop(b); N(1); continue; }
      let g; if (c < .65) { const m = s.men[Math.floor(R() * s.men.length)], q = m.parts[Math.floor(R() * m.parts.length)].b.getWorldCenter(); g = s.grabAt(q.x, q.y, .3); } else if (b) { const q = b.getPosition(); g = s.grabAt(q.x, q.y, .1); } if (!g) continue;
      let px = g.point().x, py = g.point().y; for (let n = 0; n < 2; n++) { const tx = .5 + R() * 12.5, ty = .5 + R() * 6, T = .25 + R() * 1.6, ox = px, oy = py; N(T, u => { const X = ox + (tx - ox) * u / T, Y = oy + (ty - oy) * u / T; s.pointer.x = X; s.pointer.y = Y; s.moveGrab(X, Y); }); px = tx; py = ty; if (R() < .3) N(1 + R() * 2.5); } s.release(); N(1 + R() * 4);
    }
    if (people > 1 && s.men.length < 2) s.addMan(6.6); const ok = new Map(); let w = 0; while (w < 45 && s.men.some(m => !(ok.get(m) > 1))) { N(.1); w += .1; for (const m of s.men) if (!(ok.get(m) > 1)) ok.set(m, (m.B.st === 'stand' && m.B.rise >= 1) || m.B.st === 'ladder' || m.B.st === 'sit' ? (ok.get(m) || 0) + .1 : 0); }
    for (const m of s.men) if (!(ok.get(m) > 1)) bad.push(`round ${k}: ${m.id ? 'Twig' : 'Stick'} ${m.B.st}/${m.B.act.name} at ${m.B.com.x.toFixed(1)},${m.B.com.y.toFixed(1)}${m.B.brawl ? ' (fighting)' : ''}`);
  } catch (e) { errs++; console.log('round', k, e.stack.split('\n').slice(0, 4).join('\n')); } resets += s.resets || 0;
}
console.log({ rounds, people, actions: acts, errors: errs, nan, lostAndReset: resets, worstJointStretch: +sep.toFixed(2), stepsHangingOnToEachOther: chains, stepsColliding: coll, slowestStepMs: +slow.toFixed(1), neverRecovered: bad.filter(b => !b.includes('(fighting)')), stillFighting: bad.length });
