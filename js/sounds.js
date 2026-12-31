// Sons que não param: mar, água no casco, motores, guincho, gerador e carro. E os que se repetem: gaivotas e argolas.
import { noise, openAudio } from './audio.js';
import { heard, listenAt, play } from './effects.js';

const BEATS = 24;        // explosões do motor em 1 s, ao ralenti
const EASE = 0.12;       // s a que o volume e o tom mudam
const CRIES = [3, 10];   // s entre gritos de gaivota
const NEAR = { motor: 55, dourado: 35, lamp: 28, truck: 16, gull: 60 }; // m a que se ouvem a metade

const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Um segundo de explosões, nenhuma igual à outra, que se repete sem se notar a emenda. */
function engineBuffer(audio) {
  const rate = audio.sampleRate;
  const buffer = audio.createBuffer(1, rate, rate);
  const samples = buffer.getChannelData(0);
  for (let beat = 0; beat < BEATS; beat++) {
    const loud = 0.7 + 0.3 * Math.random();
    const start = Math.round(((beat + 0.12 * Math.random()) / BEATS) * rate);
    for (let i = 0; i < rate * 0.09; i++) {
      const t = i / rate;
      const body = 0.4 * Math.sin(2 * Math.PI * 130 * t) * Math.exp(-t * 38) + 0.6 * Math.sin(2 * Math.PI * 390 * t) * Math.exp(-t * 60);
      // O altifalante do telemóvel não dá os graves: o corpo do som está nos 390 Hz.
      samples[(start + i) % rate] += loud * (body + 0.35 * (Math.random() * 2 - 1) * Math.exp(-t * 95)); // o ruído dá-lhe o escape
    }
  }
  return buffer;
}

/** Som em volta que se pode mudar: volume, velocidade e até onde passam os agudos. */
function createLayer({ audio, out }, buffer, type = 'lowpass') {
  const [source, filter, gain] = [audio.createBufferSource(), audio.createBiquadFilter(), audio.createGain()];
  source.buffer = buffer;
  source.loop = true;
  filter.type = type;
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(out);
  source.start(0, Math.random());
  return (volume, cutoff, rate = 1) => {
    const now = audio.currentTime;
    gain.gain.setTargetAtTime(volume, now, EASE);
    filter.frequency.setTargetAtTime(cutoff, now, EASE);
    source.playbackRate.setTargetAtTime(rate, now, EASE);
  };
}

export function createSounds() {
  let layers = null; // só depois do primeiro toque no ecrã
  let time = 0;
  let cry = 2;
  let rings = 0;
  let money = null;

  function build(sound) {
    const [hiss, engine] = [noise(sound.audio), engineBuffer(sound.audio)];
    const make = (buffer, type) => createLayer(sound, buffer, type);
    layers = {
      sea: make(hiss), foam: make(hiss, 'bandpass'), motor: make(engine), whine: make(engine, 'bandpass'),
      winch: make(engine), dourado: make(engine), lamp: make(engine), truck: make(engine),
    };
  }

  return {
    /**
     * eye: a câmara. inland: longe da água. stream: a correnteza a passar pelo casco, de 0 a 1. motor: { position, power, speed } da arte, ou null com ele parado.
     * winch: motor do guincho: { state, pulling }. dourado e truck: onde andam, ou null. lamps: cubas com o gerador ligado.
     * flocks: bandos de aves. ringsOut: argolas já largadas. account: dinheiro do jogador.
     */
    update(dt, { eye, inland, stream = 0, motor, winch, boat, dourado, truck, lamps, flocks, ringsOut, account }) {
      time += dt;
      listenAt(eye);
      if (money !== null && account > money) play('money');
      money = account;
      if (ringsOut > rings) play('ring', 0.8, boat, 45);
      rings = ringsOut;
      if ((cry -= dt) <= 0) {
        cry = CRIES[0] + (CRIES[1] - CRIES[0]) * Math.random();
        const flock = flocks[Math.floor(Math.random() * flocks.length)];
        if (flock) play('gull', inland ? 0.2 : 0.6, { x: flock.x, y: 8, z: flock.z }, NEAR.gull);
      }

      const sound = openAudio();
      if (!sound) return;
      if (!layers) build(sound);
      // A vaga enche e esvazia, sem ritmo certo.
      const swell = 0.5 + 0.3 * Math.sin(time * 0.7) + 0.2 * Math.sin(time * 1.13 + 1);
      const calm = inland ? 0.35 : 1;
      layers.sea(calm * (0.13 + 0.15 * swell), 420 + 420 * swell);
      const wake = Math.max(0.5 * stream, motor ? clamp01(Math.abs(motor.speed) / 7) : 0);
      layers.foam(calm * 0.03 * swell + 0.16 * wake, 900 + 900 * wake);

      const power = motor ? clamp01(motor.power) : 0;
      const near = motor ? heard(boat, NEAR.motor) : 0;
      layers.motor(near * (0.17 + 0.22 * power), 420 + 1500 * power, 1 + 2.3 * power);
      layers.whine(near * 0.2 * power, 700 + 900 * power, 2 + 4.6 * power);
      // O guincho: a bateria a dar arranque, aos soluços; a puxar, cheio; largado, ao ralenti.
      const crank = winch.state === 'cranking';
      const loud = winch.pulling ? 0.4 : crank ? 0.2 + 0.14 * Math.sin(time * 26) : winch.state === 'running' ? 0.2 : 0;
      layers.winch(loud * heard(boat, NEAR.motor), crank ? 2600 : 1500, crank ? 1.7 : (winch.pulling ? 0.72 : 0.5) + 0.03 * Math.sin(time * 2.1));
      layers.dourado(dourado ? 0.3 * heard(dourado, NEAR.dourado) : 0, 1100, 2.1);
      layers.lamp(0.22 * Math.max(0, ...lamps.map((lamp) => heard(lamp, NEAR.lamp))), 700, 2);
      layers.truck(truck ? 0.5 * heard(truck, NEAR.truck) : 0, 1000, 1.15);
    },
  };
}
