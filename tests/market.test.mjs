// node tests/market.test.mjs: a venda na praia, as palavras da quantidade e o rumor.
import assert from 'node:assert/strict';
import test from 'node:test';
import { sayLoad } from '../js/fish.js';
import { FULL, THIN, crowdAt, openMarket } from '../js/market.js';
import { createRumour } from '../js/rumour.js';

const sum = (deals) => deals.reduce((all, { boxes }) => all + boxes, 0);
const average = (from, n = 400) => Array.from({ length: n }, () => openMarket(from).agreed).reduce((a, b) => a + b) / n;

test('vende-se sempre tudo, com 1 a 20 caixas por peixeira e 15 ou mais por carro', () => {
  for (let total = 1; total <= 160; total++) {
    for (const hour of [3, 7, 14, 23, 30]) {
      const { deals, people, first, offer, agreed, total: paid } = openMarket({ boxes: { medio: total - Math.floor(total / 4), grande: Math.floor(total / 4) }, hour, age: 1 });
      assert.equal(sum(deals), total);
      for (const { car, boxes } of deals) assert.ok(car ? boxes >= 15 : boxes >= 1 && boxes <= 20, `${total}: ${car} ${boxes}`);
      assert.ok(deals.length <= people && people >= 5 && people <= 14);
      assert.ok(offer < agreed && agreed <= first);
      assert.equal(paid, agreed * total);
    }
  }
});

test('os carros levam mais do que as peixeiras, com muito peixe', () => {
  for (let i = 0; i < 200; i++) {
    const { deals } = openMarket({ boxes: { grande: 100 }, hour: 7, age: 1 });
    assert.ok(sum(deals.filter(({ car }) => car)) > sum(deals.filter(({ car }) => !car)));
  }
});

test('a meia-lua enche com a hora e com a chamada', () => {
  assert.ok(crowdAt(7, 60) >= FULL);
  assert.ok(crowdAt(2, 5) < THIN);
  assert.ok(crowdAt(2, 100) > crowdAt(2, 5) + 0.3);
  assert.equal(crowdAt(26, 20), crowdAt(2, 20));
});

test('peixe grande e fresco vale mais; cansado, ou com pouca gente, menos', () => {
  const good = average({ boxes: { grande: 40 }, hour: 7, age: 1 });
  assert.ok(good > average({ boxes: { grande: 40 }, hour: 7, age: 9 }));
  assert.ok(good > average({ boxes: { grande: 40 }, hour: 2, age: 1 }));
  assert.equal(openMarket({ boxes: { grande: 40 }, hour: 7, age: 1 }).talk, 'disputa');
  assert.equal(openMarket({ boxes: { miudo: 40 }, hour: 7, age: 1 }).talk, 'queda');
  assert.equal(openMarket({ boxes: { medio: 10 }, hour: 2, age: 1 }).talk, 'fraca');
});

test('a quantidade diz-se a olho, sem números exatos', () => {
  const said = (share) => sayLoad(Math.round(115 * share), 115);
  assert.deepEqual([0.17, 0.4, 0.5, 0.85, 1].map(said), ['uma esteira', 'uma esteira avança', 'meio dourado', 'quase um dourado', 'um dourado']);
  assert.equal(sayLoad(5, 115), 'umas cinco caixas');
  assert.equal(sayLoad(30, 60, [60]), 'meia cuba');
  assert.equal(sayLoad(58, 60, [60]), 'cuba cheia');
  assert.equal(sayLoad(70, 70, [40, 30]), 'duas cubas cheias');
  for (let n = 1; n < 170; n++) assert.ok(!/\d/.test(sayLoad(n, 115)));
});

test('do peixe vendido nasce o que se conta no dia seguinte', () => {
  const rumour = createRumour();
  rumour.caught({ x: -6, z: -0.1 }, 8);
  assert.equal(rumour.age(11), 3);
  rumour.call(60);
  assert.equal(rumour.age(12), 0);
  assert.equal(rumour.told, null);
  rumour.endDay();
  assert.deepEqual(rumour.told, { much: true, miles: 6, sector: 2 });
  assert.deepEqual(createRumour(JSON.parse(JSON.stringify(rumour.state))).told, rumour.told);
  rumour.endDay();
  assert.equal(rumour.told, null);
});
