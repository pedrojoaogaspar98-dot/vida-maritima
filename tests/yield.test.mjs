// Testes do que rende um lanço. Correm com: node tests/yield.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESCALOES, FORA_DO_CARDUME, LANCO_MAXIMO, tierOf, yieldOf } from '../js/yield.js';

const mid = { top: 5, belly: 14 };
const at = (share, more) => ({ boxes: LANCO_MAXIMO * share, scattered: false, ...mid, ...more });
const place = { off: 0, radius: 50, sea: 25, luck: 0 };

test('a quantidade de peixe escolhe o escalão', () => {
  assert.deepEqual([0.05, 0.2, 0.5, 0.8, 1].map((share) => tierOf(at(share))), ['solto', 'ralo', 'medio', 'denso', 'denso']);
  assert.equal(tierOf(at(0.2, { scattered: true })), 'solto');
});
test('o centro dá o topo do escalão, a borda o fundo, e fora quase nada', () => {
  for (const share of [0.05, 0.2, 0.5, 0.8]) {
    const [low, high] = ESCALOES[tierOf(at(share))];
    assert.ok(Math.abs(yieldOf(at(share), place) - high * LANCO_MAXIMO) < 1e-9);
    assert.ok(Math.abs(yieldOf(at(share), { ...place, off: 48 }) - low * LANCO_MAXIMO) < 1e-9);
    assert.ok(yieldOf(at(share), { ...place, off: 51, luck: 1 }) <= FORA_DO_CARDUME[1] * LANCO_MAXIMO);
  }
});
test('colado ao fundo, à superfície ou com menos sorte rende menos, sem sair do escalão', () => {
  const best = yieldOf(at(0.5), place);
  for (const worse of [yieldOf(at(0.5, { belly: 24 }), place), yieldOf(at(0.5, { top: 1, belly: 4 }), place), yieldOf(at(0.5), { ...place, luck: 1 })]) {
    assert.ok(worse < best && worse >= ESCALOES.medio[0] * LANCO_MAXIMO);
  }
});
