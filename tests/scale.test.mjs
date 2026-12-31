// Testes da escala de tempo, distância e fundura. Correm com: node tests/scale.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { depthAt, eventsOf, KNOTS, offingAfter, tripMinutes } from '../js/scale.js';

test('viagem da arte: 5, 10 e 15 milhas são 46, 92 e 138 minutos', () => {
  assert.deepEqual([5, 10, 15].map((miles) => tripMinutes(miles)), [46, 92, 138]);
});
test('o dourado sozinho faz 10 milhas em 35 minutos', () => assert.equal(tripMinutes(10, KNOTS.dourado), 35));
test('o fundo cresce com a distância e não é comprimido', () => {
  for (let miles = 0; miles < 15; miles += 0.25) assert.ok(depthAt(miles + 0.25) > depthAt(miles));
  assert.deepEqual([0, 5, 10, 15].map((miles) => Math.round(depthAt(miles))), [10, 23, 40, 60]);
});
test('o mesmo dia dá sempre a mesma viagem', () => {
  assert.deepEqual(eventsOf(0.42, 92), eventsOf(0.42, 92));
  for (let seed = 0; seed < 1; seed += 0.05) for (const { minute } of eventsOf(seed, 46)) assert.ok(minute > 0 && minute < 46);
});
test('só as milhas para o largo afastam da costa; ao longo dela, fica-se a 1 milha', () => {
  const sail = (miles, west) => {
    let offing = 0;
    for (let i = 1; i <= miles * 100; i++) offing = offingAfter(offing, west / 100, i / 100);
    return Math.round(offing * 100) / 100;
  };
  for (const miles of [5, 10, 15]) assert.deepEqual([sail(miles, 1), sail(miles, 0), sail(miles, -1)], [miles, 1, 1]);
  assert.equal(sail(10, 0.5), 5);
});
