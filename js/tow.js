// As duas cubas: vão a reboque atrás da arte até ao cardume. Quando se larga a rede soltam-se, vão à ginga pôr a luz
// em cima do peixe e, com o cerco fechado, saem por cima das boias e voltam para a popa da arte.
import { boatMaterials } from './arte.js';
import { createCuba } from './cuba.js';
import { createRope, hang } from './ropes.js';

const COUNT = 2;
const LINE = [4.6, 2.8];             // m de cabo: da arte à primeira, e desta à segunda
const HITCH = [0.62, 1.2, -4.25];    // na popa da arte, a estibordo do motor
const PACE = 1.9;                    // m/s à ginga
const TURN = 0.7;                    // rad/s
const REEL = 2.6;                    // m/s, a encurtar o cabo quando voltam a ser rebocadas
const JUMP = 8;                      // m numa só imagem: a arte mudou de sítio, não navegou
const BY_FISH = [[-3.5, 3], [-1, -4.5]];   // junto ao cardume: m para leste e para norte
const WAY_OUT = [[-7, 35], [17, 15], [14, -8]]; // saída do cerco e volta à arte, pela proa
const TRAIL = [[0, 0], [3.5, 3]];    // a segunda não vai pelo mesmo sítio

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createTow(scene, boat, ocean, shoal) {
  const mats = boatMaterials(scene);
  const cubas = Array.from({ length: COUNT }, (_, i) => ({
    ...createCuba(scene, i), rope: createRope(scene, mats.rope, 0.02), x: 0, z: 0, heading: 0, line: LINE[i], leg: 0, stroke: i,
  }));
  const last = { x: Infinity, z: 0 };
  let towing = true;
  let time = 0;

  const ofBoat = (side, ahead, from = boat.position) => {
    const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
    return { x: from.x + side * cos + ahead * sin, z: from.z - side * sin + ahead * cos };
  };
  const hitchOf = (i) => (i ? BABYLON.Vector3.TransformCoordinates(cubas[i - 1].stern, cubas[i - 1].root.computeWorldMatrix(true))
    : BABYLON.Vector3.TransformCoordinates(v3(...HITCH), boat.root.computeWorldMatrix(true)));

  function line() {
    let ahead = HITCH[2];
    cubas.forEach((cuba, i) => {
      ahead -= LINE[i] + cuba.half;
      Object.assign(cuba, ofBoat(0.5, ahead), { heading: boat.heading, line: LINE[i] });
      ahead -= cuba.half;
    });
  }

  /** O cabo puxa-as; com folga, ficam a cair devagar para trás de quem as leva. */
  function follow(cuba, i, dt) {
    const hitch = hitchOf(i);
    const lead = i ? cubas[i - 1].heading : boat.heading;
    cuba.line = Math.max(LINE[i], cuba.line - REEL * dt);
    const reach = cuba.line + cuba.half;
    const behind = { x: hitch.x - Math.sin(lead) * reach, z: hitch.z - Math.cos(lead) * reach };
    const [bx, bz] = [behind.x - cuba.x, behind.z - cuba.z];
    const off = Math.hypot(bx, bz);
    const ease = Math.min(0.35, off * 0.2) * dt / Math.max(0.01, off);
    cuba.x += bx * ease;
    cuba.z += bz * ease;
    const [dx, dz] = [hitch.x - cuba.x, hitch.z - cuba.z];
    const far = Math.max(0.01, Math.hypot(dx, dz));
    const near = cuba.half + 0.9;
    const wanted = Math.max(near, Math.min(reach, far));
    cuba.x = hitch.x - (dx / far) * wanted;
    cuba.z = hitch.z - (dz / far) * wanted;
    cuba.heading += wrap(Math.atan2(dx, dz) - cuba.heading) * (1 - Math.exp(-2.5 * dt));
    cuba.scull(null);
    cuba.light(false);
  }

  /** À ginga até este sítio. Devolve true quando lá está. */
  function row(cuba, to, dt) {
    const [dx, dz] = [to.x - cuba.x, to.z - cuba.z];
    const far = Math.hypot(dx, dz);
    if (far < 1.2) {
      cuba.stroke += dt * 0.9; // só para não descair
      cuba.scull(cuba.stroke);
      return true;
    }
    const turn = wrap(Math.atan2(dx, dz) - cuba.heading);
    cuba.heading += Math.max(-TURN * dt, Math.min(TURN * dt, turn));
    const speed = PACE * Math.max(0.15, Math.cos(turn)) * Math.min(1, far / 3);
    cuba.x += Math.sin(cuba.heading) * speed * dt;
    cuba.z += Math.cos(cuba.heading) * speed * dt;
    cuba.stroke += dt * 4.4;
    cuba.scull(cuba.stroke);
    return far < 3;
  }

  /** Sítio da luz, ao pé do cardume. */
  const lightSpot = (i) => ({ x: shoal.x + BY_FISH[i][0], z: shoal.z + BY_FISH[i][1] });

  function float(cuba, i) {
    const [sin, cos] = [Math.sin(cuba.heading), Math.cos(cuba.heading)];
    const at = (side, ahead) => ocean.heightAt(cuba.x + side * cos + ahead * sin, cuba.z - side * sin + ahead * cos);
    const [bow, stern, right, left] = [at(0, 1.7), at(0, -1.7), at(0.7, 0), at(-0.7, 0)];
    cuba.root.position.set(cuba.x, (bow + stern + right + left) / 4 + 0.03, cuba.z);
    cuba.root.rotation.set(Math.atan2(stern - bow, 3.4), cuba.heading, Math.atan2(right - left, 1.4) * 0.8 + 0.03 * Math.sin(time * 1.3 + i));
  }

  line();
  return {
    /** at: 'tow' (a reboque), 'light' (rede a sair, luz no cardume) ou 'leave' (cerco fechado). */
    update(dt, at) {
      time += dt;
      const jumped = Math.hypot(boat.position.x - last.x, boat.position.z - last.z) > JUMP;
      Object.assign(last, { x: boat.position.x, z: boat.position.z });
      const tied = at === 'tow';
      if (jumped) line();
      else if (tied && !towing) {
        cubas.forEach((cuba, i) => {
          const hitch = hitchOf(i);
          cuba.line = Math.hypot(hitch.x - cuba.x, hitch.z - cuba.z) - cuba.half;
          cuba.rope.show(true);
        });
      } else if (!tied && towing) {
        for (const cuba of cubas) {
          cuba.leg = 0;
          cuba.rope.show(false);
        }
      }
      towing = tied;
      cubas.forEach((cuba, i) => {
        if (tied) follow(cuba, i, dt);
        else if (at === 'light') cuba.light(row(cuba, lightSpot(i), dt));
        else {
          cuba.light(false);
          const { leg } = cuba;
          const [side, ahead] = WAY_OUT[leg];
          if (row(cuba, ofBoat(side + TRAIL[i][0], ahead - (leg === 2 ? 5 * i : 0) + (leg === 0 ? TRAIL[i][1] : 0)), dt)) cuba.leg = Math.min(WAY_OUT.length - 1, leg + 1);
        }
        float(cuba, i);
        if (tied) {
          const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
          const hitch = hitchOf(i);
          cuba.rope.draw(hang(hitch, bow, Math.max(cuba.line, BABYLON.Vector3.Distance(hitch, bow)) * 1.03, ocean.heightAt));
        }
      });
    },
  };

}
