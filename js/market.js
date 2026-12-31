// O mercado na praia: a procura do dia, quem veio comprar, quanto paga cada um e o regateio do que se vende ao quilo.
import { BOX_KG, SPECIES } from './fish.js';

const clamp01 = (n) => Math.max(0, Math.min(1, n));
const mix = (a, b, k) => a + (b - a) * k;
const round = (n, step) => Math.round(n / step) * step;
const between = ([min, max]) => Math.round(mix(min, max, Math.random()));
const speciesOf = (id) => SPECIES.find((species) => species.id === id);

const FRESH = [0.35, 1];       // parte do intervalo de preço que o fresco paga, da procura mais fraca à mais forte
const NOBLE = ['grande', 'caxuxu', 'pescada', 'corvina', 'garoupa']; // o que os empresários procuram
const RAISE = 1.05;            // quanto sobe a oferta de cada vez que se pede mais
const REST = 0.9;             // ao quilo, o resto vai a menos do que a última oferta recusada
const PATIENCE = 2;            // h: por cada tantas de atraso, menos um comprador à espera
const LEAVING = ['estrangeiro', 'nacional', 'fresco', 'carros']; // por que ordem se vão embora; a seca fica sempre
const SECOND_BUYER = 0.9;      // o segundo comprador já sabe que o primeiro se foi embora

/**
 * Pela ordem do ecrã: de quem paga melhor a quem paga menos.
 * takes: caixas que cada um leva, no mínimo e no máximo; pays: parte do intervalo de preço, da procura mais
 * fraca à mais forte; less: Kz a menos por caixa; comes: quantas vezes aparece; wants: só estas espécies.
 */
const BUYERS = [
  { id: 'fresco', icon: '🧺', name: 'Peixaria de fresco', says: 'Paga bem, leva pouco', takes: [7, 16], pays: FRESH },
  { id: 'nacional', icon: '💼', name: 'Empresário nacional', says: 'Quer peixe de valor', takes: [8, 20], pays: [0.3, 1], comes: 0.55, wants: NOBLE },
  { id: 'estrangeiro', icon: '🌍', name: 'Empresário estrangeiro', says: 'Paga o melhor peixe', takes: [5, 14], pays: [0.6, 1], comes: 0.4, wants: NOBLE.slice(2) },
  { id: 'carros', icon: '🚚', name: 'Carros do fresco', says: 'Leva muito, baixa um pouco', takes: [80, 135], pays: FRESH, less: [600, 1600] },
  { id: 'seca', icon: '☀️', name: 'Peixaria de seca', says: 'Para secar: paga menos', takes: [30, 60], pays: [0, 0.2], dries: true },
];

/** Regateio de uma espécie vendida ao quilo. Só há dois interessados. */
function createHaggle({ price: [low, high] }, demand) {
  let limit = mix(low, high, clamp01(0.15 + 0.6 * demand + 0.25 * Math.random()));
  let pressed = 0; // vezes que se pediu mais depois da última palavra
  const open = () => round(limit * (0.84 + Math.random() * 0.07), 50);
  const haggle = {
    offer: open(),      // Kz por kg
    buyer: 1,           // 0: já ninguém quer
    says: 'Abre a conversa',
    /** Pede-se mais: sobe, dá a última palavra ou vai-se embora. */
    ask() {
      const next = round(haggle.offer * RAISE, 50);
      if (next <= limit) {
        haggle.offer = next;
        haggle.says = 'Está bem, sobe um pouco';
      } else if (pressed++ === 0) haggle.says = 'É a última palavra!';
      else if (haggle.buyer === 1) {
        limit *= SECOND_BUYER;
        pressed = 0;
        haggle.buyer = 2;
        haggle.offer = open();
        haggle.says = 'O primeiro desistiu. Este dá menos';
      } else {
        haggle.buyer = 0;
        haggle.says = 'Desistiram. Vai com o resto';
      }
    },
  };
  return haggle;
}

/** O dia de mercado: abre quando o dourado chega à beira com peixe. late: horas no mar para lá das que os homens aguentam bem. */
export function openMarket(late = 0) {
  const demand = Object.fromEntries(SPECIES.map(({ id }) => [id, Math.random()]));
  const came = BUYERS.filter(({ comes = 1 }) => Math.random() < comes);
  const gone = LEAVING.filter((id) => came.some((buyer) => buyer.id === id)).slice(0, Math.floor(late / PATIENCE));
  const buyers = came.filter(({ id }) => !gone.includes(id)).map((buyer) => ({
    ...buyer, left: between(buyer.takes), cut: buyer.less ? round(between(buyer.less), 100) : 0,
  }));
  const haggles = Object.fromEntries(SPECIES.filter(({ perKg }) => perKg).map((species) => [species.id, createHaggle(species, demand[species.id])]));

  /** Kz por caixa que este comprador dá; 0 se não quer. */
  function priceFor(buyer, { id, price: [low, high], perKg, dryOnly }) {
    if (perKg || (dryOnly && !buyer.dries) || (buyer.wants && !buyer.wants.includes(id))) return 0;
    // O miudinho só serve para secar: aí a seca paga o intervalo todo.
    const share = dryOnly ? demand[id] : mix(...buyer.pays, demand[id]);
    return Math.max(low, round(mix(low, high, share) - buyer.cut, 100));
  }

  return {
    buyers,
    /** Quantos já se tinham ido embora. */
    gone: gone.length,
    haggles,
    /** 0: fraca, 1: normal, 2: boa. */
    demandOf: (id) => Math.min(2, Math.floor(demand[id] * 3)),
    /** O que o comprador leva destas caixas, do que paga melhor ao pior: { lines: [{ id, n, price }], count, total }. */
    offer(buyer, boxes) {
      let { left } = buyer;
      const lines = SPECIES.filter(({ id }) => boxes[id] > 0)
        .map((species) => ({ id: species.id, price: priceFor(buyer, species) }))
        .filter(({ price }) => price > 0)
        .sort((a, b) => b.price - a.price)
        .map(({ id, price }) => {
          const n = Math.min(left, boxes[id]);
          left -= n;
          return { id, n, price };
        })
        .filter(({ n }) => n > 0);
      return {
        lines,
        count: lines.reduce((sum, { n }) => sum + n, 0),
        total: lines.reduce((sum, { n, price }) => sum + n * price, 0),
      };
    },
    /** Kz por estas caixas, ao preço por quilo que está na mesa. */
    haggleTotal: (id, n) => haggles[id].offer * BOX_KG * n,
    /** O que já ninguém quer, ao preço mais baixo de cada espécie: { lines: [{ id, n, price }], count, total }. */
    rest(boxes) {
      const lines = SPECIES.filter(({ id }) => boxes[id] > 0).map(({ id, price: [low], perKg }) => ({
        id, n: boxes[id], price: perKg ? round(Math.min(low, haggles[id].offer * REST), 50) * BOX_KG : low,
      }));
      return { lines, count: lines.reduce((sum, { n }) => sum + n, 0), total: lines.reduce((sum, { n, price }) => sum + n * price, 0) };
    },
    /** Ainda há quem queira alguma coisa? */
    wanted(boxes) {
      return buyers.some((buyer) => this.offer(buyer, boxes).count > 0)
        || Object.entries(haggles).some(([id, { buyer }]) => boxes[id] > 0 && buyer > 0);
    },
    /** A meio do intervalo: por quanto costuma ir o quilo. */
    usual: (id) => round(mix(...speciesOf(id).price, 0.5), 100),
  };
}
