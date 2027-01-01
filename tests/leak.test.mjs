import test from 'node:test';
import assert from 'node:assert/strict';
import { bailTime, createLeak } from '../js/leak.js';

const leakOf = (harm, rested, boats = ['arte', 'dourado']) => createLeak({ left: (id) => 100 - (harm[id] ?? 0), boats: () => boats, rested: () => rested });

test('só um casco muito estragado mete água, mais com mais estrago', () => {
  assert.equal(bailTime(100), 0);
  assert.equal(bailTime(61), 0);
  assert.equal(bailTime(60), 15);
  assert.equal(bailTime(0), 45);
});
test('num dia de trabalho tiram-na os marinheiros, e atrasa', () => {
  const leak = leakOf({ arte: 100, dourado: 40 }, false);
  assert.equal(leak.delay, 0.75);
  assert.match(leak.news, /marinheiros.*da arte e do dourado.*45 minutos/);
});
test('na folga tiram-na os rabuteiros, sem atraso', () => {
  const leak = leakOf({ arte: 70 }, true);
  assert.equal(leak.delay, 0);
  assert.match(leak.news, /folga, os rabuteiros.*da arte/);
});
test('com os cascos bons, ou sem dourado, nada se diz', () => {
  assert.equal(leakOf({ arte: 20 }, false).news, '');
  assert.equal(leakOf({ dourado: 90 }, false, ['arte']).delay, 0);
});
