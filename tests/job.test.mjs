// Testes da fase Mestre de Rapa: fama, propostas, pedidos ao dono e a meta. Correm com: node tests/job.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARGA, FAMA, META_SAIR_DAS_RAPAS, PEDIDOS, PROPOSTAS, RAPAS, RESPEITO } from '../js/afinar.js';
import { chanceOfYes } from '../js/asking.js';
import { fameLevel, worthOf } from '../js/fame.js';
import { firstOffers, makeRapa, tierFor } from '../js/offers.js';
import { createJob } from '../js/job.js';
import { conditionName, conditionOf } from '../js/rapa.js';

/** Um mestre já a trabalhar na primeira rapa. */
function hired(more = {}) {
  const world = { day: 1, money: 0, base: 'ilha', ...more };
  const job = createJob({ saved: undefined, date: () => world.day, here: () => world.base, money: () => world.money });
  const start = job.offers.length;
  job.hire(job.offers[0]);
  world.base = job.rapa.base;
  return { job, world, start };
}
const same = (a, b) => ['lacks', 'cubas', 'dourado', 'winch', 'engine', 'arte'].every((key) => String(a[key]) === String(b[key]));

test('um jogo novo começa sem rapa, com 1 ou 2 propostas fracas e diferentes', () => {
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const offers = firstOffers();
    seen.add(offers.length);
    for (const { tier, cuba, cubas, dourado, winch, lacks } of offers) {
      assert.equal(tier, 0);
      assert.ok(winch === 0 && lacks.length === 1);
      assert.notEqual(dourado, cubas.length > 0); // ou dourado, ou cubas
      assert.equal(cuba, dourado ? CARGA.dourado[0] : cubas.reduce((sum, n) => sum + n, 0));
      for (const n of cubas) assert.ok(n >= 30 && n <= 60);
    }
    if (offers[1]) assert.ok(!same(...offers) && offers[0].lacks[0] !== offers[1].lacks[0] && offers[0].base !== offers[1].base && offers[0].owner !== offers[1].owner);
  }
  assert.deepEqual([...seen].sort(), [1, 2]);
  assert.equal(createJob({ date: () => 0, here: () => 'ilha', money: () => 0 }).rapa, null);
});
test('a fama sobe mais com a cuba cheia e desce com estragos', () => {
  assert.ok(worthOf(60, 60).fame > worthOf(24, 60).fame && worthOf(24, 60).fame > worthOf(12, 60).fame);
  assert.equal(worthOf(3, 60).fame, FAMA.sobeLanceFraco);
  assert.ok(worthOf(12, 60, true).fame < 0);
  assert.ok(worthOf(30, 60).fame > worthOf(30, 135).fame);
});
test('lanços bons seguidos trazem propostas, cada vez melhores, e nunca acima da fama', () => {
  let later = 0;
  for (let i = 0; i < 60; i++) {
    const { job, world } = hired();
    for (let n = 0; n < 40; n++) {
      if (n % 2 === 0) world.day += 1;
      job.morning();
      const offer = job.lance(job.rapa.cuba, false);
      if (!offer) continue;
      assert.ok(offer.tier <= fameLevel(job.fame));
      assert.notEqual(offer.base, world.base);
      later = Math.max(later, offer.tier);
    }
    assert.ok(job.offers.length > 0);
  }
  assert.equal(later, RAPAS.length - 1);
  for (let i = 0; i < 100; i++) assert.equal(tierFor(0, 50, 0), 0);
});
test('um lanço mau ou um estrago arrefece as propostas durante uns dias', () => {
  for (const [boxes, harmed, days] of [[0, false, PROPOSTAS.diasFriosLanceFraco], [60, true, PROPOSTAS.diasFriosEstrago]]) {
    const { job, world } = hired();
    job.lance(boxes, harmed);
    for (let i = 0; i < 200; i++) assert.equal(job.lance(job.rapa.cuba, false), null);
    world.day += days;
    let came = null;
    for (let i = 0; i < 200 && !came; i++) came = job.lance(job.rapa.cuba, false);
    assert.ok(came);
  }
});
test('procurar sem ter pescado bem só dá rapas do mesmo nível ou piores, uma vez por dia', () => {
  const { job, world } = hired();
  for (let i = 0; i < 300; i++) {
    world.day += 1;
    job.morning();
    const found = job.search();
    if (found) assert.ok(found.tier <= job.rapa.tier);
    assert.equal(job.search(), null);
  }
});
test('uma rapa completa tem dourado e cubas, e só aparece com boa fama', () => {
  for (let i = 0; i < 200; i++) {
    for (const tier of [0, 1]) {
      const { dourado, cubas } = makeRapa(tier);
      assert.ok(!(dourado && cubas.length));
    }
    const { dourado, cubas, extras } = makeRapa(3);
    assert.ok(dourado && cubas.length === 2);
    const bare = makeRapa(2);
    if (!bare.cubas.length) assert.ok(!bare.extras.includes('lights') && !bare.extras.includes('deep'));
    assert.equal(extras.length, 2);
  }
});
test('o estado geral é uma de quatro palavras e segue o equipamento', () => {
  const words = [0, 1, 2, 3].map((tier) => new Set(Array.from({ length: 300 }, () => conditionName(makeRapa(tier)))));
  assert.deepEqual([...words[0]].sort(), ['Normal', 'Ruim']);
  assert.ok(!words[1].has('Novo'));
  assert.deepEqual([...words[3]], ['Novo']);
  const at = (level, lacks = []) => conditionOf({ winch: level, engine: level, arte: level, lacks });
  assert.deepEqual([0, 1, 2, 3].map((level) => at(level)), [0, 1, 2, 3]);
  assert.ok(at(1, ['net']) < at(1));
});
test('pedir o que já há: nunca se compra, e repetir é insistir', () => {
  for (let i = 0; i < 50; i++) {
    const { job } = hired();
    const before = job.respect;
    assert.equal(job.ask('x', { price: 2000, need: 1, have: 'ja', cash: 1e9 }).yes, false);
    assert.equal(job.respect, before);
    job.ask('x', { price: 2000, need: 1, have: 'ja', cash: 1e9 });
    assert.equal(job.respect, before - RESPEITO.desceInsistir);
  }
});
test('mudar de rapa: a fama e o respeito vão com o mestre', () => {
  const { job } = hired();
  while (!job.offers.length) job.lance(job.rapa.cuba, false);
  const { fame, respect } = job;
  assert.ok(job.respect > RESPEITO.inicio);
  job.hire(job.offers[0]);
  assert.equal(job.respect, respect);
  assert.equal(job.fame, fame);
});
test('o dono aceita umas vezes e recusa outras; o que falta pesa mais do que a melhoria cara', () => {
  const answers = { yes: 0, no: 0 };
  for (let i = 0; i < 400; i++) {
    const { yes, words } = hired().job.ask('velas', { price: 5000, need: 0.7, cash: 1e6 });
    assert.ok(words.length > 3);
    answers[yes ? 'yes' : 'no'] += 1;
  }
  assert.ok(answers.yes > 100 && answers.no > 50, JSON.stringify(answers));
  const [worn, luxury] = [{ need: 1, price: 5000 }, { need: 0.1, price: 90000 }].map((item) => chanceOfYes({ fame: 0, respect: 20, ...item }));
  assert.ok(worn > 0.6 && luxury < 0.15);
  assert.ok(chanceOfYes({ fame: 90, respect: 80, need: 0.1, price: 90000 }) > 0.4);
});
test('aceite gasta respeito, insistir baixa-o, e sem dinheiro o dono recusa', () => {
  const { job, world } = hired();
  const before = job.respect;
  const item = { price: 5000, need: 1, cash: 0 };
  assert.equal(job.ask('a', item).yes, false);
  assert.equal(job.respect, before);
  assert.equal(job.ask('a', { ...item, cash: 1e6 }).yes, false);
  assert.equal(job.respect, before - RESPEITO.desceInsistir);
  world.day += PEDIDOS.diasParaRepetir;
  let tries = 0;
  while (!job.ask('b' + tries, { ...item, cash: 1e6 }).yes) tries += 1;
  assert.ok(job.respect < before - RESPEITO.desceInsistir);
});
test('com 100 milhões aparecem barcos e acabam as rapas', () => {
  const { job, world } = hired();
  while (job.offers.length < 2) job.lance(job.rapa.cuba, false);
  world.money = META_SAIR_DAS_RAPAS - 1;
  job.morning();
  assert.equal(job.boats, false);
  world.money += 1;
  job.morning();
  assert.ok(job.boats && job.honour && !job.canSearch);
  for (let i = 0; i < 300; i++) job.lance(job.rapa.cuba, false);
  assert.ok(job.offers.length > 1 && job.offers.every(({ kind }) => kind === 'barco'));
  world.day += 100;
  job.morning();
  const copy = createJob({ saved: JSON.parse(JSON.stringify(job.state)), date: () => world.day, here: () => 'ilha', money: () => 0 });
  assert.deepEqual(copy.state, job.state);
});
test('quem já jogava continua com uma rapa', () => {
  const job = createJob({ old: 'soyo', date: () => 9, here: () => 'soyo', money: () => 5 });
  assert.equal(job.rapa.cuba, 135);
  assert.equal(job.offers.length, 0);
});
