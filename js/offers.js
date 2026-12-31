// As propostas: que rapas e que barcos aparecem ao mestre, conforme a fama e os lanços. Os números estão em afinar.js.
import { CARGA, PASSO_DA_CUBA, PROPOSTAS, RAPAS } from './afinar.js';
import { fameLevel } from './fame.js';
import { BASES } from './bases.js';

const OWNERS = ['Domingos Kiala', 'Manuel Cassule', 'Adão Miguel', 'Joaquim Neto', 'Bento Chipenda', 'Paulino Zua', 'António Capita', 'Tio Zeca', 'Simão Quintas', 'Mateus Lopes', 'Garcia Vunge', 'Francisco Dala', 'Tomás Kapita', 'Lourenço Muanza'];
/** O que pode faltar numa rapa fraca; ao mestre não se diz. net e engine: só faz sentido com essas peças gastas. */
export const LACKS = { sewing: 'agulhas e bobinas', battery: 'bateria do guincho', propeller: 'hélice em condições', line: 'mangueira do motor', net: 'conserto da rede' };
const OF_ENGINE = ['propeller', 'line'];
const OF_CUBAS = ['lights', 'deep'];
/** O que uma rapa boa pode trazer a mais (ver upgrades.js). */
export const EXTRAS = { sonar: 'sonda melhor', lights: 'luzes mais fortes', net: 'rede nova', deep: 'luz do fundo' };

const pick = (list, random) => list[Math.floor(random() * list.length)];
const shuffled = (list, random) => list.map((item) => [random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

/** Dono e base que ainda não estão em uso. taken: rapas e propostas que já há. */
function someone(taken, notHere, random) {
  const owner = pick(OWNERS.filter((name) => !taken.some((other) => other?.owner === name)), random);
  const base = pick(BASES.filter(({ id }) => id !== notHere && !taken.some((other) => other?.base === id)), random);
  return { owner, base: base.id };
}

/** Quem leva o peixe: { cubas: caixas de cada uma, a maior primeiro; dourado: tem-no?; cuba: caixas ao todo }. */
function transport(kind, random) {
  const [least, most] = [0, 1].map((i) => (range) => range[i] / PASSO_DA_CUBA);
  const size = (range) => (least(range) + Math.floor(random() * (most(range) - least(range) + 1))) * PASSO_DA_CUBA;
  const pair = () => [size(CARGA.cubaMaior), size(CARGA.cubaMenor)];
  const cubas = { uma: () => [size(CARGA.umaCuba)], duas: pair, dourado: () => [], completa: pair }[kind]();
  const dourado = kind === 'dourado' || kind === 'completa';
  return { cubas, dourado, cuba: dourado ? size(CARGA.dourado) : cubas.reduce((sum, n) => sum + n, 0) };
}

/** Uma rapa deste nível, diferente das que já há. notHere: a base onde se está. */
export function makeRapa(tier, { taken = [], notHere = null, date = 0, random = Math.random } = {}) {
  const kind = RAPAS[tier];
  const carries = transport(pick(kind.transporte, random), random);
  const engine = pick(kind.motor, random);
  const lacks = shuffled(Object.keys(LACKS), random).filter((id) => !(engine === 3 && OF_ENGINE.includes(id)) && !taken.some((other) => other?.lacks?.includes(id)));
  return {
    kind: 'rapa', tier, ...someone(taken, notHere, random),
    ...carries,
    winch: pick(kind.guincho, random), engine, arte: pick(kind.arte, random),
    lacks: kind.falta ? lacks.slice(0, 1) : [],
    extras: shuffled(Object.keys(EXTRAS), random).filter((id) => carries.cubas.length || !OF_CUBAS.includes(id)).slice(0, kind.extras),
    until: date + PROPOSTAS.diasDeValidade,
  };
}

/** Uma proposta de barco. O que se faz com ela é da fase seguinte. */
export const makeBoat = (taken, random = Math.random) => ({ kind: 'barco', ...someone(taken, null, random) });

/** As propostas com que um jogo novo começa: 1 ou 2, fracas e com faltas diferentes. */
export function firstOffers(random = Math.random) {
  const first = makeRapa(0, { random });
  if (random() >= PROPOSTAS.duasNoComeco) return [first];
  const second = makeRapa(0, { taken: [first], random });
  return [first, second];
}

/** A chance de um lanço bom trazer proposta. streak: lanços bons seguidos, com este. */
export const chanceOfOffer = (streak) => Math.min(PROPOSTAS.chanceMaxima, PROPOSTAS.chanceLanceBom + PROPOSTAS.maisPorSeguido * (streak - 1));

/** O nível da rapa que aparece a quem pesca bem: nunca acima do que a fama deixa. now: o da atual. */
export function tierFor(fame, streak, now, random = Math.random) {
  const best = Math.min(RAPAS.length - 1, fameLevel(fame));
  const least = Math.min(best, Math.max(best - 1, now));
  return streak >= PROPOSTAS.seguidosParaMelhor || random() < PROPOSTAS.chanceDaMelhor ? best : least;
}
