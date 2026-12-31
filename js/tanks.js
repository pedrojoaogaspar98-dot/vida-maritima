// Os bidões da arte: seis de 60 L, ou seis de 80 L depois de comprados, e os de 20 L de reserva.
import { safeNumber } from './save.js';

const DRUMS = 6;
const [SMALL, BIG] = [60, 80]; // L de cada bidão
export const CAN = 20;         // L do bidão de reserva
export const MOST_CANS = 2;
export const BIG_PRICE = 60000; // Kz, os seis
export const CAN_PRICE = 8000;  // Kz, cada um

export function createTanks(saved) {
  let owned = saved?.owned === true;           // já há os de 80 L
  let big = owned && saved?.big === true;      // são esses que vão a bordo
  let cans = Math.floor(safeNumber(saved?.cans, 0, MOST_CANS, 0));
  const pay = (price, ledger) => {
    if (ledger.cash < price) return false;
    ledger.ownerPays(price);
    return true;
  };
  return {
    get owned() { return owned; },
    get cans() { return cans; },
    get litres() { return big ? BIG : SMALL; },
    /** Os que ficam em terra. */
    get spare() { return big ? SMALL : BIG; },
    get capacity() { return DRUMS * (big ? BIG : SMALL); },
    buyBig(ledger) {
      if (owned || !pay(BIG_PRICE, ledger)) return false;
      owned = big = true;
      return true;
    },
    /** Outra rapa: os do princípio. */
    reset() {
      owned = big = false;
      cans = 0;
    },
    swap() { if (owned) big = !big; },
    buyCan(ledger) {
      if (cans >= MOST_CANS || !pay(CAN_PRICE, ledger)) return false;
      cans += 1;
      return true;
    },
    get state() { return { owned, big, cans }; },
  };
}
