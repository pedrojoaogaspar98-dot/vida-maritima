// Testes do que rende um lanço. Correm com: node tests/yield.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ESCALOES, FORA_DO_CARDUME, LANCO_MAXIMO, depthFactor, tierOf, yieldOf } from '../js/yield.js';

globalThis.document = { getElementById: () => null }; // o jogo lê a página ao arrancar
const { ringDrift } = await import('../js/current.js');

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
test('a fundura da nuvem contra os 26 m da rede', () => {
  const sea = 40;
  const factor = (top, belly, depth = sea) => depthFactor({ top, belly }, depth);
  assert.equal(factor(5, 20), 1);
  assert.equal(factor(20, 26), 0.5);
  assert.equal(factor(0, 5), 0.5);
  assert.ok(factor(27, 35) <= 0.1 && depthFactor({ top: 27, belly: 35 }, sea, 1) === 0);
  assert.ok(Math.abs(factor(10, 30) - (0.5 + 0.15 + 0.02)) < 1e-9); // uma nuvem alta conta por partes
  assert.equal(factor(14, 21, 21), 1); // com a rede no fundo do mar, não foge nada
});
test('nunca passa do lanço máximo, e a pior sorte rende menos', () => {
  assert.ok(yieldOf(at(3), place) <= LANCO_MAXIMO);
  assert.ok(yieldOf(at(0.5), { ...place, luck: 1 }) < yieldOf(at(0.5), place));
});
test('o cerco deriva com a corrente, mais com ela mais forte', () => {
  const drift = (speed) => ringDrift({ x: 0, z: speed, speed, knots: speed * 1.944 });
  assert.equal(drift(0.2).z, 0.2);
  assert.ok(drift(1).z > drift(0.4).z && drift(1).z < 1);
  assert.equal(drift(0).z, 0);
});
