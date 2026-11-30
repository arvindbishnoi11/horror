/**
 * Mounts the real UI in jsdom (no WebGL) and walks every screen, catching
 * runtime errors that only appear inside effects / user interaction.
 *   npx esbuild tools/smoke-dom.tsx --bundle --platform=node --format=cjs --outfile=.tmp/dom.cjs --loader:.css=empty && node .tmp/dom.cjs
 */
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  pretendToBeVisual: true, url: 'http://localhost/',
});
const g: any = globalThis;
g.window = dom.window;
g.document = dom.window.document;
g.navigator = dom.window.navigator;
g.HTMLElement = dom.window.HTMLElement;
g.HTMLCanvasElement = dom.window.HTMLCanvasElement;
g.requestAnimationFrame = (fn: any) => dom.window.setTimeout(() => fn(performance.now()), 16);
g.cancelAnimationFrame = (id: any) => dom.window.clearTimeout(id);
g.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
dom.window.matchMedia = g.matchMedia as any;
g.IS_REACT_ACT_ENVIRONMENT = true;
g.MutationObserver = dom.window.MutationObserver;
g.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
g.localStorage = dom.window.localStorage;
g.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };

import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { useGame } from '../src/systems/store';
import { HUD } from '../src/ui/HUD';
import {
  CreditsScreen, DeathScreen, DocumentScreen, EndingScreen, HowToPlay, InventoryScreen,
  KeypadScreen, LoadingScreen, MainMenu, PauseScreen, SettingsScreen,
} from '../src/ui/Screens';

let failures = 0;
const root = createRoot(document.getElementById('root')!);

async function render(node: React.ReactElement, label: string) {
  try {
    await act(async () => { root.render(node); await new Promise((r) => setTimeout(r, 30)); });
    const text = document.getElementById('root')!.textContent ?? '';
    console.log(`  ok    ${label.padEnd(12)} ${text.length} chars of text`);
    return text;
  } catch (err) {
    failures++;
    console.log(`  FAIL  ${label}: ${(err as Error).message}\n${(err as Error).stack?.split('\n').slice(1, 4).join('\n')}`);
    return '';
  }
}

const run = async () => {
  console.log('— screens');
  useGame.getState().startNewGame();
  useGame.getState().readDoc('doc_code');
  useGame.getState().addItem('key_brass', 1);
  useGame.getState().addItem('battery', 2);

  const screens: [string, React.ReactElement, () => void, string | null][] = [
    ['menu', React.createElement(MainMenu), () => useGame.getState().setPhase('menu'), 'THE FORGOTTEN WARD'],
    ['loading', React.createElement(LoadingScreen), () => {}, 'FORGOTTEN'],
    ['howto', React.createElement(HowToPlay), () => {}, 'Movement'],
    ['settings', React.createElement(SettingsScreen), () => {}, 'sensitivity'],
    ['paused', React.createElement(PauseScreen), () => {}, 'Paused'],
    ['inventory', React.createElement(InventoryScreen), () => {}, 'Brass Key'],
    ['document', React.createElement(DocumentScreen), () => useGame.getState().openDoc('doc_letter'), 'Mira'],
    ['keypad', React.createElement(KeypadScreen), () => useGame.getState().openKeypad('thb_keypad_stair'), 'Access Panel'],
    ['dead', React.createElement(DeathScreen), () => {}, 'YOU DIED'],
    ['ending', React.createElement(EndingScreen), () => {}, 'Out'],
    ['credits', React.createElement(CreditsScreen), () => {}, 'Credits'],
  ];
  for (const [name, el, setup, expect] of screens) {
    setup();
    const text = await render(el, name);
    if (expect && !text.includes(expect)) { failures++; console.log(`  FAIL  ${name} is missing "${expect}"`); }
  }

  console.log('— HUD');
  useGame.getState().setPhase('playing');
  await act(async () => { root.render(React.createElement(HUD)); await new Promise((r) => setTimeout(r, 20)); });
  const hud = document.getElementById('root')!.textContent ?? '';
  if (!hud.includes('OBJECTIVE')) { failures++; console.log('  FAIL  HUD has no objective'); }
  if (!hud.includes('TORCH')) { failures++; console.log('  FAIL  HUD has no battery bar'); }
  console.log(`  ok    HUD          ${hud.length} chars`);

  // exercise the interaction + store APIs the UI calls
  console.log('— store actions used by the UI');
  const s = useGame.getState();
  const before = s.notifications.length;
  s.notify('test', 'info');
  if (useGame.getState().notifications.length !== before + 1) { failures++; console.log('  FAIL  notify did not append'); }
  useGame.getState().pressKeypad('1');
  useGame.getState().pressKeypad('2');
  useGame.getState().pressKeypad('3');
  useGame.getState().pressKeypad('4');
  if (useGame.getState().keypadValue !== '1234') { failures++; console.log('  FAIL  keypad input'); }
  useGame.getState().pressKeypad('5');
  if (useGame.getState().keypadValue !== '1234') { failures++; console.log('  FAIL  keypad overflow guard'); }
  useGame.getState().clearKeypad();
  useGame.getState().cycleQuality();
  useGame.getState().setShowDebug(true);
  useGame.getState().saveNow(true);
  if (!useGame.getState().hasSave) { failures++; console.log('  FAIL  save'); }
  useGame.getState().loadSave();
  console.log('  ok    store actions');

  await act(async () => { root.unmount(); });
  console.log(failures ? `\n${failures} FAILURES` : '\nRESULT: OK');
  (globalThis as any).process?.exit(failures ? 1 : 0);
};

run().catch((e) => { console.error(e); (globalThis as any).process?.exit(1); });
