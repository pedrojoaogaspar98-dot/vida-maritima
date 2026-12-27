// A saída de som do jogo, uma só para tudo: abre-se depois do primeiro toque, respeita a opção Som e cala-se na pausa.
import { settings } from './settings.js';

let audio = null;
let out = null;

/** { audio, out } para tocar, ou null se agora não se pode ouvir nada. */
export function openAudio() {
  // O Chrome só permite som depois do primeiro toque no ecrã.
  if (!settings.sound || !window.AudioContext || !navigator.userActivation?.hasBeenActive) return null;
  if (!audio) {
    audio = new AudioContext();
    // Muitos sons ao mesmo tempo não podem estalar no altifalante.
    out = audio.createDynamicsCompressor();
    out.threshold.value = -14;
    out.ratio.value = 6;
    const volume = audio.createGain();
    volume.gain.value = 0.8;
    out.connect(volume).connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return { audio, out };
}

/** Cala tudo; volta quando alguém abrir outra vez o som. */
export function hush() {
  if (audio?.state === 'running') audio.suspend().catch(() => {});
}

/** Volume que desce de volume até quase nada, para sons curtos. at: quando começa. */
export function fading({ audio: context, out: to }, volume, seconds, at = context.currentTime) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(Math.max(0.001, volume), at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  gain.connect(to);
  return gain;
}

let hiss = null;
/** Dois segundos de ruído, sempre os mesmos. */
export function noise(context) {
  if (hiss) return hiss;
  hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return hiss;
}
