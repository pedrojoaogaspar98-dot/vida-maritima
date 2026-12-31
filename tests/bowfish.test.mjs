import test from 'node:test';
import assert from 'node:assert/strict';
import { createCargo, BOW_BOXES } from '../js/fish.js';
import { weighArte, weighCuba, weighDourado, settleTo } from '../js/weight.js';

const load = (cargo, n, into = 'add') => { for (let i = 0; i < n; i++) cargo[into]('medio'); };

test('na boia, só passa da proa o que cabe', () => {
  const cargo = createCargo();
  load(cargo, cargo.capacity - 10);
  load(cargo, 25, 'addBow');
  cargo.passBow();
  assert.equal(cargo.room, 0);
  assert.equal(cargo.bowFish, 15);
  assert.equal(cargo.unsold, cargo.capacity + 15);
});

test('o peixe da proa guarda-se e volta igual, sem passar do que lá cabe', () => {
  const cargo = createCargo();
  cargo.restore({ medio: 40 }, { medio: 12 });
  assert.deepEqual([cargo.fish, cargo.bowFish], [40, 12]);
  cargo.restore({ medio: 40 }, { medio: 900 });
  assert.equal(cargo.bowFish, BOW_BOXES);
});

test('mais peixe, mais fundo e mais devagar', () => {
  const arte = (bow) => weighArte({ men: 11, fuel: 360, net: true, wet: false, port: 0, water: 0, bow });
  assert.equal(arte(0).trim, 0);
  assert.ok(arte(30).trim > arte(10).trim && arte(30).sink > arte(0).sink && arte(30).pace < arte(0).pace);
  assert.ok(weighDourado({ boxes: 115, net: false }).sink > 0.5);
  assert.ok(weighCuba(1, 0, 1).sink > weighCuba(1, 0, 0.5).sink && weighCuba(1, 0, 1).pace < weighCuba(1).pace);
});

test('o barco assenta no calado novo e pára lá', () => {
  const state = { at: 0, v: 0 };
  let value = 0;
  for (let i = 0; i < 400; i++) value = settleTo(state, 0.5, 0.05);
  assert.ok(Math.abs(value - 0.5) < 0.01);
});
