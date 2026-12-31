// Adernamento a arrear e a alar: a rede que sai ou entra por bombordo, e o peixe no saco, puxam a arte para esse lado; os homens
// compensam com o corpo.
// Adernada de mais, embarca água, e a rede enrola-se. Nunca vira: o pior que acontece é perder-se o lanço.
import { MAN, STIFF } from './weight.js';

const ARM = 1.3;         // m do meio à borda por onde a rede sai
const HANG = 135;        // kg de rede entre a borda e a água, a puxar
const RUSH = 60;         // kg a mais por cada nó acima de EASY
const EASY = 4;          // nós
const MOST = 3;          // nós acima de EASY que contam a direito; daí em diante, só às guinadas
const HEAPED = 1.5;      // quanto puxa mais com o monte atravessado, todo daquele lado
const HELM = [130, 100]; // kg·m: ◀ aumenta, ▶ alivia
const ROUGH = 130;       // kg·m que a vaga acrescenta, com mar picado
const REACH = 0.2;       // m que cada homem livre se chega para estibordo, além do que se vê
const DISPLACED = 3500;  // kg da arte com o normal a bordo
const HAULED = 110;      // kg da rede molhada a entrar, com mar manso; com ele picado, mais (ver WET)
const WET = [1.5, 2.5];  // peso da rede molhada, o mesmo de stamina.js
const BAG = [420, 1500]; // kg que o saco puxa, no máximo (o resto segura-o a água), e o peixe com que isso se faz sentir
const LIFT = 1.6;        // quanto puxa mais enquanto o levantam
const DEEPER = 3;        // a alar, a borda está em baixo com o peso todo: a água entra mais depressa
const BUSY = 0.4;        // o que sobra da compensação enquanto puxam a rede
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
    /** A arrear: a rede a sair. heaped: monte atravessado; men: quantos se podem chegar para estibordo. */
    paying({ speed, steer, heaped, sea, men }) {
      const run = clamp01(speed / 2);
      const over = Math.max(0, speed * 1.944 - EASY);
      const rush = Math.min(MOST, over) + Math.max(0, over - MOST) * Math.abs(steer);
      return {
        moment: (HANG * run + RUSH * rush) * ARM * (heaped ? HEAPED : 1)
          + (steer < 0 ? HELM[0] : -HELM[1]) * Math.abs(steer) * run
          + ROUGH * sea * run * (0.5 + 0.5 * Math.sin(time * 1.1)),
        help: men * REACH * MAN,
        open: 1,
      };
    },
    /** A alar: open é a rapidez com que pode entrar água; parados, nenhuma. pulling: estão a puxar; kg: peixe no saco; packed: quanto dele já está encostado à arte; held: parte que o dourado segura; drag: peso a mais, com a correnteza a arrastar a rede. */
    hauling({ pulling, kg, packed, held, sea, men, drag = 0 }) {
      const net = pulling ? (HAULED * (1 + drag) * (WET[0] + (WET[1] - WET[0]) * sea)) / WET[0] : 0;
      const fish = BAG[0] * (1 - Math.exp(-kg / BAG[1])) * packed * (pulling ? LIFT : 1);
      return { moment: (net + fish) * ARM * (1 - held), help: men * REACH * MAN * (pulling ? BUSY : 1), open: pulling ? DEEPER : 0 };
    },
    /**
     * work: o que puxa por ela, de paying() ou hauling(), ou null. kg e sink: o que a arte leva a mais (ver weight.js).
     * Devolve 'enrola' quando a rede se começa a enrolar, 'cheia' se já não há nada a fazer, ou null.
     */
    update(dt, work, { kg = 0, sink = 0 }) {
      time += dt;
      const { moment, help, open } = work ?? { moment: 0, help: 0, open: 0 };
      // Os homens levam um instante a chegar-se para o outro lado.
      lean = smooth(lean, help ? clamp01(moment / help) : 0, 0.9, dt);
      // Mais leve, segura-se pior; mas a rede que sai ia em baixo, e conta só metade.
      const stiff = (STIFF * (DISPLACED + kg / 2)) / DISPLACED;
      pull = smooth(pull, Math.max(0, moment - lean * help) / stiff, 1.5, dt);
      const over = open ? tilt.heel - (DIP - LOW * Math.max(0, sink)) : 0;
      tilt.flooding = over > 0;
      water = clamp01(water + (over > 0 ? FLOOD * open * over : -BAIL) * dt);
      most = Math.max(most, water);
      if (!open) return null;
      if (water === 1) return 'cheia';
      if (water < FOULED * 0.6) armed = true;
      if (water < FOULED || !armed) return null;
      armed = false;
      return 'enrola';
    },
  };
  return tilt;
}
