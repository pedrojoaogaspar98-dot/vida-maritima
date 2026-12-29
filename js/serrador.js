// O serrador: cabo que a tripulação deixa amarrado à borda de estibordo e que segura a ponta final da rede quando ela sai toda.
// Trabalha sozinho. Só se se soltar é que o jogador decide: ir buscar a ponta à deriva ou abandonar o lanço (ver launch.js).
import { boatMaterials, portRail } from './arte.js';
import { createRope } from './ropes.js';
import { LENGTH } from './seine.js';

const CABLE = 26.4;       // m: 12 braças
const TIE_Z = -2.55;      // onde se amarra, na borda de estibordo, junto à popa
const CORNERS = [[1.9, -6.4], [-1.9, -6.4]]; // por trás da popa, longe da hélice
const DRAG = 0.45;        // quanto a rede trava a arte, com o cabo esticado
const EASY = 1.2;         // m/s: até aqui a rede vem atrás sem grande esforço
const STRAIN = { held: 0.01, fast: 0.07, current: 0.04 }; // esforço por segundo: só por estar esticado, por cada m/s a mais e com a corrente mais forte
const REST = 0.12;        // por segundo, com o cabo folgado
const GIVING = 0.45;      // daqui para cima, avisa que está a ceder
const ADRIFT = 0.5;       // quanto a ponta solta anda a mais do que a corrente
const REACH = 8;          // m a que se apanha a ponta
const SLOW = 1.4;         // m/s, no máximo, para a apanhar
const STEPS = 34;

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const flat = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

/** O cabo colhido, pendurado por dentro da borda, com as voltas que o prendem à madeira. */
function buildCoil(scene, root, material) {
  const rail = portRail(TIE_Z);
  const x = -rail.x;
  const hanging = Array.from({ length: 6 * 16 + 1 }, (_, i) => {
    const angle = (i / 16) * 2 * Math.PI;
    const wide = 1 + 0.1 * Math.sin(i * 0.7);
    return v3(x - 0.17 - 0.012 * (i / 16), rail.y - 0.26 + 0.23 * wide * Math.cos(angle), TIE_Z + 0.17 * wide * Math.sin(angle));
  });
  const knot = Array.from({ length: 4 * 14 + 1 }, (_, i) => {
    const angle = (i / 14) * 2 * Math.PI;
    return v3(x + 0.17 * Math.sin(angle), rail.y - 0.05 + 0.1 * Math.cos(angle), TIE_Z - 0.09 + 0.045 * (i / 14));
  });
  return [hanging, knot].map((path, i) => {
    const mesh = BABYLON.MeshBuilder.CreateTube(`serrador-${i}`, { path, radius: 0.022, tessellation: 5 }, scene);
    mesh.material = material;
    mesh.parent = root;
    mesh.isPickable = false;
    return mesh;
  });
}

export function createSerrador(scene, boat, ocean, seine) {
  const material = boatMaterials(scene).rope;
  const [coil] = buildCoil(scene, boat.root, material);
  const rope = createRope(scene, material, 0.05);
  let time = 0;
  let strain = 0; // 0 a 1: em 1, solta-se

  const local = (x, y, z) => BABYLON.Vector3.TransformCoordinates(v3(x, y, z), boat.root.computeWorldMatrix(true));

  const serrador = {
    state: 'em_espera', // em_espera, ativo_sob_tensao ou solto
    tension: 0,         // 0 a 1
    taut: false,        // esticado: a rede vem a reboque
    get loose() { return serrador.state === 'solto'; },
    get giving() { return strain > GIVING; },
    /** A ponta final da rede. */
    get tip() { return seine.tail; },
    get near() { return flat(boat.position, seine.tail) < REACH; },
    get ready() { return serrador.near && Math.abs(boat.speed) < SLOW; },

    /** A ponta está outra vez a bordo e o cabo amarrado. */
    recover() {
      strain = 0;
      serrador.state = 'ativo_sob_tensao';
    },

    reset() {
      strain = serrador.tension = 0;
      serrador.state = 'em_espera';
      serrador.taut = false;
      coil.setEnabled(true);
      rope.show(false);
    },

    /** open: o cerco ainda está aberto. easing: 1 com a rede toda na água, até 0 com ela a bordo. pull: corrente, de 0 a 1. Devolve true quando se solta. */
    update(dt, { open, easing, current, pull }) {
      time += dt;
      if (serrador.state === 'em_espera' && seine.out && seine.paid >= LENGTH) serrador.state = 'ativo_sob_tensao';
      if (serrador.state === 'em_espera') return false;
      if (serrador.loose) {
        // Sem quem a segure, a ponta vai mais depressa do que o resto.
        serrador.tension = 0;
        seine.pullTail(seine.tail.x + current.x * ADRIFT * dt, seine.tail.z + current.z * ADRIFT * dt);
        return false;
      }
      serrador.tension = easing;
      const working = easing > 0.01;
      coil.setEnabled(!working);
      rope.show(working);
      if (!working) return false;

      const corners = route();
      const last = corners[corners.length - 1];
      const spare = corners.slice(1).reduce((rest, p, i) => rest - flat(corners[i], p), CABLE);
      const distance = flat(last, seine.tail);
      serrador.taut = open && distance > spare;
      if (serrador.taut) {
        const k = spare / distance;
        seine.pullTail(last.x + (seine.tail.x - last.x) * k, last.z + (seine.tail.z - last.z) * k);
        boat.speed *= Math.exp(-DRAG * dt);
        strain += dt * (STRAIN.held + STRAIN.fast * Math.max(0, Math.abs(boat.speed) - EASY) + STRAIN.current * pull);
      } else strain = Math.max(0, strain - REST * dt);
      if (strain >= 1) {
        serrador.state = 'solto';
        serrador.taut = false;
        rope.show(false);
        coil.setEnabled(true);
        return true;
      }
      draw(corners, Math.max(0, spare - distance) * easing);
      return false;
    },
  };

  /** Da borda de estibordo à ponta: dá a volta por trás da popa, nunca por cima da arte nem junto à hélice. */
  function route() {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    const [dx, dz] = [seine.tail.x - boat.position.x, seine.tail.z - boat.position.z];
    const [side, ahead] = [dx * cos - dz * sin, dx * sin + dz * cos];
    const rail = portRail(TIE_Z);
    const corners = [local(-rail.x + 0.12, rail.y, TIE_Z)];
    if (side < 1.9) corners.push(local(CORNERS[0][0], 0, CORNERS[0][1]));
    if (side < -1.9 && ahead > CORNERS[1][1]) corners.push(local(CORNERS[1][0], 0, CORNERS[1][1]));
    return corners;
  }

  /** Esticado, vai a direito; com folga, faz voltas na água. */
  function draw(corners, slack) {
    const points = [...corners, seine.tail];
    const spans = points.slice(1).map((p, i) => Math.max(0.05, flat(points[i], p)));
    const total = spans.reduce((sum, n) => sum + n, 0);
    const swing = Math.min(1.2, 0.12 * slack);
    const top = corners[0].y;
    rope.draw(Array.from({ length: STEPS + 1 }, (_, i) => {
      let [along, n] = [(i / STEPS) * total, 0];
      while (n < spans.length - 1 && along > spans[n]) along -= spans[n++];
      const [a, b, t] = [points[n], points[n + 1], clamp01(along / spans[n])];
      const wave = n === spans.length - 1 ? (swing * Math.sin(3 * Math.PI * t) * (1 + 0.1 * Math.sin(time))) / spans[n] : 0;
      const [x, z] = [a.x + (b.x - a.x) * t - (b.z - a.z) * wave, a.z + (b.z - a.z) * t + (b.x - a.x) * wave];
      const water = ocean.heightAt(x, z) + 0.05;
      // Da borda à água: em pouco espaço com folga, em mais com o cabo esticado.
      const fall = serrador.taut ? 9 : 4;
      const down = Math.max(0, 1 - ((i / STEPS) * total) / fall);
      return v3(x, water + Math.max(0, top - water) * down * (serrador.taut ? 1 : down), z);
    }));
  }

  serrador.reset();
  return serrador;
}
