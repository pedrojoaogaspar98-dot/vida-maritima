// Testes das contas da faina. Correm com: node tests/ledger.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLedger } from '../js/ledger.js';

const TOTAL = 1000000;
const check = (sum) => {
  assert.equal(sum.dourado, 50000);
  assert.equal(sum.master, 100000);
  assert.equal(sum.clear, TOTAL - sum.fuel - sum.lanterns - sum.crates - sum.dourado - sum.master); // não sai mais nada da venda
  assert.equal(sum.crew + sum.owner + sum.repaid, sum.clear);
};

test('da venda só saem as despesas, os 5% do dourado e os 10% do mestre', () => {
  for (const night of [false, true]) {
    for (const men of [2, 4]) {
      const ledger = createLedger({ total: 11 }, null);
      ledger.openDay(night, men);
      ledger.burn(100);
      const sum = ledger.settle(TOTAL);
      check(sum);
      assert.equal(sum.men, 11 + 4 + men); // os das cubas continuam na divisão dos 40%
    }
  }
});
test('um jogo guardado antigo, com o valor combinado por pagar, já não o desconta', () => {
  const ledger = createLedger({ total: 11 }, { debt: 0, cash: 0, bill: { litres: 100, lanterns: 0, boxes: 0, cubas: 40000, winch: 13000, cubaMen: 4, sold: false } });
  check(ledger.settle(TOTAL));
  assert.ok(!('cubas' in ledger.state.bill) && !('winch' in ledger.state.bill));
});
