// Como se encontra o peixe, por ordem do que mais dá. De dia: a olho e, em segundo, à sonda. De noite: na luz, à sonda e, só de vez em quando, a olho.
// Cada saída tem a sua maneira; nunca se diz ao jogador, que descobre qual está a trabalhar. Só contas e números.

// ===== VALORES PARA AFINAR =====
/** Parte dos dias. olho: o costume; o resto é da sonda, que nesses dias mostra o que o olho não viu. */
export const DIAS = { olho: 0.8 };
/** Parte das noites em que manda uma só; ambas: vêm as duas boas; o resto, as duas falham. luar: o que passa da luz para a sonda na Lua Cheia, em que a luz chama pouco. */
export const NOITES = { luz: 0.52, sonda: 0.31, ambas: 0.07, luar: 0.2 };
/** Quando manda uma, parte das vezes em que a outra falha de todo; no resto, só vem fraca. */
export const FALHA = 0.4;
/** De dia. quiet: parte das vezes em que o cardume principal não dá sinal no mar; schools: cardumes que só a sonda apanha, em cada saída; hidden: parte dos cardumes novos que também só ela apanha;
 * birds: parte dos enganos que são aves; pace: ritmo dos sinais novos; patches: vezes o peixe espalhado do costume. */
export const DIA = {
  olho: { quiet: 0.1, schools: 1, hidden: 0.15, birds: 0.5, pace: 1.7, patches: 0.5 },
  sonda: { quiet: 0.5, schools: 3, hidden: 0.6, birds: 0.3, pace: 1.3, patches: 1 },
};
/** A sonda, de noite. schools e pace: como de dia; spare: parte das vezes em que há outro cardume ao largo da luz; thin: parte dos cardumes novos que são só peixe espalhado. */
export const SONDA = {
  forte: { schools: 3, pace: 1.4, spare: 1, thin: 0, patches: 1 },
  fraca: { schools: 1, pace: 0.7, spare: 0.3, thin: 0.5, patches: 1 },
  falha: { schools: 0, pace: 0.4, spare: 0, thin: 0.9, patches: 0.5 },
};
/** A luz das cubas. wait: vezes o tempo que demora; pull: parte do peixe que chama; 0, não chama nenhum. */
export const LUZ = { forte: { wait: 0.7, pull: 1 }, fraca: { wait: 1.6, pull: 0.35 }, falha: { wait: 1, pull: 0 } };
/** A olho, no escuro: s de sossego entre duas fervuras e s que cada uma dura. pace: ritmo dos cardumes novos, se não for o da sonda; seen: parte dos cardumes novos que se dão a ver; sonda: parte do alcance com que a sonda fica, se não for toda; OUVE: m a que se ouve a metade. */
export const ESCURO = {
  raro: { ritmo: { sossego: [80, 170], junta: [0, 0], ferve: [4, 7], fica: [0, 0] }, seen: 0.1 },
  resta: { ritmo: { sossego: [60, 130], junta: [0, 0], ferve: [5, 9], fica: [0, 0] }, seen: 0.85, pace: 0.35, sonda: 0.25 }, // noite sem sinal: patrulha longa, e é só com o que se conta
};
export const OUVE = 60;
// ===============================

/** Outro número de 0 a 1, tirado deste. */
const again = (lean, n) => { const r = Math.sin(lean * 7919.7 + n * 91.7) * 43758.5453; return r - Math.floor(r); };

/** Quem manda nesta noite: 'luz', 'sonda', 'ambas' ou 'nenhuma'. glare: luar, de 0 a 1. lights: há cubas com luz; sem elas, a vez da luz é da sonda. */
export function nightOf({ lean, glare = 0, lights = true }) {
  const ticket = again(lean, 1);
  const lamp = NOITES.luz - NOITES.luar * glare;
  const both = NOITES.luz + NOITES.sonda;
  if (ticket < lamp) return lights ? 'luz' : 'sonda';
  if (ticket < both) return 'sonda';
  return ticket < both + NOITES.ambas ? 'ambas' : 'nenhuma';
}

/** Como se encontra o peixe nesta saída. night: no escuro; lean: de 0 a 1, um por dia (ver clock.js). */
export function wayOf({ night, lean, glare, lights }) {
  if (!night) return { ...DIA[lean < DIAS.olho ? 'olho' : 'sonda'], spare: 0, thin: 0, eye: ESCURO.raro, ...LUZ.forte };
  const rules = nightOf({ lean, glare, lights });
  const other = again(lean, 2) < FALHA ? 'falha' : 'fraca';
  const strengthOf = (name) => (rules === 'nenhuma' ? 'falha' : rules === 'ambas' || rules === name ? 'forte' : other);
  const eye = ESCURO[rules === 'nenhuma' ? 'resta' : 'raro'];
  return { quiet: rules === 'nenhuma' ? 0 : 0.5, hidden: 1 - eye.seen, birds: 0, ...SONDA[strengthOf('sonda')], ...LUZ[strengthOf('luz')], ...(eye.pace && { pace: eye.pace }), eye };
}
