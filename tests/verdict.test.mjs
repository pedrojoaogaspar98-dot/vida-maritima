import assert from 'node:assert/strict';
import test from 'node:test';
import { verdictOf } from '../js/verdict.js';
import { PONTOS, boilOf } from '../js/shimmer.js';

const base = { ahead: 0, side: 0, share: 1, crossed: false };
test('a tripulação diz o que aconteceu', () => {
  assert.match(verdictOf(base), /Cerco limpo/);
  assert.match(verdictOf({ ...base, ahead: 40, share: 0.5 }), /Safou cedo/);
  assert.match(verdictOf({ ...base, ahead: -40, share: 0.5 }), /Safou tarde/);
  assert.match(verdictOf({ ...base, side: 40, share: 0.3 }), /por um lado.*para fora/);
  assert.match(verdictOf({ ...base, side: -40, share: 0.3 }), /por um lado.*encostado/);
  assert.match(verdictOf({ ...base, side: 30, crossed: true }), /por cima/);
  assert.match(verdictOf({ ...base, ahead: 40, share: 0.5, placed: 8 }), /procurou a folga/);
  assert.match(verdictOf({ ...base, ahead: 40, share: 0.5, placed: 8, swept: true }), /água levou a rede/);
  assert.match(verdictOf({ ...base, ahead: 300, share: 0 }), /não estava aqui/);
});
test('mais peixe, fervura mais densa e maior', () => {
  const sizes = [8, 40, 90, 160].map((boxes) => boilOf({ boxes, radius: 20 }));
  for (let i = 1; i < sizes.length; i++) assert.ok(sizes[i].dots > sizes[i - 1].dots && sizes[i].radius > sizes[i - 1].radius);
  assert.equal(sizes[3].dots, PONTOS[1]);
});
