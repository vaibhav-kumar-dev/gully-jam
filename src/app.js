(() => {
'use strict';
/* Gully Jam: ten street sounds on a 16-step grid, and eight old songs the band can play.
   Every character runs the same small state machine, the way a Rive piece would:
   asleep <-> awake, idle, hover, anticipate -> hit -> recover. All art is drawn in code. */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const MOVE = RM ? 0.3 : 1;
const INK = '#140f38';
const CREAM = '#fff1cf';

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = (a, b) => a + Math.random() * (b - a);

class Spring {
  constructor(k, d) { this.k = k; this.d = d; this.x = 0; this.v = 0; this.to = 0; }
  step(dt) {
    let n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    while (n--) { this.v += (-this.k * (this.x - this.to) - this.d * this.v) * h; this.x += this.v * h; }
  }
}

function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgba(h, a) { const c = hexRGB(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
const rgbOf = (c) => typeof c === 'string' ? hexRGB(c) : c;
function mix(c1, c2, t) { const a = rgbOf(c1), b = rgbOf(c2); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
const css = (c) => `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})`;

/* ------------------------------------------------------------------ the band */
const VOICES = [
  { id: 'dhol',    name: 'Dhol',    color: '#ff4f8b', tier: 'g', wx: .087, nx: .120 },
  { id: 'matka',   name: 'Matka',   color: '#ff8a3c', tier: 'w', wx: .173, nx: .125 },
  { id: 'horn',    name: 'Pom-pom', color: '#3bd884', tier: 'g', wx: .267, nx: .300 },
  { id: 'chai',    name: 'Chai',    color: '#ffc531', tier: 'w', wx: .547, nx: .5 },
  { id: 'seeti',   name: 'Seeti',   color: '#b9a2ff', tier: 'g', wx: .640, nx: .6875 },
  { id: 'ghanti',  name: 'Ghanti',  color: '#35d6e6', tier: 'w', wx: .915, nx: .860 },
  { id: 'peti',    name: 'Peti',    color: '#ff6a55', tier: 'w', wx: .360, nx: .3125 },
  { id: 'tumbi',   name: 'Tumbi',   color: '#6ea8ff', tier: 'w', wx: .733, nx: .6875 },
  { id: 'auto',    name: 'Auto',    color: '#b6e63a', tier: 'g', wx: .453, nx: .505 },
  { id: 'chappal', name: 'Chappal', color: '#fff1cf', tier: 'g', wx: .827, nx: .885 },
];
const ROWS = VOICES.length, STEPS = 16;
const rowOf = (id) => VOICES.findIndex(v => v.id === id);
// small riffs for free jamming, in semitones over D
const HORN_NOTES = [0, 0, 7, 0, 0, 0, 5, 0, 0, 0, 7, 0, 3, 3, 5, 7];
const TUMBI_RIFF = [0, 0, 3, 0, 5, 0, 3, 0, 0, 7, 5, 3, 0, 0, 10, 7];
const AUTO_RIFF = [0, 0, 0, 0, 0, 0, 7, 0, 0, 0, 0, 0, 5, 0, 7, 0];

const PRESETS = [
  { name: 'Chai break', bpm: 96, swing: 18, rows: [
    'x..x ..x. x... ..x.',
    '.... x... .... x..x',
    'x... .... ..x. ....',
    'x.x. x.x. x.x. x.x.',
    '.... .... .... ....',
    '.... ..x. .... ....',
    '.... .... x... ....',
    '.... .... .... ....',
    'x... .... x... ....',
    '.... x... .... x...'] },
  { name: 'Baraat', bpm: 132, swing: 0, rows: [
    'x..x x.x. x..x x.xx',
    '..x. ..x. ..x. ..x.',
    'x... ...x x... .x..',
    'x.x. x.x. x.x. x.x.',
    '.... .... .... x...',
    '...x .... ...x ..x.',
    '.... .... .... ....',
    'x.xx .x.x x.xx .x..',
    'x... x... x... x...',
    '.... x... .... x...'] },
  { name: 'Monsoon', bpm: 84, swing: 30, rows: [
    'x... ...x x... ....',
    '.... x... .... x...',
    'x... ..x. ...x ....',
    '..x. .x.. ..x. .x.x',
    '.... .... .... ....',
    '.... .... .... ..x.',
    'x... .... x... ....',
    '.... .... .... ....',
    '.... .... .... ....',
    '.... .... .... x...'] },
  { name: 'Last local', bpm: 118, swing: 8, rows: [
    'x... x... x... x...',
    '..x. ..x. ..x. ..xx',
    '.... ..x. .... ..x.',
    'xxx. xxx. xxx. xxx.',
    '.... .... .... ...x',
    '.... x... .... x...',
    '.... .... .... ....',
    '..x. .x.. ..x. .x.x',
    'x..x ..x. x..x ..x.',
    '.... x... .... x...'] },
];
const parseRow = (s) => s.replace(/\s/g, '').split('').map(ch => ch === 'x');

/* Eight old tunes, all long out of copyright. Each is written the way you would hum it:
   a note and its length (s e q h w, a dot adds half), bars split by |.
   q is how many grid steps one quarter note takes; pk is the pickup, in steps, that leads into bar one.
   The band plays them in its own voices: leads take turns phrase by phrase, the grid is the rhythm section. */
const GROOVES = {
  march: ['x... .... x... ..x.', '.... x... .... x...', '..x. ..x. ..x. ..x.', 'x.x. x.x. x.x. x.xx', '', 'x... .... .... ....', '', '', 'x... x... x... x...', '.... x... .... x...'],
  sleigh: ['x... .... x... ..x.', '.... x... .... x...', '..x. ..x. ..x. ..x.', 'x.xx x.xx x.xx x.xx', '', 'x... .... x... ....', '', '', 'x... x... x... x...', '.... x... .... x...'],
  brass: ['x... .... x... ..x.', '.... x... .... x..x', '', 'x.x. x.x. x.x. x.xx', '', '', '', '', 'x... x... x... x...', '..x. ..x. ..x. ..x.'],
  walk:  ['x... ..x. x... ....', '.... x... .... x..x', '.... x... .... x...', 'x.x. x.x. x.x. x.x.', '', 'x... .... .... ....', '', '', 'x... .... x... ....', '.... x... .... x...'],
  slow:  ['x... .... ..x. ....', '.... x... .... x...', '', 'x... x... x... x...', '', 'x... .... .... ....', '', '', 'x... .... x... ....', ''],
  waltz: ['x... .... .... ....', '.... x... x... ....', '.... x... x... ....', 'x.x. x.x. x.x. ....', '', 'x... .... .... ....', '', '', 'x... .... .... ....', '.... x... x... ....'],
};
const SONGS = [
  { name: 'Happy Birthday', bpm: 100, swing: 0, beats: 3, q: 4, bar: 12, pk: 4, ph: 2, groove: 'waltz',
    tune: 'A4q G4q C5q | B4h G4e. G4s | A4q G4q D5q | C5h G4e. G4s | G5q E5q C5q | B4q A4q F5e. F5s | E5q C5q D5q | C5h G4e. G4s',
    chords: 'C | G | G | C | C | F | C,C,G | C',
    leads: [['peti'], ['tumbi'], ['seeti'], ['peti', 'ghanti']] },
  { name: 'Jingle Bells', lift: 1.12, bpm: 104, swing: 0, beats: 4, q: 2, bar: 16, pk: 0, ph: 4, groove: 'sleigh',
    tune: 'E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e | E4q D4q D4q E4q | D4h G4h | E4q E4q E4h | E4q E4q E4h | E4q G4q C4q. D4e | E4w | F4q F4q F4q. F4e | F4q E4q E4q E4e E4e | G4q G4q F4q D4q | C4w',
    chords: 'C | C | C | C | F | C | D | G | C | C | C | C | F | C | G | C',
    leads: [['peti'], ['tumbi'], ['seeti'], ['peti', 'tumbi']] },
  { name: 'Twinkle Twinkle', bpm: 112, swing: 0, beats: 4, q: 4, bar: 16, pk: 0, ph: 2, groove: 'walk',
    tune: 'C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h | G4q G4q F4q F4q | E4q E4q D4h | G4q G4q F4q F4q | E4q E4q D4h | C4q C4q G4q G4q | A4q A4q G4h | F4q F4q E4q E4q | D4q D4q C4h',
    chords: 'C | F,C | F,C | G,C | C,F | C,G | C,F | C,G | C | F,C | F,C | G,C',
    leads: [['ghanti'], ['tumbi'], ['peti'], ['seeti'], ['ghanti'], ['peti', 'tumbi']] },
  { name: 'Oh! Susanna', lift: 1.12, bpm: 100, swing: 0, beats: 4, q: 2, bar: 16, pk: 2, ph: 4, groove: 'march',
    tune: 'E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q C4q | D4h. C4e D4e | E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q D4q | C4h. rq | F4h F4h | A4q A4h A4q | G4q G4q E4q C4q | D4h. C4e D4e | E4q G4q G4q. A4e | G4q E4q C4q. D4e | E4q E4q D4q D4q | C4h. C4e D4e',
    chords: 'C | C | C | G | C | C | C,G | C | F | F | C | G | C | C | C,G | C',
    leads: [['tumbi'], ['peti'], ['seeti'], ['tumbi', 'peti']] },
  { name: 'When the Saints', bpm: 96, swing: 20, beats: 4, q: 2, bar: 16, pk: 6, ph: 4, groove: 'brass',
    tune: 'G4w | rq C4q E4q F4q | G4w | rq C4q E4q F4q | G4h E4h | C4h E4h | D4w | rh E4q D4q | C4h. C4q | E4h G4q G4q | G4q F4h. | rh E4q F4q | G4h E4h | C4h D4h | C4w | rq C4q E4q F4q',
    chords: 'C | C | C | C | C | C | G | G | C | C | F | F | C | C,G | C | C',
    leads: [['horn'], ['peti'], ['tumbi'], ['horn', 'peti']] },
  { name: 'Auld Lang Syne', bpm: 100, swing: 0, beats: 4, q: 4, bar: 16, pk: 4, ph: 4, groove: 'slow',
    tune: 'C4q. C4e C4q E4q | D4q. C4e D4q E4q | C4q. C4e E4q G4q | A4h. A4q | G4q. E4e E4q C4q | D4q. C4e D4q E4q | C4q. A3e A3q G3q | C4h. A4q | G4q. E4e E4q C4q | D4q. C4e D4q A4q | G4q. E4e E4q G4q | A4h. C5q | G4q. E4e E4q C4q | D4q. C4e D4q E4q | C4q. A3e A3q G3q | C4h. G3q',
    chords: 'C | G | C | F | C | G | F,F,F,G | C | C | G | C | F | C | G | F,F,F,G | C',
    leads: [['peti'], ['tumbi'], ['seeti'], ['peti', 'ghanti']] },
  { name: 'Yankee Doodle', lift: 1.32, bpm: 120, swing: 0, beats: 2, q: 4, bar: 16, pk: 0, ph: 4, groove: 'march',
    tune: 'C5e C5e D5e E5e | C5e E5e D5e G4e | C5e C5e D5e E5e | C5q B4q | C5e C5e D5e E5e | F5e E5e D5e C5e | B4e G4e A4e B4e | C5q C5q | A4e. B4s A4e G4e | A4e B4e C5e A4e | G4e. A4s G4e F4e | E4q G4q | A4e. B4s A4e G4e | A4e B4e C5e A4e | G4e C5e B4e D5e | C5q C5q',
    chords: 'C | C,G | C | C,G | C | F | G | C | F | F | C | C | F | F | C,G | C',
    leads: [['seeti'], ['tumbi'], ['peti'], ['seeti', 'tumbi']] },
  { name: 'Drunken Sailor', lift: 1.18, bpm: 106, swing: 0, beats: 4, q: 2, bar: 16, pk: 0, ph: 4, groove: 'march',
    tune: 'A4q A4e A4e A4q A4e A4e | A4q D4q F4q A4q | G4q G4e G4e G4q G4e G4e | G4q C4q E4q G4q | A4q A4e A4e A4q A4e A4e | A4q B4q C5q D5q | C5q A4q G4q E4q | D4h D4q rq | A4h A4q. A4e | A4q D4q F4q A4q | G4h G4q. G4e | G4q C4q E4q G4q | A4h A4q. A4e | A4q B4q C5q D5q | C5q A4q G4q E4q | D4h D4q rq',
    chords: 'Dm | Dm | C | C | Dm | Dm | Am,C | Dm | Dm | Dm | C | C | Dm | Dm | Am,C | Dm',
    leads: [['peti'], ['tumbi'], ['seeti'], ['peti', 'tumbi']] },
];
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const DUR = { s: 0.25, e: 0.5, 'e.': 0.75, q: 1, 'q.': 1.5, h: 2, 'h.': 3, w: 4 };
function buildSong(def, i) {
  const q = def.q, sb = def.beats * q, at = [], ch = [];
  let pos = 0, hi = 0;
  for (const bar of def.tune.split('|')) for (const tok of bar.trim().split(/\s+/)) {
    const mm = /^(r|[A-G]\d)(s|e\.|e|q\.|q|h\.|h|w)$/.exec(tok), len = DUR[mm[2]] * q;
    if (mm[1] !== 'r') { const m = 12 * (+mm[1][1] + 1) + NOTE[mm[1][0]]; hi = Math.max(hi, m); (at[pos] = at[pos] || []).push({ m, len }); }
    pos += len;
  }
  const total = pos;
  def.chords.split('|').forEach((bar, bi) => {
    const ps = bar.trim().split(',');
    ps.forEach((p, pi) => {
      const h = { r: NOTE[p.trim()[0]], min: /m/.test(p) };
      for (let s = Math.round((bi + pi / ps.length) * sb), e = Math.round((bi + (pi + 1) / ps.length) * sb); s < e; s++) ch[s] = h;
    });
  });
  const top = hi + 24 <= 96 ? 24 : 12, up = { peti: 0, tumbi: 12, seeti: top, ghanti: top, horn: -12 };
  const leads = def.leads.map(a => a.map(rowOf)), phSteps = def.ph * sb;
  return { i, def, total, bar: def.bar, half: def.bar === 12 ? 12 : 8, start: (total - def.pk) % total, at, ch,
    leadSet: new Set(leads.flat()),
    leadAt: (p) => leads[Math.floor(((p + def.pk) % total) / phSteps) % leads.length],
    pitch: (r, m) => m + up[VOICES[r].id] };
}
const RT = SONGS.map(buildSong);
let SG = null;                                        // the song being played, or null for a free jam

const S = { pattern: VOICES.map(() => new Array(STEPS).fill(false)), bpm: 96, swing: 18, preset: 0, song: -1 };

/* Your own tune. It is written in parts of 16 steps, the same 16 steps as the beat grid:
   the beat loops once per part while the tune moves on to the next part. That is how a tune runs longer than the grid.
   A note is { n: semitones above Sa, len: steps }; one note can start on each step. */
const MAXPARTS = 16;
const newPart = () => new Array(STEPS).fill(null);
const TU = { on: false, parts: [newPart()], view: 0, root: 0, oct: 0, voice: 'peti', loop: false, minor: false, cnt: 0, playing: -1, undo: [] };
const TUNE_UP = { peti: 0, tumbi: 12, seeti: 12, ghanti: 12, horn: -12 };
const noteFile = (m, len) => `${TU.voice}_${String(m).padStart(3, '0')}_${String(len).padStart(2, '0')}`;
let PACKING = false;                                    // true while the Rive pack renders: the live sound waits
const tuneMidi = (n) => { let m = 60 + TU.root + n + TUNE_UP[TU.voice]; while (m > 98) m -= 12; while (m < 36) m += 12; return m; };

/* ------------------------------------------------------------------ sound */
const A = { ctx: null, bus: null, rev: null, noise: null };

function initAudio() {
  if (A.ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  let ctx;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return; } }
  A.ctx = ctx;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
  const master = ctx.createGain(); master.gain.value = 0.84;
  A.bus = ctx.createGain(); A.bus.gain.value = 0.8;
  // a soft ceiling after the master: straight up to 0.72, then it bends, so a pile-up of hits can never clip
  const lim = ctx.createWaveShaper(), cv = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) { const x = (i - 1024) / 1024 * 1.6, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.72 ? a : 0.72 + 0.24 * Math.tanh((a - 0.72) / 0.24)); }
  lim.curve = cv; lim.oversample = '2x';
  const pre = ctx.createGain(); pre.gain.value = 1 / 1.6;
  const post = ctx.createGain(); post.gain.value = 1;
  A.bus.connect(comp); comp.connect(master); master.connect(pre); pre.connect(lim); lim.connect(post); post.connect(ctx.destination);
  // a short, dull room so the sounds share one street
  const len = Math.floor(ctx.sampleRate * 1.2), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { const x = i / len; lp += ((Math.random() * 2 - 1) * Math.pow(1 - x, 3.4) - lp) * 0.32; d[i] = lp; }
  }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.5;
  A.rev = ctx.createGain(); A.rev.gain.value = 1;
  A.rev.connect(conv); conv.connect(wet); wet.connect(comp);
  const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  A.noise = nb;
}
function ensureAudio() {
  if (PACKING) return Promise.resolve(false);
  initAudio();
  if (!A.ctx) return Promise.resolve(false);
  if (A.ctx.state === 'running') return Promise.resolve(true);
  let p;
  try { p = A.ctx.resume(); } catch (e) { return Promise.resolve(false); }
  return Promise.race([Promise.resolve(p).then(() => true, () => false), new Promise(r => setTimeout(() => r(A.ctx.state === 'running'), 500))]);
}
const audioOn = () => !PACKING && !!(A.ctx && A.ctx.state === 'running');

function osc(type, f, t) { const o = A.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); return o; }
function env(t, a, peak, d) {
  const g = A.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return g;
}
function noise(t, dur) { const s = A.ctx.createBufferSource(); s.buffer = A.noise; s.loop = true; s.start(t, Math.random() * 0.6); s.stop(t + dur); return s; }
function filt(type, f, q) { const b = A.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function out(node, wet) {
  node.connect(A.bus);
  if (wet) { const w = A.ctx.createGain(); w.gain.value = wet; node.connect(w); w.connect(A.rev); }
}
function ping(type, f0, f1, glide, t, a, peak, d, wet) {
  const o = osc(type, f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + glide);
  const g = env(t, a, peak, d);
  o.connect(g); out(g, wet); o.start(t); o.stop(t + a + d + 0.05);
}
function burst(ftype, f, q, t, peak, d, wet) {
  const n = noise(t, d + 0.05), b = filt(ftype, f, q), g = env(t, 0.001, peak, d);
  n.connect(b); b.connect(g); out(g, wet);
}

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const pc = (r, lo) => lo + ((r - lo) % 12 + 12) % 12;     // pitch class r as the first midi note at or above lo

/* Every voice takes (time, loudness, step, h, o).
   h is the chord of the moment when a song is on: { r: root 0-11, min, s: strong beat }, else null.
   o is a sung note from a song's tune: { m: midi note, d: seconds }, else null. */
const SOUND = {
  dhol(t, v) {            // low open stroke: dhum
    ping('sine', 168, 70, 0.12, t, 0.003, 0.95 * v, 0.42, 0.05);
    ping('triangle', 255, 140, 0.07, t, 0.002, 0.2 * v, 0.11, 0);
    burst('bandpass', 1700, 0.9, t, 0.26 * v, 0.04, 0.1);
  },
  matka(t, v) {           // hollow clay pot: tok
    ping('sine', 430, 255, 0.04, t, 0.002, 0.5 * v, 0.15, 0.12);
    ping('sine', 150, 98, 0.09, t, 0.003, 0.4 * v, 0.2, 0.05);
    ping('sine', 1050, 860, 0.02, t, 0.001, 0.15 * v, 0.045, 0.1);
    burst('bandpass', 1300, 2.5, t, 0.2 * v, 0.03, 0.12);
  },
  horn(t, v, step, h, o) { // rubber bulb horn: pom, on a small walking bass line
    const m = o ? o.m : h ? pc(h.r, 45) + (h.s ? 0 : 7) : 50 + (HORN_NOTES[step % 16] || 0);
    const f = mtof(m), c = A.ctx, len = o ? clamp(o.d * 0.9, 0.18, 1.4) : 0.25;
    const o1 = osc('sawtooth', f * 0.94, t), o2 = osc('square', f * 0.945, t);
    for (const os of [o1, o2]) { os.frequency.exponentialRampToValueAtTime(os === o1 ? f : f * 1.005, t + 0.03); os.frequency.exponentialRampToValueAtTime(f * (o ? 0.99 : 0.975), t + Math.max(0.22, len - 0.03)); }
    const g2 = c.createGain(); g2.gain.value = 0.4;
    const lp = filt('lowpass', 380, 4);
    lp.frequency.setValueAtTime(380, t); lp.frequency.linearRampToValueAtTime(1700, t + 0.035); lp.frequency.exponentialRampToValueAtTime(o ? 900 : 620, t + 0.2);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3 * v, t + 0.014);
    g.gain.exponentialRampToValueAtTime(0.24 * v, t + Math.max(0.13, len - 0.12)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); out(g, 0.08);
    o1.start(t); o2.start(t); o1.stop(t + len + 0.05); o2.stop(t + len + 0.05);
  },
  chai(t, v, step, h) {   // spoon on a tea glass: ting
    const f = h ? mtof(96 + (h.r + 7) % 12) : 2793;
    ping('sine', f, f, 0, t, 0.001, 0.2 * v, 0.2, 0.15);
    ping('sine', f * 2.32, f * 2.32, 0, t, 0.001, 0.1 * v, 0.12, 0.1);
    ping('sine', f * 3.86, f * 3.86, 0, t, 0.001, 0.045 * v, 0.06, 0);
    burst('highpass', 7000, 0.7, t, 0.1 * v, 0.012, 0);
  },
  seeti(t, v, step, h, o) { // pressure cooker whistle: a chirp, or a whistled note when it leads a song
    const c = A.ctx, top = o ? mtof(o.m) : h ? mtof(pc((h.r + 7) % 12, 88)) : 3000;
    const from = o ? top * 0.93 : top / 1.364, len = o ? clamp(o.d * 0.88, 0.12, 1.3) : 0.36, peak = (o ? 0.36 : 0.46) * v;
    const n = noise(t, len + 0.14), bp = filt('bandpass', from, o ? 40 : 24);
    const os = osc('sine', from, t), og = c.createGain(); og.gain.value = o ? 0.2 : 0.035;
    for (const p of [bp.frequency, os.frequency]) { p.setValueAtTime(from, t); p.exponentialRampToValueAtTime(top, t + (o ? 0.05 : 0.09)); }
    const lfo = osc('sine', o ? 6.5 : 26, t), ld = c.createGain(); ld.gain.value = o ? top * 0.007 : 45;
    lfo.connect(ld); ld.connect(bp.frequency); ld.connect(os.frequency);
    const pre = c.createGain(); pre.gain.value = 3.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.04);
    g.gain.setValueAtTime(peak, t + Math.max(0.05, len - 0.16)); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(bp); bp.connect(pre); pre.connect(g); os.connect(og); og.connect(g); out(g, 0.3);
    os.start(t); lfo.start(t); os.stop(t + len + 0.09); lfo.stop(t + len + 0.09);
  },
  ghanti(t, v, step, h, o) { // cycle bell: tring, four quick hammer strikes on one dome; one clean strike for a sung note
    const c = A.ctx, g = c.createGain(), f = o ? mtof(o.m) : h ? mtof(pc(h.r, 84)) : 1568;
    const hits = o ? [0] : [0, 0.052, 0.104, 0.156], ring = o ? clamp(o.d + 0.4, 0.45, 1.2) : 0.85;
    g.gain.setValueAtTime(0.0001, t);
    hits.forEach((s, i) => {
      const a = (o ? 0.2 : 0.16) * v * Math.pow(0.8, i);
      if (i) g.gain.exponentialRampToValueAtTime(a * 0.4, t + s - 0.003);
      g.gain.linearRampToValueAtTime(a, t + s + 0.003);
    });
    g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    [[1, 1], [2, 0.42], [2.76, 0.3], [4.07, 0.13]].forEach(([m, lv]) => {
      const os = osc('sine', f * m, t), pg = c.createGain(); pg.gain.value = lv;
      os.connect(pg); pg.connect(g); os.start(t); os.stop(t + ring + 0.05);
    });
    out(g, 0.22);
  },
  peti(t, v, step, h, o) { // harmonium: a short reedy chord, or one held note when it leads a song
    const c = A.ctx;
    let ms;
    if (o) ms = [o.m];
    else if (h) { const b = pc(h.r, 57); ms = [b, b + (h.min ? 3 : 4), b + 7]; }
    else ms = (step % 16 >= 8 && step % 16 < 12) ? [60, 64, 67] : [62, 65, 69];
    const len = o ? clamp(o.d * 0.94, 0.14, 2.6) : 0.2, peak = (o ? 0.21 : 0.1) * v;
    const g = c.createGain(), lp = filt('lowpass', 2300, 0.7), hp = filt('highpass', 240, 0.5);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.024);
    g.gain.linearRampToValueAtTime(peak * 0.9, t + Math.max(0.04, len - 0.03)); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.07);
    for (const m of ms) {
      const f = mtof(m);
      for (const [type, mul, lv] of [['sawtooth', 1, 0.5], ['square', 1.004, 0.22], ['sawtooth', 2.003, 0.13]]) {
        const os = osc(type, f * mul, t), og = c.createGain(); og.gain.value = lv;
        os.connect(og); og.connect(lp); os.start(t); os.stop(t + len + 0.12);
      }
    }
    lp.connect(hp); hp.connect(g); out(g, 0.16);
  },
  tumbi(t, v, step, h, o) { // one-string tumbi: a bright, nasal pluck
    const c = A.ctx;
    let m;
    if (o) m = o.m;
    else if (h) m = pc(h.r, 69) + [0, h.min ? 3 : 4, 7, 12][(step >> 1) & 3];
    else m = 74 + TUMBI_RIFF[step % 16];
    const f = mtof(m), len = o ? clamp(o.d * 0.9 + 0.12, 0.2, 0.7) : 0.3;
    const o1 = osc('sawtooth', f * 1.045, t), o2 = osc('square', f * 2.01, t), g2 = c.createGain(); g2.gain.value = 0.25;
    o1.frequency.exponentialRampToValueAtTime(f, t + 0.035);
    const bp = filt('bandpass', f * 3, 1.3);
    bp.frequency.setValueAtTime(Math.min(f * 6, 9000), t); bp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.16);
    const g = env(t, 0.003, 0.5 * v, len);
    o1.connect(bp); o2.connect(g2); g2.connect(bp); bp.connect(g); out(g, 0.12);
    o1.start(t); o2.start(t); o1.stop(t + len + 0.08); o2.stop(t + len + 0.08);
    burst('highpass', 5200, 0.7, t, 0.06 * v, 0.012, 0);
  },
  auto(t, v, step, h, o) { // auto-rickshaw: a putt-putt bass note
    const c = A.ctx;
    const m = o ? o.m : h ? (h.s ? pc(h.r, 40) : pc((h.r + 7) % 12, 36)) : 38 + AUTO_RIFF[step % 16];
    const f = mtof(m), len = o ? clamp(o.d * 0.9, 0.16, 0.9) : 0.26;
    const o1 = osc('triangle', f * 1.1, t), o2 = osc('square', f * 1.1, t), g2 = c.createGain(); g2.gain.value = 0.17;
    for (const os of [o1, o2]) os.frequency.exponentialRampToValueAtTime(f, t + 0.04);
    const lp = filt('lowpass', 560, 1.2), trem = c.createGain(); trem.gain.value = 0.74;
    const lfo = osc('square', 23, t), ld = c.createGain(); ld.gain.value = 0.26;
    lfo.connect(ld); ld.connect(trem.gain);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.66 * v, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.42 * v, t + len * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o1.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(trem); trem.connect(g); out(g, 0.04);
    for (const os of [o1, o2, lfo]) { os.start(t); os.stop(t + len + 0.05); }
    burst('lowpass', 900, 0.8, t, 0.1 * v, 0.03, 0.05);
  },
  chappal(t, v) {         // two rubber slippers slapped together: a dry clap
    burst('bandpass', 1250, 1.1, t, 0.55 * v, 0.055, 0.22);
    burst('bandpass', 2300, 0.9, t + 0.011, 0.4 * v, 0.07, 0.22);
    burst('highpass', 4200, 0.7, t, 0.16 * v, 0.03, 0.1);
    ping('sine', 210, 120, 0.05, t, 0.001, 0.16 * v, 0.06, 0);
  },
};
function playSound(row, t, v, step, h, o) {
  if (!A.ctx) return;
  try { SOUND[VOICES[row].id](t, v, step || 0, h || null, o || null); } catch (e) { /* a failed voice must never stop the beat */ }
}

/* ------------------------------------------------------------------ clock + transport */
let manualT = null;                                   // set only by the test hook
const nowSec = () => manualT !== null ? manualT : performance.now() / 1000;
const T = { playing: false, next: 0, step: 0, audioClock: false, lat: 0, queue: [], cur: -1, pos: 0 };
const seqNow = () => T.audioClock ? A.ctx.currentTime : nowSec();
let OV = null;                                        // a borrowed beat { rows, bpm, swing } for the game's finale; the grid is left alone
const pat = () => OV ? OV.rows : S.pattern;
const stepDur = () => 60 / (OV ? OV.bpm : S.bpm) / 4;
const barLen = () => SG ? SG.bar : STEPS;
const song = () => OV ? null : SG;                    // what the transport follows: a song, your own tune, or just the grid
const tuneOn = () => !OV && !SG && TU.on;
const loopLen = () => song() ? SG.total : tuneOn() ? TU.parts.length * STEPS : STEPS;
function nextStep(pos) {
  if (song()) return (pos + 1) % SG.total;
  if (tuneOn()) return TU.loop ? TU.view * STEPS + (pos % STEPS + 1) % STEPS : (pos + 1) % (TU.parts.length * STEPS);
  return (pos + 1) % STEPS;
}
let LOG = null;                                       // set only by the test hook: a list of every sound, for the offline render
const logRow = (r, t, v, st, h, o) => [r, t, v, st, h ? h.r : -1, h ? +h.min : 0, h ? +h.s : 0, o ? o.m : 0, o ? o.d : 0];

const BACK = 0.55, LEAD_GAIN = { peti: 1.75, tumbi: 1.6, seeti: 1.55, ghanti: 1.7, horn: 0.95 };
function harm(pos, st) {                              // the chord under a step while a song or your tune is on
  if (tuneOn()) return TU.cnt ? { r: TU.root, min: TU.minor, s: st % 8 === 0 } : null;   // under your tune the band holds Sa
  const sg = song(); if (!sg) return null;
  const c = sg.ch[pos >= 0 ? pos : 0];
  return { r: c.r, min: c.min, s: st % sg.half === 0 };
}
function notesAt(pos, st) {                           // everything that sounds on one step: the grid first, then the tune
  const list = [], sg = song(), tn = tuneOn() && TU.cnt > 0;
  // while a song is on, the rhythm steps back and the tune steps forward, so the melody is what you hear first
  for (let r = 0; r < ROWS; r++) if (pat()[r][st]) list.push({ r, v: st % 4 === 0 ? 1 : 0.8, a: sg || tn ? BACK : 1, o: null });
  if (sg && sg.at[pos]) {
    const rows = sg.leadAt(pos);
    for (const n of sg.at[pos]) for (const r of rows) list.push({ r, v: rows.length > 1 ? 0.72 : 0.88, a: (LEAD_GAIN[VOICES[r].id] || 1) * (sg.def.lift || 1), o: { m: sg.pitch(r, n.m), d: n.len * stepDur() } });
  }
  if (tn) {
    const part = TU.parts[pos >> 4], nt = part && part[st];
    if (nt) list.push({ r: rowOf(TU.voice), v: 0.9, a: (LEAD_GAIN[TU.voice] || 1) * 1.1, o: { m: tuneMidi(nt.n), d: nt.len * stepDur() } });
  }
  return list;
}
function schedule() {
  if (!T.playing) return;
  const now = seqNow();
  if (T.next < now - 0.25) T.next = now + 0.05;        // woke from a throttled tab: do not machine-gun the backlog
  while (T.next < now + 0.13) {
    let pos = T.step; if (pos >= loopLen()) pos %= STEPS;             // the tune got shorter under the playhead
    const sg = song(), st = sg ? pos % sg.bar : pos % STEPS, t = T.next + (st % 2 ? (OV ? OV.swing : S.swing) / 100 * stepDur() * 0.66 : 0);
    const h = harm(pos, st);
    T.queue.push({ k: 'step', t, step: st, pos });
    for (const n of notesAt(pos, st)) {
      const v = n.o ? n.v : n.v * rnd(0.94, 1.04);
      if (T.audioClock) playSound(n.r, t, v * n.a, st, h, n.o);
      if (LOG) LOG.push(logRow(n.r, t, v * n.a, st, h, n.o));
      T.queue.push({ k: 'pre', t: t - 0.085, row: n.r });
      T.queue.push({ k: 'hit', t, row: n.r, v: n.o ? 0.8 : v, hold: n.o ? n.o.d : 0 });
    }
    T.next += stepDur();
    T.step = nextStep(pos);
  }
}
function fireQueue() {
  if (!T.queue.length) return;
  const now = seqNow() - T.lat, keep = [];
  for (const e of T.queue) {
    if (e.t > now) { keep.push(e); continue; }
    if (e.k === 'step') onStep(e.step, e.pos);
    else if (e.k === 'pre') chars[e.row].pre();
    else onHit(e.row, e.v, true, e.hold);
  }
  T.queue = keep;
}
function rewind() { T.step = song() ? SG.start : tuneOn() && TU.loop ? TU.view * STEPS : 0; T.pos = T.step; T.queue = []; T.next = seqNow() + 0.09; }
async function play() {
  if (T.playing) return;
  if (SH.mode !== 'open') { liftShutter(); return; }   // the beat starts by itself once the shutter is up
  if (G.on && G.phase !== 'win') gameEnd();
  T.playing = true; setPlayUI();
  if (manualT === null) await ensureAudio();
  if (!T.playing) return;
  T.audioClock = manualT === null && audioOn();
  T.lat = T.audioClock ? Math.min(0.12, A.ctx.outputLatency || A.ctx.baseLatency || 0) : 0;
  rewind();
}
function stop() {
  if (G.on && G.phase === 'win') gameEnd();
  T.playing = false; T.queue = [];
  setPlayhead(-1); setPlayUI(); songProgress(0); setLead(null); tuneStep(-1);
}
const toggle = () => T.playing ? stop() : play();

function trigger(row, v) {                             // a direct tap on a character or its label
  if (SH.mode !== 'open') { liftShutter(); return; }
  if (G.on && G.phase !== 'win' && (G.phase !== 'answer' || !G.pool.includes(row))) return;   // while the band is asking, you listen
  initAudio();
  const st = T.cur >= 0 ? T.cur : 0, h = harm(T.playing ? T.pos : -1, st);
  if (A.ctx) {
    if (A.ctx.state !== 'running') { try { A.ctx.resume(); } catch (e) {} }
    playSound(row, A.ctx.currentTime + 0.008, v, st, h, null);
  }
  if (LOG) LOG.push(logRow(row, nowSec() + 0.008, v, st, h, null));
  onHit(row, v, false, 0);
  if (G.on && G.phase === 'answer') gameTap(row);
}
function bandHit(row, v) {                             // the band plays one by itself: the reveal roll and the game's question
  if (audioOn()) playSound(row, A.ctx.currentTime + 0.008, v, 0, null, null);
  if (LOG) LOG.push(logRow(row, nowSec() + 0.008, v, 0, null, null));
  onHit(row, v, false, 0);
}
const timers = [];                                    // small delayed calls on the same clock as the drawing
function after(sec, fn) { timers.push({ t: nowSec() + sec, fn }); }
function runTimers() {
  if (!timers.length) return;
  const now = nowSec(); timers.sort((a, b) => a.t - b.t);
  while (timers.length && timers[0].t <= now) timers.shift().fn();
}

/* ------------------------------------------------------------------ stage */
const stage = document.getElementById('stage');
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const bg = document.createElement('canvas');
const bgx = bg.getContext('2d');
let dpr = 1;
const L = { W: 800, H: 400, u: 1, wide: true, wallTop: 0, wallBot: 0, base: 0, bulbs: [], moon: { x: 0, y: 0, r: 10 } };
const BULB = ['#ffc531', '#ff4f8b', '#3bd884', '#35d6e6'];
const bulbE = new Array(STEPS).fill(0);
let moonP = 0;
const ptr = { x: 0, y: 0, age: 9 };
let hoverIdx = -1;
const glance = { i: -1, t: 0 };
const parts = [];

function fs(g, fill, lw, stroke) {
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (lw) { g.lineWidth = lw; g.strokeStyle = stroke || INK; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
}
function ell(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); }
function rr(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function body(g, path, fill, shade) {
  path(g); g.fillStyle = fill; g.fill();
  if (shade) { g.save(); g.clip(); shade(g); g.restore(); }
  path(g); fs(g, null, 3);
}
function eye(g, c, x, y, r, lid) {
  const closed = clamp(Math.max(c.blink, 1 - c.awake), 0, 1);
  const R = r * (1 + 0.14 * c.surprise);
  if (closed > 0.9) {
    g.beginPath(); g.arc(x, y - R * 0.15, R * 0.8, 0.14 * Math.PI, 0.86 * Math.PI);
    g.lineWidth = 3; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke();
    return;
  }
  g.save();
  ell(g, x, y, R, R); g.fillStyle = '#fffaf0'; g.fill(); g.clip();
  const px = x + c.look.x * R * 0.4, py = y + c.look.y * R * 0.36, pr = R * (0.56 - 0.1 * c.surprise);
  ell(g, px, py, pr, pr); g.fillStyle = INK; g.fill();
  ell(g, px - R * 0.18, py - R * 0.2, R * 0.17, R * 0.17); g.fillStyle = '#fff'; g.fill();
  if (closed > 0.02) {
    const ly = y - R + 2 * R * closed;
    g.fillStyle = css(mix(lid, INK, 0.2)); g.fillRect(x - R - 1, y - R - 1, 2 * R + 2, ly - (y - R - 1));
    g.beginPath(); g.moveTo(x - R, ly); g.lineTo(x + R, ly); g.lineWidth = 2.5; g.strokeStyle = INK; g.stroke();
  }
  g.restore();
  ell(g, x, y, R, R); fs(g, null, 3);
}
function mouth(g, c, x, y, w) {
  const open = Math.max(clamp(1 - c.hitT / 0.24, 0, 1), c.surprise * 0.7, c.sing * (0.72 + 0.2 * Math.sin(c.t * 11)));
  if (c.awake < 0.3) { ell(g, x, y, w * 0.13, w * 0.13 * (1 + 0.25 * Math.sin(c.t * 1.6))); fs(g, '#4a0f2e', 2.5); return; }
  if (open < 0.08) {
    g.beginPath(); g.arc(x, y - w * 0.28, w * 0.5, 0.2 * Math.PI, 0.8 * Math.PI);
    g.lineWidth = 3; g.strokeStyle = INK; g.lineCap = 'round'; g.stroke();
    return;
  }
  const rx = w * 0.34 * (0.75 + 0.25 * open), ry = w * 0.4 * open + 1.5;
  ell(g, x, y, rx, ry); g.fillStyle = '#4a0f2e'; g.fill();
  g.save(); g.clip(); ell(g, x, y + ry * 0.75, rx * 0.8, ry * 0.6); g.fillStyle = '#ff7a9c'; g.fill(); g.restore();
  ell(g, x, y, rx, ry); fs(g, null, 3);
}

/* Each drawing uses local units: origin at the feet, about 100 wide, y up is negative. */
const DRAW = {
  dhol(g, c) {
    const B = '#ff4f8b', BD = '#d42f6c', RP = '#ffc531', MED = '#ff6c9f';
    g.fillStyle = INK; rr(g, -32, -9, 17, 10, 4); g.fill(); rr(g, 18, -9, 17, 10, 4); g.fill();
    g.save(); g.translate(2, -47); g.rotate(-0.08);
    ell(g, 50, 0, 10, 30); fs(g, '#ffd98a', 3);
    const P = (q) => { q.beginPath(); q.moveTo(-48, -31); q.bezierCurveTo(-18, -42, 18, -42, 48, -31); q.bezierCurveTo(57, -15, 57, 15, 48, 31); q.bezierCurveTo(18, 42, -18, 42, -48, 31); q.bezierCurveTo(-56, 15, -56, -15, -48, -31); q.closePath(); };
    body(g, P, B, (q) => {
      q.fillStyle = BD; ell(q, 8, 48, 74, 24); q.fill();
      q.fillStyle = 'rgba(255,255,255,.22)'; ell(q, -6, -38, 44, 7); q.fill();
      q.beginPath();
      for (let i = 0, x0 = -36, w = 16.5; i < 5; i++) { q.moveTo(x0 + i * w, -46); q.lineTo(x0 + i * w + w / 2, 46); q.lineTo(x0 + (i + 1) * w, -46); }
      q.lineWidth = 3; q.strokeStyle = RP; q.lineJoin = 'round'; q.stroke();
    });
    ell(g, 8, 2, 31, 25); fs(g, MED, 2.5, RP);
    const b = c.aux.x;
    ell(g, -50 - b * 2, 0, 15 + b * 4, 33 + b * 1.5); fs(g, RP, 3);
    ell(g, -51 - b * 2, 0, 10.5 + b * 4, 27 + b * 1.5); fs(g, CREAM, 2.5);
    ell(g, -52 - b * 2, 0, 4.5 + b * 2, 11); g.fillStyle = '#2a1c4a'; g.fill();
    eye(g, c, -4, -4, 9.5, MED); eye(g, c, 20, -4, 9.5, MED); mouth(g, c, 8, 13, 17);
    g.restore();
  },
  matka(g, c) {
    const B = '#f07d3e', BD = '#c8552a';
    ell(g, 0, -6, 31, 8); fs(g, '#ff4f8b', 3);
    g.save(); g.rotate(c.aux.x);
    const P = (q) => { q.beginPath(); q.moveTo(-25, -93); q.bezierCurveTo(-24, -87, -19, -86, -17, -81); q.bezierCurveTo(-40, -76, -50, -58, -47, -42); q.bezierCurveTo(-45, -17, -24, -4, 0, -4); q.bezierCurveTo(24, -4, 45, -17, 47, -42); q.bezierCurveTo(50, -58, 40, -76, 17, -81); q.bezierCurveTo(19, -86, 24, -87, 25, -93); q.closePath(); };
    body(g, P, B, (q) => {
      q.fillStyle = BD; q.fillRect(-60, -100, 120, 100);
      q.fillStyle = B; ell(q, -9, -54, 49, 47); q.fill();
      q.fillStyle = '#ffab6b'; ell(q, -27, -58, 5.5, 12, 0.5); q.fill();
      q.fillStyle = CREAM;
      for (let i = 0; i <= 8; i++) { const a = lerp(3.56, 5.86, i / 8); ell(q, Math.cos(a) * 39, -45 + Math.sin(a) * 29, 2.6, 2.6); q.fill(); }
      q.beginPath(); q.ellipse(0, -44, 45, 21, 0, 3.62, 5.8); q.lineWidth = 2; q.strokeStyle = CREAM; q.stroke();
    });
    ell(g, 0, -93, 26, 7); fs(g, '#ff9a57', 3);
    ell(g, 0, -93, 19, 4.3); g.fillStyle = '#3a1424'; g.fill();
    eye(g, c, -14, -42, 10, B); eye(g, c, 14, -42, 10, B); mouth(g, c, 0, -24, 18);
    g.restore();
    g.beginPath(); g.ellipse(0, -7, 31, 8, 0, 0, Math.PI); g.ellipse(0, -10, 31, 4.5, 0, Math.PI, 0, true); g.closePath(); fs(g, '#ff4f8b', 3);
    g.beginPath(); for (const x of [-18, -6, 6, 18]) { g.moveTo(x, -4); g.lineTo(x + 3, 0); } g.lineWidth = 2; g.strokeStyle = CREAM; g.stroke();
  },
  horn(g, c) {
    const BR = '#ffc531', BRD = '#d9940a', BU = '#3bd884', BUD = '#1fa863';
    const sq = c.aux.x, fl = c.aux2.x;
    g.beginPath(); g.moveTo(-2, -32); g.bezierCurveTo(22, -32, 14, -58, 34, -66);
    g.lineCap = 'round'; g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.lineWidth = 8; g.strokeStyle = BR; g.stroke();
    g.save(); g.translate(32, -65); g.rotate(-0.62); g.scale(1 + fl * 0.16, 1 + fl * 0.22);
    const P = (q) => { q.beginPath(); q.moveTo(-2, -6); q.bezierCurveTo(14, -7, 26, -14, 36, -29); q.lineTo(36, 29); q.bezierCurveTo(26, 14, 14, 7, -2, 6); q.closePath(); };
    body(g, P, BR, (q) => { q.fillStyle = BRD; q.fillRect(-10, 3, 60, 40); q.fillStyle = 'rgba(255,255,255,.4)'; ell(q, 18, -10, 13, 2.6, -0.55); q.fill(); });
    ell(g, 36, 0, 9, 29); fs(g, '#b06c00', 3);
    ell(g, 37, 0, 5, 21); g.fillStyle = '#4a2500'; g.fill();
    g.restore();
    rr(g, -7, -39, 12, 14, 3); fs(g, BRD, 3);
    g.save(); g.translate(-26, -30); g.scale(1 - sq * 0.22, 1 + sq * 0.12);
    body(g, (q) => ell(q, 0, 0, 28, 28), BU, (q) => {
      q.fillStyle = BUD; q.fillRect(-40, -40, 80, 80);
      q.fillStyle = BU; ell(q, -5, -6, 27, 27); q.fill();
      q.fillStyle = 'rgba(255,255,255,.42)'; ell(q, -15, -17, 5, 8.5, 0.6); q.fill();
    });
    eye(g, c, -9, -5, 9, BU); eye(g, c, 11, -5, 9, BU); mouth(g, c, 1, 12, 16);
    g.restore();
  },
  chai(g, c) {
    const sp = c.aux.x, sl = c.aux2.x, TEA = '#e98422';
    ell(g, 0, -5, 40, 8); fs(g, CREAM, 3);
    ell(g, 0, -6, 27, 4.2); g.fillStyle = '#e3cf9f'; g.fill();
    g.save(); g.translate(18, -86); g.rotate(0.42 + sp);
    g.beginPath(); g.moveTo(0, 40); g.lineTo(0, -31); g.lineCap = 'round'; g.lineWidth = 8.5; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = '#dfe6ff'; g.stroke();
    ell(g, 0, -33, 4.6, 6.2); fs(g, '#dfe6ff', 2.5);
    g.restore();
    const G = (q) => { q.beginPath(); q.moveTo(-27, -88); q.lineTo(-20, -13); q.quadraticCurveTo(-19, -7, -13, -7); q.lineTo(13, -7); q.quadraticCurveTo(19, -7, 20, -13); q.lineTo(27, -88); q.closePath(); };
    G(g); g.save(); g.clip();
    const lv = -66, tl = sl * 9;
    const tg = g.createLinearGradient(-26, 0, 26, 0); tg.addColorStop(0, '#f3952c'); tg.addColorStop(1, '#bf5a12');
    g.beginPath(); g.moveTo(-32, lv + tl); g.lineTo(32, lv - tl); g.lineTo(32, 0); g.lineTo(-32, 0); g.closePath(); g.fillStyle = tg; g.fill();
    g.beginPath(); g.moveTo(-32, lv + tl); g.lineTo(32, lv - tl); g.lineWidth = 4.5; g.strokeStyle = '#ffe2b0'; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(-32, -92, 64, 92);
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.beginPath();
    for (const x of [-12, -4, 4, 12]) { g.moveTo(x, -9); g.lineTo(x * 1.12, -22); }
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(-21.5, -80); g.lineTo(-17, -32); g.stroke();
    g.restore();
    G(g); fs(g, null, 3);
    ell(g, 0, -88, 27, 5); g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); fs(g, null, 3);
    eye(g, c, -10, -50, 8.6, TEA); eye(g, c, 10, -50, 8.6, TEA); mouth(g, c, 0, -34, 15);
    if (c.awake > 0.4) {
      g.save(); g.globalAlpha = 0.5 * c.awake; g.strokeStyle = CREAM; g.lineWidth = 3; g.lineCap = 'round';
      for (const [x, ph] of [[-9, 0], [7, 1.7]]) {
        const w = Math.sin(c.t * 2.1 + ph) * 4 * MOVE;
        g.beginPath(); g.moveTo(x, -97); g.bezierCurveTo(x + 6 + w, -105, x - 6 - w, -113, x + w, -122); g.stroke();
      }
      g.restore();
    }
  },
  seeti(g, c) {
    const ST = '#d5daf7', STD = '#a4abd8', BK = '#231b4d', RD = '#ff5a3c';
    const hop = c.aux.x, shake = Math.sin(c.hitT * 70) * 1.7 * Math.exp(-c.hitT * 8) * MOVE;
    rr(g, -37, -9, 74, 9, 3); fs(g, BK, 3);
    const fa = 0.4 + 0.6 * c.awake;
    g.fillStyle = '#4fd6ff';
    for (let i = 0; i < 5; i++) {
      const fx = -24 + i * 12, fh = (7 + 2.6 * Math.sin(c.t * 11 + i * 2.1) * MOVE + 1.6 * Math.sin(c.t * 17 + i) * MOVE) * fa;
      g.beginPath(); g.moveTo(fx - 4, -9); g.quadraticCurveTo(fx - 4, -9 - fh * 0.6, fx, -9 - fh); g.quadraticCurveTo(fx + 4, -9 - fh * 0.6, fx + 4, -9); g.closePath(); g.fill();
    }
    g.fillStyle = INK; g.fillRect(-36, -17, 4, 8); g.fillRect(32, -17, 4, 8);
    g.save(); g.translate(shake, 0);
    rr(g, 42, -67, 38, 10, 5); fs(g, BK, 3); rr(g, -59, -66, 17, 9, 4); fs(g, BK, 3);
    body(g, (q) => rr(q, -45, -65, 90, 49, 9), ST, (q) => {
      q.fillStyle = STD; q.fillRect(20, -70, 40, 60);
      q.fillStyle = 'rgba(255,255,255,.8)'; rr(q, -38, -58, 6, 32, 3); q.fill();
      q.fillStyle = 'rgba(20,15,56,.12)'; q.fillRect(-50, -25, 100, 12);
    });
    const Lp = (q) => { q.beginPath(); q.moveTo(-49, -62); q.lineTo(-49, -68); q.bezierCurveTo(-30, -81, 30, -81, 49, -68); q.lineTo(49, -62); q.closePath(); };
    body(g, Lp, '#eceeff', (q) => { q.fillStyle = STD; q.fillRect(24, -86, 40, 30); });
    rr(g, -3.5, -85, 7, 9, 2); fs(g, STD, 2.5);
    g.save(); g.translate(0, -85 - hop * 13); g.rotate(Math.sin(c.hitT * 30) * 0.28 * Math.exp(-c.hitT * 5) * MOVE);
    rr(g, -9, -15, 18, 15, 4); fs(g, RD, 3); ell(g, 0, -18, 4.6, 4.6); fs(g, BK, 2.5);
    g.restore();
    eye(g, c, -16, -45, 10, ST); eye(g, c, 14, -45, 10, ST); mouth(g, c, -1, -27, 17);
    const bl = clamp(1 - c.hitT / 0.5, 0, 1);
    if (bl > 0) { g.save(); g.globalAlpha = bl * 0.6; g.fillStyle = '#ff7aa8'; ell(g, -32, -33, 6, 4); g.fill(); ell(g, 30, -33, 6, 4); g.fill(); g.restore(); }
    g.restore();
  },
  ghanti(g, c) {
    const CH = '#49d8e8', CHD = '#1f9fb8', GR = '#3bd884';
    const lev = c.aux.x, shake = Math.sin(c.hitT * 85) * 2.4 * Math.exp(-c.hitT * 7) * MOVE;
    g.save(); g.scale(1.12, 1.12);
    rr(g, -17, -9, 34, 9, 3); fs(g, '#231b4d', 3); rr(g, -5, -23, 10, 15, 2); fs(g, '#6a5fc0', 3);
    g.translate(shake, 0);
    g.save(); g.translate(30, -26); g.rotate(-0.5 + lev * 0.55);
    rr(g, 0, -4, 30, 8, 4); fs(g, GR, 3); ell(g, 31, 0, 8, 8); fs(g, GR, 3);
    g.restore();
    const P = (q) => { q.beginPath(); q.moveTo(-37, -24); q.bezierCurveTo(-37, -92, 37, -92, 37, -24); q.closePath(); };
    body(g, P, CH, (q) => {
      q.fillStyle = CHD; q.fillRect(-40, -96, 80, 80);
      q.fillStyle = CH; ell(q, -8, -36, 36, 50); q.fill();
      q.fillStyle = '#d2f9fc'; ell(q, -21, -52, 4.6, 11, 0.5); q.fill();
    });
    rr(g, -41, -28, 82, 9, 4); fs(g, CHD, 3);
    ell(g, 0, -76, 5.5, 5.5); fs(g, '#ffc531', 3);
    eye(g, c, -12, -50, 9, CH); eye(g, c, 12, -50, 9, CH); mouth(g, c, 0, -36, 14);
    g.restore();
  },
  peti(g, c) {            // harmonium: a wooden box, a row of keys in front, a bellows flap that breathes on top
    const WD = '#ff6a55', WDD = '#d2412f', GD = '#ffc531', GDD = '#d9940a';
    const open = clamp(0.62 + 0.07 * Math.sin(c.t * 2.3) * MOVE * c.awake - c.aux.x, 0.04, 1.15), a = 0.05 + 0.3 * open;
    g.fillStyle = INK; rr(g, -40, -8, 15, 9, 3); g.fill(); rr(g, 25, -8, 15, 9, 3); g.fill();
    // bellows: a fan of pleats hinged at the back left
    g.save(); g.translate(-41, -66);
    for (let i = 0; i < 4; i++) {
      const a0 = -a * i / 4, a1 = -a * (i + 1) / 4;
      g.beginPath(); g.moveTo(0, 0); g.lineTo(86 * Math.cos(a0), 86 * Math.sin(a0)); g.lineTo(86 * Math.cos(a1), 86 * Math.sin(a1)); g.closePath();
      fs(g, i % 2 ? GD : GDD, 2.5);
    }
    g.rotate(-a); rr(g, -4, -9, 94, 10, 4); fs(g, WDD, 3);
    ell(g, 80, -4, 2.6, 2.6); g.fillStyle = GD; g.fill();
    g.restore();
    body(g, (q) => rr(q, -46, -68, 92, 54, 9), WD, (q) => {
      q.fillStyle = WDD; q.fillRect(22, -72, 30, 62); q.fillRect(-50, -24, 100, 12);
      q.fillStyle = 'rgba(255,255,255,.3)'; rr(q, -40, -62, 6, 30, 3); q.fill();
    });
    for (const x of [-37, 37]) { ell(g, x, -58, 3, 3); g.fillStyle = GD; g.fill(); }
    // keys: a cream ledge along the front; the ones just played dip and light up
    rr(g, -51, -22, 102, 15, 4); fs(g, CREAM, 3);
    const press = clamp(1 - c.hitT / 0.2, 0, 1);
    for (let i = 0; i < 9; i++) {
      const x = -47 + i * 10.4;
      if (press > 0 && (i + c.n) % 3 === 0) { g.fillStyle = rgba(GD, 0.5 + 0.5 * press); g.fillRect(x + 0.6, -20.5, 9.2, 12); }
      if (i) { g.beginPath(); g.moveTo(x, -21); g.lineTo(x, -8); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
      if (i !== 2 && i !== 6 && i < 8) { g.fillStyle = INK; rr(g, x + 7.2, -22, 6.4, 8.5, 1.5); g.fill(); }
    }
    eye(g, c, -14, -47, 9.5, WD); eye(g, c, 12, -47, 9.5, WD); mouth(g, c, -1, -32, 15);
  },
  tumbi(g, c) {           // one string, a small gourd, a long neck and a tassel that swings
    const BL = '#6ea8ff', BLD = '#3f76d6', WD = '#ffc531', PK = '#ff4f8b';
    const sw = c.aux.x, tw = c.aux2.x;
    ell(g, -2, -5, 25, 6.5); fs(g, PK, 3);
    g.save(); g.rotate(tw * 0.05);
    // neck, peg and tassel
    g.beginPath(); g.moveTo(17, -52); g.lineTo(38, -110); g.lineCap = 'round'; g.lineWidth = 12; g.strokeStyle = INK; g.stroke(); g.lineWidth = 6; g.strokeStyle = WD; g.stroke();
    g.save(); g.translate(35.5, -102); g.rotate(-0.34);
    rr(g, -15, -3.5, 13, 7, 3); fs(g, BLD, 2.5); ell(g, -16, 0, 4.4, 4.4); fs(g, PK, 2.5);
    g.restore();
    g.save(); g.translate(40, -111); g.rotate(0.2 + sw * 0.9);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 13); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke();
    ell(g, 0, 16, 5, 5); fs(g, PK, 2.5);
    g.beginPath(); g.moveTo(-4.5, 19); g.lineTo(-6, 31); g.lineTo(-2, 26); g.lineTo(0, 32); g.lineTo(2, 26); g.lineTo(6, 31); g.lineTo(4.5, 19); g.closePath(); fs(g, WD, 2.5);
    g.restore();
    // gourd
    body(g, (q) => ell(q, -2, -34, 33, 30), BL, (q) => {
      q.fillStyle = BLD; q.fillRect(-42, -70, 80, 76);
      q.fillStyle = BL; ell(q, -8, -39, 31, 29); q.fill();
      q.fillStyle = 'rgba(255,255,255,.4)'; ell(q, -23, -47, 4.4, 9, 0.6); q.fill();
    });
    eye(g, c, -15, -39, 9, BL); eye(g, c, 6, -39, 9, BL); mouth(g, c, -5, -22, 15);
    // the string: it blurs while it rings
    const vib = (Math.exp(-c.hitT * 6) + 0.35 * c.sing) * MOVE, off = Math.sin(c.hitT * 95) * 5 * vib;
    rr(g, 17, -16.5, 10, 5, 2); fs(g, WD, 2);
    for (const [o, al] of [[off, 1], [-off * 0.7, vib > 0.08 ? 0.45 : 0]]) {
      if (!al) continue;
      g.beginPath(); g.moveTo(22, -15); g.quadraticCurveTo(29 - o * 1.7, -62 - o * 0.4, 38.5, -108);
      g.globalAlpha = al; g.lineWidth = 1.8; g.strokeStyle = CREAM; g.stroke(); g.globalAlpha = 1;
    }
    g.restore();
  },
  auto(g, c) {            // auto-rickshaw seen from the front: hood, windshield, one headlight, mirrors for ears
    const BD = '#b6e63a', BDD = '#86b81c', HD = '#ffc531', HDD = '#d9940a', GL = '#2b2166';
    const hop = c.aux.x, wig = c.aux2.x, flash = clamp(1 - c.hitT / 0.3, 0, 1);
    g.fillStyle = INK; rr(g, -45, -13, 14, 14, 5); g.fill(); rr(g, 31, -13, 14, 14, 5); g.fill();
    rr(g, -8.5, -15, 17, 16, 6); g.fill(); g.fillStyle = '#4a3f8c'; rr(g, -3, -12, 6, 10, 3); g.fill();
    g.save(); g.translate(0, -hop * 7); g.rotate(Math.sin(c.hitT * 46) * 0.02 * Math.exp(-c.hitT * 6) * MOVE);
    // mirrors
    for (const sd of [-1, 1]) {
      g.save(); g.translate(sd * 37, -62); g.rotate(sd * (0.2 + wig * 0.5));
      g.beginPath(); g.moveTo(0, 0); g.lineTo(sd * 13, -9); g.lineWidth = 6.5; g.lineCap = 'round'; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = '#d5daf7'; g.stroke();
      ell(g, sd * 15, -11, 6.5, 7.5); fs(g, '#d5daf7', 2.5);
      g.restore();
    }
    const B = (q) => { q.beginPath(); q.moveTo(-40, -10); q.bezierCurveTo(-45, -30, -44, -52, -36, -84); q.lineTo(36, -84); q.bezierCurveTo(44, -52, 45, -30, 40, -10); q.quadraticCurveTo(22, -16, 12, -16); q.quadraticCurveTo(0, -6, -12, -16); q.quadraticCurveTo(-22, -16, -40, -10); q.closePath(); };
    body(g, B, BD, (q) => {
      q.fillStyle = BDD; q.fillRect(20, -90, 40, 90); q.fillRect(-50, -24, 100, 20);
      q.fillStyle = 'rgba(255,255,255,.35)'; rr(q, -38, -50, 5, 24, 2.5); q.fill();
      q.fillStyle = HD; q.fillRect(-50, -56, 100, 5);
    });
    // windshield and hood
    rr(g, -31, -84, 62, 31, 7); fs(g, GL, 3);
    g.save(); rr(g, -31, -84, 62, 31, 7); g.clip(); g.fillStyle = 'rgba(255,255,255,.14)'; g.beginPath(); g.moveTo(-8, -86); g.lineTo(6, -86); g.lineTo(-12, -50); g.lineTo(-26, -50); g.closePath(); g.fill(); g.restore();
    const Hd = (q) => { q.beginPath(); q.moveTo(-40, -80); q.bezierCurveTo(-37, -103, 37, -103, 40, -80); q.quadraticCurveTo(0, -87, -40, -80); q.closePath(); };
    body(g, Hd, HD, (q) => { q.fillStyle = HDD; q.fillRect(14, -106, 40, 30); q.fillStyle = 'rgba(255,255,255,.4)'; ell(q, -16, -93, 10, 2.4, -0.2); q.fill(); });
    eye(g, c, -13, -68, 9.5, GL); eye(g, c, 13, -68, 9.5, GL);
    // headlight
    if (flash > 0) { g.save(); g.globalAlpha = flash * 0.75; g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, -43, 2, 0, -43, 30); gr.addColorStop(0, 'rgba(255,241,207,.95)'); gr.addColorStop(1, 'rgba(255,241,207,0)'); g.fillStyle = gr; ell(g, 0, -43, 30, 30); g.fill(); g.restore(); }
    ell(g, 0, -43, 7, 7); fs(g, css(mix('#ffe9a6', '#ffffff', flash)), 3);
    mouth(g, c, 0, -28, 14);
    g.restore();
  },
  chappal(g, c) {         // a pair of rubber slippers, twins, that clap themselves together
    const SL = '#fff1cf', SLD = '#e0c98f', BL = '#3b7bff', BLD = '#2553c9';
    const shut = clamp(c.aux.x, -0.5, 1), a = 0.17 * (1 - shut);
    for (const sd of [-1, 1]) {
      g.save(); g.translate(sd * 21.5, 0); g.rotate(sd * a); g.translate(sd * 1.5, -Math.max(0, shut) * 3);
      const P = (q, o) => { q.beginPath(); q.moveTo(o, -1); q.bezierCurveTo(o + 15, -1, o + 17, -14, o + 14, -30); q.bezierCurveTo(o + 12, -44, o + 22, -56, o + 21, -70); q.bezierCurveTo(o + 20, -89, o + 8, -94, o, -94); q.bezierCurveTo(o - 8, -94, o - 20, -89, o - 21, -70); q.bezierCurveTo(o - 22, -56, o - 12, -44, o - 14, -30); q.bezierCurveTo(o - 17, -14, o - 15, -1, o, -1); q.closePath(); };
      P(g, sd * 4.5); fs(g, BL, 3);
      body(g, (q) => P(q, 0), SL, (q) => { q.fillStyle = SLD; ell(q, sd * 14, -6, 20, 30); q.fill(); q.fillStyle = 'rgba(255,255,255,.7)'; ell(q, -sd * 11, -74, 3.4, 8, sd * 0.3); q.fill(); });
      // the strap
      g.beginPath(); g.moveTo(-17.5, -47); g.quadraticCurveTo(-8, -72, 0, -80); g.quadraticCurveTo(8, -72, 17.5, -47);
      g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.lineWidth = 4.2; g.strokeStyle = BL; g.stroke();
      ell(g, 0, -80, 3.4, 3.4); fs(g, BLD, 2.2);
      eye(g, c, -6.6, -47, 5.8, SL); eye(g, c, 6.6, -47, 5.8, SL); mouth(g, c, 0, -31, 10);
      g.restore();
    }
  },
};

/* What flies off a character when it sounds. Positions are in stage pixels. */
function spawn(p) { if (parts.length < 420) parts.push(Object.assign({ age: 0, life: 0.5, vx: 0, vy: 0, size: 10, grow: 0, lw: 3, g: 0, rot: 0, vr: 0 }, p)); }
const FX = {
  dhol(c) { const k = c.k; for (let j = 0; j < 2; j++) spawn({ type: 'arc', x: c.x - 54 * k, y: c.y - 44 * k, dir: Math.PI, span: 1.1, size: (16 + j * 3) * k, grow: 80 * k, life: 0.42, age: -j * 0.07, color: CREAM, lw: 3.5 * k }); },
  matka(c) { const k = c.k; for (let j = 0; j < 2; j++) spawn({ type: 'ring', x: c.x, y: c.y - 96 * k, ry: 0.3, size: 12 * k, grow: 70 * k, vy: -60 * k, life: 0.5, age: -j * 0.09, color: CREAM, lw: 3 * k }); },
  horn(c) { const k = c.k; for (let j = 0; j < 3; j++) spawn({ type: 'arc', x: c.x + 60 * k, y: c.y - 86 * k, dir: -0.62, span: 1.25, size: 14 * k, grow: 130 * k, life: 0.48, age: -j * 0.07, color: '#ffc531', lw: 3.5 * k }); },
  chai(c) { const k = c.k; for (let j = 0; j < 3; j++) spawn({ type: 'spark', x: c.x + rnd(-34, 34) * k, y: c.y - rnd(96, 124) * k, size: rnd(6, 10) * k, life: rnd(0.28, 0.42), age: -j * 0.03, color: j % 2 ? '#ffc531' : '#ffffff' }); },
  seeti(c) { const k = c.k, n = RM ? 3 : 8; for (let j = 0; j < n; j++) spawn({ type: 'puff', x: c.x + rnd(-3, 3) * k, y: c.y - 110 * k, vx: rnd(-1, 1) * (14 + j * 9) * k, vy: rnd(-250, -170) * k, size: rnd(3, 5) * k, grow: 15 * k, life: rnd(0.4, 0.62), age: -j * 0.04, drag: 2.6 }); },
  ghanti(c) { const k = c.k; for (const d of [0, Math.PI]) for (let j = 0; j < 2; j++) spawn({ type: 'arc', x: c.x, y: c.y - 54 * k, dir: d, span: 0.9, size: 48 * k, grow: 100 * k, life: 0.4, age: -j * 0.08, color: '#d2f9fc', lw: 3 * k }); },
  peti(c) { const k = c.k; for (let j = 0; j < 2; j++) spawn({ type: 'arc', x: c.x + 44 * k, y: c.y - 84 * k, dir: -0.5, span: 1.0, size: 10 * k, grow: 90 * k, life: 0.42, age: -j * 0.08, color: '#ffc531', lw: 3 * k }); },
  tumbi(c) { const k = c.k; for (let j = 0; j < 2; j++) spawn({ type: 'spark', x: c.x + rnd(18, 44) * k, y: c.y - rnd(66, 112) * k, vx: rnd(10, 40) * k, vy: rnd(-50, -20) * k, size: rnd(5, 8) * k, life: rnd(0.26, 0.4), age: -j * 0.04, color: j ? '#6ea8ff' : CREAM }); },
  auto(c) { const k = c.k, n = RM ? 2 : 4; for (let j = 0; j < n; j++) spawn({ type: 'puff', x: c.x + 46 * k, y: c.y - 8 * k, vx: rnd(60, 130) * k, vy: rnd(-46, -8) * k, size: rnd(3, 5) * k, grow: 20 * k, life: rnd(0.36, 0.56), age: -j * 0.05, drag: 2.2 }); },
  chappal(c) {
    const k = c.k;
    for (let j = 0; j < 4; j++) spawn({ type: 'spark', x: c.x + rnd(-12, 12) * k, y: c.y - rnd(52, 104) * k, vx: rnd(-90, 90) * k, vy: rnd(-90, -10) * k, size: rnd(5, 9) * k, life: rnd(0.2, 0.34), color: j % 2 ? CREAM : '#3b7bff' });
    for (const d of [-1.57]) spawn({ type: 'arc', x: c.x, y: c.y - 92 * k, dir: d, span: 1.5, size: 12 * k, grow: 80 * k, life: 0.32, color: CREAM, lw: 3 * k });
  },
};

const SPRINGS = {      // aux and aux2: stiffness, damping for each character's own moving part
  matka: [150, 6, 200, 10], chai: [190, 7, 95, 4.5], peti: [150, 9, 200, 10], tumbi: [80, 2.6, 300, 8],
  auto: [210, 7, 150, 4.5], chappal: [230, 9, 200, 10],
};
class Char {
  constructor(i) {
    this.i = i; this.v = VOICES[i];
    this.sq = new Spring(260, 13);
    const id = this.v.id;
    const sp = SPRINGS[id] || [260, 11, 200, 10];
    this.aux = new Spring(sp[0], sp[1]);
    this.aux2 = new Spring(sp[2], sp[3]);
    this.sing = 0; this.holdT = 0; this.n = 0; this.puffIn = 0;
    this.hitT = 9; this.glow = 0; this.blink = 0; this.blinkIn = rnd(0.8, 3.5); this.blinkT = 0;
    this.awake = 1; this.surprise = 0; this.hover = 0; this.look = { x: 0, y: 0 };
    this.x = 0; this.y = 0; this.k = 1; this.t = 0; this.zIn = 0.4; this.flip = 1;
    this.wx = 0; this.wy = 0; this.wIn = 0;
  }
  active() { return pat()[this.i].some(Boolean); }
  pre() {
    if (this.awake > 0.5) this.sq.v -= 1.25 * MOVE;
    if (this.v.id === 'chappal') this.aux.v += 16;          // the slippers start to swing in just before the clap
  }
  hit(v, hold) {
    const id = this.v.id;
    this.hitT = 0; this.glow = 1; this.sq.v += 4.4 * v * MOVE; this.n++;
    this.holdT = hold > 0.3 ? hold * 0.86 : 0;
    if (this.awake < 0.5) this.surprise = 1;
    if (id === 'dhol') this.aux.v += 12 * v * MOVE;
    else if (id === 'matka') { this.flip = -this.flip; this.aux.v += 1.9 * v * this.flip * MOVE; }
    else if (id === 'horn') { this.aux.v += 9 * v * MOVE; this.aux2.v += 8 * v * MOVE; }
    else if (id === 'chai') { this.aux.v -= 7 * v * MOVE; this.aux2.v += 3.2 * v * MOVE; }
    else if (id === 'seeti') this.aux.v += 11 * v * MOVE;
    else if (id === 'peti') this.aux.v += 6.5 * v * MOVE;
    else if (id === 'tumbi') { this.flip = -this.flip; this.aux.v += 5 * v * this.flip * MOVE; this.aux2.v += 9 * v * MOVE; }
    else if (id === 'auto') { this.aux.v += 9 * v * MOVE; this.aux2.v += 7 * v * MOVE; }
    else if (id === 'chappal') { this.aux.x = 1; this.aux.v = -7; }
    else this.aux.v += 12 * v * MOVE;
    FX[id](this);
  }
  update(dt, t) {
    this.t = t; this.hitT += dt;
    this.sq.step(dt); this.aux.step(dt); this.aux2.step(dt);
    this.glow *= Math.exp(-dt * 5);
    this.surprise = Math.max(0, this.surprise - dt * 2.2);
    // a held note in a song: keep singing until it ends
    const held = this.holdT > 0;
    if (held) { this.holdT -= dt; this.glow = Math.max(this.glow, 0.55); }
    this.sing = held ? Math.min(1, this.sing + dt * 14) : Math.max(0, this.sing - dt * 7);
    const id = this.v.id;
    if (id === 'peti') this.aux.to = held ? 0.3 * MOVE : 0;
    else if (id === 'horn') this.aux2.to = held ? 0.55 * MOVE : 0;
    else if (id === 'seeti') {
      this.aux.to = held ? 0.5 * MOVE : 0;
      if (held && (this.puffIn -= dt) <= 0) { this.puffIn = 0.07; const k = this.k; spawn({ type: 'puff', x: this.x + rnd(-3, 3) * k, y: this.y - 110 * k, vx: rnd(-26, 26) * k, vy: rnd(-230, -150) * k, size: rnd(3, 4.5) * k, grow: 13 * k, life: rnd(0.32, 0.5), drag: 2.6 }); }
    }
    const hov = hoverIdx === this.i;
    this.hover += ((hov ? 1 : 0) - this.hover) * Math.min(1, dt * 12);
    // asleep <-> awake: a row with no steps dozes off four seconds after its last sound
    const want = !SH.live ? false : G.on && G.phase !== 'win' ? (G.phase !== 'over' && G.pool.includes(this.i))
      : (G.on || this.active() || this.hitT < 4 || hov || (T.playing && ((song() && SG.leadSet.has(this.i)) || (tuneOn() && TU.cnt > 0 && this.v.id === TU.voice))));
    if (want && this.awake < 0.35 && this.surprise < 0.05) { this.surprise = 1; this.sq.v -= 2.6 * MOVE; this.blinkT = 0; this.blink = 0; this.blinkIn = 0.9; }
    this.awake = clamp(this.awake + (want ? 5 : -0.9) * dt, 0, 1);
    if (this.awake < 0.2) {
      this.zIn -= dt;
      if (this.zIn <= 0) { this.zIn = 1.25; spawn({ type: 'z', x: this.x + 30 * this.k, y: this.y - 92 * this.k, vx: 9 * this.k, vy: -20 * this.k, size: 4.5 * this.k, grow: 2.4 * this.k, life: 1.9, color: CREAM, lw: 2.4 * this.k }); }
    } else this.zIn = 0.5;
    // blink
    if (this.blinkT > 0) { this.blinkT -= dt; const p = 1 - this.blinkT / 0.15; this.blink = p < 0.5 ? p * 2 : (1 - p) * 2; if (this.blinkT <= 0) this.blink = 0; }
    else if (this.awake > 0.9) { this.blinkIn -= dt; if (this.blinkIn <= 0) { this.blinkT = 0.15; this.blinkIn = rnd(1.8, 5); } }
    // eyes: follow the pointer, else glance at whoever just played, else wander
    let tx, ty;
    if (ptr.age < 2.5) { tx = ptr.x; ty = ptr.y; }
    else if (glance.t > 0 && glance.i !== this.i) { const o = chars[glance.i]; tx = o.x; ty = o.y - 50 * o.k; }
    else { this.wIn -= dt; if (this.wIn <= 0) { this.wIn = rnd(1.6, 4); this.wx = rnd(0, L.W); this.wy = rnd(0, L.H * 0.8); } tx = this.wx; ty = this.wy; }
    let dx = tx - this.x, dy = ty - (this.y - 48 * this.k);
    const d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / (80 * this.k));
    dx = dx / d * m; dy = dy / d * m;
    const f = Math.min(1, dt * 11);
    this.look.x += (dx - this.look.x) * f; this.look.y += (dy - this.look.y) * f;
  }
  draw(g) {
    const k = this.k, breathe = Math.sin(this.t * 1.7 + this.i * 1.3) * 0.013 * MOVE * (0.5 + 0.5 * this.awake);
    const sq = clamp(this.sq.x, -0.3, 0.42) + breathe - this.hover * 0.035;
    g.fillStyle = 'rgba(8,5,26,.42)'; ell(g, this.x, this.y + 1.5 * k, 52 * k * (1 + sq * 0.5), 8 * k); g.fill();
    g.save(); g.translate(this.x, this.y); g.scale(k, k);
    g.rotate(this.hover * this.look.x * 0.05);
    g.scale(1 + sq * 0.55, 1 - sq);
    DRAW[this.v.id](g, this);
    g.restore();
  }
}
const chars = VOICES.map((_, i) => new Char(i));

function onHit(row, v, fromSeq, hold) {
  chars[row].hit(v, hold || 0);
  if (glance.t <= 0) { glance.i = row; glance.t = 0.7; }
  pulseLabel(row);
}
function onStep(step, pos) {
  T.cur = step; T.pos = pos; bulbE[step] = 1;
  if (step % 4 === 0) { moonP = 1; for (const c of chars) if (c.awake > 0.6 && c.hitT > 0.2 && c.holdT <= 0) c.sq.v += 0.55 * MOVE; }
  setPlayhead(step);
  const sg = song();
  if (sg) { songProgress((pos + 1) / sg.total); setLead(sg.leadAt(pos)); }
  else if (tuneOn()) tuneStep(pos);
}

/* ---------- scenery: painted once per size into an offscreen canvas ---------- */
function skyline(g, R, col, maxH, detail) {
  const u = L.u, base = L.wallTop + 2;
  let x = -20 * u;
  while (x < L.W + 20) {
    const w = (38 + R() * 74) * u, h = maxH * (0.35 + R() * 0.65);
    g.fillStyle = col; g.fillRect(x, base - h, w + 1, h);
    const kind = R();
    if (detail && kind < 0.28) {                       // water tank on legs
      const tw = 20 * u, tx = x + w * 0.5 - tw / 2;
      g.fillRect(tx, base - h - 22 * u, tw, 14 * u); g.fillRect(tx + 2 * u, base - h - 9 * u, 2 * u, 9 * u); g.fillRect(tx + tw - 4 * u, base - h - 9 * u, 2 * u, 9 * u);
    } else if (detail && kind < 0.5) {                 // antenna
      const ax = x + w * 0.3;
      g.fillRect(ax, base - h - 26 * u, 1.6 * u, 26 * u); g.fillRect(ax - 7 * u, base - h - 22 * u, 15 * u, 1.4 * u); g.fillRect(ax - 4 * u, base - h - 15 * u, 9 * u, 1.4 * u);
    } else if (kind < 0.66) {                          // stair room
      g.fillRect(x + w * 0.55, base - h - 11 * u, w * 0.32, 11 * u);
    }
    const cols = Math.floor((w - 6 * u) / (11 * u)), rows = Math.floor((h - 8 * u) / (14 * u));
    for (let ri = 0; ri < rows; ri++) for (let ci = 0; ci < cols; ci++) {
      if (R() > (detail ? 0.2 : 0.11)) continue;
      g.fillStyle = R() < 0.14 ? 'rgba(120,225,255,.7)' : 'rgba(255,205,110,.82)';
      g.fillRect(x + (5 + ci * 11) * u, base - h + (7 + ri * 14) * u, 5 * u, 7 * u);
    }
    x += w + (R() < 0.2 ? 5 * u : 0);
  }
}
function rosette(g, x, y, r) {
  g.save(); g.translate(x, y);
  g.fillStyle = '#3bd884'; ell(g, -r * 1.25, r * 0.2, r * 0.5, r * 0.2, 0.3); g.fill(); ell(g, r * 1.25, r * 0.2, r * 0.5, r * 0.2, -0.3); g.fill();
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillStyle = i % 2 ? '#ff4f8b' : '#ff8fb5'; ell(g, 0, -r * 0.6, r * 0.25, r * 0.42); g.fill(); }
  g.fillStyle = '#ffc531'; ell(g, 0, 0, r * 0.27, r * 0.27); g.fill();
  g.restore();
}
function paintBG() {
  const g = bgx, W = L.W, H = L.H, u = L.u, wt = L.wallTop, wb = L.wallBot, R = mulberry(11);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  let gr = g.createLinearGradient(0, 0, 0, wt);
  gr.addColorStop(0, '#0b0824'); gr.addColorStop(0.5, '#1d1654'); gr.addColorStop(1, '#4b2c7d');
  g.fillStyle = gr; g.fillRect(0, 0, W, wt + 3);
  gr = g.createRadialGradient(W * 0.3, wt, 0, W * 0.3, wt, Math.max(W * 0.5, H));
  gr.addColorStop(0, 'rgba(255,122,89,.32)'); gr.addColorStop(1, 'rgba(255,122,89,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, wt);
  g.fillStyle = CREAM;
  for (let i = 0; i < 80; i++) { const x = R() * W, y = R() * wt * 0.72, r = (0.5 + R() * 1.1) * u; g.globalAlpha = 0.3 + R() * 0.6; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  const m = L.moon;
  gr = g.createRadialGradient(m.x, m.y, m.r * 0.8, m.x, m.y, m.r * 3.4);
  gr.addColorStop(0, 'rgba(255,241,207,.30)'); gr.addColorStop(1, 'rgba(255,241,207,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(m.x, m.y, m.r * 3.4, 0, TAU); g.fill();
  g.fillStyle = CREAM; g.beginPath(); g.arc(m.x, m.y, m.r, 0, TAU); g.fill();
  g.fillStyle = '#ecd9a6';
  ell(g, m.x - m.r * 0.3, m.y - m.r * 0.25, m.r * 0.22, m.r * 0.18, 0.4); g.fill();
  ell(g, m.x + m.r * 0.32, m.y + m.r * 0.2, m.r * 0.16, m.r * 0.13, -0.3); g.fill();
  ell(g, m.x - m.r * 0.05, m.y + m.r * 0.5, m.r * 0.11, m.r * 0.09); g.fill();
  skyline(g, R, '#2a2068', H * 0.3, false);
  skyline(g, R, '#1a134c', H * 0.19, true);
  // the lime-washed wall
  gr = g.createLinearGradient(0, wt, 0, wb); gr.addColorStop(0, '#3a58d0'); gr.addColorStop(1, '#24368f');
  g.fillStyle = gr; g.fillRect(0, wt, W, wb - wt);
  for (let i = 0; i < 30; i++) {
    g.globalAlpha = 0.04 + R() * 0.05; g.fillStyle = R() < 0.5 ? '#ffffff' : '#0b0824';
    ell(g, R() * W, lerp(wt, wb, R()), (30 + R() * 90) * u, (8 + R() * 20) * u, R() * 0.6 - 0.3); g.fill();
  }
  g.globalAlpha = 1;
  const th = 14 * u, tw = 20 * u, y0 = wt + 7 * u;
  for (let x = -tw / 2, i = 0; x < W; x += tw, i++) {
    g.fillStyle = i % 2 ? '#ffc531' : '#ff4f8b';
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x + tw, y0); g.lineTo(x + tw / 2, y0 + th); g.closePath(); g.fill();
  }
  g.fillStyle = CREAM; g.globalAlpha = 0.85;
  for (let x = 5 * u; x < W; x += 10 * u) { g.beginPath(); g.arc(x, y0 + th + 6 * u, 1.5 * u, 0, TAU); g.fill(); }
  g.globalAlpha = 0.8;
  const ry = lerp(wt, wb, 0.62), rs = 13 * u, gap = 132 * u, n = Math.ceil(W / gap) + 1, off = (W - (n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    rosette(g, off + i * gap, ry, rs);
    g.save(); g.translate(off + i * gap + gap / 2, ry); g.rotate(Math.PI / 4); g.fillStyle = '#ffc531'; g.fillRect(-4 * u, -4 * u, 8 * u, 8 * u); g.restore();
  }
  g.globalAlpha = 1;
  g.fillStyle = CREAM; g.fillRect(0, wt - 3 * u, W, 10 * u);
  g.fillStyle = 'rgba(20,15,56,.28)'; g.fillRect(0, wt + 5 * u, W, 2 * u);
  g.fillStyle = '#1a2870'; g.fillRect(0, wb - 11 * u, W, 11 * u);
  // the lane
  gr = g.createLinearGradient(0, wb, 0, H); gr.addColorStop(0, '#20164a'); gr.addColorStop(1, '#0d0920');
  g.fillStyle = gr; g.fillRect(0, wb, W, H - wb);
  g.fillStyle = 'rgba(255,241,207,.07)';
  for (let i = 0; i < 46; i++) { const x = R() * W, y = lerp(wb + 3 * u, H, R()); g.fillRect(x, y, (6 + R() * 18) * u, 1.5 * u); }
  gr = g.createRadialGradient(W / 2, H * 0.52, Math.min(W, H) * 0.45, W / 2, H * 0.52, Math.max(W, H) * 0.75);
  gr.addColorStop(0, 'rgba(6,4,20,0)'); gr.addColorStop(1, 'rgba(6,4,20,.5)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
}

function layout() {
  const r = stage.getBoundingClientRect();
  const W = Math.max(220, Math.round(r.width)), H = Math.max(180, Math.round(r.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  bg.width = cv.width; bg.height = cv.height;
  const wide = W / H > 1.55;
  L.W = W; L.H = H; L.wide = wide; L.u = clamp(H / 480, 0.55, 1.5);
  let k;
  if (wide) { L.wallTop = H * 0.60; L.wallBot = H * 0.855; L.base = H * 0.95; k = Math.min(H * 0.0032, W * 0.00114); }
  else { L.wallTop = H * 0.50; L.wallBot = H * 0.80; L.base = H * 0.945; k = Math.min(W / 5 / 120, H * 0.00236); }
  for (const c of chars) {
    const gnd = c.v.tier === 'g';
    c.k = k * (gnd ? (wide ? 1.12 : 1.02) : 1);
    c.x = W * (wide ? c.v.wx : c.v.nx);
    c.y = gnd ? L.base : L.wallTop - 1.5 * L.u;
  }
  const y0 = H * (wide ? 0.04 : 0.03), y1 = H * (wide ? 0.058 : 0.045), sag = H * (wide ? 0.058 : 0.05);
  L.wire = { y0, y1, sag };
  L.bulbs = [];
  for (let i = 0; i < STEPS; i++) { const q = (i + 0.5) / STEPS; L.bulbs.push({ x: lerp(-12, W + 12, q), y: lerp(y0, y1, q) + sag * 4 * q * (1 - q) }); }
  L.moon = { x: W * (wide ? 0.667 : 0.66), y: H * (wide ? 0.265 : 0.235), r: H * (wide ? 0.082 : 0.07) };
  paintBG(); paintShutter();
  hud.style.top = Math.round((y0 + y1) / 2 + sag + 24 * L.u) + 'px';
}

function drawBulbs(t) {
  const u = L.u, w = L.wire;
  ctx.beginPath(); ctx.moveTo(-12, w.y0); ctx.quadraticCurveTo(L.W / 2, (w.y0 + w.y1) / 2 + w.sag * 2, L.W + 12, w.y1);
  ctx.lineWidth = 1.6 * u; ctx.strokeStyle = '#060417'; ctx.stroke();
  for (let i = 0; i < STEPS; i++) {
    const p = L.bulbs[i], e = G.on && G.phase !== 'win' ? gameBulb(i, t) : clamp(bulbE[i] + 0.3 + 0.07 * Math.sin(t * 1.3 + i * 1.9), 0, 1), col = BULB[i % 4];
    const r = (i % 4 === 0 ? 6.2 : 4.8) * u, sway = Math.sin(t * 1.4 + i * 0.9) * 1.3 * u * MOVE, bx = p.x + sway, by = p.y + 10 * u;
    ctx.beginPath(); ctx.moveTo(p.x, p.y - 1); ctx.lineTo(bx, by - r * 0.6); ctx.lineWidth = 3.4 * u; ctx.strokeStyle = '#060417'; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const gr = ctx.createRadialGradient(bx, by, 0, bx, by, r * (3 + 5.5 * e));
    gr.addColorStop(0, rgba(col, 0.6 * e)); gr.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(bx, by, r * (3 + 5.5 * e), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fillStyle = css(mix(mix(col, '#1a134c', 0.5 * (1 - e)), '#ffffff', 0.8 * e * e * e)); ctx.fill();
  }
}
function drawGlows() {
  ctx.globalCompositeOperation = 'lighter';
  for (const c of chars) {
    const a = 0.07 + 0.5 * c.glow; if (a < 0.01) continue;
    const rx = 96 * c.k, ry = (c.v.tier === 'g' ? 22 : 12) * c.k, y = c.y + (c.v.tier === 'g' ? 2 : 6) * c.k;
    ctx.save(); ctx.translate(c.x, y); ctx.scale(1, ry / rx);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, rgba(c.v.color, a)); gr.addColorStop(1, rgba(c.v.color, 0));
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, TAU); ctx.fill(); ctx.restore();
  }
  if (moonP > 0.01) {
    const m = L.moon, gr = ctx.createRadialGradient(m.x, m.y, m.r * 0.9, m.x, m.y, m.r * 2.6);
    gr.addColorStop(0, `rgba(255,241,207,${0.22 * moonP})`); gr.addColorStop(1, 'rgba(255,241,207,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.6, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}
function drawParts() {
  for (const p of parts) {
    if (p.age < 0) continue;
    const a = p.age / p.life, fade = Math.pow(1 - a, 1.4);
    ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (p.type === 'arc') { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, p.dir - p.span / 2, p.dir + p.span / 2); ctx.lineWidth = p.lw * (1 - a * 0.5); ctx.strokeStyle = p.color; ctx.stroke(); }
    else if (p.type === 'ring') { ell(ctx, p.x, p.y, p.size, p.size * p.ry); ctx.lineWidth = p.lw * (1 - a * 0.5); ctx.strokeStyle = p.color; ctx.stroke(); }
    else if (p.type === 'spark') {
      const s = p.size * Math.sin(Math.PI * Math.min(1, a * 1.15)); ctx.globalAlpha = 1; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - s); ctx.quadraticCurveTo(p.x, p.y, p.x + s, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y + s); ctx.quadraticCurveTo(p.x, p.y, p.x - s, p.y); ctx.quadraticCurveTo(p.x, p.y, p.x, p.y - s); ctx.fill();
    }
    else if (p.type === 'petal') { ctx.globalAlpha = Math.min(1, (1 - a) * 3.5); ctx.fillStyle = p.color; ell(ctx, p.x, p.y, p.size, p.size * 0.5, p.rot); ctx.fill(); }
    else if (p.type === 'puff') { ctx.globalAlpha = 0.5 * fade; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
    else if (p.type === 'z') {
      const s = p.size; ctx.globalAlpha = Math.sin(Math.PI * a) * 0.9; ctx.beginPath(); ctx.moveTo(p.x - s, p.y - s); ctx.lineTo(p.x + s, p.y - s); ctx.lineTo(p.x - s, p.y + s); ctx.lineTo(p.x + s, p.y + s);
      ctx.lineWidth = p.lw; ctx.strokeStyle = p.color; ctx.stroke();
    }
    ctx.restore();
  }
}

function update(dt, t) {
  runTimers(); schedule(); fireQueue();
  shutterStep(dt); gameStep(dt);
  ptr.age += dt; glance.t -= dt;
  for (const c of chars) c.update(dt, t);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.age += dt;
    if (p.age < 0) continue;
    if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
    if (p.g) p.vy += p.g * dt;
    if (p.vr) p.rot += p.vr * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt;
    if (p.age >= p.life) parts.splice(i, 1);
  }
  const f = Math.exp(-dt * 7);
  for (let i = 0; i < STEPS; i++) bulbE[i] *= f;
  moonP *= Math.exp(-dt * 4);
}
function render(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(bg, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawGlows();
  for (const c of chars) if (c.v.tier === 'w') c.draw(ctx);
  for (const c of chars) if (c.v.tier === 'g') c.draw(ctx);
  drawParts();
  drawShutter(t);
  drawBulbs(t);
  drawWord();
}
let last = nowSec();
function frame() {
  if (manualT !== null) return;
  const t = nowSec(), dt = clamp(t - last, 0, 0.05); last = t;
  update(dt, t); render(t);
  requestAnimationFrame(frame);
}

/* ---------- pointer on the street ---------- */
function stagePos(e) { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
function pick(p) {
  let best = -1;
  for (const tier of ['w', 'g']) for (const c of chars) {
    if (c.v.tier !== tier) continue;
    const dx = (p.x - c.x) / (60 * c.k), dy = (p.y - (c.y - 52 * c.k)) / (62 * c.k);
    if (dx * dx + dy * dy <= 1) best = c.i;
  }
  return best;
}
cv.addEventListener('pointermove', (e) => {
  const p = stagePos(e); ptr.x = p.x; ptr.y = p.y; ptr.age = 0;
  if (SH.mode === 'drag' && e.pointerId === SH.id) { dragShutter(e, p); return; }
  if (SH.mode !== 'open') { hoverIdx = -1; if (e.pointerType === 'mouse') cv.style.cursor = SH.mode === 'fly' ? 'default' : 'grab'; return; }
  if (e.pointerType === 'mouse') { hoverIdx = pick(p); cv.style.cursor = hoverIdx >= 0 ? 'pointer' : 'default'; }
});
cv.addEventListener('pointerleave', () => { hoverIdx = -1; ptr.age = 9; });
cv.addEventListener('pointerdown', (e) => {
  const p = stagePos(e); ptr.x = p.x; ptr.y = p.y; ptr.age = 0;
  if (SH.mode !== 'open') { if (!(e.button > 0)) grabShutter(e, p); return; }
  const i = pick(p);
  if (i >= 0) trigger(i, 1);
});
cv.addEventListener('pointerup', dropShutter);
cv.addEventListener('pointercancel', dropShutter);

/* ------------------------------------------------------------------ the shutter
   The lane opens like a shop: a hand-painted steel shutter that you pull up. pos runs from 1 (shut) to 0 (rolled away).
   In Rive terms this is one drag-driven state machine: closed -> drag -> fly | drop, and open -> closing. */
const SH = { pos: 1, v: 0, mode: 'closed', live: false, id: null, y0: 0, p0: 1, moved: 0, t0: 0, ly: 0, lt: 0, vel: 0, taps: 0, slat: 0, tick: 0, nudge: 2.4, hint: 1, then: null, shake: 0, quiet: false };
const shc = document.createElement('canvas');
const shx = shc.getContext('2d');
const PETAL = ['#ffc531', '#ff8a3c', '#ff4f8b', '#fff1cf', '#ffb020'];

const sfx = {                                          // sounds that belong to no character; each takes the time to play at
  rattle(t, sp) {
    burst('bandpass', rnd(1900, 3100), 2.2, t, 0.42 * sp, 0.022, 0.05);
    ping('square', rnd(150, 190), 110, 0.03, t, 0.001, 0.18 * sp, 0.035, 0);
  },
  whoosh(t) {
    const c = A.ctx, n = noise(t, 0.62), bp = filt('bandpass', 260, 0.8), g = c.createGain();
    bp.frequency.setValueAtTime(260, t); bp.frequency.exponentialRampToValueAtTime(2600, t + 0.34);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
    n.connect(bp); bp.connect(g); out(g, 0.2);
  },
  clang(t, v) {
    ping('sine', 120, 58, 0.14, t, 0.002, 0.7 * v, 0.3, 0.1);
    burst('bandpass', 820, 1.2, t, 0.4 * v, 0.09, 0.3);
    for (const [m, lv] of [[1, 0.1], [1.47, 0.07], [2.09, 0.05], [2.83, 0.035]]) ping('square', 196 * m, 196 * m * 0.995, 0.3, t, 0.001, lv * v, 0.5, 0.25);
  },
  sad(t) {                                             // the horn sighs: two notes, falling
    SOUND.horn(t, 0.8, 0, null, { m: 51, d: 0.24 });
    SOUND.horn(t + 0.26, 0.8, 0, null, { m: 46, d: 0.6 });
  },
  cheer(t) {                                           // a quick run up the bell and the glass
    [0, 4, 7, 12].forEach((s, i) => SOUND.ghanti(t + i * 0.07, 0.7, 0, null, { m: 84 + s, d: 0.2 }));
    SOUND.chai(t + 0.3, 0.9, 0, null);
  },
};
function fx(name, a) { if (audioOn()) { try { sfx[name](A.ctx.currentTime + 0.006, a); } catch (e) {} } if (LOG) LOG.push(['fx', nowSec() + 0.006, name, a || 0]); }

function paintShutter() {
  const g = shx, W = L.W, H = L.H, u = L.u, R = mulberry(29);
  shc.width = cv.width; shc.height = cv.height;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  const rail = L.rail = Math.max(20, 28 * u), sl = L.slat = Math.max(9, 13 * u), side = Math.max(8, 13 * u);
  // corrugated slats: each one catches the light on top and falls into shadow below
  for (let y = 0; y < H - rail; y += sl) {
    const base = mix('#17969c', '#0b566a', y / H), gr = g.createLinearGradient(0, y, 0, y + sl);
    gr.addColorStop(0, css(mix(base, '#ffffff', 0.2))); gr.addColorStop(0.28, css(base));
    gr.addColorStop(0.8, css(mix(base, '#04131f', 0.34))); gr.addColorStop(1, css(mix(base, '#04131f', 0.62)));
    g.fillStyle = gr; g.fillRect(0, y, W, sl + 0.5);
  }
  // years of use: scuffs, sun-faded patches, rust creeping up from the bottom
  for (let i = 0; i < 26; i++) {
    g.globalAlpha = 0.05 + R() * 0.06; g.fillStyle = R() < 0.6 ? '#ffffff' : '#04131f';
    ell(g, R() * W, R() * (H - rail), (26 + R() * 110) * u, (5 + R() * 16) * u, R() * 0.5 - 0.25); g.fill();
  }
  g.strokeStyle = '#eaffff'; g.lineCap = 'round';
  for (let i = 0; i < 34; i++) { const x = R() * W, y = R() * (H - rail), w = (8 + R() * 46) * u; g.globalAlpha = 0.07 + R() * 0.1; g.lineWidth = (0.6 + R() * 0.9) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + (R() - 0.5) * 3 * u); g.stroke(); }
  for (let i = 0; i < 16; i++) {
    const x = R() * W, y = H - rail - R() * R() * H * 0.3, r = (5 + R() * 20) * u;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(176,84,38,.5)'); gr.addColorStop(1, 'rgba(176,84,38,0)');
    g.globalAlpha = 0.6; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  let gr = g.createLinearGradient(0, H * 0.62, 0, H - rail); gr.addColorStop(0, 'rgba(4,10,22,0)'); gr.addColorStop(1, 'rgba(4,10,22,.34)');
  g.fillStyle = gr; g.fillRect(0, H * 0.62, W, H * 0.38 - rail);

  // the sign, painted by hand straight onto the steel
  const cx = W / 2, body = H - rail, cy = body * (L.wide ? 0.47 : 0.45);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
  let fz = Math.min(body * 0.34, 190);
  g.font = `400 ${fz}px Modak, "Baloo 2", sans-serif`;
  const tw0 = g.measureText('GULLY JAM').width, maxW = W - side * 2 - 46 * u;
  if (tw0 > maxW * 0.9) fz *= maxW * 0.9 / tw0;
  g.font = `400 ${fz}px Modak, "Baloo 2", sans-serif`;
  const tw = g.measureText('GULLY JAM').width;
  const pw = Math.min(maxW, tw + fz * 0.9), ph = fz * 1.9, px = cx - pw / 2, py = cy - ph * 0.56;
  // a dark plate with a marigold border and bead dots, like the back of a truck
  g.fillStyle = 'rgba(6,30,48,.5)'; rr(g, px, py, pw, ph, 20 * u); g.fill();
  g.lineWidth = 3 * u; g.strokeStyle = '#ffc531'; rr(g, px, py, pw, ph, 20 * u); g.stroke();
  g.lineWidth = 1.5 * u; g.strokeStyle = 'rgba(255,79,139,.9)'; rr(g, px + 6 * u, py + 6 * u, pw - 12 * u, ph - 12 * u, 15 * u); g.stroke();
  g.fillStyle = CREAM;
  g.globalAlpha = 0.85;
  for (let x = px + 26 * u; x < px + pw - 20 * u; x += 13 * u) { g.beginPath(); g.arc(x, py + 14 * u, 1.6 * u, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  // the name: marigold letters, ink edge, pink and blue shadows, the same lettering as the page title
  const ty = cy + fz * 0.36, e = fz * 0.045;
  g.lineWidth = fz * 0.16; g.strokeStyle = INK;
  g.strokeText('GULLY JAM', cx + e * 2, ty + e * 2); g.fillStyle = '#2c46b0'; g.fillText('GULLY JAM', cx + e * 2, ty + e * 2);
  g.fillStyle = '#ff4f8b'; g.fillText('GULLY JAM', cx + e, ty + e);
  g.lineWidth = fz * 0.1; g.strokeText('GULLY JAM', cx, ty);
  gr = g.createLinearGradient(0, ty - fz * 0.74, 0, ty); gr.addColorStop(0, '#ffe07a'); gr.addColorStop(0.55, '#ffc531'); gr.addColorStop(1, '#ff9d2e');
  g.fillStyle = gr; g.fillText('GULLY JAM', cx, ty);
  // Hindi name above, tagline below
  const hz = fz * 0.27;
  g.font = `600 ${hz}px "Baloo 2", sans-serif`; g.fillStyle = CREAM;
  g.fillText('गली जैम', cx, cy - fz * 0.56);
  const hw = g.measureText('गली जैम').width;
  rosette(g, cx - hw / 2 - hz * 1.25, cy - fz * 0.56 - hz * 0.36, hz * 0.42); rosette(g, cx + hw / 2 + hz * 1.25, cy - fz * 0.56 - hz * 0.36, hz * 0.42);
  const tz = Math.max(9, fz * 0.15);
  g.font = `700 ${tz}px "Baloo 2", sans-serif`;
  try { g.letterSpacing = (tz * 0.22).toFixed(1) + 'px'; } catch (err) {}
  // the tagline sits in the bottom row of bead dots, which stop either side of it
  const tgy = py + ph - 17 * u, tgw = g.measureText('BAND  ·  BAAJA  ·  BEAT').width / 2 + 12 * u;
  g.fillStyle = CREAM; g.textBaseline = 'middle'; g.fillText('BAND  ·  BAAJA  ·  BEAT', cx, tgy + tz * 0.06); g.textBaseline = 'alphabetic';
  g.globalAlpha = 0.85;
  for (let x = px + 26 * u; x < px + pw - 20 * u; x += 13 * u) if (Math.abs(x - cx) > tgw) { g.beginPath(); g.arc(x, tgy, 1.6 * u, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  // small stencils near the bottom: every Indian truck says this
  const sz = Math.max(8.5, 11 * u);
  g.font = `700 ${sz}px "Baloo 2", sans-serif`; g.globalAlpha = 0.62; g.fillStyle = CREAM;
  g.textAlign = 'left'; g.fillText('HORN OK PLEASE', side + 12 * u, body - 12 * u);
  if (W > 560) { g.textAlign = 'right'; g.fillText('SHOP No. 16', W - side - 12 * u, body - 12 * u); }
  try { g.letterSpacing = '0px'; } catch (err) {}
  g.globalAlpha = 1; g.textAlign = 'center';

  // the side channels the shutter runs in
  for (const x of [0, W - side]) {
    gr = g.createLinearGradient(x, 0, x + side, 0); gr.addColorStop(0, '#081f2a'); gr.addColorStop(0.5, '#164a59'); gr.addColorStop(1, '#081f2a');
    g.fillStyle = gr; g.fillRect(x, 0, side, body);
    g.fillStyle = 'rgba(255,241,207,.4)'; for (let y = 16 * u; y < body; y += 46 * u) { g.beginPath(); g.arc(x + side / 2, y, 1.7 * u, 0, TAU); g.fill(); }
  }
  // the bottom rail and its handle
  gr = g.createLinearGradient(0, body, 0, H); gr.addColorStop(0, '#1d5b6c'); gr.addColorStop(0.18, '#0f3a48'); gr.addColorStop(1, '#061821');
  g.fillStyle = gr; g.fillRect(0, body, W, rail);
  g.fillStyle = 'rgba(255,241,207,.32)'; g.fillRect(0, body, W, 1.5 * u);
  g.fillStyle = 'rgba(2,6,14,.5)'; g.fillRect(0, body - 3 * u, W, 3 * u);
  for (const q of [0.14, 0.86]) {                       // lock plates
    const x = W * q, s = rail * 0.5;
    g.fillStyle = '#0a2732'; rr(g, x - s * 0.7, body + rail * 0.22, s * 1.4, rail * 0.56, 3 * u); g.fill();
    g.fillStyle = '#02080d'; g.beginPath(); g.arc(x, body + rail * 0.5, s * 0.2, 0, TAU); g.fill();
  }
  const hwid = Math.min(W * 0.2, 92 * u), hh = Math.max(7, rail * 0.34);
  g.fillStyle = 'rgba(2,6,14,.55)'; rr(g, cx - hwid / 2 + 2 * u, body + (rail - hh) / 2 + 2.5 * u, hwid, hh, hh / 2); g.fill();
  g.fillStyle = '#ffc531'; g.strokeStyle = INK; g.lineWidth = 2.4 * u; rr(g, cx - hwid / 2, body + (rail - hh) / 2, hwid, hh, hh / 2); g.fill(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.55)'; rr(g, cx - hwid / 2 + hh * 0.4, body + (rail - hh) / 2 + hh * 0.2, hwid - hh * 0.8, hh * 0.22, hh * 0.11); g.fill();
}

function drawShutter(t) {
  if (SH.mode === 'open') return;
  const W = L.W, H = L.H, u = L.u, y = (SH.pos - 1) * H + (SH.shake > 0.02 ? Math.sin(t * 95) * SH.shake * 2.2 * u : 0), edge = y + H;
  if (edge < H) {                                      // the lane stays dark until the shutter clears it
    const top = Math.max(0, edge);
    ctx.fillStyle = `rgba(6,4,20,${0.66 * clamp(SH.pos * 1.3, 0, 1)})`; ctx.fillRect(0, top, W, H - top);
    const gr = ctx.createLinearGradient(0, edge, 0, edge + 54 * u); gr.addColorStop(0, 'rgba(3,2,12,.7)'); gr.addColorStop(1, 'rgba(3,2,12,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, top, W, 54 * u);
  }
  ctx.drawImage(shc, 0, 0, shc.width, shc.height, 0, y, W, H);
  if (SH.hint > 0.01) {                                // two chevrons that keep pointing up, and two words
    const bob = RM ? 0 : (Math.sin(t * 3.4) * 0.5 + 0.5) * 9 * u, cx = W / 2, by = edge - L.rail - 34 * u;
    ctx.save(); ctx.globalAlpha = SH.hint; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const pass of [0, 1]) for (let j = 0; j < 2; j++) {
      const yy = by - j * 13 * u - bob, w = 15 * u;
      ctx.beginPath(); ctx.moveTo(cx - w, yy); ctx.lineTo(cx, yy - 10 * u); ctx.lineTo(cx + w, yy);
      ctx.lineWidth = (pass ? 4.4 : 8.4) * u; ctx.strokeStyle = pass ? (j ? CREAM : '#ffc531') : INK; ctx.globalAlpha = SH.hint * (j && pass ? 0.75 : 1); ctx.stroke();
    }
    const fz = Math.max(11, 13 * u);
    ctx.globalAlpha = SH.hint; ctx.font = `700 ${fz}px "Baloo 2", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    try { ctx.letterSpacing = (fz * 0.2).toFixed(1) + 'px'; } catch (err) {}
    ctx.lineWidth = 4 * u; ctx.strokeStyle = 'rgba(6,24,40,.85)'; ctx.strokeText('PULL UP', cx, by + 20 * u); ctx.fillStyle = CREAM; ctx.fillText('PULL UP', cx, by + 20 * u);
    try { ctx.letterSpacing = '0px'; } catch (err) {}
    ctx.restore();
  }
}

function petals(n, tall) {
  const u = L.u;
  for (let j = 0; j < n; j++) spawn({ type: 'petal', x: rnd(-10, L.W + 10), y: rnd(-28, -6) * u, vx: rnd(-46, 46) * u, vy: rnd(30, 150) * u, g: 300 * u, drag: 1.15,
    size: rnd(4.5, 8) * u, rot: rnd(0, TAU), vr: rnd(-7, 7), life: rnd(1.6, 2.7), age: -rnd(0, tall ? 1.3 : 0.4), color: PETAL[j % PETAL.length] });
}
function revealBand() {                                // the moment the shutter clears: the band wakes left to right
  SH.live = true;
  for (const p of parts) if (p.type === 'z' && p.age > 0) {   // the sleep letters blow away as the band wakes
    let a = p.age / p.life; if (a < 0.5) a = 1 - a;
    const left = p.life * (1 - a), f = Math.min(1, 0.22 / Math.max(0.001, left));
    p.life *= f; p.age = a * p.life;
  }
  const order = chars.slice().sort((a, b) => a.x - b.x), gap = RM ? 0.05 : 0.08;
  order.forEach((c, j) => after(0.06 + j * gap, () => { if (!SH.live) return; c.awake = Math.max(c.awake, 0.5); bandHit(c.i, 0.8); }));
  for (let i = 0; i < STEPS; i++) after(i * 0.035, () => { bulbE[i] = 1; });
  petals(RM ? 12 : 46, false);
  after(0.06 + order.length * gap + 0.42, () => {
    if (SH.mode !== 'open') return;
    const nx = SH.then; SH.then = null;
    if (nx === 'game') gameStart(); else if (!T.playing && !G.on) play();
  });
}
function syncShutUI() {
  const open = SH.mode === 'open' || SH.mode === 'fly';
  stage.classList.toggle('shut', !open);
  shutBtn.setAttribute('aria-pressed', String(!open));
  shutBtn.setAttribute('aria-label', open ? 'Pull the shutter down' : 'Lift the shutter');
}
function liftShutter(v) {
  if (SH.mode === 'open' || SH.mode === 'fly') return;
  SH.mode = 'fly'; SH.v = Math.min(v || 0, -1.3); SH.quiet = false; SH.id = null;
  if (manualT === null) ensureAudio().then(() => fx('whoosh')); else fx('whoosh');
  syncShutUI();
}
function closeShutter() {
  if (SH.mode !== 'open') return;
  if (G.on) gameEnd();
  if (T.playing) stop();
  SH.mode = 'closing'; SH.v = 0.5; SH.pos = 0; SH.live = false; SH.taps = 0; SH.hint = 0; SH.quiet = false; SH.then = null; hoverIdx = -1;
  syncShutUI();
}
function setShutter(shut) {                             // straight to one end, with no animation: for the test hook
  SH.pos = shut ? 1 : 0; SH.v = 0; SH.mode = shut ? 'closed' : 'open'; SH.live = !shut; SH.then = null; SH.hint = shut ? 1 : 0; SH.taps = 0;
  if (!shut) for (const c of chars) c.awake = c.active() ? 1 : 0;
  syncShutUI();
}
function shutterStep(dt) {
  SH.shake = Math.max(0, SH.shake - dt * 5);
  const m = SH.mode;
  if (m === 'open') return;
  if (m === 'closed') {
    SH.hint = Math.min(1, SH.hint + dt * 2);
    if (!RM && (SH.nudge -= dt) <= 0) { SH.nudge = 3.8; SH.mode = 'drop'; SH.v = -0.62; SH.quiet = true; }   // a small hop now and then: this thing moves
  } else if (m === 'drag') {
    SH.hint = Math.max(0, SH.hint - dt * 6);
  } else if (m === 'fly') {
    SH.hint = Math.max(0, SH.hint - dt * 6);
    SH.v -= (RM ? 16 : 7.5) * dt; SH.pos += SH.v * dt;
    if (!SH.live && SH.pos < 0.45) revealBand();
    if (SH.pos <= 0) { SH.pos = 0; SH.v = 0; SH.mode = 'open'; syncShutUI(); }
  } else {                                             // drop and closing: gravity, a clang, a small bounce
    SH.v += (m === 'closing' ? 9.5 : 7) * dt; SH.pos += SH.v * dt;
    if (SH.pos >= 1) {
      SH.pos = 1;
      if (SH.v > 0.5) { const hit = clamp(SH.v / 3.2, 0.22, 1); if (!SH.quiet) { fx('clang', hit); SH.shake = hit; } SH.v = -SH.v * 0.26; SH.mode = 'drop'; }
      else { SH.v = 0; SH.mode = 'closed'; SH.nudge = 3.4; SH.quiet = false; }
    }
  }
  const n = Math.floor(SH.pos * L.H / (L.slat || 12));     // one rattle for every slat that passes
  if (n !== SH.slat) {
    SH.slat = n;
    if (!SH.quiet && nowSec() - SH.tick > 0.024) { SH.tick = nowSec(); fx('rattle', clamp(Math.abs(m === 'drag' ? SH.vel : SH.v) / 2.4, 0.3, 1)); }
  }
}
function grabShutter(e, p) {
  if (SH.mode === 'fly' || SH.mode === 'closing') return;
  ensureAudio();
  SH.mode = 'drag'; SH.id = e.pointerId; SH.y0 = p.y; SH.p0 = SH.pos; SH.moved = 0; SH.t0 = nowSec(); SH.ly = p.y; SH.lt = SH.t0; SH.vel = 0; SH.v = 0; SH.quiet = false;
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  cv.style.cursor = 'grabbing';
  if (e.cancelable) e.preventDefault();
}
function dragShutter(e, p) {
  let pos = SH.p0 + (p.y - SH.y0) / L.H;
  if (pos > 1) pos = 1 + (pos - 1) * 0.12;             // it gives a little if you push down, no more
  const now = nowSec(), dt = Math.max(0.004, now - SH.lt);
  SH.vel = lerp(SH.vel, (p.y - SH.ly) / L.H / dt, 0.5); SH.ly = p.y; SH.lt = now;
  SH.moved = Math.max(SH.moved, Math.abs(p.y - SH.y0)); SH.pos = Math.max(pos, -0.04);
}
function dropShutter(e) {
  if (SH.mode !== 'drag' || (e && e.pointerId !== SH.id)) return;
  ensureAudio(); cv.style.cursor = '';
  const now = nowSec(), quick = now - SH.t0 < 0.4 && SH.moved < 8;
  if (now - SH.lt > 0.12) SH.vel = 0;                  // it was held still before the hand let go
  if (SH.pos > 1) SH.pos = 1;
  SH.mode = 'closed';
  if (quick) {                                         // a tap makes it jump; a second tap sends it up
    if (++SH.taps >= 2) liftShutter(); else { SH.mode = 'drop'; SH.v = -1.55; }
  } else if (SH.pos < 0.6 || SH.vel < -1.1) liftShutter(Math.min(SH.vel, -1.4));
  else { SH.mode = 'drop'; SH.v = Math.max(0, SH.vel); }
}

/* ------------------------------------------------------------------ Sawaal Jawab
   The band asks, you answer. Every round the question grows by one sound, and new players join in;
   six right answers bring the baraat. The sixteen bulbs keep score: one bulb for each sound in the question. */
const G = { on: false, phase: 'idle', round: 0, lives: 3, seq: [], idx: 0, pool: [], gen: 0, word: '', wordT: 9, wordC: '#ffc531', lit: new Array(STEPS).fill(0), rain: 0, acc: 0, shake: 0 };
const G_ROUNDS = 6, G_LIVES = 3;
const G_JOIN = [1, 3, 5, 6];                           // the round each group of players joins in
const G_POOL = [['dhol', 'matka', 'chai', 'ghanti'], ['horn', 'peti'], ['tumbi', 'seeti'], ['auto', 'chappal']].map(a => a.map(rowOf));
const WAH = ['Wah!', 'Shabash!', 'Kya baat!', 'Mast!', 'Ekdum sahi!', 'Zabardast!', 'Jhakaas!'];
const hud = document.getElementById('hud'), hudTurn = document.getElementById('hudTurn'), hudSub = document.getElementById('hudSub');
const hudRound = document.getElementById('hudRound'), hudLives = document.getElementById('hudLives');
const card = document.getElementById('card'), cardT = document.getElementById('cardT'), cardS = document.getElementById('cardS'), cardA = document.getElementById('cardA');
const gameBtn = document.getElementById('gameBtn'), shutBtn = document.getElementById('shutBtn');

function say(w, col) { G.word = w; G.wordT = 0; G.wordC = col || '#ffc531'; }
function gameLater(sec, fn) { const gen = G.gen; after(sec, () => { if (G.on && gen === G.gen) fn(); }); }
function hudSync() {
  const ph = G.phase;
  hud.dataset.ph = ph;
  hudTurn.textContent = ph === 'answer' || ph === 'good' || ph === 'bad' ? 'Jawab' : ph === 'win' ? 'Baraat' : 'Sawaal';
  hudSub.textContent = { intro: 'get ready', call: 'listen', answer: 'your turn', good: 'sahi!', bad: 'galat', win: 'you did it', over: 'band so gaya' }[ph] || '';
  hudRound.textContent = `${clamp(G.round, 1, G_ROUNDS)}/${G_ROUNDS}`;
  hudLives.setAttribute('aria-label', `${G.lives} of ${G_LIVES} chances left`);
  [...hudLives.children].forEach((el, i) => el.classList.toggle('off', i >= G.lives));
  gameBtn.setAttribute('aria-pressed', String(G.on));
}
function showCard(title, text, again, win) {            // the win card is a strip along the top, so the dancing band stays in view
  cardT.textContent = title; cardS.textContent = text; cardA.textContent = again;
  card.classList.toggle('win', !!win); if (win) hud.hidden = true; card.hidden = false;
}
function gameStart() {
  if (SH.mode !== 'open') { SH.then = 'game'; liftShutter(); return; }
  if (T.playing) stop();
  G.gen++; G.on = true; G.round = 0; G.lives = G_LIVES; G.seq = []; G.idx = 0; G.pool = G_POOL[0].slice(); G.phase = 'intro'; G.rain = 0; OV = null;
  G.lit.fill(0);
  document.body.classList.add('game'); card.hidden = true; hud.hidden = false; hudSync();
  say('Sawaal Jawab!', '#ffc531');
  gameLater(1.3, nextRound);
}
function pushNote(from) {
  let r; do r = from[Math.floor(Math.random() * from.length)]; while (from.length > 1 && r === G.seq[G.seq.length - 1]);
  G.seq.push(r);
}
function nextRound() {
  G.round++;
  let tier = 0; while (tier < G_POOL.length - 1 && G.round >= G_JOIN[tier + 1]) tier++;
  const fresh = G.round > 1 && G_JOIN[tier] === G.round ? G_POOL[tier] : null;
  G.pool = G_POOL.slice(0, tier + 1).flat();
  if (!G.seq.length) while (G.seq.length < 3) pushNote(G.pool); else pushNote(fresh || G.pool);   // a new player always gets the new sound
  ask();
}
function ask() {
  G.phase = 'call'; G.idx = 0; hudSync();
  const gap = clamp(0.47 - G.round * 0.018, 0.31, 0.47);
  G.seq.forEach((r, j) => gameLater(0.6 + j * gap, () => { bandHit(r, 1); G.lit[j] = 1; }));
  gameLater(0.6 + G.seq.length * gap + 0.2, () => { G.phase = 'answer'; G.idx = 0; hudSync(); });
}
function gameTap(row) {
  if (row === G.seq[G.idx]) {
    G.lit[G.idx] = 1; G.idx++;
    if (G.idx < G.seq.length) return;
    G.phase = 'good'; hudSync();
    const u = L.u;
    for (let j = 0; j < (RM ? 6 : 16); j++) spawn({ type: 'spark', x: rnd(0.12, 0.88) * L.W, y: rnd(0.1, 0.5) * L.H, size: rnd(6, 12) * u, life: rnd(0.35, 0.7), age: -j * 0.02, color: PETAL[j % 4] });
    after(0.16, () => fx('cheer'));
    if (G.round >= G_ROUNDS) { gameLater(0.75, gameWin); return; }
    say(WAH[(G.round - 1) % WAH.length], '#3bd884');
    gameLater(1.1, nextRound);
  } else {
    G.phase = 'bad'; G.lives--; G.shake = 1; hudSync();
    after(0.1, () => fx('sad'));
    const c = chars[G.seq[G.idx]];
    gameLater(0.5, () => { c.surprise = 1; c.sq.v -= 3 * MOVE; c.glow = 1; });   // the one you wanted puts its hand up
    say(G.lives > 0 ? 'Arre!' : 'Bas!', '#ff4f8b');
    if (G.lives <= 0) gameLater(1.25, gameOver); else gameLater(1.45, ask);
  }
}
function gameWin() {
  G.phase = 'win'; G.rain = 7; hudSync();
  say('Baraat!', '#ffc531');
  const p = PRESETS.find(x => x.name === 'Baraat') || PRESETS[0];
  OV = { rows: p.rows.map(parseRow), bpm: p.bpm, swing: p.swing };
  play();
  petals(RM ? 14 : 60, true);
  gameLater(1.6, () => showCard('Baraat aa gayi!', `All ${G_ROUNDS} rounds answered. The whole gully is dancing.`, 'Play again', true));
}
function gameOver() {
  G.phase = 'over'; hudSync();
  showCard('Band so gaya', `You reached round ${G.round} of ${G_ROUNDS}. Wake them up for another go.`, 'Try again');
}
function gameEnd() {
  G.gen++; G.on = false; G.phase = 'idle'; OV = null; G.rain = 0; G.wordT = 9;
  hud.hidden = true; card.hidden = true; document.body.classList.remove('game'); gameBtn.setAttribute('aria-pressed', 'false');
}
function gameQuit() { gameEnd(); stop(); }             // back to your own jam, in silence until you press play
function gameStep(dt) {
  G.wordT += dt; G.shake = Math.max(0, G.shake - dt * 2.6);
  const f = Math.exp(-dt * 4.5);
  for (let i = 0; i < STEPS; i++) G.lit[i] *= f;
  if (G.on && G.phase === 'win' && G.rain > 0) { G.rain -= dt; if (!RM) { G.acc += dt * 13; while (G.acc >= 1) { G.acc -= 1; petals(1, false); } } }
}
function gameBulb(i, t) {                              // how bright bulb i is while the game is on
  const n = G.seq.length;
  if (i >= n) return 0.03;
  if (G.phase === 'call') return clamp(0.13 + G.lit[i], 0, 1);
  if (G.phase === 'good') return 1;
  if (G.phase === 'bad') return 0.13 + (Math.sin(t * 34) > 0 ? 0.5 : 0) * G.shake;
  return i < G.idx ? clamp(0.82 + G.lit[i], 0, 1) : i === G.idx ? 0.34 + 0.16 * Math.sin(t * 7) : 0.13;
}
function drawWord() {                                  // one big word, in the same lettering as the sign
  const a = G.wordT;
  if (a > 1.3 || !G.word) return;
  const W = L.W, H = L.H, pop = RM ? 1 : a < 0.16 ? 0.5 + 0.68 * (a / 0.16) : 1.18 - 0.18 * Math.min(1, (a - 0.16) / 0.12), fade = a > 1 ? 1 - (a - 1) / 0.3 : 1;
  let fz = Math.min(W * 0.13, H * 0.25);
  ctx.save(); ctx.font = `400 ${fz}px Modak, "Baloo 2", sans-serif`;
  const w = ctx.measureText(G.word).width; if (w > W * 0.86) fz *= W * 0.86 / w;
  ctx.font = `400 ${fz}px Modak, "Baloo 2", sans-serif`;
  ctx.globalAlpha = clamp(fade, 0, 1); ctx.translate(W / 2 + Math.sin(a * 60) * G.shake * 6 * L.u, H * (L.wide ? 0.52 : 0.45)); ctx.rotate(-0.045); ctx.scale(pop, pop);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const e = fz * 0.055;
  ctx.lineWidth = fz * 0.2; ctx.strokeStyle = INK; ctx.strokeText(G.word, e, e * 1.3); ctx.fillStyle = '#ff4f8b'; ctx.fillText(G.word, e, e * 1.3);
  ctx.lineWidth = fz * 0.12; ctx.strokeText(G.word, 0, 0); ctx.fillStyle = G.wordC; ctx.fillText(G.word, 0, 0);
  ctx.restore();
}
gameBtn.addEventListener('click', () => { if (G.on) gameQuit(); else gameStart(); });
shutBtn.addEventListener('click', () => { if (SH.mode === 'open') closeShutter(); else liftShutter(); });
document.getElementById('hudQuit').addEventListener('click', gameQuit);
cardA.addEventListener('click', gameStart);
document.getElementById('cardB').addEventListener('click', gameQuit);

/* ------------------------------------------------------------------ the board */
const grid = document.getElementById('grid');
const cells = VOICES.map(() => []);
const labs = VOICES.map(() => []);
const playBtn = document.getElementById('play');
const bpmIn = document.getElementById('bpm'), bpmOut = document.getElementById('bpmOut');
const swIn = document.getElementById('swing'), swOut = document.getElementById('swOut');
const chipBox = document.getElementById('chips');
const songBox = document.getElementById('songs');
const progEl = document.getElementById('prog');
const nowEl = document.getElementById('now');
let chipEls = [], songEls = [];

function drawIcon(cvs, i) {
  const g = cvs.getContext('2d'), s = cvs.width, id = VOICES[i].id;
  const fake = { aux: { x: 0 }, aux2: { x: 0 }, hitT: 9, blink: 0, awake: 1, surprise: 0, look: { x: 0, y: 0 }, t: 0, sing: 0, n: 0 };
  const fit = { dhol: [0.5, 0.9, 132], matka: [0.5, 0.95, 112], horn: [0.44, 0.93, 132], chai: [0.47, 0.99, 132], seeti: [0.43, 0.96, 146], ghanti: [0.46, 0.93, 112],
    peti: [0.5, 0.96, 116], tumbi: [0.40, 0.97, 128], auto: [0.5, 0.97, 122], chappal: [0.5, 0.98, 110] }[id];
  g.clearRect(0, 0, s, s); g.save(); g.translate(s * fit[0], s * fit[1]); g.scale(s / fit[2], s / fit[2]);
  DRAW[id](g, fake); g.restore();
}
function buildGrid() {
  const frag = document.createDocumentFragment();
  VOICES.forEach((v, r) => {
    for (const b of [0, 1]) {
      const lab = document.createElement('button');
      lab.type = 'button'; lab.className = 'lab b' + b; lab.dataset.row = r;
      lab.style.setProperty('--r', r); lab.style.setProperty('--b', b); lab.style.setProperty('--c', v.color);
      lab.setAttribute('aria-label', 'Play ' + v.name);
      const ic = document.createElement('canvas'); ic.width = 72; ic.height = 72;
      const sp = document.createElement('span'); sp.textContent = v.name;
      lab.append(ic, sp);
      if (b) { lab.tabIndex = -1; lab.setAttribute('aria-hidden', 'true'); }
      drawIcon(ic, r);
      labs[r].push(lab); frag.append(lab);
    }
    for (let s = 0; s < STEPS; s++) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'cell' + (s % 4 === 0 ? ' beat' : '');
      c.dataset.r = r; c.dataset.s = s; c.id = `c${r}_${s}`;
      c.style.setProperty('--r', r); c.style.setProperty('--b', Math.floor(s / 8)); c.style.setProperty('--c', v.color);
      c.style.setProperty('--col', 2 + s + Math.floor(s / 4)); c.style.setProperty('--col8', 2 + (s % 8) + Math.floor((s % 8) / 4));
      c.setAttribute('aria-pressed', 'false'); c.setAttribute('aria-label', `${v.name}, step ${s + 1}`);
      c.tabIndex = (r === 0 && s === 0) ? 0 : -1;
      cells[r].push(c); frag.append(c);
    }
  });
  grid.append(frag);
}
function setCell(r, s, val, user) {
  if (val && s >= barLen()) val = false;
  if (S.pattern[r][s] === val) return;
  S.pattern[r][s] = val;
  const c = cells[r][s]; c.classList.toggle('on', val); c.setAttribute('aria-pressed', String(val));
  if (user) { S.preset = -1; syncChips(); save(); if (val && !T.playing) trigger(r, 0.9); }
}
function applyPattern(rows) { for (let r = 0; r < ROWS; r++) for (let s = 0; s < STEPS; s++) setCell(r, s, !!rows[r][s], false); }
function setTempo(v, fromUI) { S.bpm = clamp(Math.round(v), 70, 160); bpmOut.textContent = S.bpm + ' bpm'; if (!fromUI) bpmIn.value = S.bpm; }
function setSwing(v, fromUI) { S.swing = clamp(Math.round(v), 0, 60); swOut.textContent = S.swing + '%'; if (!fromUI) swIn.value = S.swing; }
function loadPreset(i) {
  const p = PRESETS[i]; setSong(-1, true); applyPattern(p.rows.map(parseRow)); setTempo(p.bpm); setSwing(p.swing);
  S.preset = i; syncChips(); save();
}
/* A song brings its own tune, tempo and bar length, and lays a starter groove on the grid.
   The grid stays yours: change it and the band plays your rhythm under the tune. */
function setSong(i, quiet) {
  const on = i >= 0 && i < RT.length;
  if (!on && !SG) return;
  if (on && TU.on) setTune(false, true);                // a song and your own tune take turns
  SG = on ? RT[i] : null; S.song = on ? i : -1;
  const bar = barLen();
  for (let r = 0; r < ROWS; r++) for (let s = 0; s < STEPS; s++) { const c = cells[r][s], off = s >= bar; c.classList.toggle('off', off); c.disabled = off; }
  grid.classList.toggle('three', bar === 12);
  if (on) {
    const d = SG.def, gv = GROOVES[d.groove];
    applyPattern(gv.map(row => parseRow((row || '................').padEnd(19, '.'))));
    setTempo(d.bpm); setSwing(d.swing); S.preset = -1;
    nowEl.textContent = d.name;
  } else nowEl.textContent = '';
  setLead(null); songProgress(0);
  document.body.classList.toggle('song', on);
  if (T.playing) { setPlayhead(-1); rewind(); }
  syncChips();
  if (!quiet) save();
}
function songProgress(f) { if (progEl) progEl.style.transform = `scaleX(${clamp(f, 0, 1)})`; }
let leadNow = '';
function setLead(rows) {                              // light the label of whoever carries the tune right now
  const key = rows ? rows.join(',') : '';
  if (key === leadNow) return;
  leadNow = key;
  for (let r = 0; r < ROWS; r++) { const on = !!rows && rows.includes(r); for (const l of labs[r]) l.classList.toggle('lead', on); }
}
function syncChips() {
  chipEls.forEach((el, i) => el.setAttribute('aria-pressed', String(i === S.preset)));
  songEls.forEach((el, i) => el.setAttribute('aria-pressed', String(i === S.song)));
}
function setPlayUI() { playBtn.setAttribute('aria-pressed', String(T.playing)); playBtn.setAttribute('aria-label', T.playing ? 'Stop' : 'Play'); }
let phCol = -1;
function setPlayhead(step) {
  T.cur = step;
  if (phCol >= 0) for (let r = 0; r < ROWS; r++) cells[r][phCol].classList.remove('ph');
  phCol = step;
  if (step < 0) return;
  for (let r = 0; r < ROWS; r++) {
    const c = cells[r][step]; c.classList.add('ph');
    if (S.pattern[r][step] && !RM && c.animate) c.animate([{ transform: 'scale(1.22)' }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
  }
}
function pulseLabel(row) {
  for (const l of labs[row]) {
    l.classList.add('live'); clearTimeout(l._t); l._t = setTimeout(() => l.classList.remove('live'), 130);
  }
}
function shuffle() {
  const P = [
    [.95, .05, .1, .3, .12, .05, .4, .1, .8, .05, .25, .3, .1, .05, .4, .2],   // dhol
    [0, .05, .15, .05, .9, 0, .1, .25, 0, .2, .1, .05, .9, .05, .15, .3],       // matka
    [.55, 0, .1, .3, .05, 0, .35, .1, .4, 0, .4, .2, .05, .1, .35, .1],         // horn
    [.85, .2, .8, .2, .85, .2, .8, .3, .85, .2, .8, .2, .85, .2, .8, .35],      // chai
    [0, 0, 0, 0, 0, 0, .12, .06, 0, 0, 0, 0, .2, 0, .14, .16],                  // seeti
    [.05, 0, .3, .1, .05, .25, .1, .05, .05, 0, .3, .1, .05, .25, .1, .2],      // ghanti
    [.3, 0, 0, .05, .1, 0, .15, 0, .3, 0, 0, .05, .1, 0, .15, .05],             // peti
    [.3, .1, .3, .15, .1, .25, .3, .1, .3, .1, .3, .15, .1, .25, .3, .2],       // tumbi
    [.8, 0, 0, .15, .1, 0, .3, 0, .7, 0, .1, .15, .1, 0, .3, .1],               // auto
    [0, 0, .05, 0, .85, 0, 0, .1, 0, 0, .05, 0, .85, 0, .1, .15],               // chappal
  ];
  const bar = barLen(), rows = P.map(row => row.map((p, s) => s < bar && Math.random() < p));
  rows[0][0] = true;
  applyPattern(rows);
  if (!SG) { setTempo(rnd(90, 132)); setSwing([0, 0, 10, 18, 26, 34][Math.floor(Math.random() * 6)]); }
  S.preset = -1; syncChips(); save();
}
function clearAll() { applyPattern(VOICES.map(() => new Array(STEPS).fill(false))); S.preset = -1; syncChips(); save(); }

/* painting: tap toggles one square, a sideways drag paints a run; a vertical swipe still scrolls on a phone */
let paint = null;
function cellAt(x, y) { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest('.cell') : null; }
function commit(c) { setCell(+c.dataset.r, +c.dataset.s, paint.val, true); }
grid.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.cell'); if (!c || e.button > 0) return;
  paint = { id: e.pointerId, val: !S.pattern[+c.dataset.r][+c.dataset.s], lastEl: c, pending: e.pointerType !== 'mouse', x: e.clientX, y: e.clientY, first: c };
  if (!paint.pending) { commit(c); e.preventDefault(); c.focus({ preventScroll: true }); }
});
window.addEventListener('pointermove', (e) => {
  if (!paint || e.pointerId !== paint.id) return;
  if (paint.pending) { if (Math.abs(e.clientX - paint.x) < 7) return; paint.pending = false; commit(paint.first); }
  const c = cellAt(e.clientX, e.clientY);
  if (c && c !== paint.lastEl) { paint.lastEl = c; commit(c); }
});
window.addEventListener('pointerup', (e) => { if (paint && e.pointerId === paint.id) { if (paint.pending) commit(paint.first); paint = null; } });
window.addEventListener('pointercancel', (e) => { if (paint && e.pointerId === paint.id) paint = null; });
grid.addEventListener('click', (e) => {
  const l = e.target.closest('.lab'); if (l) { trigger(+l.dataset.row, 1); return; }
  const c = e.target.closest('.cell');
  if (c && e.detail === 0) { const r = +c.dataset.r, s = +c.dataset.s; setCell(r, s, !S.pattern[r][s], true); }
});
grid.addEventListener('keydown', (e) => {
  const c = e.target.closest('.cell'); if (!c) return;
  const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return;
  e.preventDefault();
  const bar = barLen(), r = (+c.dataset.r + d[0] + ROWS) % ROWS, s = (+c.dataset.s + d[1] + bar) % bar, n = cells[r][s];
  c.tabIndex = -1; n.tabIndex = 0; n.focus();
});

playBtn.addEventListener('click', toggle);
bpmIn.addEventListener('input', () => { setTempo(+bpmIn.value, true); save(); });
swIn.addEventListener('input', () => { setSwing(+swIn.value, true); save(); });
document.getElementById('shuffle').addEventListener('click', shuffle);
document.getElementById('clear').addEventListener('click', clearAll);
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target && e.target.tagName;
  if (tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (e.key === 'Escape' && G.on) { gameQuit(); return; }
  if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'INPUT') { e.preventDefault(); toggle(); return; }
  if (tag === 'INPUT') return;
  const n = '1234567890'.indexOf(e.key);
  if (n >= 0 && !e.repeat) trigger(n, 1);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && T.playing) stop(); });

/* ------------------------------------------------------------------ the tune maker
   A piano roll that speaks sargam. Thirteen rows run from Sa up to the next Sa, so all twelve notes are there:
   the seven of sa re ga ma pa dha ni, and the five in between (the sharps). Sixteen steps across, the same sixteen as the beat grid.
   Every row is named from "Sa =", so one tune can be sung in any key. */
const NAMES12 = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SARGAM = ['Sa', '', 'Re', '', 'Ga', 'Ma', '', 'Pa', '', 'Dha', '', 'Ni'];
const SARGAM_ALL = ['Sa', 'komal Re', 'Re', 'komal Ga', 'Ga', 'Ma', 'tivra Ma', 'Pa', 'komal Dha', 'Dha', 'komal Ni', 'Ni'];
const SARGAM_1 = ['S', 'r', 'R', 'g', 'G', 'm', 'M', 'P', 'd', 'D', 'n', 'N'];
const TVOICES = ['peti', 'tumbi', 'seeti', 'ghanti', 'horn'];
const TROWS = 13, N_LO = -12, N_HI = 24;
const mod12 = (n) => ((n % 12) + 12) % 12;
const tuneEl = document.getElementById('tune'), tgrid = document.getElementById('tgrid'), tpartsEl = document.getElementById('tparts');
const tvoicesEl = document.getElementById('tvoices'), tRoot = document.getElementById('tRoot'), tOct = document.getElementById('tOct');
const tSong = document.getElementById('tSong'), thelp = document.getElementById('thelp'), tLoop = document.getElementById('tLoop');
const tout = document.getElementById('tout'), toutText = document.getElementById('toutText'), toutMsg = document.getElementById('toutMsg');
const tUndo = document.getElementById('tUndo'), tAdd = document.getElementById('tAdd'), tDup = document.getElementById('tDup'), tDel = document.getElementById('tDel');
const tcells = [], tlabs = [];
let tuneChip = null, tHold = 0, tph = -1, ted = null;

const rowN = (r) => 12 * TU.oct + (TROWS - 1 - r);     // the note a row stands for, in semitones above Sa
const noteName = (n) => { const m = 60 + TU.root + n; return NAMES12[mod12(m)] + (Math.floor(m / 12) - 1); };
function tuneStats() {
  let cnt = 0, komalGa = false, ga = false;
  for (const p of TU.parts) for (const nt of p) if (nt) { cnt++; const k = mod12(nt.n); if (k === 3) komalGa = true; if (k === 4) ga = true; }
  TU.cnt = cnt; TU.minor = komalGa && !ga;             // a tune that leans on komal Ga gets a minor drone under it
}
function cover(pi) {                                   // which note fills each step of a part, long notes from the part before included
  const cov = new Array(STEPS).fill(null), pv = pi > 0 ? TU.parts[pi - 1] : null;
  if (pv) for (let s = 0; s < STEPS; s++) { const nt = pv[s]; if (nt) for (let k = STEPS; k < s + nt.len && k < STEPS * 2; k++) cov[k - STEPS] = { nt, s0: s, pi: pi - 1, head: false }; }
  const cur = TU.parts[pi];
  for (let s = 0; s < STEPS; s++) { const nt = cur[s]; if (nt) for (let k = 0; k < nt.len && s + k < STEPS; k++) cov[s + k] = { nt, s0: s, pi, head: k === 0 }; }
  return cov;
}

function buildTune() {
  const frag = document.createDocumentFragment();
  for (let r = 0; r < TROWS; r++) {
    const lab = document.createElement('button');
    lab.type = 'button'; lab.className = 'tlab'; lab.dataset.r = r; lab.style.setProperty('--r', r);
    lab.append(document.createElement('b'), document.createElement('i'));
    tlabs.push(lab); frag.append(lab);
    tcells.push([]);
    for (let s = 0; s < STEPS; s++) {
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'tcell'; c.dataset.r = r; c.dataset.s = s;
      c.style.setProperty('--r', r); c.style.setProperty('--col', 2 + s + Math.floor(s / 4)); c.style.setProperty('--col16', 2 + s);
      c.tabIndex = (r === TROWS - 1 && s === 0) ? 0 : -1;
      tcells[r].push(c); frag.append(c);
    }
  }
  tgrid.append(frag);
  NAMES12.forEach((nm, i) => { const o = document.createElement('option'); o.value = i; o.textContent = nm; tRoot.append(o); });
  TVOICES.forEach((id) => {
    const v = VOICES[rowOf(id)], b = document.createElement('button');
    b.type = 'button'; b.className = 'vchip'; b.dataset.v = id; b.textContent = v.name; b.style.setProperty('--c', v.color); b.setAttribute('aria-pressed', 'false');
    tvoicesEl.append(b);
  });
  SONGS.forEach((d, i) => { if (d.bar !== STEPS) return; const o = document.createElement('option'); o.value = i; o.textContent = d.name; tSong.append(o); });
}
function syncTuneUI() {
  const n = TU.parts.length;
  if (tpartsEl.children.length !== n) {
    tpartsEl.textContent = '';
    for (let i = 0; i < n; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'pchip'; b.dataset.p = i; b.textContent = i + 1; tpartsEl.append(b); }
  }
  [...tpartsEl.children].forEach((b, i) => {
    const has = TU.parts[i].some(Boolean);
    b.setAttribute('aria-pressed', String(i === TU.view)); b.classList.toggle('has', has); b.classList.toggle('live', i === TU.playing);
    b.setAttribute('aria-label', `Part ${i + 1} of ${n}${has ? '' : ', empty'}`);
  });
  tAdd.disabled = tDup.disabled = n >= MAXPARTS; tDel.disabled = n <= 1; tUndo.disabled = !TU.undo.length;
  tLoop.setAttribute('aria-pressed', String(TU.loop));
  tRoot.value = TU.root;
  [...tOct.children].forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.o === TU.oct)));
  [...tvoicesEl.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === TU.voice)));
  for (let r = 0; r < TROWS; r++) {
    const nn = rowN(r), k = mod12(nn), lab = tlabs[r], sa = SARGAM[k];
    lab.classList.toggle('kala', !sa);
    lab.firstChild.textContent = sa || NAMES12[mod12(TU.root + nn)];
    lab.lastChild.textContent = sa ? noteName(nn) : SARGAM_ALL[k];
    lab.setAttribute('aria-label', `Hear ${SARGAM_ALL[k]}, ${noteName(nn)}`);
  }
  thelp.textContent = n === 1
    ? 'One part is one pass of the 16 steps. The beat below repeats under it. Press "+ Part" and the tune carries on for 16 more steps while the same beat plays again: that is how a tune gets longer than the grid.'
    : `Your tune is ${n} parts long, ${n * STEPS} steps. The beat below plays ${n} times under it, once for each part.`;
  if (tuneChip) tuneChip.setAttribute('aria-pressed', String(TU.on));
}
function drawTune() {
  const cov = cover(TU.view), ph = TU.playing === TU.view ? tph : -1;
  tgrid.style.setProperty('--c', VOICES[rowOf(TU.voice)].color);
  for (let r = 0; r < TROWS; r++) {
    const n = rowN(r), kala = !SARGAM[mod12(n)];
    for (let s = 0; s < STEPS; s++) {
      const c = tcells[r][s], k = cov[s], nx = s + 1 < STEPS ? cov[s + 1] : null;
      let cls = 'tcell' + (s % 4 === 0 ? ' beat' : '') + (kala ? ' kala' : ''), on = false;
      if (k && k.nt.n === n) { cls += k.head ? ' on' : ' hold'; on = true; if (nx && nx.nt === k.nt) cls += ' tie'; }
      else if (k && k.head && r === 0 && k.nt.n > n) cls += ' up';
      else if (k && k.head && r === TROWS - 1 && k.nt.n < n) cls += ' dn';
      if (s === ph) cls += ' ph';
      if (c.className !== cls) c.className = cls;
      const lab = `${SARGAM_ALL[mod12(n)]} ${noteName(n)}, step ${s + 1}` + (on ? (k.head ? `, note ${k.nt.len} long` : ', held') : '');
      if (c.getAttribute('aria-label') !== lab) { c.setAttribute('aria-label', lab); c.setAttribute('aria-pressed', String(on)); }
    }
  }
}
function tuneChanged(keep) { tuneStats(); syncTuneUI(); drawTune(); if (!keep) save(); }
function snap() { TU.undo.push(JSON.stringify({ parts: TU.parts, root: TU.root, voice: TU.voice })); if (TU.undo.length > 40) TU.undo.shift(); }
function undoTune() {
  const j = TU.undo.pop(); if (!j) return;
  const d = JSON.parse(j); TU.parts = d.parts; TU.root = d.root; TU.voice = d.voice; TU.view = Math.min(TU.view, TU.parts.length - 1);
  tuneChanged();
}
function setTune(on, quiet) {
  on = !!on;
  if (on === TU.on) return;
  if (on && SG) setSong(-1, true);
  TU.on = on; tuneEl.hidden = !on; document.body.classList.toggle('tuning', on);
  if (!on) { TU.playing = -1; tph = -1; }
  if (T.playing) { setPlayhead(-1); rewind(); }
  tuneChanged(quiet);
  if (!quiet && manualT === null) requestAnimationFrame(layout);
}
function setView(i, jump) {
  TU.view = clamp(i, 0, TU.parts.length - 1); tHold = nowSec() + 8;
  if (jump && T.playing && tuneOn()) { T.step = TU.view * STEPS + (T.step % STEPS); }   // the playhead comes along, on the same step
  syncTuneUI(); drawTune();
}
function setOct(o) { TU.oct = clamp(o, -1, 1); syncTuneUI(); drawTune(); }
function previewNote(n, steps) {
  const row = rowOf(TU.voice), o = { m: tuneMidi(n), d: Math.max(0.22, (steps || 2) * stepDur()) }, v = 0.9 * (LEAD_GAIN[TU.voice] || 1);
  if (manualT === null) ensureAudio().then(() => { if (audioOn()) playSound(row, A.ctx.currentTime + 0.008, v, 0, null, o); });
  if (LOG) LOG.push(logRow(row, nowSec() + 0.008, v, 0, null, o));
  if (SH.live && !G.on) onHit(row, 0.8, false, o.d);
}
function placeNote(pi, s, n) {
  const part = TU.parts[pi];
  for (let k = 0; k < s; k++) { const nt = part[k]; if (nt && k + nt.len > s) nt.len = s - k; }              // cut whatever was still ringing here
  if (pi > 0) { const pv = TU.parts[pi - 1]; for (let k = 0; k < STEPS; k++) { const nt = pv[k]; if (nt && k + nt.len > STEPS + s) nt.len = STEPS + s - k; } }
  part[s] = { n, len: 1 };
}
function maxLen(pi, s) { const part = TU.parts[pi]; for (let k = s + 1; k < STEPS; k++) if (part[k]) return k - s; return STEPS - s; }
function tAct(c) {                                     // the first touch on a square
  const r = +c.dataset.r, s = +c.dataset.s, n = rowN(r), pi = TU.view, k = cover(pi)[s];
  tHold = nowSec() + 8;
  if (c.classList.contains('up')) { setOct(TU.oct + 1); return null; }
  if (c.classList.contains('dn')) { setOct(TU.oct - 1); return null; }
  snap();
  if (k && k.nt.n === n && k.head) return { pi, s, n, fresh: false, moved: false };            // a note is here: a tap takes it away, a drag stretches it
  if (k && k.nt.n === n) { k.nt.len = k.pi === pi ? s - k.s0 : STEPS - k.s0 + s; tuneChanged(); return null; }   // a tap on the tail makes it shorter
  placeNote(pi, s, n); previewNote(n); tuneChanged();
  return { pi, s, n, fresh: true, moved: false };
}
tgrid.addEventListener('pointerdown', (e) => {
  const c = e.target.closest('.tcell'); if (!c || e.button > 0) return;
  if (e.pointerType === 'mouse') { ted = tAct(c); if (ted) ted.id = e.pointerId; e.preventDefault(); c.focus({ preventScroll: true }); }
  else ted = { id: e.pointerId, pending: c, x: e.clientX };
});
window.addEventListener('pointermove', (e) => {
  if (!ted || e.pointerId !== ted.id) return;
  if (ted.pending) { if (Math.abs(e.clientX - ted.x) < 7) return; const c = ted.pending, id = ted.id; ted = tAct(c); if (!ted) return; ted.id = id; }
  const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest ? el.closest('.tcell') : null;
  if (!c) return;
  const s = +c.dataset.s, nt = TU.parts[ted.pi][ted.s]; if (!nt) return;
  if (s !== ted.s) ted.moved = true;
  const len = clamp(s - ted.s + 1, 1, maxLen(ted.pi, ted.s));
  if (len !== nt.len) { nt.len = len; ted.moved = true; tuneChanged(); }
});
window.addEventListener('pointerup', (e) => {
  if (!ted || e.pointerId !== ted.id) return;
  if (ted.pending) ted = tAct(ted.pending);
  if (ted && !ted.fresh && !ted.moved) { TU.parts[ted.pi][ted.s] = null; tuneChanged(); }
  ted = null;
});
window.addEventListener('pointercancel', (e) => { if (ted && e.pointerId === ted.id) ted = null; });
tgrid.addEventListener('click', (e) => {
  const l = e.target.closest('.tlab'); if (l) { previewNote(rowN(+l.dataset.r), 3); return; }
  const c = e.target.closest('.tcell');
  if (c && e.detail === 0) { const g = tAct(c); if (g && !g.fresh) { TU.parts[g.pi][g.s] = null; tuneChanged(); } }   // Enter or Space on a square
});
tgrid.addEventListener('keydown', (e) => {
  const c = e.target.closest('.tcell'); if (!c) return;
  const d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (!d) return;
  e.preventDefault();
  const r0 = +c.dataset.r, s0 = +c.dataset.s;
  if (e.shiftKey && d[1]) {                             // Shift with left or right: shorter, longer
    const k = cover(TU.view)[s0];
    if (k && k.pi === TU.view && k.nt.n === rowN(r0)) { const len = clamp(k.nt.len + d[1], 1, maxLen(TU.view, k.s0)); if (len !== k.nt.len) { snap(); k.nt.len = len; tuneChanged(); } }
    return;
  }
  const n = tcells[(r0 + d[0] + TROWS) % TROWS][(s0 + d[1] + STEPS) % STEPS];
  c.tabIndex = -1; n.tabIndex = 0; n.focus();
});
tpartsEl.addEventListener('click', (e) => { const b = e.target.closest('.pchip'); if (b) setView(+b.dataset.p, true); });
tAdd.addEventListener('click', () => { if (TU.parts.length >= MAXPARTS) return; snap(); TU.parts.push(newPart()); TU.view = TU.parts.length - 1; tHold = nowSec() + 8; tuneChanged(); });
tDup.addEventListener('click', () => {
  if (TU.parts.length >= MAXPARTS) return;
  snap(); TU.parts.splice(TU.view + 1, 0, TU.parts[TU.view].map(nt => nt ? { n: nt.n, len: nt.len } : null)); TU.view++; tHold = nowSec() + 8; tuneChanged();
});
tDel.addEventListener('click', () => { if (TU.parts.length <= 1) return; snap(); TU.parts.splice(TU.view, 1); TU.view = Math.min(TU.view, TU.parts.length - 1); tuneChanged(); });
tLoop.addEventListener('click', () => { TU.loop = !TU.loop; if (T.playing && tuneOn() && TU.loop) T.step = TU.view * STEPS + (T.step % STEPS); syncTuneUI(); });
tUndo.addEventListener('click', undoTune);
document.getElementById('tClear').addEventListener('click', () => { if (!TU.cnt && TU.parts.length === 1) return; snap(); TU.parts = [newPart()]; TU.view = 0; tuneChanged(); });
tRoot.addEventListener('change', () => { snap(); TU.root = clamp(+tRoot.value | 0, 0, 11); tuneChanged(); previewNote(0, 3); });
tOct.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setOct(+b.dataset.o); });
tvoicesEl.addEventListener('click', (e) => { const b = e.target.closest('.vchip'); if (!b) return; snap(); TU.voice = b.dataset.v; tuneChanged(); previewNote(0, 3); });
/* An old song written into the roll, so there is something to change straight away. */
function tuneFromSong(i) {
  const sg = RT[i]; if (!sg || sg.bar !== STEPS) return false;
  const d = sg.def, root = NOTE[d.chords.trim()[0]] || 0, n = Math.min(MAXPARTS, Math.ceil(sg.total / STEPS)), parts = [];
  for (let p = 0; p < n; p++) parts.push(newPart());
  sg.at.forEach((list, pos) => { if (!list || pos >= n * STEPS) return; const nt = list[0]; parts[pos >> 4][pos & 15] = { n: clamp(nt.m - 60 - root, N_LO, N_HI), len: clamp(Math.round(nt.len), 1, STEPS) }; });
  snap();
  TU.parts = parts; TU.root = root; TU.voice = d.leads[0][0]; TU.view = 0; TU.loop = false;
  const mid = parts.flat().filter(Boolean).map(nt => nt.n).sort((a, b) => a - b); TU.oct = mid.length ? clamp(Math.floor(mid[mid.length >> 1] / 12), -1, 1) : 0;
  setTune(true, true);
  applyPattern(GROOVES[d.groove].map(row => parseRow((row || '................').padEnd(19, '.'))));
  setTempo(d.bpm); setSwing(d.swing); S.preset = -1; syncChips();
  if (T.playing) { setPlayhead(-1); rewind(); }
  tuneChanged();
  return true;
}
tSong.addEventListener('change', () => { const v = tSong.value; tSong.value = ''; if (v !== '') tuneFromSong(+v); });

/* The tune, the beat and the tempo as one small Luau table: paste it into a Rive script and the same music is there. */
function riveText() {
  const rows = VOICES.map((v, r) => `    ${v.id} = "${S.pattern[r].map(x => x ? 'x' : '.').join('')}",`);
  const notes = [], lines = [];
  TU.parts.forEach((part, pi) => {
    const cov = cover(pi); let txt = '';
    for (let s = 0; s < STEPS; s++) {
      const k = cov[s], nt = part[s];
      if (nt) notes.push(`{${pi * STEPS + s}, ${nt.n}, ${nt.len}, "${noteFile(tuneMidi(nt.n), nt.len)}"}`);
      txt += (s && s % 4 === 0 ? ' ' : '') + (!k ? '.' : !k.head ? '-' : SARGAM_1[mod12(k.nt.n)] + (k.nt.n >= 12 ? "'".repeat(Math.floor(k.nt.n / 12)) : k.nt.n < 0 ? ',' : ''));
    }
    lines.push(`--   part ${String(pi + 1).padStart(2)}:  ${txt}`);
  });
  const body = []; for (let i = 0; i < notes.length; i += 4) body.push('      ' + notes.slice(i, i + 4).join(', ') + ',');
  return [
    '-- Gully Jam: one tune and one beat, as data for a Rive script (Luau).',
    '-- A step is one sixteenth note. 16 steps make one part. The beat loops every part; the tune plays its parts in order.',
    '-- Each tune note is { step from the start, semitones above Sa, length in steps, sound file }. sa is the MIDI note of Sa (60 = middle C).',
    '-- Rive plays a sound file as it is and cannot change its pitch, so every note has its own file (voice_midi_length.wav);',
    '-- the ten band sounds are beat_dhol.wav and so on. The pack from "Download pack" holds all of them.',
    '-- The same tune to read: S r R g G m M P d D n N are the twelve notes (small r g d n = komal, big M = tivra),',
    "-- ' is the upper octave, a comma the lower one, - holds the note, . is a rest.",
    ...lines,
    'return {',
    `  bpm = ${S.bpm},`,
    `  swing = ${S.swing},`,
    '  beat = {', ...rows, '  },',
    '  tune = {',
    `    voice = "${TU.voice}",`,
    `    sa = ${60 + TU.root},`,
    `    parts = ${TU.parts.length},`,
    '    notes = {', ...body, '    },',
    '  },',
    '}', ''].join('\n');
}
function riveOut() {
  const txt = riveText();
  toutText.value = txt; tout.hidden = false; toutMsg.textContent = 'Your beat and tune, ready for Rive.';
  return txt;
}
function riveCopy() {
  const txt = toutText.value || riveText(), pick = () => { toutText.focus(); toutText.select(); toutMsg.textContent = 'Select the text and copy it.'; };
  const done = () => { toutMsg.textContent = 'Copied.'; };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, pick); else pick(); } catch (err) { pick(); }
}
/* The pack: the table, one sound file for every note the tune uses, and the ten band sounds, in one zip.
   Everything is rendered here in the page, with the same synth that plays it. */
const README = [
  'Gully Jam: tune pack for Rive',
  '=============================',
  '',
  'What is here',
  '  tune.luau   your beat and your tune as one Luau table: tempo, swing, the ten beat rows and every tune note.',
  '  sounds/     one WAV for every note the tune uses (voice_midi_length.wav) and one for each band sound (beat_name.wav).',
  '',
  'Why one file for each note',
  '  Rive plays a sound file as it is. Its scripting docs list volume, stop, seek and pause for a playing sound, but no pitch.',
  '  So each different note needs its own file. This pack holds exactly the ones this tune needs, at this tempo.',
  '  Change the tune, the key, the voice or the tempo, and download the pack again.',
  '',
  'How to use it in Rive',
  '  1. Drag the WAV files from sounds/ into the Assets panel. Keep the names.',
  '  2. Add a script and paste in the table from tune.luau.',
  '  3. One step lasts 60 / bpm / 4 seconds. On each step, play the band sounds marked x in the beat rows,',
  '     and any tune note that starts on that step. The beat repeats every 16 steps.',
  '     The tune runs through all its parts and then starts again.',
  '  4. Rive\'s docs say a script gets a sound with context:audio("name") and plays it with Audio.play(sound).',
  '',
  'Not tried yet',
  '  The table and the sounds come straight from the Gully Jam page. The playing script has not been run inside Rive.',
  ''].join('\n');
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {                              // a plain zip, nothing compressed: [{ name, data: Uint8Array }]
  const enc = new TextEncoder(), out = [], cen = []; let off = 0;
  for (const f of files) {
    const nm = enc.encode(f.name), crc = crc32(f.data), n = f.data.length, h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true); h.setUint16(26, nm.length, true);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, n, true); c.setUint32(24, n, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    out.push(new Uint8Array(h.buffer), nm, f.data); cen.push(new Uint8Array(c.buffer), nm);
    off += 30 + nm.length + n;
  }
  const cs = cen.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...out, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
}
function wavMono(l, r, a, b, sr) {                      // one slice of the render as a 16-bit mono WAV, with a short fade at the end
  const n = b - a, v = new DataView(new ArrayBuffer(44 + n * 2)), tag = (o, t) => { for (let i = 0; i < 4; i++) v.setUint8(o + i, t.charCodeAt(i)); }, fade = Math.min(n, Math.floor(sr * 0.03));
  tag(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tag(8, 'WAVE'); tag(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); tag(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) { const g = i > n - fade ? (n - i) / fade : 1; v.setInt16(44 + i * 2, Math.round(clamp((l[a + i] + r[a + i]) * 0.5 * g, -1, 1) * 32767), true); }
  return new Uint8Array(v.buffer);
}
async function rivePack(opts) {
  opts = opts || {};
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (PACKING || !OC) return null;
  if (T.playing) stop();
  const sd = stepDur(), sr = 44100, row = rowOf(TU.voice), jobs = [], seen = new Set();
  VOICES.forEach((v, r) => jobs.push({ name: `sounds/beat_${v.id}.wav`, dur: 0.9, run: (t) => playSound(r, t, 1, 0, null, null) }));
  for (const part of TU.parts) for (const nt of part) if (nt) {
    const m = tuneMidi(nt.n), key = noteFile(m, nt.len);
    if (seen.has(key)) continue; seen.add(key);
    jobs.push({ name: `sounds/${key}.wav`, dur: nt.len * sd + 0.45, run: (t) => playSound(row, t, 0.9, 0, null, { m, d: nt.len * sd }) });
  }
  let at = 0.05; for (const j of jobs) { j.at = at; at += j.dur + 1.0; }   // a second of quiet between sounds, so no echo leaks into the next file
  PACKING = true;
  const keep = { ...A }, RealAC = window.AudioContext; let buf;
  try {
    const off = new OC(2, Math.ceil(sr * (at + 0.1)), sr);
    A.ctx = null; A.bus = null; A.rev = null; A.noise = null;
    window.AudioContext = function () { return off; };
    try { initAudio(); } finally { window.AudioContext = RealAC; }
    for (const j of jobs) j.run(j.at);
    buf = await off.startRendering();
  } finally { Object.assign(A, keep); PACKING = false; }
  const l = buf.getChannelData(0), r = buf.getChannelData(1), enc = new TextEncoder();
  const files = [{ name: 'README.txt', data: enc.encode(README) }, { name: 'tune.luau', data: enc.encode(riveText()) }];
  for (const j of jobs) files.push({ name: j.name, data: wavMono(l, r, Math.floor((j.at - 0.002) * sr), Math.min(l.length, Math.floor((j.at + j.dur) * sr)), sr) });
  const blob = zipStore(files), info = { notes: seen.size, files: files.map(f => [f.name, f.data.length]), bytes: blob.size, blob };
  if (!opts.dry) info.how = await saveBlob(blob, 'gully-jam-rive-tune.zip');
  return info;
}
/* Saving a file: a link with the download attribute, pressed for the visitor. */
async function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 8000);
  return 'sent';
}
function riveSave() {
  const b = document.getElementById('toutZip');
  toutMsg.textContent = 'Making the sounds…'; b.disabled = true;
  rivePack().then((info) => {
    b.disabled = false;
    const what = info ? `gully-jam-rive-tune.zip: the table, ${info.notes} note sound${info.notes === 1 ? '' : 's'} and the ten band sounds.` : '';
    toutMsg.textContent = !info ? 'This browser cannot make the sound files. The table below still works.'
      : info.how === 'saved' ? 'Saved ' + what
      : info.how === 'sent' ? 'Saved ' + what + ' Look in your Downloads folder.'
      : info.how === 'declined' ? 'Not saved. Press Download pack when you want it.'
      : info.how === 'busy' ? 'A save is already open. Answer it, then press Download pack again.'
      : 'This view could not save the file. Open the page in a browser on a computer and try again.';
  }, () => { b.disabled = false; toutMsg.textContent = 'The sound files could not be made here. The table below still works.'; });
}
document.getElementById('tRive').addEventListener('click', riveOut);
document.getElementById('toutCopy').addEventListener('click', riveCopy);
document.getElementById('toutZip').addEventListener('click', riveSave);
document.getElementById('toutClose').addEventListener('click', () => { tout.hidden = true; });
function tuneStep(pos) {                               // called on every step while your tune plays; -1 when it stops
  const part = pos < 0 ? -1 : pos >> 4, st = pos < 0 ? -1 : pos & 15, was = TU.playing;
  TU.playing = part; tph = st;
  if (part !== was) {
    if (part >= 0 && !TU.loop && part !== TU.view && nowSec() > tHold) TU.view = part;   // the page turns with the tune, unless you are busy writing
    syncTuneUI();
  }
  if (TU.on) drawTune();
}
function packTune() {
  const notes = [];
  TU.parts.forEach((p, pi) => p.forEach((nt, s) => { if (nt) notes.push([pi * STEPS + s, nt.n, nt.len]); }));
  return { on: TU.on, root: TU.root, voice: TU.voice, oct: TU.oct, parts: TU.parts.length, notes };
}
function unpackTune(d) {
  if (!d || !Array.isArray(d.notes)) return;
  const n = clamp(d.parts | 0, 1, MAXPARTS), parts = [];
  for (let p = 0; p < n; p++) parts.push(newPart());
  for (const a of d.notes) {
    if (!Array.isArray(a) || !a.every(Number.isInteger)) continue;
    const [pos, nn, len] = a;
    if (pos >= 0 && pos < n * STEPS && nn >= N_LO && nn <= N_HI && len >= 1 && len <= STEPS) parts[pos >> 4][pos & 15] = { n: nn, len };
  }
  TU.parts = parts; TU.view = 0;
  TU.root = Number.isInteger(d.root) ? clamp(d.root, 0, 11) : 0;
  TU.oct = Number.isInteger(d.oct) ? clamp(d.oct, -1, 1) : 0;
  TU.voice = TVOICES.includes(d.voice) ? d.voice : 'peti';
  tuneStats();
  if (d.on && !SG) setTune(true, true);
}

/* ---------- remembering the beat ---------- */
const KEY = 'gullyjam.v2';
const pack = () => ({ p: S.pattern.map(r => r.map(x => x ? '1' : '0').join('')), bpm: S.bpm, swing: S.swing, preset: S.preset, song: S.song, tune: packTune() });
function save() { try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch (e) {} }
function unpack(d) {
  if (!d || !Array.isArray(d.p) || d.p.length !== ROWS || !d.p.every(r => typeof r === 'string' && r.length === STEPS)) return false;
  setSong(Number.isInteger(d.song) && d.song >= 0 && d.song < RT.length ? d.song : -1, true);
  applyPattern(d.p.map(r => r.split('').map(ch => ch === '1')));
  setTempo(+d.bpm || 96); setSwing(+d.swing || 0);
  S.preset = !SG && Number.isInteger(d.preset) && d.preset >= 0 && d.preset < PRESETS.length ? d.preset : -1;
  unpackTune(d.tune);
  syncChips();
  return true;
}

function start(data) {
  buildGrid(); buildTune();
  tuneChip = document.createElement('button'); tuneChip.type = 'button'; tuneChip.className = 'chip mine'; tuneChip.id = 'mytune';
  tuneChip.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V6l10-2v11"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="15" r="2.5"/></svg>My tune';
  tuneChip.setAttribute('aria-pressed', 'false');
  tuneChip.addEventListener('click', () => { setTune(!TU.on); if (TU.on && !TU.cnt) tuneEl.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' }); });
  songBox.append(tuneChip);
  PRESETS.forEach((p, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = p.name; b.id = 'preset' + i;
    b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => loadPreset(i)); chipBox.append(b); chipEls.push(b);
  });
  SONGS.forEach((d, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip song'; b.textContent = d.name; b.id = 'song' + i;
    b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { setSong(S.song === i ? -1 : i); if (S.song === i && !T.playing) play(); }); songBox.append(b); songEls.push(b);
  });
  let ok = unpack(data);
  if (!ok) { try { ok = unpack(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) {} }
  if (!ok) loadPreset(0);
  tuneStats(); syncTuneUI(); drawTune();
  for (const c of chars) c.awake = 0;                   // everyone sleeps behind the shutter
  syncShutUI();
  layout();
  if (document.fonts && document.fonts.load) {          // the sign on the shutter is lettered in the page's own fonts: paint it again once they are in
    Promise.all([document.fonts.load('400 40px Modak'), document.fonts.load('700 20px "Baloo 2"'), document.fonts.load('600 20px "Baloo 2"', '\u0917\u0932\u0940 \u091c\u0948\u092e')])
      .then(() => { paintShutter(); if (manualT !== null) render(manualT); }, () => {});
  }
  if (window.ResizeObserver) new ResizeObserver(() => { layout(); if (manualT !== null) render(manualT); }).observe(stage);
  else window.addEventListener('resize', layout);
  last = nowSec();
  requestAnimationFrame(frame);
}

/* test hook: lets a script step time by hand, look at single frames, and render the sound without speakers */
window.__gj = {
  S, T, L, A, chars, parts, VOICES, SONGS, RT, DRAW, play, stop, trigger, loadPreset, setSong, setCell, layout, shuffle, clearAll,
  SH, G, TU, shutter: setShutter, liftShutter, closeShutter, gameStart, gameTap, gameEnd, gameQuit, setTune, setView, setOct, tuneFromSong, riveText, placeNote, tuneChanged, undoTune, pack, unpack,
  get ov() { return OV; },
  get hover() { return hoverIdx; }, get song() { return SG; }, get now() { return manualT; },
  manual(on) { if (on) { manualT = nowSec(); } else { manualT = null; last = nowSec(); requestAnimationFrame(frame); } },
  advance(ms) { let left = ms / 1000; while (left > 1e-6) { const dt = Math.min(left, 1 / 120); manualT += dt; left -= dt; update(dt, manualT); } render(manualT); },
  log(on) { LOG = on ? [] : null; return LOG; }, takeLog() { const l = LOG || []; if (LOG) LOG = []; return l; }, rivePack,
  renderOffline(seconds, opts) { return renderOffline(seconds, opts || {}); },
};
/* Renders sound into memory. With opts.events it replays a logged take (times in seconds from t0);
   otherwise it plays the grid, and the song if one is on, from the top. opts.wav returns 16-bit stereo samples as base64. */
async function renderOffline(seconds, opts) {
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, sr = opts.rate || 44100;
  const off = new OC(2, Math.floor(sr * seconds), sr), keep = { ...A };
  A.ctx = null; A.bus = null; A.rev = null; A.noise = null;
  const RealAC = window.AudioContext; window.AudioContext = function () { return off; };
  initAudio(); window.AudioContext = RealAC;
  if (opts.events) {
    for (const e of opts.events) { const t = e[1] - (opts.t0 || 0); if (t < 0 || t >= seconds - 0.02) continue; if (e[0] === 'fx') { sfx[e[2]](t, e[3]); continue; } playSound(e[0], t, e[2], e[3], e[4] >= 0 ? { r: e[4], min: !!e[5], s: !!e[6] } : null, e[7] ? { m: e[7], d: e[8] } : null); }
  } else if (opts.fx) {
    sfx[opts.fx](0.02, opts.a === undefined ? 1 : opts.a);
  } else if (opts.one !== undefined) {
    playSound(opts.one, 0.02, 1, 0, null, null);
  } else {
    const sd = stepDur(), sg = song(), lp = tuneOn() && TU.loop, total = lp ? STEPS : loopLen(); let t = 0.05, pos = sg ? sg.start : lp ? TU.view * STEPS : 0;
    const end = opts.loops ? 0.05 + sd * ((sg ? sg.def.pk : 0) + total * opts.loops) - 1e-6 : seconds - 0.4;
    while (t < end) {
      const st = sg ? pos % sg.bar : pos % STEPS, tt = t + (st % 2 ? S.swing / 100 * sd * 0.66 : 0), h = harm(pos, st);
      for (const n of notesAt(pos, st)) if (!opts.only || (opts.only === 'tune') === !!n.o) playSound(n.r, tt, n.v * n.a, st, h, n.o);
      t += sd; pos = nextStep(pos);
    }
  }
  const buf = await off.startRendering();
  Object.assign(A, keep);
  let peak = 0, sum = 0; const d = buf.getChannelData(0), d2 = buf.getChannelData(1);
  for (let i = 0; i < d.length; i++) { const a = Math.max(Math.abs(d[i]), Math.abs(d2[i])); if (a > peak) peak = a; sum += d[i] * d[i]; }
  const res = { peak, rms: Math.sqrt(sum / d.length), bad: d.some(x => !Number.isFinite(x)), frames: d.length, rate: sr };
  if (opts.wav) {
    const pcm = new Int16Array(d.length * 2);
    for (let i = 0; i < d.length; i++) { pcm[2 * i] = Math.round(clamp(d[i], -1, 1) * 32767); pcm[2 * i + 1] = Math.round(clamp(d2[i], -1, 1) * 32767); }
    const u8 = new Uint8Array(pcm.buffer); let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    res.pcm = btoa(bin);
  }
  return res;
}

start({});
})();
