// A rapa de um dono posta no jogo: do que se diz dela (guincho velho, arte usada) ao estado das peças e dos cascos, e o contrário.
import { ESTADOS, ESTADO_GERAL } from './afinar.js';
import { EXTRAS, LACKS } from './offers.js';

const between = ([low, high]) => low + (high - low) * Math.random();
const NEW = ESTADOS.length - 1;
const HULLS = ['arte', 'dourado', 'cubas'];
const mean = (list) => list.reduce((sum, n) => sum + n, 0) / list.length;

/** O estado, de 0 a 3, de uma máquina ou de um casco. */
const levelOf = (value, key) => {
  const found = ESTADOS.findIndex((state) => value <= state[key]);
  return found < 0 ? NEW : found;
};

/** Quanto resta das peças de uma máquina, em média, de 0 a 1. */
export const leftOf = (machine) => mean(machine.parts.map(machine.left));

/** O estado geral de uma rapa, em número de ordem (ver ESTADO_GERAL): a média do guincho, do motor e da arte, menos o que lhe falta. É só isto que o mestre vê; o resto descobre a trabalhar nela. */
export function conditionOf({ winch, engine, arte, lacks }) {
  const score = mean([winch, engine, arte]) - ESTADO_GERAL.descePorFalta * lacks.length;
  return ESTADO_GERAL.nomes.findLastIndex(({ desde }) => score >= desde);
}
export const conditionName = (rapa) => ESTADO_GERAL.nomes[conditionOf(rapa)].nome;

export function createRapa({ engine, winch, hulls, parts, upgrades, faults, tanks, shipyard, ledger }) {
  const missing = {
    sewing: () => !parts.count('needles') || !parts.count('spools'),
    battery: () => !winch.left(winch.find('battery')),
    propeller: () => !engine.left(engine.find('propeller')),
    line: () => !engine.left(engine.find('line')),
    net: () => faults.net > 0,
  };
  return {
    /** Põe tudo como esta rapa vem. O que era do dono antigo fica com ele. */
    fit(rapa) {
      ledger.newOwner();
      shipyard.clear();
      tanks.reset();
      upgrades.set(rapa.extras);
      parts.reset();
      for (const [machine, id] of [[engine, 'engine'], [winch, 'winch']]) {
        const level = rapa[id];
        machine.use((part) => Math.round(part.lasts * between(ESTADOS[level].gasto)));
        if (level === NEW) upgrades.gain(id);
      }
      hulls.reset(Object.fromEntries(HULLS.map((id) => [id, 100 - Math.round(between(ESTADOS[rapa.arte].casco))])));
      faults.mend('net');
      faults.mend('winch');
      for (const id of rapa.lacks) {
        if (id === 'sewing') parts.take({ needles: parts.count('needles'), spools: parts.count('spools') });
        else if (id === 'net') faults.add('net');
        else {
          const machine = id === 'battery' ? winch : engine;
          machine.use((part, used) => (part.id === id ? part.lasts : used));
        }
      }
    },
    /** Como ela está agora, com as mesmas medidas de uma proposta. */
    read(rapa) {
      return {
        ...rapa,
        winch: levelOf(leftOf(winch), 'ate'),
        engine: levelOf(leftOf(engine), 'ate'),
        arte: levelOf(hulls.left('arte'), 'cascoAte'),
        lacks: Object.keys(LACKS).filter((id) => missing[id]()),
        extras: Object.keys(EXTRAS).filter(upgrades.has),
      };
    },
  };
}
