// Sensação de batida: som, vibração e abanão da câmara. Não mexe na física.
import { settings } from './settings.js';

const MIN_SPEED = 0.8;   // m/s contra a parede; abaixo disto é só encostar
const FULL_SPEED = 8;    // m/s a que a batida é máxima
const COOLDOWN = 0.6;    // s entre batidas
const SHAKE_TIME = 0.7;  // s

/** Pancada grave no casco, com um estalido de ruído por cima. */
function playThud(audio, strength) {
  const now = audio.currentTime;
  const envelope = (volume, duration) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    gain.connect(audio.destination);
    return gain;
  };

  const boom = audio.createOscillator();
  boom.type = 'triangle';
  boom.frequency.setValueAtTime(150, now);
  boom.frequency.exponentialRampToValueAtTime(45, now + 0.3);
  boom.connect(envelope(0.25 + 0.6 * strength, 0.45));
  boom.start(now);
  boom.stop(now + 0.45);

  const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * 0.25), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const crack = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500 + 900 * strength;
  crack.buffer = buffer;
  crack.connect(filter).connect(envelope(0.15 + 0.45 * strength, 0.22));
  crack.start(now);
}

export function createImpactFeedback() {
  let audio = null;
  let strength = 0;
  let age = SHAKE_TIME;

  function hit() {
    // O Chrome só permite som e vibração depois do primeiro toque no ecrã.
    if (!navigator.userActivation?.hasBeenActive) return;
    if (settings.vibration) navigator.vibrate?.(Math.round(60 + 200 * strength));
    if (!settings.sound || !window.AudioContext) return;
    audio ??= new AudioContext();
    if (audio.state === 'running') playThud(audio, strength);
    else audio.resume().then(() => playThud(audio, strength)).catch(() => {});
  }

  return {
    /** impactSpeed: velocidade contra a parede neste fotograma, em m/s. */
    update(dt, impactSpeed) {
      age += dt;
      if (impactSpeed < MIN_SPEED || age < COOLDOWN) return;
      strength = Math.min(1, impactSpeed / FULL_SPEED);
      age = 0;
      hit();
    },

    /** Abana a câmara e inclina-a para a frente, a desvanecer. */
    shake(camera) {
      if (age >= SHAKE_TIME) return;
      const fade = (1 - age / SHAKE_TIME) ** 2 * (0.3 + 0.7 * strength);
      camera.position.y += Math.cos(age * 47) * 0.45 * fade;
      camera.rotation.x += Math.sin(age * 38) * 0.045 * fade;
      camera.rotation.y += Math.sin(age * 53) * 0.02 * fade;
      camera.rotation.z += Math.sin(age * 43) * 0.05 * fade;
    },
  };
}
