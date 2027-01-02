import assert from 'node:assert/strict';
import test from 'node:test';
import { FUNDEADOURO, RAPAS, outingOf, rapasOf, whereIs } from '../js/rapas.js';

const seeds = Array.from({ length: 12 }, (_, i) => (i + 0.5) / 12);

test('há rapas completas e incompletas, com nomes, tamanhos e cores diferentes', () => {
  for (const seed of seeds) {
    const list = rapasOf(seed);
    assert.ok(list.length >= RAPAS.quantas - 2, `${list.length}`);
    assert.equal(new Set(list.map(({ name }) => name)).size, list.length);
    assert.equal(new Set(list.map(({ words }) => words)).size, list.length);
    assert.equal(new Set(list.map(({ size }) => size.toFixed(6))).size, list.length);
    assert.ok(new Set(list.map(({ dourado, cubas }) => `${dourado}${cubas.length}`)).size >= 4);
    for (const { paints } of list) assert.equal(new Set(paints.map(([hull]) => hull)).size, 4);
  }
});

test('cada barco no seu lugar, com espaço e sem fila', () => {
  for (const seed of seeds) {
    const list = rapasOf(seed);
    const artes = list.map(({ berths }) => berths.arte);
    const all = list.flatMap(({ berths }) => [berths.arte, berths.dourado, ...berths.cubas].filter(Boolean));
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 18.9)));
    const xs = artes.map(({ x }) => x).sort((a, b) => a - b);
    xs.slice(1).forEach((x, i) => assert.ok(x - xs[i] >= FUNDEADOURO.desigual));
    assert.ok(xs.at(-1) - xs[0] > 80);
    for (const { x, z } of all) assert.ok(Math.hypot(x + 100, z + 220) > 40);
  }
});

test('nas mesmas praias, umas cubas têm âncora e outras não', () => {
  const cubas = seeds.flatMap((seed) => rapasOf(seed).flatMap((rapa) => rapa.cubas));
  const own = cubas.filter(({ anchored }) => anchored).length / cubas.length;
  assert.ok(own > 0.35 && own < 0.85, `${own}`);
});

test('o fundeadouro esvazia e enche aos poucos', () => {
  let most = 0;
  for (const seed of seeds) {
    for (let date = 0; date < 5; date += 1) {
      const count = (hour) => Array.from({ length: 10 }, (_, id) => whereIs(id, date, hour, seed)).filter(({ at }) => at === 'berth').length;
      for (let hour = 0; hour < 24; hour += 0.5) {
        most = Math.max(most, Math.abs(count(hour + 0.5) - count(hour)));
        assert.ok(count(hour) >= 1, `às ${hour} há alguém na boia`);
      }
    }
  }
  assert.ok(most <= 4, `${most}`);
});

test('ao fim da tarde saem, de noite pescam e de madrugada voltam', () => {
  const sea = (hour) => seeds.flatMap((seed) => Array.from({ length: 10 }, (_, id) => whereIs(id, 2, hour, seed).at === 'sea')).filter(Boolean).length / 120;
  assert.ok(sea(23) > 0.45, `${sea(23)}`);
  assert.ok(sea(12.5) > 0.05 && sea(12.5) < 0.35, `${sea(12.5)}`);
  assert.ok(sea(30) < sea(25), `${sea(30)}`);
  assert.equal(outingOf(3, 6, 0.4), null);
});

test('a hora pode passar da meia-noite', () => {
  for (let id = 0; id < 10; id += 1) for (const hour of [1, 3.5, 6]) assert.deepEqual(whereIs(id, 3, hour, 0.3).at, whereIs(id, 2, hour + 24, 0.3).at);
});
