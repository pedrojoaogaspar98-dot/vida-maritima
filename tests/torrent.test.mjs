// Testes da noite de muita correnteza. Correm com: node --test tests/torrent.test.mjs
import assert from 'node:assert/strict';
import test from 'node:test';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { currentAt, ringDrift } = await import('../js/current.js');
const { nightOf } = await import('../js/methods.js');
const { NOITE, forceOf, isTorrent } = await import('../js/torrent.js');

const DAYS = Array.from({ length: 4000 }, (_, i) => (i + 0.5) / 4000);
const SPOTS = [[-300, -300], [-420, 40], [-610, -150], [-250, 90]];
const share = (list, fits) => list.filter(fits).length / list.length;
const bad = (sea, tide = 1) => currentAt(sea, -300, -300, 9, tide, true).force > 0;

test('noites de correnteza acontecem, mas são poucas; mais com maré viva', () => {
  const [dead, usual, spring] = [0.8, 1, 1.3].map((tide) => share(DAYS, (sea) => bad(sea, tide)));
  assert.ok(usual > 0.09 && usual < 0.15, `parte ${usual}`);
  assert.ok(dead < usual && usual < spring && spring < 0.2);
});
test('nessas noites corre forte em todo o lado e nunca passa dos 2 nós; nas outras a força é zero', () => {
  for (const sea of DAYS.slice(0, 1500)) {
    const spots = SPOTS.map(([x, z]) => currentAt(sea, x, z, 9, 1.1, true));
    const forces = spots.filter(({ force }) => force > 0);
    assert.ok(forces.length === 0 || forces.length === SPOTS.length);
    for (const { knots, force } of spots) {
      assert.ok(knots <= 2.001);
      if (forces.length) assert.ok(knots > 1.1 && force >= 0.2 && force <= 1);
    }
  }
});
test('de dia e nos primeiros lanços nunca há noite de correnteza', () => {
  assert.ok(DAYS.every((sea) => currentAt(sea, -300, -300, 9, 1.3, false).force === 0));
  assert.ok(DAYS.every((sea) => currentAt(sea, -300, -300, 2, 1.3, true).force === 0));
});
test('as duas noites más podem vir juntas, e é raro', () => {
  const nights = DAYS.flatMap((sea) => DAYS.filter((_, i) => i % 40 === 0).map((lean) => [bad(sea), nightOf({ lean, glare: 0.4 }) === 'nenhuma']));
  const both = share(nights, ([rush, none]) => rush && none);
  const any = share(nights, ([rush, none]) => rush || none);
  assert.ok(both > 0.004 && both < 0.03, `juntas ${both}`);
  assert.ok(any > 0.14 && any < 0.28, `más ${any}`);
});
test('a força vai de 0 a 1 e o cerco leva-a consigo', () => {
  assert.equal(forceOf(0.8), 0);
  assert.equal(forceOf(2), 1);
  assert.equal(isTorrent(NOITE.parte / 2), true);
  assert.equal(ringDrift({ x: 0, z: 1, speed: 1, knots: 1.944, force: 0.7 }).force, 0.7);
});
