// The favicon and the share image, drawn with the same colours and face proportions as the game (see drawHead in src/view.js).
//   node stickman/art/art.mjs   → icon.svg, touch.svg and og.html, next to this file
// icon.svg goes into the page when it's built. og.png (1200 × 630) and touch.png (180 × 180) are screenshots of the other two.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), INK = '#15211f', FAR = '#4a625c', BLUE = '#2a3c96', BLUE_FAR = '#7583bd', TAPE = '#f4bd22', PAPER = '#fffaf0', HOT = '#e2472a';
const n = v => +v.toFixed(2), pts = a => a.map(p => p.map(n).join(',')).join(' ');
const spikes = (cx, cy, r0, r1, count, turn = 0, wob = () => 1) => pts(Array.from({ length: count * 2 }, (_, i) => { const a = turn + i * Math.PI / count, r = i % 2 ? r0 : r1 * wob(i / 2); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
const star = (x, y, r, turn = 0, w = r * 0.2) => `<polygon points="${spikes(x, y, r * 0.45, r, 5, turn - Math.PI / 2)}" fill="${TAPE}" stroke="${INK}" stroke-width="${n(w)}" stroke-linejoin="round"/>`;

/* a knocked-out head. `bold` makes the features bigger, for when it's going to be tiny */
function head({ x, y, R, turn = 0, f = 1, ink = INK, tuft, lump, bold = 1 }) {
  const w = R * 0.215 * (bold > 1 ? 1.12 : 1), lw = R * 0.085 * bold * 1.35, tiny = bold > 1, ex = R * (tiny ? 0.4 : 0.34), ey = -R * (tiny ? 0.16 : 0.12), q = R * (tiny ? 0.23 : 0.15), my = R * (tiny ? 0.4 : 0.42), mw = R * (tiny ? 0.42 : 0.3);
  const hair = tuft ? [[-0.5, 0.34], [-0.12, 0.46], [0.28, 0.36]].map(([a, l]) => `M${n(Math.sin(a * 0.5) * R * 0.9)} ${n(-Math.cos(a * 0.5) * R * 0.95)}Q${n(Math.sin(a) * R * 1.15)} ${n(-R * (1 + l * 0.7))} ${n(Math.sin(a * 1.5) * R * 1.2 - f * R * 0.12)} ${n(-R * (1 + l))}`).join('') : '';
  const cross = s => `M${n(s * ex - q)} ${n(ey - q)}l${n(2 * q)} ${n(2 * q)}M${n(s * ex + q)} ${n(ey - q)}l${n(-2 * q)} ${n(2 * q)}`;
  return `<g transform="translate(${n(x)} ${n(y)}) rotate(${turn})" stroke="${ink}" stroke-linecap="round" stroke-linejoin="round" fill="none">
  ${hair ? `<path d="${hair}" stroke-width="${n(w)}"/>` : ''}
  ${lump ? `<g transform="rotate(${lump})"><path d="M${n(-R * 0.36)} ${n(-R * 0.86)}C${n(-R * 0.4)} ${n(-R * 1.62)} ${n(R * 0.4)} ${n(-R * 1.62)} ${n(R * 0.36)} ${n(-R * 0.86)}" fill="#f2937a" stroke-width="${n(w)}"/><path d="M${n(-R * 0.1)} ${n(-R * 1.25)}q${n(R * 0.07)} ${n(-R * 0.09)} ${n(R * 0.17)} ${n(-R * 0.05)}" stroke="${PAPER}" stroke-width="${n(R * 0.08)}"/></g>` : ''}
  <circle r="${n(R)}" fill="${PAPER}" stroke-width="${n(w)}"/>
  <g transform="translate(${n(f * R * 0.1)} 0)"><path d="${cross(-1)}${cross(1)}" stroke-width="${n(lw)}"/>
  <path d="M${n(-mw)} ${n(my + R * 0.03)}Q0 ${n(my - R * 0.16)} ${n(mw)} ${n(my + R * 0.03)}" stroke-width="${n(lw)}"/>
  <path d="M${n(f * mw * 0.45 - R * 0.11 * bold)} ${n(my - R * 0.04)}v${n(R * 0.14)}a${n(R * 0.11 * bold)} ${n(R * 0.13 * bold)} 0 0 0 ${n(R * 0.22 * bold)} 0v${n(-R * 0.13)}" fill="${HOT}" stroke-width="${n(lw * 0.62)}"/></g></g>`;
}

/* ---------- the icon ---------- */
const burst = (w, c = 32, r = 32) => `<polygon points="${spikes(c, c, r * 0.7, r - w / 2, 9, -0.12, i => [1, 0.9, 1, 0.86, 1, 0.93, 1, 0.88, 0.98][i])}" fill="${TAPE}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${burst(2.2)}${head({ x: 32, y: 35.5, R: 19.5, turn: -8, f: 1, ink: BLUE, tuft: true, bold: 1.6 })}</svg>`.replace(/\n\s*/g, '');
const touch = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#c4dbd0"/><g transform="translate(3.5 3.5) scale(.89)">${burst(2)}${head({ x: 32, y: 35, R: 18.5, turn: -8, f: 1, ink: BLUE, tuft: true, bold: 1.4 })}</g></svg>`;

/* ---------- the share image ---------- */
const limb = (d, ink, w = 24) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`, hand = (x, y, ink) => `<circle cx="${x}" cy="${y}" r="15" fill="${ink}"/>`;
const W = 1200, H = 630, FLOOR = 566;
const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#c4dbd0"/>
${[86, 246, 406].map(y => `<path d="M0 ${y}H${W}" stroke="#afcabd" stroke-width="4"/>`).join('')}
<polygon points="${spikes(746, 262, 150, 218, 15, 0.1, i => [1, 0.86, 1.06, 0.92][Math.floor(i) % 4])}" fill="${PAPER}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
<polygon points="${spikes(746, 262, 108, 166, 15, 0.1, i => [1, 0.88, 1.05, 0.93][Math.floor(i) % 4])}" fill="${TAPE}"/>
<rect y="${FLOOR}" width="${W}" height="${H - FLOOR}" fill="#234a42"/><rect y="${FLOOR}" width="${W}" height="8" fill="#2f5d53"/>
<g fill="rgba(12,30,26,.28)"><ellipse cx="640" cy="${FLOOR + 5}" rx="96" ry="9"/><ellipse cx="930" cy="${FLOOR + 5}" rx="90" ry="8"/></g>
<!-- the rope he came in on -->
${[[INK, 17], ['#d9b27a', 10]].map(([c, w]) => limb('M1046 -20C1030 40 1004 90 985 128C972 160 1010 200 1004 262C1000 318 1030 352 1018 404', c, w)).join('')}<path d="M1046 -20C1030 40 1004 90 985 128C972 160 1010 200 1004 262C1000 318 1030 352 1018 404" fill="none" stroke="#a87c43" stroke-width="3" stroke-dasharray="12 14"/><circle cx="1018" cy="406" r="11" fill="#d9b27a" stroke="${INK}" stroke-width="4"/>
<!-- Stick, who was only standing there -->
${limb('M612 330Q560 346 520 300T470 244', FAR)}${hand(470, 244, FAR)}${limb('M598 446Q560 486 566 520L520 552', FAR)}${limb('M520 552l-34 -12', FAR, 22)}
${limb('M598 446Q590 390 614 326L644 276', INK)}${limb('M598 446Q650 480 652 516L664 554', INK)}${limb('M664 554h36', INK, 22)}
${limb('M612 330Q566 376 528 388T456 366', INK)}${hand(456, 366, INK)}
${head({ x: 664, y: 250, R: 62, turn: -16, f: 1, ink: INK, lump: 14 })}
<!-- Twig, who wasn't -->
${limb('M888 292Q930 350 918 396T868 452', BLUE_FAR)}${hand(868, 452, BLUE_FAR)}${limb('M1012 322Q1064 356 1112 336L1150 372', BLUE_FAR)}${limb('M1150 372l26 -20', BLUE_FAR, 22)}
${limb('M1012 322Q956 288 886 290L826 264', BLUE)}${limb('M1012 322Q1072 316 1098 268L1152 246', BLUE)}${limb('M1152 246l4 -34', BLUE, 22)}
${head({ x: 812, y: 258, R: 62, turn: 14, f: -1, ink: BLUE, tuft: true })}
${limb('M888 292Q944 262 950 214T986 128', BLUE)}${hand(986, 128, BLUE)}
${star(566, 196, 24, 0.3)}${star(528, 452, 17, -0.2)}${star(914, 190, 22, -0.35)}${star(738, 372, 21, 0.2)}${star(842, 396, 14, 0.5)}
<!-- things to be hit with -->
<g transform="translate(1104 ${FLOOR - 42}) rotate(0)"><rect x="-42" y="-42" width="84" height="84" fill="#d99a55" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><rect x="-25" y="-25" width="50" height="50" fill="#a96d31"/><path d="M-25 25L25 -25V-5L-5 25Z" fill="#d99a55"/><rect x="-25" y="-25" width="50" height="50" fill="none" stroke="${INK}" stroke-width="5"/></g>
<g transform="translate(392 ${FLOOR - 37}) rotate(14)"><clipPath id="b"><circle r="37"/></clipPath><circle r="37" fill="${PAPER}"/><g clip-path="url(#b)" fill="${HOT}">${[0, 120, 240].map(a => `<path transform="rotate(${a})" d="M0 0L-21 -44H21Z"/>`).join('')}</g><circle r="37" fill="none" stroke="${INK}" stroke-width="7"/></g>
<g font-family="Caveat Brush" stroke-linejoin="round" paint-order="stroke">
<text x="54" y="196" font-size="130" fill="${INK}">Stickman</text><text x="58" y="310" font-size="130" fill="${INK}">Toybox</text>
<text transform="translate(744 138) rotate(-4)" text-anchor="middle" font-size="126" fill="${HOT}" stroke="${INK}" stroke-width="18">BONK!</text></g>
</svg>`;
const font = fs.readFileSync(path.join(here, '../vendor/caveat-brush.woff2')).toString('base64');
fs.writeFileSync(path.join(here, 'icon.svg'), icon); fs.writeFileSync(path.join(here, 'touch.svg'), touch);
fs.writeFileSync(path.join(here, 'og.html'), `<!DOCTYPE html><meta charset="utf-8"><style>@font-face{font-family:"Caveat Brush";src:url(data:font/woff2;base64,${font})}body{margin:0}svg{display:block}</style>${scene}`);
