// Testes das contas da faina. Correm com: node tests/ledger.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TAIL_MEN, createLedger, fixedPay } from '../js/ledger.js';
import { crewFor } from '../js/roster.js';

const crew = (total) => ({ total, counts: crewFor(total) });
const sumOf = (list) => list.reduce((sum, n) => sum + n, 0);

test('as três partes, por ordem, sem sobrar nem faltar dinheiro', () => {
  for (const [total, boxes] of [[90000, 9], [1000000, 32], [2875000, 92], [5200000, 130]]) {
    for (const men of [15, 20, 25]) {
      const ledger = createLedger(crew(men), null);
      ledger.openDay(true);
      ledger.burn(100);
      ledger.caught(boxes, true);
      const sum = ledger.settle(total, boxes);
      assert.equal(sum.net, total - sumOf(sum.expenses.map(({ paid }) => paid)));
      assert.equal(sum.clear, sum.net - sumOf(Object.values(sum.rights)));
      assert.equal(sum.crew + sum.owner, sum.clear);
      assert.equal(sum.rights.master, Math.round(sum.net * 0.1));
      assert.equal(sum.rights.boatmen, Math.round(sum.net * 0.05));
      assert.equal(sum.rights.winch, boxes >= 30 ? Math.round(total / boxes) : 0);
      assert.equal(sum.managers, Math.round(sum.owner * 0.15));
      assert.equal(sum.officers, Math.round(sum.crew * 0.3));
      assert.equal(sum.each, Math.floor((sum.crew - sum.officers) / men));
      assert.equal(sum.income, sum.mine.rights + sum.mine.officers + sum.mine.man);
      assert.ok(Math.abs(sum.mine.rights * 2 - sum.rights.master) <= 1 && Math.abs(sum.mine.officers * 2 - sum.officers) <= 1);
    }
  }
});
test('homens da luz: a tabela do utilizador', () => {
  const pay = (boxes, men, lit = true, price = 30000) => fixedPay({ boxes, price, lit, men });
  assert.deepEqual([20, 30, 60, 120].map((boxes) => pay(boxes, 2).each), [3000, 4000, 6000, 9000]);
  assert.deepEqual([30, 60, 120].map((boxes) => pay(boxes, 4).light), [16000, 22000, 36000]);
  for (const boxes of [20, 30, 60, 120]) assert.ok(pay(boxes, 2, false).each < pay(boxes, 2).each); // fora da luz, menos
  for (const boxes of [20, 30, 60, 120]) assert.ok([1000, 2000].includes(pay(boxes, 2).winchman - pay(boxes, 2).each));
  assert.ok(pay(20, 2, true, 10000).each < 3000); // peixe barato: menos
});
test('os rabuteiros são gente de terra: recebem o mesmo, seja qual for a tripulação, e não entram na divisão', () => {
  const of = (men) => createLedger(crew(men), null).settle(1800000, 60, true);
  assert.equal(of(15).rights.tail, of(25).rights.tail);
  assert.equal(of(15).rights.tail, TAIL_MEN * 6000);
  assert.equal(of(15).men, 15);
});
test('só se paga o que se gastou, e uma vez', () => {
  const ledger = createLedger(crew(15), null);
  ledger.burn(50);
  assert.deepEqual(ledger.settle(500000, 20).expenses, [{ name: 'Combustível', amount: 50, paid: 15000 }]);
  assert.deepEqual(ledger.settle(500000, 20).expenses, []);
});
test('de dia não há lanternas, pilhas, gerador nem luzes', () => {
  for (let i = 0; i < 300; i += 1) {
    const ledger = createLedger(crew(15), null);
    ledger.openDay(false);
    const { lanterns, cells, generator, lamps, wires } = ledger.state.bill;
    assert.equal(lanterns + cells + generator + lamps + wires, 0);
  }
});
test('o peixe que morreu na luz conta pela maior parte das caixas', () => {
  const ledger = createLedger(crew(15), null);
  ledger.caught(40, true);
  ledger.caught(10, false);
  assert.equal(ledger.settle(1500000, 50).atLight, true);
  assert.equal(ledger.settle(1500000, 50).atLight, false);
  assert.equal(ledger.settle(1500000, 50, true).atLight, true); // lanço ainda a meio
});
test('a dívida nasce sem venda e paga-se antes da divisão', () => {
  const ledger = createLedger(crew(15), null);
  ledger.burn(300);
  ledger.closeDay();
  assert.equal(ledger.debt, 90000);
  const sum = ledger.settle(1500000, 50);
  assert.equal(sum.repaid, 90000);
  assert.equal(sum.crew + sum.owner + sum.repaid, sum.clear);
  assert.equal(ledger.debt, 0);
});
test('a venda que não chega para as despesas fica em dívida', () => {
  const ledger = createLedger(crew(15), null);
  ledger.burn(200);
  const sum = ledger.settle(40000, 4);
  assert.equal(sum.short, 20000);
  assert.equal(sum.income, 0);
  assert.equal(ledger.debt, 20000);
});
test('um jogo guardado antigo continua a abrir', () => {
  const ledger = createLedger(crew(15), { debt: 0, cash: 5, bill: { litres: 100, lanterns: 6000, boxes: 2, cubas: 40000, winch: 13000, sold: false } });
  const sum = ledger.settle(1000000, 30);
  assert.deepEqual(sum.expenses.map(({ paid }) => paid), [30000, 6000, 3000]);
  assert.ok(!('cubas' in ledger.state.bill) && !('winch' in ledger.state.bill));
  assert.deepEqual(createLedger(crew(15), ledger.state).state, ledger.state);
});
