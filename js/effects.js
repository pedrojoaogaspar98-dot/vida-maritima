// Sons curtos, feitos na hora: água, argolas, aves, peixe a cair, aviso e dinheiro.
import { fading, noise, openAudio } from './audio.js';

const ear = { x: 0, y: 0, z: 0 };
const last = new Map(); // quando tocou cada um: muitos ao mesmo tempo só fazem barulho

/** Quanto se ouve daqui um som deste sítio; near: m a que se ouve a metade. */
export const heard = ({ x, y = 0, z }, near) => 1 / (1 + ((x - ear.x) ** 2 + (y - ear.y) ** 2 + (z - ear.z) ** 2) / near ** 2);
export const listenAt = ({ x, y, z }) => { Object.assign(ear, { x, y, z }); };

/** Sopro de ruído a passar por um filtro que muda de from para to, em Hz. */
function puff(sound, { type = 'bandpass', from, to, q = 0.8, volume, seconds, delay = 0 }) {
  const { audio } = sound;
  const at = audio.currentTime + delay;
  const [source, filter] = [audio.createBufferSource(), audio.createBiquadFilter()];
  source.buffer = noise(audio);
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
  source.connect(filter).connect(fading(sound, volume, seconds, at));
  source.start(at, Math.random() * 1.2, seconds);
}

/** Tom que sobe ou desce por estes pontos: [s, Hz]. */
function tone(sound, points, { shape = 'sine', volume, delay = 0, through = null }) {
  const { audio } = sound;
  const at = audio.currentTime + delay;
  const seconds = points.at(-1)[0];
  const voice = audio.createOscillator();
  voice.type = shape;
  voice.frequency.setValueAtTime(points[0][1], at);
  for (const [t, pitch] of points.slice(1)) voice.frequency.exponentialRampToValueAtTime(pitch, at + t);
  const gain = fading(sound, volume, seconds, at);
  if (through) {
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = through;
    filter.Q.value = 1.2;
    voice.connect(filter).connect(gain);
  } else voice.connect(gain);
  voice.start(at);
  voice.stop(at + seconds);
}

const EFFECTS = {
  /** Peixe ou coisa pequena a bater na água. */
  splash: { every: 0.07, make: (s, v) => puff(s, { from: 1700 + 900 * Math.random(), to: 420, volume: 0.5 * v, seconds: 0.22 + 0.12 * Math.random() }) },
  /** A água a ferver com peixe, no escuro: muitas chapadas miudinhas. */
  simmer: { every: 0.3, make(s, v) {
    for (let i = 0; i < 7; i++) puff(s, { from: 1500 + 1700 * Math.random(), to: 600, volume: (0.12 + 0.2 * Math.random()) * v, seconds: 0.07 + 0.07 * Math.random(), delay: 0.34 * Math.random() });
  } },
  /** Boia ou cuba a ir à água. */
  plunge: { every: 0.3, make(s, v) {
    puff(s, { from: 900, to: 180, volume: 0.9 * v, seconds: 0.6 });
    puff(s, { from: 2600, to: 900, volume: 0.35 * v, seconds: 0.9, delay: 0.12 });
  } },
  /** Argola a bater na borda. */
  ring: { every: 0.12, make(s, v) {
    const pitch = 2100 + 500 * Math.random();
    for (const [k, loud] of [[1, 0.2], [2.76, 0.12], [5.4, 0.06]]) tone(s, [[0, pitch * k], [0.5 / Math.sqrt(k), pitch * k * 0.998]], { volume: loud * v });
    puff(s, { from: 1500, to: 400, volume: 0.3 * v, seconds: 0.25, delay: 0.32 });
  } },
  /** Gaivota: três ou quatro gritos, cada vez mais curtos. */
  gull: { every: 0.8, make(s, v) {
    const pitch = 900 + 350 * Math.random();
    let delay = 0;
    for (let i = 3 + Math.round(Math.random()); i > 0; i--) {
      const long = 0.2 + 0.07 * i;
      tone(s, [[0, pitch], [long * 0.3, pitch * 1.55], [long, pitch * 0.9]], { shape: 'sawtooth', volume: 0.4 * v, delay, through: pitch * 2 });
      delay += long + 0.06;
    }
  } },
  /** Salabardo a despejar no monte. */
  dump: { every: 0.5, make(s, v) {
    for (let i = 0; i < 9; i++) puff(s, { from: 700 + 900 * Math.random(), to: 220, volume: (0.35 + 0.3 * Math.random()) * v, seconds: 0.1, delay: i * 0.05 + 0.03 * Math.random() });
  } },
  /** Pancadas na madeira: alguma coisa corre mal. */
  alert: { every: 0.6, make(s, v) {
    for (const delay of [0, 0.16]) tone(s, [[0, 520], [0.12, 300]], { shape: 'triangle', volume: 0.5 * v, delay });
  } },
  /** Casco encostado a casco: a madeira range. */
  creak: { every: 0.5, make(s, v) {
    const pitch = 130 + 70 * Math.random();
    tone(s, [[0, pitch], [0.18, pitch * 1.25], [0.42, pitch * 0.9]], { shape: 'sawtooth', volume: 0.3 * v, through: 640 });
    tone(s, [[0, 190], [0.09, 110]], { shape: 'triangle', volume: 0.35 * v });
  } },
  /** Cascos a raspar um no outro. */
  scrape: { every: 0.28, make(s, v) {
    puff(s, { from: 520 + 300 * Math.random(), to: 300, q: 2.2, volume: 0.6 * v, seconds: 0.34 });
    tone(s, [[0, 210 + 60 * Math.random()], [0.3, 150]], { shape: 'sawtooth', volume: 0.2 * v, through: 760 });
  } },
  /** Uma pancada: madeira contra madeira. */
  thump: { every: 0.2, make(s, v) {
    tone(s, [[0, 170], [0.3, 48]], { shape: 'triangle', volume: 0.9 * v });
    puff(s, { type: 'lowpass', from: 1500, to: 300, volume: 0.6 * v, seconds: 0.2 });
    tone(s, [[0, 430], [0.1, 250]], { shape: 'triangle', volume: 0.35 * v, delay: 0.05 });
  } },
  /** Uma voz no meio da gente: duas ou três sílabas. */
  murmur: { every: 0.09, make(s, v) {
    const pitch = Math.random() < 0.7 ? 190 + 110 * Math.random() : 95 + 45 * Math.random();
    let delay = 0;
    for (let i = 2 + Math.floor(2 * Math.random()); i > 0; i--) {
      const long = 0.09 + 0.09 * Math.random();
      tone(s, [[0, pitch], [long * 0.4, pitch * (1.02 + 0.2 * Math.random())], [long, pitch * 0.88]], { shape: 'sawtooth', volume: 0.22 * v, delay, through: 500 + 900 * Math.random() });
      delay += long + 0.03;
    }
  } },
  /** Dinheiro na conta. */
  money: { every: 0.5, make(s, v) {
    [1320, 1760, 2640].forEach((pitch, i) => tone(s, [[0, pitch], [0.35, pitch]], { volume: 0.2 * v, delay: i * 0.09 }));
  } },
};

/** from: { x, y, z } donde vem, ou null se for ao pé. near: m a que se ouve a metade. */
export function play(name, volume = 1, from = null, near = 25) {
  const loud = volume * (from ? heard(from, near) : 1);
  if (loud < 0.02) return;
  const sound = openAudio();
  if (sound?.audio.state !== 'running') return;
  const { every, make } = EFFECTS[name];
  const now = sound.audio.currentTime;
  if (now - (last.get(name) ?? -9) < every) return;
  last.set(name, now);
  make(sound, loud);
}
