// Sitting down and getting up again, each kind, each person.   node test/sit.mjs [how many failures to print]
import { load, DT } from './load.mjs';
const verb = +process.argv[2] || 0;
for (const kind of ['floor', 'crate', 'edge']) for (const who of [0, 1]) {
  let sat = 0, up = 0, n = 16; const bad = [];
  for (let k = 1; k <= n; k++) {
    const s = load(k * 19); if (who) { s.addMan(6.6); s.removeMan(s.men[0]); } const m = s.men[0], B = m.B, L = s.LEDGES[k % 2 ? 1 : 2], d = k % 2 ? -1 : 1, log = []; let last = '';
    const N = (t, until) => { for (let i = 0; i < t / DT; i++) { s.step(DT); s.events.length = 0; const key = B.st + '/' + B.act.name; if (key !== last) { log.push(s.time.toFixed(1) + key); last = key; } if (until && until()) return true; } return false; };
    let box; if (kind === 'crate') { box = s.addCrate(3.6 + (k % 4) * .3, .345); box.setAngle(0); m.place(6.5, 0); } else m.place(kind === 'edge' ? 6 : 8, kind === 'edge' ? 2.43 : 0); N(1.4);
    Object.assign(B.needs, { rest: .9, fun: 0, company: 0, pride: 0, calm: 0 }); if (kind === 'floor') m.sitDown({ kind, d: m.f }); else m.setAct('toSeat', 10, { b: box, seat: kind === 'crate' ? { c: box, d: 1, kind } : { L, d, kind } });
    N(9, () => B.st === 'sit'); const ok = B.st === 'sit' && !N(4, () => B.st !== 'sit'); sat += ok; if (ok) { B.needs.rest = 0; const r = N(9, () => B.st === 'stand' && B.rise >= 1); let f = log.some(l => l.includes('down')) && kind !== 'floor'; up += r && !f; if (!r || f) bad.push('up  ' + log.join(' ')); } else bad.push('sit ' + log.join(' '));
  }
  console.log(kind.padEnd(6), ['Stick', 'Twig'][who].padEnd(6), `sat ${sat}/${n}, up cleanly ${up}/${sat}`); if (verb) console.log(bad.slice(0, verb).map(b => '   ' + b).join('\n'));
}
