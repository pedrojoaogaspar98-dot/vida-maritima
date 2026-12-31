// Safa: larga-se só a boia de marcação, presa à cabeça da rede por um cabo comprido, o rabicho. A rede fica a bordo, seca.
// A boia deriva com a corrente e o vento, e é por ela que o mestre lê o mar. Pode recolher-se, ou arrear-se a rede a partir dali.
import { boatMaterials, portRail } from './arte.js';
import { play } from './effects.js';
import { createRope } from './ropes.js';
import { SINAIS } from './torrent.js';

const THROW = 1.4;        // s da mão à água
const REEL = 4;           // m/s a recolher o cabo
const ABOARD = 2.2;       // m de cabo com que a boia já se apanha à mão
const RAIL_Z = -2.45;     // por onde passa o cabo, na borda de bombordo, à frente do cunho
const STOWED = { at: [-0.74, 1.25, -2.97], size: 0.48 }; // a boia arrumada, em cima da divisão da popa
const COIL = { at: [-0.1, 1.03, -2.93], turns: 7 };     // o rabicho, colhido ao lado dela
const SPLASH = [-8, 0, -3];
const WAVES = 3;          // meias voltas que o cabo com folga faz na água
const STEPS = 30;
const HULL = [2, 5.4];      // m do meio da arte à boia encostada: aos lados e nas pontas

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const mix = (a, b, k) => a + (b - a) * k;
const clamp01 = (n) => Math.max(0, Math.min(1, n));

/** Boia grande, laranja e revestida a malha. */
function buildBuoy(scene) {
  const buoy = BABYLON.MeshBuilder.CreateSphere('safa-buoy', { diameter: 1, segments: 12 }, scene);
  buoy.material = new BABYLON.StandardMaterial('safa-buoy', scene);
  buoy.material.diffuseColor = BABYLON.Color3.FromHexString('#f0641c');
  buoy.material.emissiveColor = buoy.material.diffuseColor.scale(0.55);
  buoy.material.specularColor = BABYLON.Color3.Black();
  const cover = BABYLON.MeshBuilder.CreateSphere('safa-buoy-net', { diameter: 1.03, segments: 5 }, scene);
  cover.material = new BABYLON.StandardMaterial('safa-buoy-net', scene);
  cover.material.diffuseColor = BABYLON.Color3.FromHexString('#20262a');
  cover.material.wireframe = true;
  cover.material.alpha = 0.5;
  cover.parent = buoy;
  for (const mesh of [buoy, cover]) mesh.isPickable = false;
  buoy.setEnabled(false);
  return buoy;
}

/** O rabicho colhido às voltas, pronto a correr, até à boia. */
function buildCoil(scene, root, material) {
  const [x, y, z] = COIL.at;
  const steps = 18;
  const path = Array.from({ length: COIL.turns * steps + 1 }, (_, i) => {
    const angle = (i / steps) * 2 * Math.PI;
    const wide = 1 + 0.12 * Math.sin(i * 0.9);
    return v3(x + 0.22 * wide * Math.cos(angle), y + 0.022 * (i / steps), z + 0.11 * wide * Math.sin(angle));
  });
  const [bx, by, bz] = STOWED.at;
  path.push(v3(bx + 0.4, y + 0.1, z), v3(bx + 0.22, by - 0.1, bz));
  const coil = BABYLON.MeshBuilder.CreateTube('safa-coil', { path, radius: 0.02, tessellation: 5 }, scene);
  coil.material = material;
  coil.parent = root;
  coil.isPickable = false;
  return coil;
}

export function createSafa(scene, boat, ocean) {
  const mesh = buildBuoy(scene);
  const material = boatMaterials(scene).rope;
  const rope = createRope(scene, material, 0.06);
  const coil = buildCoil(scene, boat.root, material);
  const buoy = { x: 0, z: 0 };
  let state = '';     // '' (a bordo), out (na água) ou in (a recolher)
  let time = 0;
  let cable = 0;      // m do rabicho
  let length = 0;     // m que estão fora
  let from = null;    // donde foi atirada
  let taut = false;

  const local = (x, y, z) => BABYLON.Vector3.TransformCoordinates(v3(x, y, z), boat.root.computeWorldMatrix(true));

  function stow() {
    state = '';
    taut = false;
    // Arrumada na popa, com o cabo à mão.
    mesh.parent = boat.root;
    mesh.position.set(...STOWED.at);
    mesh.rotation.set(0.4, 0.4, 0);
    mesh.scaling.setAll(STOWED.size);
    mesh.setEnabled(true);
    coil.setEnabled(true);
    rope.show(false);
  }
  stow();

  /** Põe um ponto fora do casco, se lá caiu dentro; diz onde fica, visto da arte. */
  function clearHull(point) {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    const [dx, dz] = [point.x - boat.position.x, point.z - boat.position.z];
    let [side, ahead] = [dx * cos - dz * sin, dx * sin + dz * cos];
    const inside = Math.hypot(side / HULL[0], ahead / HULL[1]);
    if (inside < 1) {
      [side, ahead] = inside > 0.01 ? [side / inside, ahead / inside] : [-HULL[0], 0];
      point.x = boat.position.x + side * cos + ahead * sin;
      point.z = boat.position.z - side * sin + ahead * cos;
    }
    return { side, ahead };
  }

  /** Por onde passa o cabo, da borda de bombordo à boia: se ela está do outro lado, dá a volta pela proa ou pela popa. */
  function route(end, { side, ahead }) {
    if (side < -1) return [end];
    const tip = ahead < 0 ? -1 : 1;
    return [end, local(-1.9, 0, tip * 3), local(0, 0, tip * HULL[1])];
  }

  /** O cabo a boiar: com folga faz voltas na água; esticado, vai a direito. */
  function drawRope(corners, wet) {
    const points = [...corners, mesh.position];
    const spans = points.slice(1).map((p, i) => Math.max(0.05, Math.hypot(p.x - points[i].x, p.z - points[i].z)));
    const total = spans.reduce((sum, n) => sum + n, 0);
    const swing = Math.min(2.2, (2 * Math.sqrt(Math.max(0, length - total) * total)) / (Math.PI * WAVES));
    const landed = clamp01(time / THROW);
    const { y: top } = corners[0];
    rope.draw(Array.from({ length: STEPS + 1 }, (_, i) => {
      const k = i / STEPS;
      let [along, n] = [k * total, 0];
      while (n < spans.length - 1 && along > spans[n]) along -= spans[n++];
      const [a, b, t] = [points[n], points[n + 1], along / spans[n]];
      // As voltas são no último troço, longe do casco.
      const wave = n === spans.length - 1 ? (swing * landed * Math.sin(Math.PI * WAVES * t + 0.15 * Math.sin(time * 0.8) * Math.sin(Math.PI * t))) / spans[n] : 0;
      const point = v3(mix(a.x, b.x, t) - (b.z - a.z) * wave, 0, mix(a.z, b.z, t) + (b.x - a.x) * wave);
      if (!wet && k * total > 0.4) clearHull(point);
      const water = ocean.heightAt(point.x, point.z) + 0.05;
      // Da borda, cai até à água em pouco mais de 2 m.
      const hung = wet ? 0 : Math.max(0, top - water) * Math.max(0, 1 - (k * total) / 2.3) ** 2;
      point.y = mix(mix(top, mesh.position.y, k), water + hung, landed);
      return point;
    }));
  }

  const safa = {
    /** Onde está a boia. */
    buoy,
    grow: 1, // vezes que a boia cresce, vista de cima
    get out() { return state !== ''; },
    /** O cabo não dá mais: a boia vem atrás da arte. */
    get taut() { return taut; },

    /** Boia à água, da popa, por bombordo, com este cabo. */
    drop(metres) {
      cable = metres;
      state = 'out';
      time = 0;
      length = cable;
      from = local(...STOWED.at);
      const { x, z } = local(-Math.min(-SPLASH[0], 1.8 + 0.7 * cable), 0, SPLASH[2]);
      Object.assign(buoy, { x, z });
      mesh.parent = null;
      coil.setEnabled(false);
      rope.show(true);
      play('plunge', 0.8, buoy, 45);
    },

    /** Puxa-se o cabo até a boia chegar a bordo. */
    pull() {
      if (state !== 'out') return;
      state = 'in';
      const { x, z } = local(-1.3, 0, RAIL_Z);
      length = Math.min(cable, Math.hypot(buoy.x - x, buoy.z - z) + 0.5);
    },

    stow,

    /** drift: m/s da boia; force: a correnteza, de 0 a 1, que a deita e a mete na água; head: cabeça da rede, se já está na água; sem ela, o cabo vai à borda da arte. */
    update(dt, drift, head = null, force = 0) {
      if (!state) return;
      time += dt;
      const rail = portRail(RAIL_Z);
      const end = head ? v3(head.x, ocean.heightAt(head.x, head.z) + 0.05, head.z) : local(rail.x, rail.y + 0.08, RAIL_Z);
      buoy.x += drift.x * dt;
      buoy.z += drift.z * dt;
      if (state === 'in') {
        length -= REEL * dt;
        if (length < ABOARD) return stow();
      }
      const corners = head ? [end] : route(end, clearHull(buoy));
      // O que sobra do cabo, da última volta à boia.
      const last = corners[corners.length - 1];
      const left = corners.slice(1).reduce((rest, p, i) => rest - Math.hypot(p.x - corners[i].x, p.z - corners[i].z), length);
      const [dx, dz] = [buoy.x - last.x, buoy.z - last.z];
      const distance = Math.hypot(dx, dz);
      taut = distance > Math.max(1, left);
      if (taut) {
        buoy.x = last.x + (dx / distance) * Math.max(1, left);
        buoy.z = last.z + (dz / distance) * Math.max(1, left);
      }
      const fly = clamp01(time / THROW);
      const float = ocean.heightAt(buoy.x, buoy.z) + 0.14 - SINAIS.afunda * force * safa.grow;
      mesh.position.set(mix(from.x, buoy.x, fly), mix(from.y, float, fly) + 1.3 * Math.sin(Math.PI * fly), mix(from.z, buoy.z, fly));
      const size = mix(STOWED.size, safa.grow, fly);
      const lying = force * fly;
      mesh.scaling.set(size * (1 - 0.15 * lying), size * (1 - 0.15 * lying), size * (1 + 0.5 * lying)); // a correnteza deita-a e estica-a
      mesh.rotation.set(mix(0.3 * Math.sin(time * 0.9), -SINAIS.deita * 0.6 + 0.12 * Math.sin(time * 5), lying), lying > 0 ? Math.atan2(drift.x, drift.z) : 0.4, (1 - lying) * 0.25 * Math.sin(time * 0.7));
      return drawRope(corners, Boolean(head));
    },
  };
  return safa;
}
