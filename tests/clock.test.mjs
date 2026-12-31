// A hora de embarque: node tests/clock.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createClock, departureOf, homeOf } from '../js/clock.js';
import { reminderOf, rumourOf } from '../js/morning.js';

test('qualquer das 48 horas serve, de dia e de noite, e é a que fica no relógio', () => {
  for (const night of [false, true]) {
    for (let chosen = 0; chosen < 24; chosen += 0.5) {
      const clock = createClock(() => night, null);
      const hour = departureOf(chosen, night);
      clock.embark(hour, homeOf(hour));
      assert.equal(clock.hour % 24, chosen);
      assert.equal(clock.extra, 0, 'ninguém embarca já atrasado');
    }
  }
});

test('de manhã volta-se às 17; depois do meio-dia, às 5; guarda-se com o jogo', () => {
  assert.deepEqual([6, 11.5, 12, 20, 26].map(homeOf), [17, 17, 29, 29, 29]);
  const clock = createClock(() => false, null);
  clock.embark(20, 29);
  assert.equal(createClock(() => false, clock.state).home, 29);
  assert.equal(createClock(() => true, { hour: 20 }).home, 29); // jogo antigo
});

test('o lembrete não tem números e bate certo com o rumo provável', () => {
  for (let i = 0; i < 500; i += 1) {
    const [seed, far] = [i / 500, ['perto', 'longe', 'muito longe'][i % 3]];
    const words = reminderOf(seed, far);
    assert.match(words, /^Peixe a morrer (para norte|para sul|ao largo), (perto|longe|muito longe)\.$/);
    const course = rumourOf(seed, 5)[1];
    const side = course.includes('norte-') ? 'para norte' : course.includes('sul-') ? 'para sul' : 'ao largo';
    assert.ok(words.includes(side), `${course} ${words}`);
  }
});
