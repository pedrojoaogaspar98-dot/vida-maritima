// O trabalho do mestre: para que dono trabalha, a fama, o respeito, as propostas à espera e os pedidos já feitos. Só contas, sem ecrã.
import { FAMA, META_SAIR_DAS_RAPAS, PEDIDOS, PROPOSTAS, RAPAS, RESPEITO } from './afinar.js';
import { chanceOfYes, creditFor, reasonFor, reply } from './asking.js';
import { fameName, gradeOf, keepIn, respectName, worthOf } from './fame.js';
import { EXTRAS, LACKS, chanceOfOffer, firstOffers, makeBoat, makeRapa, tierFor } from './offers.js';
import { findBase } from './bases.js';
import { safeNumber } from './save.js';

const OLD_RAPA = { kind: 'rapa', tier: 1, owner: 'Tio Zeca', cuba: 135, dourado: true, cubas: [45, 35] }; // de quem já jogava antes de haver donos
const LONG_AGO = -1000; // dia

/** Uma proposta ou rapa guardada, ou null se está estragada. */
function safeOffer(saved) {
  if (typeof saved?.owner !== 'string' || !findBase(saved.base)) return null;
  if (saved.kind === 'barco') return { kind: 'barco', owner: saved.owner, base: saved.base };
  const level = (n) => Math.floor(safeNumber(n, 0, 3, 0));
  const cubas = Array.isArray(saved.cubas) ? saved.cubas.slice(0, 2).map((n) => Math.floor(safeNumber(n, 10, 135, 40))) : [];
  const dourado = saved.dourado === true || !cubas.length;
  const known = (list, all) => (Array.isArray(list) ? list.filter((id) => id in all) : []);
  return {
    kind: 'rapa', owner: saved.owner, base: saved.base,
    tier: Math.min(RAPAS.length - 1, level(saved.tier)), cubas, dourado,
    cuba: dourado ? Math.floor(safeNumber(saved.cuba, 10, 135, 115)) : cubas.reduce((sum, n) => sum + n, 0),
    winch: level(saved.winch), engine: level(saved.engine), arte: level(saved.arte),
    lacks: known(saved.lacks, LACKS), extras: known(saved.extras, EXTRAS), until: safeNumber(saved.until, 0, 1e6, 0),
  };
}

/**
 * saved: o que se guardou, ou undefined. old: a base de um jogo guardado antes de haver donos, ou null num jogo novo.
 * date(): dias passados. here(): a base onde se está. money(): Kz juntos pelo jogador.
 */
export function createJob({ saved, old = null, date, here, money, random = Math.random }) {
  let fame = safeNumber(saved?.fame, 0, 100, FAMA.inicio);
  let respect = safeNumber(saved?.respect, 0, 100, RESPEITO.inicio);
  let rapa = saved ? safeOffer(saved.rapa) : old && { ...OLD_RAPA, base: old };
  let offers = Array.isArray(saved?.offers) ? saved.offers.map(safeOffer).filter(Boolean) : [];
  let streak = Math.floor(safeNumber(saved?.streak, 0, 1e4, 0));  // lanços bons seguidos
  let coldUntil = safeNumber(saved?.coldUntil, 0, 1e6, 0);        // dia em que voltam as propostas
  let searched = safeNumber(saved?.searched, LONG_AGO, 1e6, LONG_AGO);
  let unseen = Math.floor(safeNumber(saved?.unseen, 0, 9, 0));    // propostas que ainda não se viram
  let boats = saved?.boats === true;                              // já se chegou à meta
  let honour = saved?.honour === true;                            // e falta mostrar a primeira proposta de barco
  const asked = {};                                               // dia da última recusa de cada pedido
  for (const [id, day] of Object.entries(saved?.asked ?? {})) if (Number.isFinite(day)) asked[id] = day;

  if (!rapa && !offers.length) offers = firstOffers(random);

  const taken = () => [rapa, ...offers];
  const add = (offer) => {
    offers.push(offer);
    unseen += 1;
    return offer;
  };
  const change = (more) => {
    fame = keepIn(fame + more.fame);
    respect = keepIn(respect + more.respect);
  };
  const cool = (days) => {
    streak = 0;
    coldUntil = Math.max(coldUntil, date() + days);
  };
  /** Atingida a meta, as rapas deixam de aparecer e chega o primeiro barco. */
  function check() {
    if (boats || !rapa || money() < META_SAIR_DAS_RAPAS) return;
    boats = honour = true;
    unseen = 0;
    offers = [];
    add(makeBoat([rapa], random));
  }
  const attract = () => {
    if (date() < coldUntil || random() >= chanceOfOffer(streak)) return null;
    if (boats) return offers.length < PROPOSTAS.maximoBarcos ? add(makeBoat(taken(), random)) : null;
    if (offers.length >= PROPOSTAS.maximoAbertas) return null;
    return add(makeRapa(tierFor(fame, streak, rapa.tier, random), { taken: taken(), notHere: here(), date: date(), random }));
  };

  const job = {
    get rapa() { return rapa; },
    get offers() { return offers; },
    get fame() { return fame; },
    get fameName() { return fameName(fame); },
    get respect() { return respect; },
    get respectName() { return respectName(respect); },
    get streak() { return streak; },
    get cold() { return date() < coldUntil; },
    get unseen() { return unseen; },
    seen() { unseen = 0; },
    get boats() { return boats; },
    /** A primeira proposta de barco ainda não se mostrou. */
    get honour() { return honour; },
    honoured() { honour = false; },
    check,

    /** Acabou um lanço. boxes: caixas que entraram no dourado. harmed: rasgou-se a rede ou avariou-se o guincho. Devolve a proposta que trouxe, ou null. */
    lance(boxes, harmed) {
      if (!rapa) return null;
      change(worthOf(boxes, rapa.cuba, harmed));
      check();
      const grade = gradeOf(boxes, rapa.cuba);
      if (harmed) cool(PROPOSTAS.diasFriosEstrago);
      else if (grade === 'fraco') cool(PROPOSTAS.diasFriosLanceFraco);
      else if (grade === 'bom') {
        streak += 1;
        return attract();
      }
      return null;
    },
    /** Bateu-se com o barco ou encalhou-se. */
    bang() {
      change({ fame: -FAMA.desceBatida, respect: -RESPEITO.desceBatida });
      cool(PROPOSTAS.diasFriosEstrago);
    },
    /** De manhã: tiram-se as propostas que já passaram do prazo. */
    morning() {
      check();
      if (rapa) offers = offers.filter(({ kind, until }) => kind === 'barco' || until > date());
      unseen = Math.min(unseen, offers.length);
    },
    refuse(offer) { offers = offers.filter((other) => other !== offer); },
    /** Começa a trabalhar para este dono. A fama e o respeito vão com o mestre: os feitos ficam registados. */
    hire(offer) {
      job.refuse(offer);
      if (!rapa) offers = []; // as outras do começo eram para quem não tinha trabalho
      rapa = offer;
      offers = offers.filter(({ base }) => base !== offer.base);
      for (const id of Object.keys(asked)) delete asked[id];
      unseen = 0;
    },
    get canSearch() { return !boats && date() - searched >= PROPOSTAS.diasEntreProcuras && offers.length < PROPOSTAS.maximoAbertas; },
    /** O mestre procura rapa por ele. Sem ter pescado bem, só encontra igual à que tem ou pior. */
    search() {
      if (!job.canSearch) return null;
      searched = date();
      if (job.cold || random() >= PROPOSTAS.chanceDeEncontrar) return null;
      const tier = tierFor(fame, streak, rapa.tier, random);
      const found = makeRapa(streak >= PROPOSTAS.seguidosParaProcurar ? tier : Math.min(tier, rapa.tier), { taken: taken(), notHere: here(), date: date(), random });
      offers.push(found);
      return found;
    },

    /** Pedir uma coisa ao dono. need: a falta que faz, de 0 a 1. have: já há ou já se pediu, e então não se compra (ver as respostas em asking.js). cash: Kz que ele tem para o barco. Devolve { yes, words }. */
    ask(id, { price, need, have = false, cash }) {
      if (id in asked && date() - asked[id] < PEDIDOS.diasParaRepetir) {
        respect = keepIn(respect - RESPEITO.desceInsistir);
        return { yes: false, words: reply('insistir', random) };
      }
      if (!have && cash >= price && random() < chanceOfYes({ fame, respect, need, price })) {
        respect = keepIn(respect - creditFor(price));
        delete asked[id];
        return { yes: true, words: reply('sim', random) };
      }
      asked[id] = date();
      return { yes: false, words: reply(have || reasonFor({ need, price, cash }), random) };
    },

    get state() { return { fame, respect, rapa, offers, streak, coldUntil, searched, unseen, boats, honour, asked: { ...asked } }; },
  };
  return job;
}
