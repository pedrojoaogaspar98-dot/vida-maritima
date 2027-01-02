import test from 'node:test';
import assert from 'node:assert/strict';
import { createEscort, stationOf } from '../js/escort.js';

const DT = 1 / 30;
/** Corre a arte e ele atrás dela; plan: [[s, m/s, rad/s], ...]. */
function run(plan, swell = 2.2, start = {}) {
  const arte = { x: 0, z: 0, heading: 0, speed: plan[0][1] };
  const boat = { x: 0, z: 0, heading: 0, speed: 0 };
  const escort = createEscort(boat);
  escort.place(arte, swell);
  Object.assign(boat, start);
  const log = [];
  for (const [seconds, speed, spin] of plan) {
    for (let t = 0; t < seconds; t += DT) {
      arte.speed += (speed - arte.speed) * (1 - Math.exp(-0.8 * DT));
      arte.heading += spin * DT;
      arte.x += Math.sin(arte.heading) * arte.speed * DT;
      arte.z += Math.cos(arte.heading) * arte.speed * DT;
      const before = { ...boat };
      escort.keep(DT, { arte, swell });
      log.push({ arte: { ...arte }, boat: { ...boat }, gap: Math.hypot(boat.x - arte.x, boat.z - arte.z), step: Math.hypot(boat.x - before.x, boat.z - before.z), jolt: Math.abs(boat.speed - before.speed) / DT });
    }
  }
  return log;
}
/** m entre os dois cascos, medidos ao meio deles, da popa à proa. */
const apart = ({ arte, boat }, swell) => {
  const spine = ({ x, z, heading }, half) => [-1, -0.5, 0, 0.5, 1].map((k) => [x + Math.sin(heading) * half * k, z + Math.cos(heading) * half * k]);
  return Math.min(...spine(arte, 4.4 * swell).flatMap(([x, z]) => spine(boat, 4 * swell).map(([a, b]) => Math.hypot(a - x, b - z))));
};
const off = ({ arte, boat }, swell) => {
  const { side, ahead } = stationOf(swell);
  const [s, c] = [Math.sin(arte.heading), Math.cos(arte.heading)];
  return Math.hypot(arte.x + side * c + ahead * s - boat.x, arte.z - side * s + ahead * c - boat.z);
};

test('a direito, mantém o lugar e a pressa da arte', () => {
  const end = run([[60, 3.3, 0]]).at(-1);
  assert.ok(off(end, 2.2) < 5, `a ${off(end, 2.2)} m do lugar`);
  assert.ok(Math.abs(end.boat.speed - 3.3) < 0.3);
});

test('vira depois da arte e volta ao lugar dele', () => {
  const log = run([[10, 3.3, 0], [8, 3.3, 0.2], [45, 3.3, 0]]);
  const turned = log[Math.round(12 / DT)];
  assert.ok(turned.boat.heading < turned.arte.heading - 0.1, 'não pode virar ao mesmo tempo');
  assert.ok(off(log.at(-1), 2.2) < 6);
  assert.ok(Math.abs(log.at(-1).boat.heading - log.at(-1).arte.heading) < 0.15);
});

test('nunca entra pela arte: a virar para os dois lados, a travar e à ré', () => {
  for (const plan of [[[5, 4.5, 0], [15, 4, 0.45], [20, 3.3, 0]], [[5, 4.5, 0], [15, 4, -0.45], [20, 3.3, 0]], [[10, 4.6, 0], [20, 0, 0]], [[5, 2, 0], [20, -2, 0], [20, 0, 0]]]) {
    for (const swell of [1, 2.2]) {
      const least = Math.min(...run(plan, swell).map((one) => apart(one, swell)));
      assert.ok(least > 2.5 * swell, `${JSON.stringify(plan[1])}, ${swell}: chegou a ${least.toFixed(1)} m`);
    }
  }
});

test('tem inércia: nem arranca nem pára de repente', () => {
  const log = run([[3, 0, 0], [20, 4.5, 0], [20, 0, 0]]);
  assert.ok(Math.max(...log.map(({ jolt }) => jolt)) < 1.6);
  assert.ok(Math.abs(log.at(-1).boat.speed) < 0.3);
});

test('depois de largar a arte, a bombordo, fica quieto e mete-se atrás quando ela anda', () => {
  const log = run([[20, 0, 0], [60, 3.3, 0]], 1, { x: -3.6, z: 0, speed: 0 });
  const still = log[Math.round(19 / DT)];
  assert.ok(Math.hypot(still.boat.x, still.boat.z) < 16, 'não anda às voltas com ela parada');
  assert.ok(off(log.at(-1), 1) < 6);
  assert.ok(Math.min(...log.slice(200).map(({ gap }) => gap)) > 6);
});

test('vem de longe ter com ela', () => {
  const log = run([[70, 3, 0]], 1, { x: 200, z: -60, speed: 0, heading: -1.5 });
  assert.ok(off(log.at(-1), 1) < 8, `a ${off(log.at(-1), 1)} m`);
});
