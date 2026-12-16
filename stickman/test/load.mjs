// Loads the simulation (no browser) with a seeded Math.random, so every run is repeatable.
import fs from 'fs'; import vm from 'vm'; import { createRequire } from 'module';
const R = new URL('..', import.meta.url).pathname;
export const SIM = ['room', 'people', 'lines', 'world', 'body', 'brain', 'rope', 'food', 'fight', 'social', 'wants'];
export const DT = 1 / 240;
const planck = createRequire(import.meta.url)(R + 'vendor/planck.min.js');
const code = SIM.map(f => fs.readFileSync(R + 'src/' + f + '.js', 'utf8')).join('\n') + ';globalThis.createSim=createSim;globalThis.ROOMS=Object.assign(Object.create({zone:(x,y)=>zone(x,y)}),ARENAS);';
const script = new vm.Script(code, { filename: 'sim.js' });
/* load(seed, { plain: true }) gives everyone ordinary traits, for testing the machinery rather than the characters */
export let rooms = null;      // the arena definitions
export function load(seed = 1, opts) {
  let s = seed >>> 0; const random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const M = {}; for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = random;
  const ctx = { Math: M, console, planck }; vm.createContext(ctx); script.runInContext(ctx); rooms = ctx.ROOMS; return ctx.createSim(planck, opts);
}
load(1);
