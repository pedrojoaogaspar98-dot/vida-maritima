import assert from 'node:assert/strict';
import test from 'node:test';
import { between, collide } from '../js/contact.js';

const arte = (more = {}) => ({ x: 0, z: 0, heading: 0, half: 4.45, beam: 1.36, mass: 3, vx: 0, vz: 0, spin: 0, ...more });
const apply = (body, { dx, dz, vx, vz, spin }) => Object.assign(body, { x: body.x + dx, z: body.z + dz, vx: body.vx + vx, vz: body.vz + vz, spin: body.spin + spin });

test('longe um do outro não se tocam', () => {
  assert.equal(collide(arte(), arte({ x: 3 })), null);
  assert.ok(Math.abs(between(arte(), arte({ x: 3 })).gap - 0.28) < 1e-9);
});

test('encostados de lado, separam-se sem ficar um dentro do outro', () => {
  const [a, b] = [arte(), arte({ x: 2.4 })];
  const hit = collide(a, b);
  apply(a, hit.a);
  apply(b, hit.b);
  assert.ok(between(a, b).gap >= 0);
  assert.ok(a.vx < 0 && b.vx > 0);
});

test('de proa contra o lado: quem bate trava e o outro é empurrado', () => {
  const [a, b] = [arte({ z: -5.7, vz: 5 }), arte({ heading: Math.PI / 2 })];
  const hit = collide(a, b);
  assert.ok(Math.abs(hit.closing - 5) < 1e-6);
  apply(a, hit.a);
  apply(b, hit.b);
  assert.ok(a.vz < 2.5, `${a.vz}`);
  assert.ok(b.vz > 2, `${b.vz}`);
});

test('uma pancada na ponta faz guinar', () => {
  const b = arte({ heading: Math.PI / 2 });
  const hit = collide(arte({ x: 3.4, z: -5.7, vz: 5 }), b);
  assert.ok(Math.abs(hit.b.spin) > 0.1, `${hit.b.spin}`);
  assert.ok(hit.b.spin < 0, 'a proa, a leste, vai para norte');
});

test('a mais pesada mexe-se menos', () => {
  const hit = collide(arte({ x: -2.6, vx: 3, mass: 1 }), arte({ mass: 4 }));
  assert.ok(Math.abs(hit.a.vx) > 3 * Math.abs(hit.b.vx));
});

test('mesmo atravessados, acabam separados', () => {
  const [a, b] = [arte(), arte({ x: 0.5, z: 0.4, heading: 1.3 })];
  for (let i = 0; i < 40; i += 1) {
    const hit = collide(a, b);
    if (!hit) break;
    apply(a, hit.a);
    apply(b, hit.b);
  }
  assert.ok(between(a, b).gap >= -0.01, `${between(a, b).gap}`);
});
