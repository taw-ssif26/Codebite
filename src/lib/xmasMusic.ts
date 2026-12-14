// Jingle Bells (public domain, 1857), synthesised live with the Web Audio API (no audio files, no licensing).
// Music-box melody + soft pad + warm bass + a light percussion kit (kick, soft snare, closed hat,
// sleigh bells, the odd tambourine) + a little room reverb.
// C major, 132 BPM, 16 bars (verse 8 + chorus 8), looping.

const BPM = 132;
export const BEAT = 60 / BPM;
export const BAR_SECONDS = BEAT * 4;

const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n: string) => 12 * (parseInt(n.slice(-1), 10) + 1) + SEMI[n[0]];
const hz = (n: string) => 440 * Math.pow(2, (midi(n) - 69) / 12);

type Chord = { bass: string; pad: string[]; spark: string[] };
const CHORDS: Record<string, Chord> = {
  C: { bass: 'C2', pad: ['C4', 'E4', 'G4'], spark: ['C6', 'E6', 'G6'] },
  Am: { bass: 'A1', pad: ['A3', 'C4', 'E4'], spark: ['A5', 'C6', 'E6'] },
  F: { bass: 'F2', pad: ['F3', 'A3', 'C4'], spark: ['F5', 'A5', 'C6'] },
  G: { bass: 'G1', pad: ['G3', 'B3', 'D4'], spark: ['G5', 'B5', 'D6'] },
  Em: { bass: 'E2', pad: ['E3', 'G3', 'B3'], spark: ['E5', 'G5', 'B5'] },
  D: { bass: 'D2', pad: ['D3', 'F#3', 'A3'], spark: ['D5', 'F#5', 'A5'] },
};

// [note, beats]. Every bar adds up to 4 beats.
// Jingle Bells chorus, the part everyone knows, twice: the first pass ends on the "hey!" (D-G),
// the second on the proper cadence (G G F D C). 16 bars, C major, 4/4.
//   bars  1- 8: E E E / E E E / E G C D E / E / F F F F / F E E E E / E D D E / D G
//   bars  9-16: same again, ending G G F D / C
const BARS: { chord: keyof typeof CHORDS; mel: [string, number][] }[] = [
  // first pass
  { chord: 'C', mel: [['E5', 1], ['E5', 1], ['E5', 2]] },                    // jingle bells
  { chord: 'C', mel: [['E5', 1], ['E5', 1], ['E5', 2]] },                    // jingle bells
  { chord: 'C', mel: [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]] },     // jingle all the
  { chord: 'C', mel: [['E5', 4]] },                                          // way
  { chord: 'F', mel: [['F5', 1], ['F5', 1], ['F5', 1], ['F5', 1]] },         // oh what fun it
  { chord: 'C', mel: [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]] }, // is to ride in a
  { chord: 'G', mel: [['E5', 1], ['D5', 1], ['D5', 1], ['E5', 1]] },         // one-horse o-pen
  { chord: 'G', mel: [['D5', 2], ['G5', 2]] },                               // sleigh, hey!
  // second pass
  { chord: 'C', mel: [['E5', 1], ['E5', 1], ['E5', 2]] },
  { chord: 'C', mel: [['E5', 1], ['E5', 1], ['E5', 2]] },
  { chord: 'C', mel: [['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5]] },
  { chord: 'C', mel: [['E5', 4]] },
  { chord: 'F', mel: [['F5', 1], ['F5', 1], ['F5', 1], ['F5', 1]] },
  { chord: 'C', mel: [['F5', 1], ['E5', 1], ['E5', 1], ['E5', 0.5], ['E5', 0.5]] },
  { chord: 'G', mel: [['G5', 1], ['G5', 1], ['F5', 1], ['D5', 1]] },         // one-horse o-pen
  { chord: 'C', mel: [['C5', 4]] },                                          // sleigh
];
export const BAR_COUNT = BARS.length;

export type Graph = { bus: GainNode; out: GainNode; analyser: AnalyserNode };

function impulse(ctx: BaseAudioContext, seconds = 2.6) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

export function createGraph(ctx: BaseAudioContext): Graph {
  const bus = ctx.createGain();
  const dry = ctx.createGain(); dry.gain.value = 0.8;
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx);
  const wet = ctx.createGain(); wet.gain.value = 0.34;
  const out = ctx.createGain(); out.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -20; comp.knee.value = 24; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.3;
  const analyser = ctx.createAnalyser(); analyser.fftSize = 1024;
  bus.connect(dry).connect(out);
  bus.connect(verb).connect(wet).connect(out);
  out.connect(comp).connect(analyser).connect(ctx.destination);
  return { bus, out, analyser };
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext) {
  let b = noiseCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return b;
}

// Soft music-box bell: a pure tone plus two quiet partials, fast attack, long gentle decay.
// Music-box bell: fast attack, then it SINGS for most of its length before releasing.
// Sustaining rather than decaying linearly is what stops held notes collapsing — a whole note in
// Jingle Bells lasts 1.8 s, and an instant decay made every long note read as a staccato blip.
function bell(ctx: BaseAudioContext, g: Graph, f: number, t: number, dur: number, gain: number) {
  const env = ctx.createGain();
  const attack = 0.008;
  const release = Math.min(0.3, dur * 0.35);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + attack);                 // fast attack
  env.gain.exponentialRampToValueAtTime(gain * 0.72, t + dur);           // slow sing, never collapses
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + release);      // short release for legato
  env.connect(g.bus);
  ([[1, 1], [2, 0.3], [4.1, 0.07]] as [number, number][]).forEach(([mult, amp]) => {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f * mult;
    const a = ctx.createGain(); a.gain.value = amp;
    o.connect(a).connect(env);
    o.start(t); o.stop(t + dur + release + 0.05);
  });
}

function pad(ctx: BaseAudioContext, g: Graph, f: number, t: number, dur: number, gain: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.7);
  env.gain.setValueAtTime(gain, t + dur - 0.5);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
  lp.connect(env).connect(g.bus);
  [-5, 5].forEach((cents) => {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = cents;
    o.connect(lp); o.start(t); o.stop(t + dur + 1);
  });
}

function jingle(ctx: BaseAudioContext, g: Graph, t: number, gain: number) {
  [0, 0.065, 0.13].forEach((dt, i) => {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 8200; bp.Q.value = 1.4;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t + dt);
    env.gain.exponentialRampToValueAtTime(gain * (1 - i * 0.25), t + dt + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.16);
    src.connect(hp).connect(bp).connect(env).connect(g.bus);
    src.start(t + dt, Math.random() * 0.5); src.stop(t + dt + 0.2);
  });
}

// ---------------- percussion kit ----------------
// All synthesised: a sine with a fast downward pitch sweep is a convincing kick; noise through a
// filter is a snare, hat or tambourine. Kept quiet — this sits under the melody, not in front of it.

/** Soft kick: pitch drops from ~150 Hz to 46 Hz in 80 ms, then a short body decay. */
function kick(ctx: BaseAudioContext, g: Graph, t: number, gain: number) {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.005);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(46, t + 0.08);
  const body = ctx.createBiquadFilter(); body.type = 'lowpass'; body.frequency.value = 320;
  o.connect(body).connect(env).connect(g.bus);
  o.start(t); o.stop(t + 0.3);
}

/** Brush-style snare: bandpassed noise for the rattle plus a short 185 Hz tone for the drum body. */
function snare(ctx: BaseAudioContext, g: Graph, t: number, gain: number) {
  const src = ctx.createBufferSource(); src.buffer = noise(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.8;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
  src.connect(bp).connect(env).connect(g.bus);
  src.start(t, Math.random() * 0.4); src.stop(t + 0.2);

  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(185, t);
  const oe = ctx.createGain();
  oe.gain.setValueAtTime(0.0001, t);
  oe.gain.exponentialRampToValueAtTime(gain * 0.55, t + 0.004);
  oe.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  o.connect(oe).connect(g.bus);
  o.start(t); o.stop(t + 0.12);
}

/** Closed hi-hat: high-passed noise with a very short decay. */
function hat(ctx: BaseAudioContext, g: Graph, t: number, gain: number, decay = 0.045) {
  const src = ctx.createBufferSource(); src.buffer = noise(ctx);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7800;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.002);
  env.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  src.connect(hp).connect(env).connect(g.bus);
  src.start(t, Math.random() * 0.5); src.stop(t + decay + 0.05);
}

/** Tambourine: a couple of bandpassed noise bursts a few milliseconds apart, brighter than a hat. */
function tambourine(ctx: BaseAudioContext, g: Graph, t: number, gain: number) {
  [0, 0.018].forEach((dt, i) => {
    const src = ctx.createBufferSource(); src.buffer = noise(ctx);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 6400; bp.Q.value = 1.1;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4200;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t + dt);
    env.gain.exponentialRampToValueAtTime(gain * (1 - i * 0.4), t + dt + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dt + 0.11);
    src.connect(bp).connect(hp).connect(env).connect(g.bus);
    src.start(t + dt, Math.random() * 0.5); src.stop(t + dt + 0.14);
  });
}

export function scheduleBar(ctx: BaseAudioContext, g: Graph, barIndex: number, t: number) {
  const bar = BARS[barIndex % BARS.length];
  const chord = CHORDS[bar.chord];
  const idx = barIndex % BARS.length;
  const last = idx === BARS.length - 1;

  // warm bass on beats 1 and 3, with a lighter pickup on 4 to keep the sleigh moving
  bell(ctx, g, hz(chord.bass), t, BAR_SECONDS * 0.8, 0.062);
  if (!last) {
    bell(ctx, g, hz(chord.bass), t + 2 * BEAT, BEAT * 1.6, 0.046);
    bell(ctx, g, hz(chord.bass), t + 3 * BEAT, BEAT * 0.9, 0.028);
  }
  // pad
  chord.pad.forEach((n) => pad(ctx, g, hz(n), t, BAR_SECONDS, 0.036));
  // melody: shorter tail than the old lullaby, since the tune now moves at 132 BPM
  let at = t;
  bar.mel.forEach(([n, beats]) => {
    bell(ctx, g, hz(n), at, beats * BEAT, 0.15);
    at += beats * BEAT;
  });
  // tiny sparkles on the off-beats
  if (!last) [0.5, 1.5, 2.5, 3.5].forEach((b, i) => bell(ctx, g, hz(chord.spark[i % 3]), t + b * BEAT, BEAT, 0.04));
  // sleigh bells: the whole point of the tune, so they land on every beat
  if (!last) {
    [0, 1, 2, 3].forEach((b) => jingle(ctx, g, t + b * BEAT, b === 0 || b === 2 ? 0.1 : 0.07));
    // off-beat sleigh flick dropped: the hats already cover the eighths, and stacking both just added sizzle
  }

  // ---- kit ----
  // Four-on-the-floor kick to give the sleigh a pulse.
  [0, 1, 2, 3].forEach((b) => kick(ctx, g, t + b * BEAT, 0.14));
  // Soft snare on 2 and 4, with a ghost note before beat 4 to keep it from sounding mechanical.
  snare(ctx, g, t + 1 * BEAT, 0.075);
  snare(ctx, g, t + 3 * BEAT, 0.085);
  snare(ctx, g, t + 3.5 * BEAT, 0.035);
  // Closed hats on the eighths, accented on the beat.
  [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].forEach((b) =>
    hat(ctx, g, t + b * BEAT, Number.isInteger(b) ? 0.032 : 0.018));
  // Tambourine opens the chorus (bars 9-16) and the odd bar of the verse, a touch on beat 3.
  const inChorus = idx >= 8;
  if (!last) {
    tambourine(ctx, g, t + 2 * BEAT, inChorus ? 0.05 : 0.032);
    if (inChorus) tambourine(ctx, g, t + 3.5 * BEAT, 0.03);
  }

  // Drum fill into the loop turn: sixteenth-note snares across beat 4 of the final bar.
  if (last) {
    [3, 3.25, 3.5, 3.75].forEach((b, i) => snare(ctx, g, t + b * BEAT, 0.045 + i * 0.015));
    hat(ctx, g, t + 3.75 * BEAT, 0.03, 0.09);
  }
}

/** Perceptual volume curve: slider 0..1 -> master gain. Default 0.4 is a soft background level. */
export const gainFor = (v: number) => 1.5 * Math.pow(Math.max(0, Math.min(1, v)), 1.6);

// ---------------- real-time player ----------------
let ctx: AudioContext | null = null;
let graph: Graph | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let bar = 0, next = 0, volume = 0.4, muted = false;

export const isStarted = () => ctx !== null;

function sync() {
  if (!ctx || !graph) return;
  const run = !muted && !document.hidden;
  const now = ctx.currentTime;
  if (run) {
    ctx.resume().then(() => graph!.out.gain.setTargetAtTime(gainFor(volume), ctx!.currentTime, 0.25));
  } else {
    graph.out.gain.setTargetAtTime(0, now, 0.08);
    setTimeout(() => { if (ctx && (muted || document.hidden)) ctx.suspend(); }, 450);
  }
}

function tick() {
  if (!ctx || !graph || ctx.state === 'closed') return;
  while (next < ctx.currentTime + 1.5) {
    scheduleBar(ctx, graph, bar, next);
    next += BAR_SECONDS;
    bar = (bar + 1) % BAR_COUNT;
  }
}

/** Call from a user gesture (browsers block audio before the first click or key press). */
export function startMusic(vol: number) {
  if (ctx) return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  volume = vol; muted = false;
  ctx = new AC();
  graph = createGraph(ctx);
  const now = ctx.currentTime;
  graph.out.gain.setValueAtTime(0, now);
  graph.out.gain.linearRampToValueAtTime(gainFor(volume), now + 3); // slow fade-in
  next = now + 0.25; bar = 0;
  tick();
  timer = setInterval(tick, 250);
  document.addEventListener('visibilitychange', sync);
}

export function setMusicVolume(v: number) {
  volume = v;
  if (ctx && graph && !muted) graph.out.gain.setTargetAtTime(gainFor(v), ctx.currentTime, 0.1);
}

export function setMusicMuted(m: boolean) {
  muted = m;
  sync();
}

export function musicLevel(): number {
  if (!graph) return 0;
  const a = new Float32Array(graph.analyser.fftSize);
  graph.analyser.getFloatTimeDomainData(a);
  let s = 0; for (const x of a) s += x * x;
  return Math.sqrt(s / a.length);
}

export function stopMusic() {
  if (timer) clearInterval(timer);
  document.removeEventListener('visibilitychange', sync);
  ctx?.close(); ctx = null; graph = null; timer = null;
}
