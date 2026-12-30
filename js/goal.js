// A meta do Mestre de Rapa: o dinheiro que tem de juntar até Capitão, em degraus. Os degraus são só para a barra do cartão da manhã.

/** need: Kz para chegar a este degrau. */
const RANKS = [
  { name: 'Grumete', need: 0 },
  { name: 'Marinheiro', need: 50000 },
  { name: 'Contramestre', need: 1000000 },
  { name: 'Mestre', need: 10000000 },
  { name: 'Capitão', need: 100000000 }, // essa carreira ainda não está aberta
];

/** O degrau em que se está e o próximo: { from, to, target, share }. share: parte do próximo que já se juntou; no último, to é null. */
export function rankOf(money) {
  const next = RANKS.findIndex(({ need }) => money < need);
  if (next < 0) {
    const { name, need } = RANKS.at(-1);
    return { from: name, to: null, target: need, share: 1 };
  }
  const at = Math.max(1, next);
  const { name, need } = RANKS[at];
  return { from: RANKS[at - 1].name, to: name, target: need, share: Math.max(0, money / need) };
}
