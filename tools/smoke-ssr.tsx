/**
 * Server-renders every UI screen to catch runtime errors in components that a
 * browser-less sandbox cannot otherwise exercise. Run with:
 *   npx esbuild tools/smoke-ssr.tsx --bundle --platform=node --format=esm --outfile=.tmp/ssr.mjs && node .tmp/ssr.mjs
 */
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => { mem.set(k, String(v)); },
  removeItem: (k: string) => { mem.delete(k); },
};
(globalThis as any).window = {
  addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; },
  matchMedia: () => ({ matches: false }),
  location: { href: 'http://localhost/' },
};
(globalThis as any).requestAnimationFrame = (fn: any) => setTimeout(fn, 16);
(globalThis as any).cancelAnimationFrame = (id: any) => clearTimeout(id);

import { useGame } from '../src/systems/store';
import { App } from '../src/App';

const phases = ['boot', 'menu', 'howto', 'settings', 'paused', 'inventory', 'document', 'keypad', 'dead', 'ending', 'credits'] as const;

let failures = 0;
useGame.getState().startNewGame();
useGame.getState().readDoc('doc_code');
useGame.getState().addItem('key_brass', 1);
useGame.getState().addItem('battery', 2);

for (const p of phases) {
  try {
    useGame.getState().setPhase(p as any);
    if (p === 'document') useGame.getState().openDoc('doc_letter');
    if (p === 'keypad') useGame.getState().openKeypad('thb_keypad_stair');
    const html = renderToStaticMarkup(React.createElement(App));
    const len = html.length;
    if (p === 'menu') console.log('MENU MARKUP:', html.slice(0, 1200));
    if (len < 200) throw new Error(`suspiciously short markup (${len})`);
    console.log(`  ok    ${p.padEnd(10)} ${len} bytes`);
  } catch (err) {
    failures++;
    console.log(`  FAIL  ${p}: ${(err as Error).message}`);
  }
}

// sanity: the menu must contain the game title, the HUD the objective text
useGame.getState().setPhase('menu');
const menu = renderToStaticMarkup(React.createElement(App));
if (!menu.includes('THE FORGOTTEN WARD')) { failures++; console.log('  FAIL  menu is missing the title'); }
useGame.getState().setPhase('playing');
const hud = renderToStaticMarkup(React.createElement(App));
if (!hud.includes('OBJECTIVE')) { failures++; console.log('  FAIL  HUD is missing the objective block'); }

console.log(failures ? `\n${failures} FAILURES` : '\nRESULT: OK');
if (failures) (globalThis as any).process?.exit(1);
