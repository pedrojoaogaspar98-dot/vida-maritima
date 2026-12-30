// Material que o mestre pede e o dono paga, com a parte dele das vendas. Fica para sempre: preços e o que cada um muda na faina.
// counter: o balcão da Loja onde se vende (ver shop.js). A rede nova não se vende: forma-se com as peças (ver parts.js).

export const UPGRADES = [
  { id: 'winch', counter: 'winch', icon: '🪢', name: 'Peças do guincho', says: 'Fecha a rede mais depressa e encrava menos', price: 45000 },
  { id: 'engine', counter: 'engine', icon: '⚙️', name: 'Revisão do motor', says: 'Gasta menos 30% de combustível', price: 60000 },
  { id: 'lights', counter: 'lights', icon: '💡', name: 'Luzes mais fortes', says: 'De noite, o peixe junta-se mais depressa', price: 75000 },
  { id: 'sonar', counter: 'engine', icon: '📟', name: 'Sonda melhor', says: 'Apanha o peixe de mais longe', price: 90000 },
  { id: 'deep', counter: 'lights', icon: '🔦', name: 'Luz do fundo', says: 'Debaixo de água, na escura junta o peixe e fá-lo subir', price: 150000 },
  { id: 'net' },
];

export function createUpgrades(saved) {
  const owned = new Set(UPGRADES.map(({ id }) => id).filter((id) => Array.isArray(saved) && saved.includes(id)));
  const pick = (id, better, normal) => (owned.has(id) ? better : normal);
  return {
    has: (id) => owned.has(id),
    /** O dono compra, se ainda não há e o dinheiro dele chega. Devolve se comprou. */
    buy(id, ledger) {
      const { price } = UPGRADES.find((upgrade) => upgrade.id === id);
      if (owned.has(id) || ledger.cash < price) return false;
      ledger.ownerPays(price);
      owned.add(id);
      return true;
    },
    /** Já se tem, sem o comprar feito. */
    gain(id) { owned.add(id); },
    get state() { return [...owned]; },
    /** Quanto se gasta de combustível, comparado com o normal. */
    get thirst() { return pick('engine', 0.7, 1); },
    /** m a que a sonda apanha o peixe. */
    get reach() { return pick('sonar', 55, 42); },
    /** Quanto demora a luz a juntar o peixe, comparado com o normal. */
    get luring() { return pick('lights', 0.65, 1); },
    /** Junta aos efeitos da tripulação (ver roster.js) os do guincho e da rede nova. */
    improve(effects) {
      const [tears, jams] = [pick('net', 0.5, 1), pick('winch', 0.5, 1)];
      const { amurada, ponta, argolas } = effects.risks;
      return {
        ...effects,
        purseTime: effects.purseTime * pick('winch', 0.8, 1),
        risks: { amurada: amurada * tears, coca: tears, ponta: ponta * tears, argolas: argolas * tears, guincho: jams, alagem: tears },
      };
    },
  };
}
