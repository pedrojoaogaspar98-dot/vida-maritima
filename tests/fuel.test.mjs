// Testes da ligação entre distância, gasolina e tempo. Correm com: node --test tests/fuel.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createClock } from '../js/clock.js';
import { helpIn, litresPerSecond, tripOf } from '../js/fuel.js';
import { KNOTS, PUSHED } from '../js/scale.js';
import { weighArte } from '../js/weight.js';

const FAST = PUSHED.fast / KNOTS.arte;
const usual = { men: 11, fuel: 360, net: 1, wet: false, port: -2.1, water: 0 };

test('a 6,5 nós e vazia: 5, 10 e 15 milhas são 46, 92 e 138 minutos e 25, 50 e 100 L', () => {
  for (const [miles, minutes, litres] of [[5, 46, 25], [10, 92, 50], [15, 138, 100]]) {
    const trip = tripOf({ miles, perMile: litres / miles });
    assert.deepEqual([Math.round(trip.minutes), Math.round(trip.litres)], [minutes, litres]);
  }
});
test('a fundo chega-se mais cedo, mas a gasolina sobe muito mais do que a velocidade; devagar poupa-se', () => {
  const [slow, usualTrip, fast] = [0.65, 1, FAST].map((effort) => tripOf({ miles: 10, perMile: 5, effort }));
  assert.ok(fast.minutes < usualTrip.minutes && usualTrip.minutes < slow.minutes);
  assert.ok(fast.litres > 2 * usualTrip.litres && FAST < 1.5);
  assert.ok(slow.litres < 0.7 * usualTrip.litres);
});
test('a volta carregada leva mais tempo e mais gasolina do que a ida vazia', () => {
  const [empty, full] = [usual, { ...usual, wet: true, towed: 60, bow: 30 }].map((load) => {
    const { pace, burn } = weighArte(load);
    return tripOf({ miles: 10, perMile: 5, pace, burn });
  });
  assert.ok(full.minutes > 1.15 * empty.minutes && full.minutes < 1.4 * empty.minutes);
  assert.ok(full.litres > 1.4 * empty.litres && full.litres < 2 * empty.litres);
});
test('muito longe, carregada e sem abusar, os bidões chegam; a fundo nos dois sentidos, não', () => {
  const { pace, burn } = weighArte({ ...usual, men: 16, wet: true, towed: 70, bow: 30 });
  const both = (effort) => tripOf({ miles: 15, perMile: 100 / 15, effort }).litres + tripOf({ miles: 15, perMile: 100 / 15, effort, pace, burn }).litres;
  assert.ok(both(1) < 320, `${both(1)}`);
  assert.ok(both(FAST) > 360);
});
test('no pesqueiro, a metade do andamento gasta-se muito menos de metade', () => assert.ok(0.5 * litresPerSecond(1, 0.5) < 0.3 * litresPerSecond(1, 1)));
test('o relógio nunca pára no mar, nem quando a fase passa do costume', () => {
  const clock = createClock(() => false, null);
  clock.embark(6);
  for (let i = 0; i < 100; i++) clock.work(1, 'procura');
  const at = clock.hour;
  assert.ok(at >= 7);
  clock.work(60, 'procura');
  assert.ok(clock.hour > at && clock.hour < at + 0.5);
});
test('sem gasolina, quanto mais longe da praia mais tarde vem ajuda', () => assert.ok(helpIn(15, 0.5) > helpIn(5, 0.5) && helpIn(5, 0.5) > helpIn(1, 0.5)));
