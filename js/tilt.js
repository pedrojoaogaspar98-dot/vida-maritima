// Adernamento a arrear: a rede que sai por bombordo puxa a arte para esse lado e os homens compensam com o corpo.
// Adernada de mais, embarca água, e a rede enrola-se. Nunca vira: o pior que acontece é perder-se o lanço.
import { MAN, STIFF } from './weight.js';

const ARM = 1.3;         // m do meio à borda por onde a rede sai
const HANG = 135;        // kg de rede entre a borda e a água, a puxar
const RUSH = 60;         // kg a mais por cada nó acima de EASY
const EASY = 4;          // nós
const HEAPED = 1.5;      // quanto puxa mais com o monte atravessado, todo daquele lado
const HELM = [130, 100]; // kg·m: ◀ aumenta, ▶ alivia
const ROUGH = 130;       // kg·m que a vaga acrescenta, com mar picado
const REACH = 0.2;       // m que cada homem livre se chega para estibordo, além do que se vê
const DISPLACED = 3500;  // kg da arte com o normal a bordo
const SLOP = 0.06;       // rad que a água a bordo acrescenta, com a arte cheia dela
const TELL = 0.095;      // rad: já se nota
const DIP = 0.12;        // rad: daqui para cima, embarca água
const LOW = 0.17;        // rad que isso baixa por cada metro mais fundo que a arte vá
const FLOOD = 1.0;       // parte de água por segundo, por cada rad a mais
const BAIL = 0.045;      // parte que os homens tiram por segundo
const FOULED = 0.5;      // com esta água, a rede começa a enrolar-se
const LITRES = 500;      // o máximo que lá fica

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createTilt() {
  let pull = 0;     // rad para bombordo, da rede
  let lean = 0;     // parte do que os homens podem compensar
  let water = 0;    // de 0 a 1
  let most = 0;     // a maior água deste lanço
  let armed = true; // a rede ainda não se enrolou com esta água
  let time = 0;
  const tilt = {
    /** Quanto a arte aderna para bombordo, em rad. */
    get heel() { return pull + water * SLOP; },
    get water() { return water; },
    get litres() { return water * LITRES; },
    /** Parte do corpo que os homens deitam para estibordo, de 0 a 1. */
    get lean() { return lean; },
    get most() { return most; },
    get steep() { return tilt.heel > TELL; },
    flooding: false,
    begin() {
      most = water;
      armed = true;
    },
    /**
     * out: a rede a sair { speed, steer, heaped, sea, men }, ou null. kg e sink: o que a arte leva a mais (ver weight.js).
     * Devolve 'enrola' quando a rede se começa a enrolar, 'cheia' se já não há nada a fazer, ou null.
     */
    update(dt, out, { kg = 0, sink = 0 }) {
      time += dt;
      let moment = 0;
      let help = 0;
      if (out) {
        const knots = out.speed * 1.944;
        const run = clamp01(out.speed / 2);
        moment = (HANG * run + RUSH * Math.max(0, knots - EASY)) * ARM * (out.heaped ? HEAPED : 1)
          + (out.steer < 0 ? HELM[0] : -HELM[1]) * Math.abs(out.steer) * run
          + ROUGH * out.sea * run * (0.5 + 0.5 * Math.sin(time * 1.1));
        help = out.men * REACH * MAN;
      }
      // Os homens levam um instante a chegar-se para o outro lado.
      lean = smooth(lean, help ? clamp01(moment / help) : 0, 0.9, dt);
      // Mais leve, segura-se pior; mas a rede que sai ia em baixo, e conta só metade.
      const stiff = (STIFF * (DISPLACED + kg / 2)) / DISPLACED;
      pull = smooth(pull, Math.max(0, moment - lean * help) / stiff, 1.5, dt);
      const over = out ? tilt.heel - (DIP - LOW * Math.max(0, sink)) : 0;
      tilt.flooding = over > 0;
      water = clamp01(water + (over > 0 ? FLOOD * over : -BAIL) * dt);
      most = Math.max(most, water);
      if (!out) return null;
      if (water === 1) return 'cheia';
      if (water < FOULED * 0.6) armed = true;
      if (water < FOULED || !armed) return null;
      armed = false;
      return 'enrola';
    },
  };
  return tilt;
}
