// As cubas: as duas cabeças da rede. O guincho puxa o cabo da safa até elas chegarem a bordo; só daí passa para os dois cabos da artinida.
// Se a boia escapou ao homem da popa, o cabo perdeu tensão e elas podem chegar torcidas: um cabo da artinida puxa pior do que o outro.
import { CABLE } from './closing.js';

const REEL = 0.6;         // tempo a puxar o cabo da safa, comparado com o de fechar o fundo sem carga
const FARTHEST = 2;       // vezes: com as pontas afastadas há mais para puxar, até este limite
const SWAP = 1.5;         // s a passar o guincho de um cabo para os outros
const TWIST = [0.4, 0.2]; // risco de torcer: da primeira vez que a boia escapa e o que cada outra acrescenta
const STUCK = 0.6;        // rapidez do cabo que puxa pior
export const PURSE_LOAD = 1.25; // esforço do guincho na artinida; no cabo da safa é 1
export const TWIST_LEAK = 0.004; // parte do peixe que sai por segundo, com a tração desigual

export function createHeads() {
  let pulled = 0;  // parte do cabo da safa que já entrou
  let swap = 0;
  let heavy = -1;  // ponta da artinida que puxa pior; -1: nenhuma
  let seconds = 1; // s a puxar o cabo todo
  return {
    get pulled() { return pulled; },
    /** O guincho já está nos cabos da artinida. */
    get ready() { return pulled >= 1 && swap <= 0; },
    get twisted() { return heavy >= 0; },
    get seconds() { return seconds; },
    /** Rapidez de cada cabo da artinida, comparada com a normal. */
    ease: (end) => (end === heavy ? STUCK : 1),

    /** misses: vezes que a boia escapou; gap: m a que ficaram as pontas; time: s a puxar cada cabo da artinida, sem carga. */
    begin({ misses, gap, time }) {
      pulled = 0;
      swap = SWAP;
      seconds = time * REEL * Math.min(FARTHEST, 1 + gap / CABLE);
      const twisted = misses > 0 && Math.random() < TWIST[0] + TWIST[1] * (misses - 1);
      heavy = twisted ? Math.floor(Math.random() * 2) : -1;
    },

    /** O cabo escorregou: volta a sair esta parte. */
    slip(share) { if (pulled < 1) pulled = Math.max(0, pulled - share); },

    /** speed: 0 parado, 1 a puxar. Devolve true quando as cubas chegam a bordo. */
    update(dt, speed) {
      if (pulled >= 1) {
        swap -= dt;
        return false;
      }
      pulled = Math.min(1, pulled + (dt * speed) / seconds);
      return pulled >= 1;
    },
  };
}
