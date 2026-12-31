// A hora de embarque: node tests/clock.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { createClock, departureOf } from '../js/clock.js';
import { reminderOf, rumourOf } from '../js/morning.js';

test('qualquer das 48 horas serve, de dia e de noite, e é a que fica no relógio', () => {
  for (const night of [false, true]) {
    for (let chosen = 0; chosen < 24; chosen += 0.5) {
      const clock = createClock(() => night, null);
      const hour = departureOf(chosen, night);
      clock.embark(hour);
      assert.equal(clock.hour % 24, chosen);
      assert.equal(clock.extra, 0, 'ninguém embarca já cansado');
    }
  }
});

test('não há hora de voltar: só contam as horas desde o embarque', () => {
  for (const night of [false, true]) for (const at of [2, 6, 13, 20]) {
    const clock = createClock(() => night, null);
    clock.embark(at);
    clock.pass(11);
    assert.equal(clock.extra, 0);
    clock.pass(3);
    assert.equal(clock.extra, 3);
    assert.equal(createClock(() => night, clock.state).extra, 3, 'guarda-se com o jogo');
  }
  assert.equal(createClock(() => false, { hour: 17 }).extra, 0); // jogos guardados antigos
  assert.equal(createClock(() => true, { hour: 29 }).extra, 0);
});

test('a faina começa a qualquer hora: o relógio nunca pára por ser tarde', () => {
  const clock = createClock(() => true, null);
  clock.embark(28.5);
  clock.work(10, 'procura');
  assert.ok(clock.hour > 28.5);
});

test('mudar de praia leva um dia de trabalho, desde o embarque', () => {
  const clock = createClock(() => false, null);
  clock.embark(9);
  clock.crossing();
  assert.equal(clock.hour, 20);
  clock.pass(5);
  clock.crossing();
  assert.equal(clock.hour, 25);
});

test('descansar: volta-se à hora em que o descanso acaba; as luzes vão se já não houver claridade para pescar', () => {
  const clock = createClock(() => false, { area: 0, rolled: true, hour: 8 });
  assert.deepEqual(clock.rests(true), [{ hour: 11, rest: 3, night: false }, { hour: 13, rest: 5, night: false }, { hour: 15, rest: 7, night: true }]);
  assert.equal(clock.rests(false).length, 2);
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
