import { useEffect, useMemo, useState } from 'react';
import { useGame, runtime } from '../systems/store';
import { DOCS, ITEMS, ENDING_TEXT } from '../data/story';
import { QUALITY, DIFFICULTY } from '../data/gameConfig';
import { FLOOR_NAMES } from '../data/level';
import { audio } from '../systems/AudioEngine';
import { submitKeypad } from '../systems/interactions';
import { canFitBattery, fitBattery } from '../systems/actions';
import { REJECTED_ASSETS, ASSETS } from '../data/assetManifest';

/* -------------------------------------------------------------------------- */

export function LoadingScreen() {
  const progress = useGame((s) => s.bootProgress);
  const task = useGame((s) => s.bootTask);
  const tips = [
    'The torch drains. Batteries are scattered through the wards.',
    'Sprinting is loud. Kneeling is quiet, and slow.',
    'Closed doors block sound as well as sight. Use them.',
    'The keypad codes are written down somewhere in the building.',
    'Cold storage keeps things fresh. Do not linger.',
  ];
  const [tip] = useState(() => tips[Math.floor(Math.random() * tips.length)]);
  return (
    <div className="screen loading-screen">
      <div className="fog-layer" />
      <div className="loading-inner">
        <div className="brand small">ST. ALDRIC&rsquo;S HOSPITAL &middot; 1994</div>
        <h1 className="title">THE FORGOTTEN WARD</h1>
        <div className="loadbar">
          <div className="loadbar-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
        <div className="load-task">{task}<span className="pct">{Math.round(progress * 100)}%</span></div>
        <p className="tip">{tip}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function MainMenu() {
  const hasSave = useGame((s) => s.hasSave);
  const phase = useGame((s) => s.phase);
  const setPhase = useGame((s) => s.setPhase);
  const startNewGame = useGame((s) => s.startNewGame);
  const continueGame = useGame((s) => s.continueGame);
  const deleteSave = useGame((s) => s.deleteSave);
  const [confirmNew, setConfirmNew] = useState(false);

  const begin = async () => {
    await audio.init();
    audio.setVolumes(
      useGame.getState().settings.master,
      useGame.getState().settings.music,
      useGame.getState().settings.sfx,
    );
    startNewGame();
  };

  return (
    <div className="screen menu-screen">
      <div className="fog-layer" />
      <div className="rain" />
      <div className="menu-left">
        <div className="brand">A RECOVERED CASE FILE</div>
        <h1 className="title glitch" data-text="THE FORGOTTEN WARD">THE FORGOTTEN WARD</h1>
        <p className="tagline">
          St. Aldric&rsquo;s Hospital closed in 1989.<br />
          The lights in the east wing are still on.
        </p>
        <nav className="menu-buttons">
          <button className="btn primary" onClick={begin}>
            {hasSave ? 'New Game' : 'Begin'}
          </button>
          <button className="btn" disabled={!hasSave} onClick={async () => { await audio.init(); continueGame(); }}>
            Continue
          </button>
          <button className="btn" onClick={() => setPhase('howto')}>How to Play</button>
          <button className="btn" onClick={() => setPhase('settings')}>Settings</button>
          <button className="btn ghost" onClick={() => setPhase('credits')}>Credits &amp; Assets</button>
          {hasSave ? (
            <button
              className="btn danger small"
              onClick={() => (confirmNew ? deleteSave() : setConfirmNew(true))}
            >
              {confirmNew ? 'Confirm delete save' : 'Delete save'}
            </button>
          ) : null}
        </nav>
        <div className="footnote">
          Mouse &amp; keyboard or touch &middot; {ASSETS.length} authored assets &middot; v1.0
        </div>
      </div>
      <div className="menu-vignette" />
      {phase === 'menu' ? null : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function HowToPlay() {
  const setPhase = useGame((s) => s.setPhase);
  return (
    <div className="screen modal-screen">
      <div className="panel wide">
        <h2>How to Play</h2>
        <div className="cols">
          <div>
            <h3>Movement</h3>
            <ul className="keys">
              <li><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><span>Walk</span></li>
              <li><kbd>Shift</kbd><span>Sprint (loud, drains breath)</span></li>
              <li><kbd>Ctrl</kbd><span>Kneel (quiet, slow)</span></li>
              <li><kbd>Mouse</kbd><span>Look</span></li>
              <li><kbd>F</kbd><span>Torch on / off</span></li>
              <li><kbd>R</kbd><span>Fit a fresh battery cell</span></li>
            </ul>
            <h3>Interact</h3>
            <ul className="keys">
              <li><kbd>E</kbd><span>Open, read, take, use</span></li>
              <li><kbd>I</kbd> / <kbd>Tab</kbd><span>Pack (inventory, notes)</span></li>
              <li><kbd>Esc</kbd><span>Pause &amp; save</span></li>
              <li><kbd>F3</kbd><span>Level debug overlay</span></li>
            </ul>
          </div>
          <div>
            <h3>Surviving</h3>
            <p>
              The building is dark and the thing in it hunts by sound and sight. Your torch reveals the
              way and also reveals <em>you</em>. Batteries are finite: switch the torch off when you can
              read the room without it.
            </p>
            <p>
              Doors you close stay closed. Break line of sight, stop making noise, and it will lose you.
              If it does catch you, run — it is faster than you are, but it turns badly.
            </p>
            <h3>Progress</h3>
            <p>
              Restore the generator, read what Mira left behind, then go down. Four storeys, three
              stairwells, one tunnel. The objective in the top-left always tells you the next step.
            </p>
            <h3>On a phone or tablet</h3>
            <p>
              A thumb-stick appears on the left, look by dragging on the right. Buttons for torch,
              interact, run, kneel and pack. Everything else is the same game.
            </p>
          </div>
        </div>
        <div className="panel-actions">
          <button className="btn primary" onClick={() => setPhase('menu')}>Back</button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Slider({ label, value, min, max, step, onChange }: {
  label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void;
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{Math.round(value * 100) / 100}</b>
    </label>
  );
}

export function SettingsScreen() {
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
  const setPhase = useGame((s) => s.setPhase);
  const prev = useGame((s) => s.prevPhase);
  const close = () => setPhase(prev === 'paused' ? 'paused' : 'menu');

  useEffect(() => {
    audio.setVolumes(settings.master, settings.music, settings.sfx);
  }, [settings.master, settings.music, settings.sfx]);

  return (
    <div className="screen modal-screen">
      <div className="panel">
        <h2>Settings</h2>
        <div className="settings-grid">
          <Slider label="Mouse sensitivity" value={settings.sensitivity} min={0.2} max={3} step={0.05} onChange={(v) => setSettings({ sensitivity: v })} />
          <Slider label="Master volume" value={settings.master} min={0} max={1} step={0.01} onChange={(v) => setSettings({ master: v })} />
          <Slider label="Music / drone" value={settings.music} min={0} max={1} step={0.01} onChange={(v) => setSettings({ music: v })} />
          <Slider label="Effects" value={settings.sfx} min={0} max={1} step={0.01} onChange={(v) => setSettings({ sfx: v })} />
          <label className="select">
            <span>Quality</span>
            <select value={settings.quality} onChange={(e) => setSettings({ quality: e.target.value as keyof typeof QUALITY })}>
              {Object.values(QUALITY).map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
            </select>
          </label>
          <label className="select">
            <span>Difficulty</span>
            <select value={settings.difficulty} onChange={(e) => setSettings({ difficulty: e.target.value as keyof typeof DIFFICULTY })}>
              {Object.values(DIFFICULTY).map((d) => <option key={d.label} value={d.label.toLowerCase()}>{d.label}</option>)}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={settings.invertY} onChange={(e) => setSettings({ invertY: e.target.checked })} /><span>Invert vertical look</span></label>
          <label className="check"><input type="checkbox" checked={settings.headBob} onChange={(e) => setSettings({ headBob: e.target.checked })} /><span>Head bob</span></label>
          <label className="check"><input type="checkbox" checked={settings.showFps} onChange={(e) => setSettings({ showFps: e.target.checked })} /><span>Show FPS</span></label>
          <label className="check"><input type="checkbox" checked={settings.autoQuality} onChange={(e) => setSettings({ autoQuality: e.target.checked })} /><span>Automatic quality</span></label>
        </div>
        <p className="muted">Quality changes apply the next time the scene mounts. On low-end phones pick Low.</p>
        <div className="panel-actions">
          <button className="btn primary" onClick={close}>Back</button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function PauseScreen() {
  const setPhase = useGame((s) => s.setPhase);
  const resume = useGame((s) => s.resumeGame);
  const saveNow = useGame((s) => s.saveNow);
  const deleteSave = useGame((s) => s.deleteSave);
  const settings = useGame((s) => s.settings);
  const cycleQuality = useGame((s) => s.cycleQuality);
  const playtime = useGame((s) => s.playtime);
  const showDebug = useGame((s) => s.showDebug);
  const setShowDebug = useGame((s) => s.setShowDebug);
  const [saved, setSaved] = useState(false);

  const mm = Math.floor(playtime / 60);
  const ss = Math.floor(playtime % 60);

  return (
    <div className="screen dim modal-screen">
      <div className="panel narrow">
        <h2>Paused</h2>
        <p className="muted">Time in the ward: {mm}:{String(ss).padStart(2, '0')} &middot; {FLOOR_NAMES[runtime.floor]}</p>
        <div className="stack">
          <button className="btn primary" onClick={resume}>Resume</button>
          <button className="btn" onClick={() => { saveNow(false); setSaved(true); }}>{saved ? 'Saved ✓' : 'Save game'}</button>
          <button className="btn" onClick={() => setPhase('settings')}>Settings</button>
          <button className="btn" onClick={() => setPhase('howto')}>How to Play</button>
          <button className="btn" onClick={cycleQuality}>Quality: {QUALITY[settings.quality].label}</button>
          <button className="btn" onClick={() => setShowDebug(!showDebug)}>{showDebug ? 'Debug overlay: on' : 'Debug overlay: off'}</button>
          <button className="btn danger" onClick={() => { saveNow(true); setPhase('menu'); }}>Quit to menu</button>
          <button className="btn danger small" onClick={() => { deleteSave(); setPhase('menu'); }}>Abandon run</button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function InventoryScreen() {
  const inventory = useGame((s) => s.inventory);
  const readDocs = useGame((s) => s.readDocs);
  const setPhase = useGame((s) => s.setPhase);
  const flags = useGame((s) => s.flags);
  const openDoc = useGame((s) => s.openDoc);
  const [tab, setTab] = useState<'items' | 'notes' | 'case'>('items');

  return (
    <div className="screen dim modal-screen">
      <div className="panel wide">
        <div className="panel-head">
          <h2>The Pack</h2>
          <button className="btn small" onClick={() => setPhase('playing')}>Close (I)</button>
        </div>
        <div className="tabs">
          <button className={tab === 'items' ? 'tab active' : 'tab'} onClick={() => setTab('items')}>Items</button>
          <button className={tab === 'notes' ? 'tab active' : 'tab'} onClick={() => setTab('notes')}>Documents ({readDocs.length})</button>
          <button className={tab === 'case' ? 'tab active' : 'tab'} onClick={() => setTab('case')}>Case notes</button>
        </div>
        {tab === 'items' ? (
          <div className="item-grid">
            {Object.entries(inventory).filter(([, n]) => n > 0).length === 0 ? (
              <p className="muted">Empty. Everything you find is kept here.</p>
            ) : null}
            {Object.entries(inventory).filter(([, n]) => n > 0).map(([id, n]) => {
              const def = ITEMS[id];
              return (
                <div className="item-card" key={id}>
                  <div className={`item-icon k-${def?.kind ?? 'quest'}`} />
                  <div>
                    <b>{def?.name ?? id}</b>
                    {n > 1 ? <span className="count">×{n}</span> : null}
                    <p>{def?.description ?? ''}</p>
                    {id === 'battery' ? (
                      <button
                        className="btn small use-item"
                        disabled={!canFitBattery()}
                        onClick={() => fitBattery()}
                      >
                        {canFitBattery() ? 'Fit to torch' : 'Torch full'}
                      </button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
        {tab === 'notes' ? (
          <div className="doc-grid">
            {readDocs.length === 0 ? <p className="muted">Nothing read yet.</p> : null}
            {readDocs.map((id) => {
              const d = DOCS[id];
              if (!d) return null;
              return (
                <button key={id} className="doc-chip" onClick={() => openDoc(id)}>
                  <b>{d.title}</b>
                  <span>{d.hint ?? ''}</span>
                </button>
              );
            })}
          </div>
        ) : null}
        {tab === 'case' ? (
          <div className="case-notes">
            <p><b>Mira Renn</b> — your sister. Last seen at St. Aldric&rsquo;s, March 1994. Officially: no record of admission.</p>
            <p><b>Project ECHO</b> — a research programme that continued after the hospital closed. Subject 06 is mentioned in every document.</p>
            <div className="flaglist">
              <span className={flags.power_on ? 'on' : ''}>Power restored</span>
              <span className={flags.code_stair ? 'on' : ''}>Stair code</span>
              <span className={flags.keycard ? 'on' : ''}>Research keycard</span>
              <span className={flags.valves_done ? 'on' : ''}>Coolant drained</span>
              <span className={flags.evidence_complete ? 'on' : ''}>Evidence complete</span>
            </div>
            <p className="muted">Progress is saved automatically every 25 seconds, and on pause.</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function DocumentScreen() {
  const documentId = useGame((s) => s.documentId);
  const openDoc = useGame((s) => s.openDoc);
  const doc = documentId ? DOCS[documentId] : null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyE') openDoc(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openDoc]);
  if (!doc) return null;
  return (
    <div className="screen dim doc-screen" onClick={() => openDoc(null)}>
      <div className="paper" onClick={(e) => e.stopPropagation()}>
        <div className="paper-head">
          <h2>{doc.title}</h2>
          <span className="stamp">ST. ALDRIC&rsquo;S</span>
        </div>
        <div className="paper-body">
          {doc.body.split('\n').map((line, i) => (
            <p key={i}>{line || '\u00a0'}</p>
          ))}
        </div>
        <div className="paper-foot">
          <span className="muted">Tap outside or press E to put it away</span>
          <button className="btn small" onClick={() => openDoc(null)}>Close</button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function KeypadScreen() {
  const value = useGame((s) => s.keypadValue);
  const press = useGame((s) => s.pressKeypad);
  const openKeypad = useGame((s) => s.openKeypad);
  const [error, setError] = useState(false);

  const submit = () => {
    const before = useGame.getState().keypadId;
    submitKeypad(value);
    const after = useGame.getState().keypadId;
    if (after === before) setError(true);
    setTimeout(() => setError(false), 500);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.code === 'Backspace') useGame.getState().clearKeypad();
      else if (e.code === 'Enter') submit();
      else if (e.code === 'Escape') openKeypad(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="screen dim modal-screen">
      <div className={`panel keypad ${error ? 'shake' : ''}`}>
        <h2>Access Panel</h2>
        <div className="keypad-display">{value.padEnd(4, '·')}</div>
        <div className="keypad-grid">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'E'].map((k) => (
            <button
              key={k}
              className={`keypad-key ${k === 'E' ? 'ok' : ''} ${k === 'C' ? 'del' : ''}`}
              onClick={() => { audio.click(); if (k === 'C') useGame.getState().clearKeypad(); else if (k === 'E') submit(); else press(k); }}
            >
              {k}
            </button>
          ))}
        </div>
        <button className="btn small" onClick={() => openKeypad(null)}>Step back</button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

export function DeathScreen() {
  const continueGame = useGame((s) => s.continueGame);
  const setPhase = useGame((s) => s.setPhase);
  const deaths = useGame((s) => s.deaths);
  return (
    <div className="screen death-screen">
      <div className="death-inner">
        <h1>YOU DIED</h1>
        <p>It found you in the dark. It always does.</p>
        <p className="muted">Deaths: {deaths}</p>
        <div className="stack">
          <button className="btn primary" onClick={continueGame}>Load last save</button>
          <button className="btn" onClick={() => setPhase('menu')}>Main menu</button>
        </div>
      </div>
    </div>
  );
}

export function EndingScreen() {
  const setPhase = useGame((s) => s.setPhase);
  const playtime = useGame((s) => s.playtime);
  const deaths = useGame((s) => s.deaths);
  const [line, setLine] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setLine((l) => Math.min(ENDING_TEXT.length, l + 1)), 2600);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="screen ending-screen">
      <div className="ending-inner">
        <div className="brand small">EPILOGUE</div>
        <h1>Out</h1>
        {ENDING_TEXT.slice(0, line).map((t, i) => <p key={i} className="ending-line">{t}</p>)}
        {line >= ENDING_TEXT.length ? (
          <div className="ending-stats">
            <span>{Math.floor(playtime / 60)}m {Math.floor(playtime % 60)}s in the ward</span>
            <span>{deaths} death{deaths === 1 ? '' : 's'}</span>
          </div>
        ) : null}
        <div className="panel-actions">
          <button className="btn primary" onClick={() => setPhase('credits')}>Credits</button>
          <button className="btn" onClick={() => setPhase('menu')}>Main menu</button>
        </div>
      </div>
    </div>
  );
}

export function CreditsScreen() {
  const setPhase = useGame((s) => s.setPhase);
  const groups = useMemo(() => {
    const g: Record<string, number> = {};
    for (const a of ASSETS) g[a.group] = (g[a.group] ?? 0) + 1;
    return g;
  }, []);
  return (
    <div className="screen modal-screen">
      <div className="panel wide">
        <h2>Credits &amp; Asset Inventory</h2>
        <p>
          <b>Design, code, level data and procedural sound</b> — built for this repository.
          <br />
          <b>3D assets</b> — the glTF models shipped in <code>public/assets/models</code> (corridors, graveyard props,
          creatures), re-used here under the repository&rsquo;s licence. Nothing was replaced with primitives.
        </p>
        <ul className="asset-counts">
          {Object.entries(groups).map(([k, n]) => <li key={k}><b>{n}</b> {k}</li>)}
        </ul>
        <p className="muted">
          {REJECTED_ASSETS.length} assets in the original repository could not be shipped (LFS pointers / unsupported
          formats). They are listed in <code>ASSET_INVENTORY.md</code>.
        </p>
        <p className="muted">Engine: React 19 · three.js · react-three-fiber · drei · Rapier · Zustand · Vite</p>
        <div className="panel-actions">
          <button className="btn primary" onClick={() => setPhase('menu')}>Back</button>
        </div>
      </div>
    </div>
  );
}
