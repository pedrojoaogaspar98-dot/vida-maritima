// As peças do guincho da arte. Gastas, ele demora mais a pegar ou a fechar a rede, até se trocarem; nunca o avariam nem encravam o cabo.
import { createWear } from './wear.js';

// lasts: saídas ao mar que aguenta. slow: parte do tempo que o fecho demora a mais, já gasta. crank: s a mais para pegar.
const PARTS = [
  { id: 'nuts', icon: '🔩', name: 'Parafusos, porcas', short: 'parafusos', price: 3000, lasts: 14, slow: 0.02 },
  { id: 'filter', icon: '🧽', name: 'Filtro', price: 4000, lasts: 10, slow: 0.03 },
  { id: 'hoses', icon: '➰', name: 'Mangueiras', price: 6000, lasts: 18, slow: 0.04 },
  { id: 'exhaust', icon: '💨', name: 'Escape', price: 10000, lasts: 30, slow: 0.03 },
  { id: 'tank', icon: '🛢️', name: 'Depósito', price: 12000, lasts: 40, slow: 0.03 },
  { id: 'levers', icon: '🕹️', name: 'Alavancas', price: 12000, lasts: 36, slow: 0.03 },
  { id: 'battery', icon: '🔋', name: 'Bateria', price: 15000, lasts: 20, crank: 1 },
  { id: 'radiator', icon: '🌡️', name: 'Radiador', price: 18000, lasts: 30, slow: 0.04 },
  { id: 'starter', icon: '🔑', name: 'Arranque', price: 20000, lasts: 35, crank: 1 },
  { id: 'clutches', icon: '⚙️', name: 'Embraiagens', price: 25000, lasts: 28, slow: 0.06 },
  { id: 'pump', icon: '💉', name: 'Bomba injetora', price: 25000, lasts: 40, slow: 0.05 },
  { id: 'drums', icon: '🧵', name: 'Tambores', price: 30000, lasts: 45, slow: 0.06 },
  { id: 'diesel', icon: '🏭', name: 'Motor a gasóleo', price: 60000, lasts: 60, slow: 0.08 },
];
const NEW_WINCH = 180000; // Kz: traz as peças todas novas

export const createWinchParts = (saved) => createWear({ name: 'Guincho', parts: PARTS, price: NEW_WINCH }, saved);
