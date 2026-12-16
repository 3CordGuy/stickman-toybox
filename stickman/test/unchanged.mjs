// Is the machinery still doing exactly what it did? One stickman with ordinary traits (PLAIN in src/people.js), so tuning a personality doesn't count. Compares 14 seeded runs with golden.json, to the last digit.
//   node test/unchanged.mjs           compare
//   node test/unchanged.mjs --save    accept the current behaviour as the new reference (after a change you meant to make)
import fs from 'fs'; import { load, DT } from './load.mjs'; import { golden } from './golden-run.mjs';
const file = new URL('golden.json', import.meta.url), now = golden(k => load(k, { plain: true }), DT);
if (process.argv[2] === '--save') { fs.writeFileSync(file, JSON.stringify(now, null, 1)); console.log('saved'); }
else { const was = JSON.parse(fs.readFileSync(file)), same = now.filter((l, i) => l === was[i]).length; now.forEach((l, i) => { if (l !== was[i]) console.log('changed\n  was', was[i], '\n  now', l); }); console.log(`${same}/${was.length} identical`); }
