// Os cascos dos barcos: o que os estraga, o que isso lhes tira e o conserto na carpintaria. Estragados, andam menos; nunca metem água nem se perdem.
import { safeNumber } from './save.js';

// wear: pontos que cada saída ao mar tira, de 100. rate: Kz por ponto consertado. news: como se diz na notícia da manhã.
export const HULLS = [
  { id: 'arte', icon: '🛥️', name: 'A arte', news: 'arte', wear: 1, rate: 1000 },
  { id: 'dourado', icon: '🚤', name: 'O dourado', news: 'dourado', wear: 1, rate: 1000 },
  { id: 'cubas', icon: '🛶', name: 'As cubas', news: 'cubas', wear: 2, rate: 500 },
];
export const AGROUND = 40; // pontos que tira um encalhe
export const ADRIFT = 20;  // e a âncora a arrastar
const SLOW = 0.25;         // andamento que perde um casco todo estragado
const HUNGRY = 0.3;        // e combustível que gasta a mais
const SOFT = 3;            // m/s contra o cais ou outro barco: até aqui não estraga
const BANG = 2.5;          // pontos por cada m/s acima disso
const WORST_BANG = 15;
const LEAST = 5;           // pontos: menos do que isto não vale a pena consertar
const STURDY = 0.5;        // parte do estrago que um barco novo sofre (ver shipyard.js)
const FASTER = { arte: 1.05, dourado: 1.05, cubas: 1.1 }; // e o que anda, comparado com o velho
const POOR = 30;           // pontos a partir dos quais se dá a notícia

const half = (points) => Math.round(points * 2) / 2;

export function createHulls(saved) {
  const harm = Object.fromEntries(HULLS.map(({ id }) => [id, half(safeNumber(saved?.[id], 0, 100, 0))]));
  const built = {}; // dia em que chegou cada barco novo
  for (const { id } of HULLS) {
    const day = safeNumber(saved?.built?.[id], 0, 1e6, null);
    if (day !== null) built[id] = day;
  }
  const hulls = {
    hurt(id, points) { harm[id] = Math.min(100, half(harm[id] + points * (hulls.isNew(id) ? STURDY : 1))); },
    isNew: (id) => id in built,
    /** Dia em que o novo chegou. */
    since: (id) => built[id],
    /** Um barco novo no lugar do velho. */
    renew(id, day) {
      harm[id] = 0;
      built[id] = day;
    },
    /** A arte bateu, a speed m/s. Devolve se ficou estragada. */
    bang(speed) {
      const points = Math.round(Math.min(WORST_BANG, (speed - SOFT) * BANG));
      if (points <= 0) return false;
      hulls.hurt('arte', points);
      return true;
    },
    /** Acabou uma saída ao mar. */
    wear() { for (const { id, wear } of HULLS) hulls.hurt(id, wear); },
    /** Quanto resta de um casco, de 0 a 100. */
    left: (id) => Math.round(100 - harm[id]),
    /** Parte do andamento que o estrago tira. */
    drag: (id) => (SLOW * harm[id]) / 100,
    /** Quanto anda, comparado com o barco do princípio, em bom estado. */
    pace: (id) => (1 - hulls.drag(id)) * (hulls.isNew(id) ? FASTER[id] : 1),
    /** Combustível que gasta, comparado com o casco bom. */
    thirst: (id) => 1 + (HUNGRY * harm[id]) / 100,
    /** O que se pode consertar com esse dinheiro: { points, price, whole }; null se o casco está bom. */
    offer({ id, rate }, cash) {
      if (harm[id] < LEAST) return null;
      const points = Math.min(harm[id], Math.floor(cash / rate));
      const enough = points >= LEAST;
      return { points: enough ? points : 0, price: (enough ? points : LEAST) * rate, whole: points === harm[id] };
    },
    /** O dono paga o conserto que o dinheiro dele dá. */
    mend(hull, ledger) {
      const offer = hulls.offer(hull, ledger.cash);
      if (!offer?.points) return false;
      ledger.ownerPays(offer.price);
      harm[hull.id] -= offer.points;
      return true;
    },
    /** Notícia para o cartão da manhã; '' se estão bons. */
    get news() {
      const poor = HULLS.filter(({ id }) => harm[id] >= POOR).map(({ id, news }) => `${news} a ${hulls.left(id)}%`);
      return poor.length ? `Casco estragado: ${poor.join(', ')}.` : '';
    },
    get state() { return { ...harm, built: { ...built } }; },
  };
  return hulls;
}
