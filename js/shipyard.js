// O estaleiro da carpintaria: barcos novos. O dono paga ao pedir, pesca-se com o velho enquanto se constrói, e o novo chega de manhã e fica no lugar dele.
import { safeNumber } from './save.js';

// days: dias de calendário até ficar pronto. says: o que muda (ver hulls.js).
export const BOATS = [
  { id: 'arte', icon: '🛥️', name: 'Arte nova', price: 1500000, days: 12, says: 'O casco gasta-se metade e anda mais 5%' },
  { id: 'dourado', icon: '🚤', name: 'Dourado novo', price: 1000000, days: 8, says: 'O casco gasta-se metade e anda mais 5%' },
  { id: 'cubas', icon: '🛶', name: 'Cubas novas', price: 300000, days: 4, says: 'As duas. Gastam-se metade e a ginga anda mais 10%' },
];
export const sayDays = (days) => (days === 1 ? '1 dia' : `${days} dias`);

/** today(): dias passados desde o princípio. onArrive(): chegou um barco novo. */
export function createShipyard({ hulls, today, onArrive, saved }) {
  const orders = {}; // dia em que cada um fica pronto
  for (const { id } of BOATS) {
    const ready = safeNumber(saved?.[id], 0, 1e6, null);
    if (ready !== null && !hulls.isNew(id)) orders[id] = ready;
  }
  const yard = {
    /** Dias que faltam; 0 se não está pedido. */
    left: (id) => (id in orders ? Math.max(1, orders[id] - today()) : 0),
    /** O dono paga e a obra começa. Cada barco faz-se uma vez só. */
    order({ id, price, days }, ledger) {
      if (id in orders || hulls.isNew(id) || ledger.cash < price) return false;
      ledger.ownerPays(price);
      orders[id] = today() + days;
      return true;
    },
    /** De manhã: entrega o que ficou pronto e dá as notícias: { arrived, coming }, '' se não há. */
    morning() {
      const ready = BOATS.filter(({ id }) => orders[id] <= today());
      for (const { id } of ready) {
        delete orders[id];
        hulls.renew(id, today());
      }
      if (ready.length) onArrive();
      const say = (boats, tell) => boats.map(tell).join(', ');
      const here = say(BOATS.filter(({ id }) => hulls.isNew(id) && hulls.since(id) === today()), ({ name }) => name.toLowerCase());
      const coming = say(BOATS.filter(({ id }) => id in orders), ({ id, name }) => `${name.toLowerCase()} (${sayDays(yard.left(id))})`);
      return { arrived: here && `Chegou do estaleiro: ${here}.`, coming: coming && `No estaleiro: ${coming}.` };
    },
    get state() { return { ...orders }; },
  };
  return yard;
}
