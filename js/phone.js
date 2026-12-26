// O telefone da arte: toca, vibra e mostra o recado dos homens da luz.
import { settings } from './settings.js';

const SHOWN = 12; // s

/** Dois toques curtos, como um telemóvel. */
function ring(audio) {
  for (const [start, pitch] of [[0, 880], [0.14, 1175], [0.28, 880], [0.42, 1175], [0.95, 880], [1.09, 1175], [1.23, 880], [1.37, 1175]]) {
    const at = audio.currentTime + start;
    const [tone, gain] = [audio.createOscillator(), audio.createGain()];
    tone.frequency.value = pitch;
    gain.gain.setValueAtTime(0.16, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.13);
    tone.connect(gain).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.13);
  }
}

export function createPhone() {
  const [card, text, button] = ['phone', 'phone-text', 'phone-ok'].map((id) => document.getElementById(id));
  let audio = null;
  let left = 0;
  const hangUp = () => {
    left = 0;
    card.hidden = true;
  };
  button.addEventListener('click', hangUp);

  return {
    hangUp,
    call(words) {
      text.textContent = words;
      card.hidden = false;
      left = SHOWN;
      if (!navigator.userActivation?.hasBeenActive) return; // o Chrome só deixa depois do primeiro toque
      if (settings.vibration) navigator.vibrate?.([250, 120, 250, 400, 250, 120, 250]);
      if (!settings.sound || !window.AudioContext) return;
      audio ??= new AudioContext();
      if (audio.state === 'running') ring(audio);
      else audio.resume().then(() => ring(audio)).catch(() => {});
    },
    update(dt) {
      if (left > 0 && (left -= dt) <= 0) hangUp();
    },
  };
}
