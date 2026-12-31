// O peixe: espécies, preço de cada uma, o que vem em cada lanço e o que está no dourado. Tudo se conta em caixas.
import { here } from './bases.js';
import { safeNumber } from './save.js';

export const BOX_KG = 25;      // kg de uma caixa
export const FULL_BOXES = 135; // caixas que cabem no dourado, com a maior das cubas
const SCATTERED = [5, 15];     // caixas do peixe espalhado, que só a sonda apanha

/** Tamanhos de cardume, tabela do utilizador. kg: antes das perdas; big: alto e cerrado, pesa a alar. */
const SIZES = [
  { id: 'pequeno', kg: [200, 600] },
  { id: 'normal', kg: [600, 1500] },
  { id: 'grande', kg: [1500, 2500], big: true },
  { id: 'pejado', kg: [2500, 4000], big: true },
];
/** Quantos calham de cada tamanho, conforme a saída (ver luck em clock.js). */
const ODDS = {
  fraca: [0.9, 0.1, 0, 0],
  normal: [0.35, 0.45, 0.15, 0.05],
  boa: [0.3, 0.45, 0.15, 0.1],
};

/**
 * price: Kz por caixa, do pior ao melhor dia. perKg: vende-se ao quilo, com negociação, e price é Kz por kg.
 * dryOnly: só serve para secar. often: quanto calha ser o peixe principal do lanço.
 * chance: parte dos lanços em que também vêm algumas caixas (some).
 */
export const SPECIES = [
  { id: 'miudo', name: 'Carapau pequenino', price: [8000, 14000], often: 12, dryOnly: true },
  { id: 'medio', name: 'Carapau médio', price: [24000, 33000], often: 30 },
  { id: 'grande', name: 'Carapau grande', price: [35000, 46000], often: 12 },
  { id: 'sardinha', name: 'Sardinha', price: [23000, 28000], often: 28 },
  { id: 'caxuxu', name: 'Caxuxu', price: [28000, 37000], often: 10 },
  { id: 'pescada', name: 'Pescada', price: [34000, 44000], often: 8 },
  { id: 'corvina', name: 'Corvina', price: [34000, 50000], chance: 0.18, some: [1, 4] },
  { id: 'garoupa', name: 'Garoupa', price: [36000, 52000], chance: 0.14, some: [1, 3] },
  { id: 'choco', name: 'Choco', price: [6200, 7800], perKg: true, chance: 0.2, some: [1, 3] },
  { id: 'peixao', name: 'Peixe grande', price: [2600, 3800], perKg: true, chance: 0.14, some: [1, 3] },
];

export const countBoxes = (boxes) => Object.values(boxes).reduce((sum, n) => sum + n, 0);
/** 1 → "1 caixa"; 12 → "12 caixas" */
export const sayBoxes = (n) => `${n} ${n === 1 ? 'caixa' : 'caixas'}`;

/** O peso de um cardume novo, em caixas, ou de peixe espalhado: { boxes, big }. zone: o que muda neste sítio (ver waters.js). */
export function weigh({ scattered, luck, zone }) {
  const pick = ([least, most]) => least + Math.random() * (most - least);
  if (scattered) return { boxes: pick(SCATTERED) * zone.fish, big: false };
  const [small, , , loaded] = ODDS[luck];
  const more = loaded > 0 ? zone.loaded : 0; // numa saída fraca não há pejados em lado nenhum
  const odds = [small - more, ...ODDS[luck].slice(1, 3), loaded + more];
  let ticket = Math.random();
  const { kg, big = false } = SIZES[Math.max(0, odds.findIndex((part) => (ticket -= part) < 0))];
  return { boxes: Math.min(SIZES.at(-1).kg[1], pick(kg) * zone.fish) / BOX_KG, big };
}

function pickMain(except) {
  const common = SPECIES.filter(({ often, id }) => often && id !== except).map((fish) => ({ ...fish, often: fish.often * (here.taste[fish.id] ?? 1) })); // cada praia tem o seu peixe
  let ticket = Math.random() * common.reduce((sum, { often }) => sum + often, 0);
  return common.find(({ often }) => (ticket -= often) < 0) ?? common[0];
}

/** Que peixe é: uma lista baralhada com a espécie de cada caixa. */
export function sortCatch(count) {
  const list = [];
  const add = (id, n) => { for (let i = 0; i < n && list.length < count; i++) list.push(id); };
  for (const { id, chance, some } of SPECIES) {
    // O peixe raro nunca passa de um terço do lanço.
    if (chance && Math.random() < chance) add(id, Math.min(Math.round(count / 3) - list.length, some[0] + Math.floor(Math.random() * (some[1] - some[0] + 1))));
  }
  const main = pickMain();
  add(main.id, Math.round((count - list.length) * (0.55 + Math.random() * 0.25)));
  add(pickMain(main.id).id, count);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** ['medio', 'medio', 'choco'] → "2 carapau médio, 1 choco" */
export function describe(boxes) {
  return SPECIES.filter(({ id }) => boxes[id] > 0).map(({ id, name }) => `${boxes[id]} ${name.toLowerCase()}`).join(', ');
}

/** O que está no dourado, em caixas de cada espécie. */
export function createCargo() {
  const boxes = {};
  return {
    boxes,
    /** As que a cuba da rapa leva (ver job.js); nunca mais do que cabe no dourado. */
    capacity: FULL_BOXES,
    get fish() { return countBoxes(boxes); },
    get room() { return Math.max(0, this.capacity - countBoxes(boxes)); },
    add(id) { boxes[id] = (boxes[id] ?? 0) + 1; },
    remove(id, n) { boxes[id] = Math.max(0, (boxes[id] ?? 0) - n); },
    restore(saved) {
      for (const { id } of SPECIES) {
        const n = Math.floor(safeNumber(saved?.[id], 0, this.room, 0));
        if (n) boxes[id] = n;
      }
    },
  };
}
