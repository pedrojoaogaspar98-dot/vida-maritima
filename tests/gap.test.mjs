import assert from 'node:assert/strict';
import test from 'node:test';
import { FOLGA, LUZ, NOTA, circleIn, doorOf, gapOf, seekGap } from '../js/gap.js';

const R = 50;
const on = (angle) => ({ x: R * Math.cos(angle), z: R * Math.sin(angle) });
const center = { x: 0, z: 0 };
/** Uma volta feita até este ângulo, contra os ponteiros do relógio, a começar a leste. */
const lap = (to, fish) => ({ fish: { radius: 18, ...fish }, nodes: Array.from({ length: Math.ceil(to / 0.07) }, (_, i) => on(i * 0.07)), head: on(0), boat: on(to), center, radius: R, paid: to * R });

test('com pouca rede na água o peixe ainda não deu por nada', () => {
  assert.equal(seekGap({ ...lap(1, { x: 0, z: 0 }), paid: NOTA[0] }), null);
});
test('a meio da volta nada para a folga, cada vez com mais pressa', () => {
  const half = seekGap(lap(Math.PI, { x: 0, z: 0 }));
  assert.ok(Math.cos(half.way) < -0.7, 'a folga fica a sul');
  assert.ok(seekGap(lap(4.4, { x: 0, z: 0 })).urge > half.urge);
});
test('com a folga quase fechada volta para o meio', () => {
  const to = 2 * Math.PI - 0.8 * (FOLGA / R);
  assert.ok(gapOf(center, R, on(0), on(to)).width < FOLGA);
  const { way } = seekGap(lap(to, { x: -20, z: 0 }));
  assert.ok(Math.sin(way) > 0.7, 'para leste, para o meio');
});
test('desvia-se da rede', () => {
  const { way } = seekGap(lap(Math.PI, { x: 0, z: 42 }));
  assert.ok(Math.cos(way) < 0);
});
test('com a volta fechada continua às voltas, sem tocar na rede', () => {
  const fish = { x: 3, z: 8 };
  let course = 0;
  for (let i = 0; i < 4000; i++) {
    const { way, force } = circleIn({ fish, center, radius: R });
    course += Math.max(-1, Math.min(1, Math.atan2(Math.sin(way - course), Math.cos(way - course)))) * force * 0.025;
    fish.x += Math.sin(course) * 0.03;
    fish.z += Math.cos(course) * 0.03;
    assert.ok(Math.hypot(fish.x, fish.z) < 0.7 * R);
  }
});
test('o peixe que chega à abertura iluminada volta para dentro; às escuras, passa', () => {
  const to = 4.2;
  const lit = doorOf(center, R, on(0), on(to), to * R);
  const fish = { x: lit.x * 0.62, z: lit.z * 0.62 };
  const inward = ({ way }) => -(Math.sin(way) * fish.x + Math.cos(way) * fish.z);
  const state = lap(to, fish);
  assert.ok(inward(seekGap(state)) < 0, 'às escuras sai');
  assert.ok(inward(seekGap({ ...state, lit })) > 0, 'com luz volta');
});
test('a luz bate sempre na abertura, ao alcance da lanterna', () => {
  for (let to = 0.5; to < 6.1; to += 0.2) {
    const { x, z } = doorOf(center, R, on(0), on(to), to * R);
    const at = (Math.atan2(z, x) + 2 * Math.PI) % (2 * Math.PI);
    assert.ok(at > to, 'à frente da arte');
    assert.ok(Math.hypot(x - on(to).x, z - on(to).z) <= LUZ.longe);
  }
});
