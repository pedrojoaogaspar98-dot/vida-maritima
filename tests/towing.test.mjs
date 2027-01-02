import test from 'node:test';
import assert from 'node:assert/strict';
import { towStep } from '../js/towing.js';
import { LEME, createHelm, gripOf } from '../js/helm.js';

const DT = 1 / 30;
const LENGTH = 6.2;
/** Com as medidas com que se veem a navegar. Uma arte que se governa à mão e a cuba atrás dela. path(t) devolve { speed, turn }. */
function tow(seconds, path, { fish = 0, speed = 0 } = {}) {
  const arte = { x: 0, z: 0, heading: 0 };
  const hitchOf = () => ({ x: arte.x - Math.sin(arte.heading) * 9.1 - Math.cos(arte.heading) * 2, z: arte.z - Math.cos(arte.heading) * 9.1 + Math.sin(arte.heading) * 2 });
  const cuba = { x: -2, z: -9.1 - LENGTH - 4.4, vx: 0, vz: speed, heading: 0, spin: 0 };
  let from = hitchOf();
  const seen = [];
  for (let t = 0; t < seconds; t += DT) {
    const now = path(t);
    arte.heading += now.turn * DT;
    arte.x += Math.sin(arte.heading) * now.speed * DT;
    arte.z += Math.cos(arte.heading) * now.speed * DT;
    const hitch = hitchOf();
    towStep(cuba, { hitch: { ...hitch, fromX: from.x, fromZ: from.z }, hull: { ...arte, half: 7.7, beam: 3.2, stern: 9.1 }, length: LENGTH, ahead: 4.4, half: 5.4, beam: 2, fish, time: t }, DT);
    from = hitch;
    const [s, c] = [Math.sin(cuba.heading), Math.cos(cuba.heading)];
    seen.push({ t, arte: { ...arte }, cuba: { ...cuba }, gap: Math.hypot(hitch.x - cuba.x - s * 4.4, hitch.z - cuba.z - c * 4.4), fore: cuba.vx * s + cuba.vz * c });
  }
  return seen;
}
const after = (list, t) => list.find((one) => one.t >= t);

test('a cuba não arranca com a arte: só quando o cabo estica', () => {
  const run = tow(12, () => ({ speed: 3, turn: 0 }));
  assert.ok(after(run, 0.05).fore < 0.5);
  assert.ok(Math.abs(run.at(-1).fore - 3) < 0.3, `${run.at(-1).fore}`);
  assert.ok(run.every(({ gap }) => gap < LENGTH * 1.31));
});
test('cheia de peixe custa mais a arrancar', () => {
  const [empty, full] = [0, 1].map((fish) => after(tow(3, () => ({ speed: 3, turn: 0 }), { fish }), 0.6).fore);
  assert.ok(full < empty, `${full} ${empty}`);
});
test('a travar, continua a andar, chega-se à popa com o cabo mole e não entra pela arte', () => {
  const run = tow(25, (t) => ({ speed: t < 6 ? 4 : Math.max(0, 4 - 2.5 * (t - 6)), turn: 0 }), { speed: 4 });
  assert.ok(after(run, 7.3).fore > 1, `${after(run, 7.3).fore}`);
  const closest = Math.min(...run.map(({ gap }) => gap));
  assert.ok(closest < LENGTH * 0.6, `${closest}`);
  // o meio dela nunca fica por dentro do casco da arte (mal encostam, um palmo de folga)
  assert.ok(run.every(({ arte, cuba }) => Math.hypot(cuba.x - arte.x, cuba.z - arte.z - Math.max(-7.7, Math.min(7.7, cuba.z - arte.z))) > 3.2 + 2 - 0.6));
});
test('na curva corta por dentro e guina, sem nunca se perder', () => {
  const run = tow(30, (t) => ({ speed: 4, turn: t > 5 && t < 20 ? 0.35 : 0 }), { speed: 4 });
  const middle = after(run, 17);
  const radius = 4 / 0.35;
  const centre = { x: middle.arte.x + Math.cos(middle.arte.heading) * radius, z: middle.arte.z - Math.sin(middle.arte.heading) * radius };
  const hitch = Math.hypot(radius + 2, 9.1); // por onde passa a ponta do cabo, na popa
  assert.ok(Math.hypot(middle.cuba.x - centre.x, middle.cuba.z - centre.z) < hitch);
  assert.ok(run.some(({ t, gap }) => t > 5 && gap < LENGTH * 0.97)); // e o cabo afrouxa a meio
  assert.ok(run.every(({ gap }) => gap < LENGTH * 1.31));
});
test('a direito, bordeja um pouco, sem andar alinhada', () => {
  const run = tow(60, () => ({ speed: 3.3, turn: 0 }), { speed: 3.3 }).filter(({ t }) => t > 15);
  const off = run.map(({ cuba }) => cuba.heading);
  const spread = Math.max(...off) - Math.min(...off);
  assert.ok(spread > 0.05 && spread < 0.6, `${spread}`);
});
/** m que o ponto dela mais à frente passa da popa de quem a puxa: positivo, já vai ao lado. */
const past = ({ arte, cuba }) => {
  const [s, c] = [Math.sin(arte.heading), Math.cos(arte.heading)];
  return (cuba.x - arte.x) * s + (cuba.z - arte.z) * c + Math.abs(Math.cos(cuba.heading - arte.heading)) * 5.4 + 9.1;
};
test('nunca passa à frente de quem a puxa nem fica ao lado: a travar, à ré e às voltas', () => {
  const plans = {
    trava: (t) => ({ speed: t < 6 ? 4.6 : Math.max(0, 4.6 - 3 * (t - 6)), turn: 0 }),
    re: (t) => ({ speed: t < 4 ? 3 : Math.max(-2, 3 - 2 * (t - 4)), turn: t > 10 ? 0.15 : 0 }),
    voltas: (t) => ({ speed: 4, turn: 0.45 * Math.sign(Math.sin(t / 4)) }),
    roda: (t) => ({ speed: t < 5 ? 4 : 0.6, turn: 0.3 }),
  };
  for (const [name, plan] of Object.entries(plans)) {
    const worst = Math.max(...tow(40, plan, { speed: 3 }).slice(1).map(past));
    assert.ok(worst < 0.6, `${name}: ${worst.toFixed(2)} m`);
  }
});
test('à pressa toda não se desmancha', () => {
  const run = tow(40, (t) => ({ speed: 11, turn: 0.3 * Math.sin(t / 2) }), { speed: 11, fish: 1 });
  assert.ok(run.every(({ cuba, gap }) => Number.isFinite(cuba.x) && gap < LENGTH * 1.31));
});

const TOP = 11.3;
const spinAfter = (helm, seconds, given) => {
  for (let t = 0; t < seconds; t += DT) helm.steer(DT, { rudder: 1, speed: 4, power: 0.4, engine: true, turn: 1, ...given });
  return helm.spin;
};
test('a arte começa a virar devagar e demora a parar', () => {
  const helm = createHelm(TOP);
  const [early, late] = [spinAfter(helm, 0.3), spinAfter(helm, 5)];
  assert.ok(early < late * 0.4);
  assert.ok(spinAfter(helm, 0.4, { rudder: 0 }) > late * 0.4);
  assert.ok(Math.abs(spinAfter(helm, 6, { rudder: 0 })) < 0.01);
});
test('o leme manda conforme o andamento: parada quase nada, de ré ao contrário e mal', () => {
  const [still, slow, fast, astern] = [0, 1.5, 5, -2.5].map((speed) => gripOf({ speed, power: 0, top: TOP }));
  assert.ok(still > 0 && still < 0.1);
  assert.ok(slow > still && fast > slow);
  assert.ok(astern < 0 && -astern < 0.4);
});
test('na curva a popa escorrega para fora, ela aderna para fora e perde andamento', () => {
  const helm = createHelm(TOP);
  spinAfter(helm, 5, { speed: 9, power: 1 });
  assert.ok(helm.slip > 0.05 && helm.slip <= LEME.escorrega);
  assert.ok(helm.lean(9) > 0); // para estibordo: deita-se para bombordo
  assert.ok(helm.drag(6) > helm.drag(3) && helm.drag(3) > 0);
});
test('quando outro barco se lhe chega de lado, desvia-se dele', () => {
  const cuba = { x: -2, z: -19.7, vx: 0, vz: 3, heading: 0, spin: 0 };
  let least = Infinity;
  for (let t = 0; t < 12; t += DT) {
    const at = (time) => ({ x: -2, z: -9.1 + 3 * time });
    const arte = { x: -14 + Math.min(4, 0.8 * t), z: -18 + 3 * t, heading: 0, half: 8, beam: 4, vx: t < 5 ? 0.8 : 0, vz: 3 };
    towStep(cuba, { hitch: { ...at(t), fromX: at(t - DT).x, fromZ: at(t - DT).z }, shun: [arte], length: LENGTH, ahead: 4.4, half: 5.4, beam: 2, time: t }, DT);
    least = Math.min(least, cuba.x - arte.x);
  }
  assert.ok(least > 5.6, `${least}`); // a meia largura dos dois são 6 m
});
