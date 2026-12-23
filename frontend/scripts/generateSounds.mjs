// Pravi pet zvukova igre iz računa, bez tuđih snimaka (REQ-SW-1413): node frontend/scripts/generateSounds.mjs
// Traži ffmpeg sa libmp3lame. Šum je iz stalnog sjemena, pa je zvuk uvijek isti.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RATE = 44100;
const OUTPUT = fileURLToPath(new URL('../public/sounds/', import.meta.url));

function createNoise(seed) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

const sine = (frequency, time) => Math.sin(2 * Math.PI * frequency * time);
const decay = (time, length) => (time < 0 ? 0 : Math.exp((-5 * time) / length));
// Kratak uspon uklanja „puc“ na početku udarca.
const strike = (time, length, attack = 0.002) => (time < 0 ? 0 : Math.min(1, time / attack) * decay(time, length));

function lowPass(source, cutoff) {
  const weight = 1 - Math.exp((-2 * Math.PI * cutoff) / RATE);
  let last = 0;
  return (time) => (last += weight * (source(time) - last));
}

function click() {
  const noise = lowPass(createNoise(7), 3200);
  return (time) => 0.8 * noise(time) * strike(time, 0.018) + 0.5 * sine(420, time) * strike(time, 0.03) + 0.35 * noise(time) * strike(time - 0.028, 0.014);
}

// Tri poteza pera po papiru, pa tup udar pečata.
function signature() {
  const paper = createNoise(21);
  const soft = lowPass(paper, 5200);
  const deep = lowPass(createNoise(22), 420);
  const stroke = (time, start, length) => (time < start || time > start + length ? 0 : Math.sin((Math.PI * (time - start)) / length) ** 2);
  return (time) => {
    const pen = stroke(time, 0, 0.12) + 0.8 * stroke(time, 0.1, 0.09) + stroke(time, 0.18, 0.13);
    const stamp = time - 0.36;
    return 0.3 * (soft(time) - 0.4 * deep(time)) * pen * (0.75 + 0.25 * sine(38, time))
      + 0.9 * sine(105 - 60 * Math.max(0, stamp), stamp) * strike(stamp, 0.14) + 1.3 * deep(time) * strike(stamp, 0.09);
  };
}

// Telegraf: kratko, kratko, dugo.
function dispatch() {
  const marks = [[0, 0.055], [0.11, 0.055], [0.22, 0.19]];
  const relay = lowPass(createNoise(33), 2600);
  return (time) => marks.reduce((sum, [start, length]) => {
    const local = time - start;
    if (local < 0 || local > length + 0.03) return sum;
    const gate = Math.min(1, local / 0.004) * Math.min(1, Math.max(0, (length + 0.02 - local) / 0.02));
    return sum + gate * (0.42 * sine(690, time) + 0.1 * sine(1380, time)) + 0.5 * relay(time) * strike(local, 0.02);
  }, 0);
}

// Dubok udar zidnog sata.
function turn() {
  const partials = [[98, 1, 1.15], [196.6, 0.5, 0.8], [271, 0.32, 0.55], [392, 0.16, 0.35], [523, 0.08, 0.2]];
  const hammer = lowPass(createNoise(44), 900);
  return (time) => partials.reduce((sum, [frequency, gain, length]) => sum + 0.5 * gain * sine(frequency, time) * strike(time, length, 0.006), 0) + 0.7 * hammer(time) * strike(time, 0.05);
}

// Daleki bubanj: četiri udarca, posljednji najjači.
function war() {
  const beats = [[0, 0.6], [0.42, 0.5], [0.63, 0.65], [1.05, 1]];
  const skin = lowPass(createNoise(55), 260);
  return (time) => beats.reduce((sum, [start, gain]) => {
    const local = time - start;
    if (local < 0) return sum;
    return sum + gain * (0.85 * Math.sin(2 * Math.PI * (52 * local + 2.2 * (1 - Math.exp(-18 * local)))) * strike(local, 0.95, 0.006) + 2 * skin(time) * strike(local, 0.22, 0.004));
  }, 0);
}

const SOUNDS = { click: [click, 0.05, 0.5], signature: [signature, 0.54, 0.6], dispatch: [dispatch, 0.5, 0.4], turn: [turn, 1.12, 0.75], war: [war, 2.4, 0.9] };

for (const [name, [create, seconds, peak]] of Object.entries(SOUNDS)) {
  const sample = create();
  const values = Float64Array.from({ length: Math.round(seconds * RATE) }, (_, index) => sample(index / RATE));
  const loudest = values.reduce((most, value) => Math.max(most, Math.abs(value)), 0);
  const pcm = Buffer.alloc(values.length * 2);
  values.forEach((value, index) => {
    const fade = Math.min(1, (values.length - index) / (RATE * Math.min(0.03, seconds / 5)));
    pcm.writeInt16LE(Math.round((value / loudest) * peak * fade * 32767), index * 2);
  });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 's16le', '-ar', String(RATE), '-ac', '1', '-i', 'pipe:0',
    '-codec:a', 'libmp3lame', '-b:a', '64k', '-map_metadata', '-1', '-fflags', '+bitexact', `${OUTPUT}${name}.mp3`], { input: pcm });
}
