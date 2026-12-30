// Peças da rede guardadas na lobá: compram-se na Loja e gastam-se a coser a bordo, a consertar em terra e a formar uma rede nova.
import { safeNumber } from './save.js';

export const PARTS = [
  { id: 'needles', icon: '🪡', name: 'Agulhas', one: 'agulha', many: 'agulhas', says: 'Para coser a bordo', price: 2000, start: 2 },
  { id: 'spools', icon: '🧵', name: 'Bobinas', one: 'bobina', many: 'bobinas', says: 'Fio de costurar a rede', price: 3000, start: 4 },
  { id: 'cloth', icon: '🕸️', name: 'Balões de rede', one: 'balão', many: 'balões', says: 'Pano para os rombos', price: 15000, start: 0 },
  { id: 'ropes', icon: '🪢', name: 'Cabos', one: 'cabo', many: 'cabos', says: 'Das boias e dos chumbos', price: 10000, start: 0 },
  { id: 'corks', icon: '🟡', name: 'Cortiças', one: 'saco de cortiças', many: 'sacos de cortiças', says: 'Um saco: seguram em cima', price: 8000, start: 0 },
  { id: 'leads', icon: '⚫', name: 'Chumbos', one: 'saco de chumbos', many: 'sacos de chumbos', says: 'Um saco: levam ao fundo', price: 10000, start: 0 },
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
  return {
    count: (id) => stock[id],
    full: (id) => stock[id] >= MOST,
    has,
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
}
