// Peças da rede guardadas na lobá: compram-se na Loja e gastam-se a coser a bordo, a consertar em terra e a formar uma rede nova.
import { safeNumber } from './save.js';

export const PARTS = [
  { id: 'needles', name: 'Agulhas', one: 'agulha', many: 'agulhas', price: 2000, start: 2 },
  { id: 'spools', name: 'Bobinas', one: 'bobina', many: 'bobinas', price: 3000, start: 4 },
  { id: 'cloth', name: 'Balões de rede', one: 'balão', many: 'balões', price: 15000, start: 0 },
  { id: 'ropes', name: 'Cabos', one: 'cabo', many: 'cabos', price: 10000, start: 0 },
  { id: 'corks', name: 'Cortiças', one: 'saco de cortiças', many: 'sacos de cortiças', price: 8000, start: 0 },
  { id: 'leads', name: 'Chumbos', one: 'saco de chumbos', many: 'sacos de chumbos', price: 10000, start: 0 },
];
const MOST = 12;       // de cada, que cabem na lobá
const SNAPS = 0.25;    // chance de a agulha se partir em cada costura
const SEWS = [0, 1, 2, 3, 3, 3]; // bobinas para coser a bordo, por grau de rasgo
/** Para o conserto na lobá, por grau de rasgo. */
const MENDS = [
  {},
  { spools: 1, cloth: 1 },
  { spools: 2, cloth: 2, ropes: 1 },
  { spools: 3, cloth: 3, ropes: 1, corks: 1, leads: 1 },
  { spools: 4, cloth: 4, ropes: 2, corks: 1, leads: 1 },
  { spools: 5, cloth: 5, ropes: 2, corks: 2, leads: 2 },
];
export const NEW_NET = { needles: 1, spools: 4, cloth: 4, ropes: 2, corks: 2, leads: 2 };

/** Por palavras: "2 balões, 1 cabo". */
export const sayParts = (needs) => PARTS.filter(({ id }) => needs[id]).map(({ id, one, many }) => `${needs[id]} ${needs[id] === 1 ? one : many}`).join(', ');

export function createParts(saved) {
  const stock = Object.fromEntries(PARTS.map(({ id, start }) => [id, Math.floor(safeNumber(saved?.[id], 0, MOST, start))]));
  const has = (needs) => Object.entries(needs).every(([id, count]) => stock[id] >= count);
  const take = (needs) => {
    if (!has(needs)) return false;
    for (const [id, count] of Object.entries(needs)) stock[id] -= count;
    return true;
  };
  const parts = {
    count: (id) => stock[id],
    full: (id) => stock[id] >= MOST,
    has,
    /** Outra rapa: a lobá só tem o do princípio. */
    reset() { for (const { id, start } of PARTS) stock[id] = start; },
    /** Kz do que falta para haver estas todas. */
    short: (needs) => PARTS.reduce((sum, { id, price }) => sum + Math.max(0, (needs[id] ?? 0) - stock[id]) * price, 0),
    /** O dono compra o que falta e gastam-se todas. */
    form(needs, ledger) {
      const price = parts.short(needs);
      if (ledger.cash < price) return false;
      ledger.ownerPays(price);
      for (const [id, count] of Object.entries(needs)) stock[id] = Math.max(0, stock[id] - count);
      return true;
    },
    /** Gasta estas peças, se as houver todas. Devolve se as gastou. */
    take,
    /** O dono compra uma, se o dinheiro dele chega. */
    buy(id, ledger) {
      const { price } = PARTS.find((part) => part.id === id);
      if (stock[id] >= MOST || ledger.cash < price) return false;
      ledger.ownerPays(price);
      stock[id] += 1;
      return true;
    },
    /** O que o conserto na lobá gasta, com este grau de rasgo. */
    mends: (tear) => MENDS[tear],
    /** O que falta para coser a bordo, por palavras; '' se há tudo. */
    lacks(tear) {
      if (!stock.needles) return 'SEM AGULHAS';
      if (stock.spools >= SEWS[tear]) return '';
      return stock.spools ? 'POUCAS BOBINAS' : 'SEM BOBINAS';
    },
    /** Coseu-se a bordo. Devolve se a agulha se partiu. */
    sewn(tear) {
      const snapped = Math.random() < SNAPS;
      take({ spools: SEWS[tear], needles: snapped ? 1 : 0 });
      return snapped;
    },
    get state() { return { ...stock }; },
  };
  return parts;
}
