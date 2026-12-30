// O motor da arte: as peças que se gastam com as saídas ao mar. Gasta, uma peça nunca o pára: ele bebe mais ou anda menos, até se trocar.
import { safeNumber } from './save.js';

// lasts: saídas ao mar que aguenta. thirst: parte do combustível que gasta a mais, já gasta. force: parte do andamento que se perde.
export const ENGINE_PARTS = [
  { id: 'plugs', icon: '⚡', name: 'Velas', price: 5000, lasts: 12, thirst: 0.05 },
  { id: 'line', icon: '➰', name: 'Mangueira', price: 5000, lasts: 18, thirst: 0.05 },
  { id: 'gaskets', icon: '⭕', name: 'Juntas', price: 6000, lasts: 24, thirst: 0.05 },
  { id: 'seals', icon: '🔘', name: 'Retentores', price: 6000, lasts: 24, force: 0.03 },
  { id: 'coil', icon: '🔌', name: 'Bobine e CDI', price: 15000, lasts: 30, thirst: 0.08 },
  { id: 'carburettor', icon: '💨', name: 'Carburador', price: 18000, lasts: 30, thirst: 0.1 },
  { id: 'propeller', icon: '🌀', name: 'Hélice', price: 20000, lasts: 20, force: 0.06 },
  { id: 'shafts', icon: '🔩', name: 'Eixos', price: 25000, lasts: 40, force: 0.05 },
  { id: 'gears', icon: '⚙️', name: 'Engrenagens', price: 35000, lasts: 45, force: 0.06 },
  { id: 'block', icon: '🧱', name: 'Bloco', price: 70000, lasts: 60, force: 0.08 },
];
export const NEW_ENGINE = 200000; // Kz: traz as peças todas novas
const TIRED = 0.5;                // parte da vida a partir da qual já se pode trocar

export function createEngine(saved) {
  const used = Object.fromEntries(ENGINE_PARTS.map(({ id }) => [id, Math.floor(safeNumber(saved?.[id], 0, 1e4, 0))]));
  const worn = ({ id, lasts }) => used[id] >= lasts;
  const share = (kind) => ENGINE_PARTS.reduce((sum, part) => sum + (worn(part) ? part[kind] ?? 0 : 0), 0);
  return {
    /** Acabou uma saída ao mar. */
    wear() { for (const { id } of ENGINE_PARTS) used[id] += 1; },
    /** Quanto resta de uma peça, de 0 a 1. */
    left: ({ id, lasts }) => Math.max(0, 1 - used[id] / lasts),
    canChange: ({ id, lasts }) => used[id] >= lasts * TIRED,
    /** Combustível que gasta, comparado com o motor bom. */
    get thirst() { return 1 + share('thirst'); },
    /** Parte do andamento que ainda dá. */
    get force() { return 1 - share('force'); },
    /** Está tudo por estrear? */
    get fresh() { return ENGINE_PARTS.every(({ id }) => used[id] === 0); },
    /** O dono compra uma peça, se o dinheiro dele chega. */
    change(part, ledger) {
      if (ledger.cash < part.price) return false;
      ledger.ownerPays(part.price);
      used[part.id] = 0;
      return true;
    },
    /** O dono compra um motor novo. */
    replace(ledger) {
      if (ledger.cash < NEW_ENGINE) return false;
      ledger.ownerPays(NEW_ENGINE);
      for (const { id } of ENGINE_PARTS) used[id] = 0;
      return true;
    },
    /** Notícia para o cartão da manhã; '' se está tudo bom. */
    get news() {
      const names = ENGINE_PARTS.filter(worn).map(({ name }) => (name === 'Bobine e CDI' ? 'bobine' : name.toLowerCase()));
      return names.length ? `Motor com peças gastas: ${names.join(', ')}.` : '';
    },
    get state() { return { ...used }; },
  };
}
