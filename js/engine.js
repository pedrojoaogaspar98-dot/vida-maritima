// O motor da arte: as peças que se gastam com as saídas ao mar. Gasta, uma peça nunca o pára: ele bebe mais ou anda menos, até se trocar.
import { createWear } from './wear.js';

// lasts: saídas ao mar que aguenta. thirst: parte do combustível que gasta a mais, já gasta. force: parte do andamento que se perde.
const PARTS = [
  { id: 'plugs', name: 'Velas', price: 5000, lasts: 12, thirst: 0.05 },
  { id: 'line', name: 'Mangueira', price: 5000, lasts: 18, thirst: 0.05 },
  { id: 'gaskets', name: 'Juntas', price: 6000, lasts: 24, thirst: 0.05 },
  { id: 'seals', name: 'Retentores', price: 6000, lasts: 24, force: 0.03 },
  { id: 'coil', name: 'Bobine e CDI', price: 15000, lasts: 30, thirst: 0.08 },
  { id: 'carburettor', name: 'Carburador', price: 18000, lasts: 30, thirst: 0.1 },
  { id: 'propeller', name: 'Hélice', price: 20000, lasts: 20, force: 0.06 },
  { id: 'shafts', name: 'Eixos', price: 25000, lasts: 40, force: 0.05 },
  { id: 'gears', name: 'Engrenagens', price: 35000, lasts: 45, force: 0.06 },
  { id: 'block', name: 'Bloco', price: 70000, lasts: 60, force: 0.08 },
];
const NEW_ENGINE = 200000; // Kz: traz as peças todas novas

export const createEngine = (saved) => createWear({ parts: PARTS, price: NEW_ENGINE }, saved);
