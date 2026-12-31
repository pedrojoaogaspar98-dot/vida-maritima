// Testes de como se encontra o peixe. Correm com: node --test tests/methods.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { DIA, ESCURO, LUZ, SONDA, nightOf, wayOf } from '../js/methods.js';
import { createShowing } from '../js/patrol.js';

const N = 20000;
const share = (values, fits) => values.filter(fits).length / values.length;
const leans = Array.from({ length: N }, (_, i) => (i + 0.5) / N);

test('de dia manda o olho; a sonda, sempre ligada, tem sempre com que surpreender', () => {
  const days = leans.map((lean) => wayOf({ night: false, lean }));
  assert.ok(share(days, ({ hidden }) => hidden < 0.5) > 0.75);
  assert.ok(days.every(({ schools, hidden }) => schools >= 1 && hidden > 0 && hidden < 1));
  assert.ok(DIA.olho.quiet < 0.2);
});
test('de noite, luz e sonda vêm as duas muitas vezes, a luz à frente, mas quase nunca juntas', () => {
  for (const glare of [0, 0.4]) {
    const nights = leans.map((lean) => nightOf({ lean, glare }));
    const [lamp, sonar, both, none] = ['luz', 'sonda', 'ambas', 'nenhuma'].map((name) => share(nights, (night) => night === name));
    assert.ok(lamp > sonar && sonar > 0.27, `luz ${lamp}, sonda ${sonar}`);
    assert.ok(both > 0.04 && both < 0.1 && none > 0.06 && none < 0.14, `ambas ${both}, nenhuma ${none}`);
  }
});
test('quando manda uma, a outra vem fraca ou falha', () => {
  for (const lean of leans.slice(0, 2000)) {
    const rules = nightOf({ lean });
    const { pull, pace } = wayOf({ night: true, lean });
    assert.equal(pull === LUZ.forte.pull, rules === 'luz' || rules === 'ambas');
    assert.equal(pace === SONDA.forte.pace, rules === 'sonda' || rules === 'ambas');
  }
});
test('sem cubas, a vez da luz é da sonda', () => {
  assert.ok(leans.every((lean) => nightOf({ lean, lights: false }) !== 'luz'));
});
test('no escuro só ferve de vez em quando, mais na noite em que o resto falha, e nunca em grande', () => {
  const boiling = ({ ritmo }) => {
    const showing = createShowing();
    let on = 0;
    for (let t = 0; t < 40000; t += 0.1) {
      showing.update(0.1, ritmo);
      on += showing.boil > 0.15;
      assert.ok(showing.boil < 0.7);
    }
    return on / 400000;
  };
  const [rare, left] = [boiling(ESCURO.raro), boiling(ESCURO.resta)];
  assert.ok(rare > 0.02 && rare < 0.08, `raro ${rare}`);
  assert.ok(left > 1.2 * rare && left < 0.16, `resta ${left}`);
});
