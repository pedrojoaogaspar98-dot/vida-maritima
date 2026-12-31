// Testes da patrulha de dia. Correm com: node --test tests/patrol.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { courseOf, rumourOf } from '../js/morning.js';
import { LEITURA, ZONA, createShowing, plentyAt, readAt, zoneOf } from '../js/patrol.js';

test('de dia, a água quase nunca ferve; as aves juntam-se antes e mais vezes; e ferver em grande é raro', () => {
  const showing = createShowing();
  let [boiling, clear, birds, total, alone] = [0, 0, 0, 0, 0];
  for (let t = 0; t < 40000; t += 0.1) {
    showing.update(0.1);
    total += 1;
    boiling += showing.boil > 0.1;
    clear += showing.boil > 0.8;
    birds += showing.birds > 0;
    alone += showing.boil > 0.5 && showing.birds === 0;
  }
  assert.ok(boiling / total > 0.07 && boiling / total < 0.22, `ferve ${boiling / total}`);
  assert.ok(clear / total < 0.04, `clara ${clear / total}`);
  assert.ok(birds / total > 0.25 && birds / total < 0.5, `aves ${birds / total}`);
  assert.equal(alone, 0);
});
test('devagar lê-se tudo; quanto mais depressa, menos', () => {
  assert.equal(readAt(2), 1);
  assert.ok(readAt(4) < 1 && readAt(5) < readAt(4));
  assert.equal(Math.round(readAt(11) * 100) / 100, LEITURA.resto);
});
test('o rumor aponta uma zona: o meio dela não é o sítio dito, mas fica perto, e muda com as horas', () => {
  for (let i = 0; i < 300; i++) {
    const seed = i / 300;
    const course = courseOf(seed);
    assert.ok(course >= 1 && course <= 7 && rumourOf(seed, 10)[1].length > 0);
    const told = { x: -Math.sin((course * Math.PI) / 8) * 10, z: Math.cos((course * Math.PI) / 8) * 10 };
    const [early, late] = [6, 16].map((hour) => zoneOf({ seed, course, miles: 10, hour }));
    assert.ok(Math.hypot(early.x - told.x, early.z - told.z) <= ZONA.erro);
    assert.ok(Math.abs(Math.hypot(late.x - early.x, late.z - early.z) - 10 * ZONA.anda) < 1e-6);
    assert.equal(plentyAt(early, told), 1);
    assert.equal(plentyAt(early, { x: told.x, z: told.z + 20 }), ZONA.resto);
  }
});
