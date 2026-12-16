// Combines the source files into one page that works offline when you double-click it.
//   node stickman/build.mjs            → ../stickman-ragdoll.html
//   node stickman/build.mjs out.html   → somewhere else
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), read = f => fs.readFileSync(path.join(here, f), 'utf8');
const SIM = ['room', 'people', 'lines', 'world', 'body', 'brain', 'rope', 'food', 'fight', 'social', 'wants'].filter(f => fs.existsSync(path.join(here, 'src', f + '.js')));
const font = fs.readFileSync(path.join(here, 'vendor/caveat-brush.woff2')).toString('base64');
const parts = {
  '/*ICON*/': Buffer.from(read('art/icon.svg')).toString('base64'),
  '/*FONT*/': `  @font-face { font-family: "Caveat Brush"; src: url(data:font/woff2;base64,${font}) format("woff2"); }`,
  '/*PLANCK*/': read('vendor/planck.min.js').replace(/\/\/# sourceMappingURL=.*/, '').trim(),
  '/*SIM*/': SIM.map(f => read(`src/${f}.js`).trim()).join('\n\n'),
  '/*VIEW*/': read('src/view.js').trim(),
};
let html = read('src/page.html');
for (const [mark, text] of Object.entries(parts)) { if (html.split(mark).length !== 2) throw new Error('page.html needs exactly one ' + mark); html = html.replace(mark, () => text); }
const out = path.resolve(process.argv[2] || path.join(here, '../stickman-ragdoll.html'));
fs.writeFileSync(out, html); console.log(`${out}  ${(html.length / 1024).toFixed(0)} KB`);
