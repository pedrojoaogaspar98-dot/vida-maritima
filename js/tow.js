// As duas cubas: vão a reboque atrás da arte até ao sítio da luz. Aí soltam-se, afastam-se à ginga, põem as luzes na água e
// ficam fixas a juntar o peixe. Com o cerco fechado, recolhem as luzes, saem por cima das boias e voltam para a popa da arte.
import { FLOAT_Y, boatMaterials } from './arte.js';
import { CUBA_SCALE, createCuba } from './cuba.js';
import { createLamps } from './lamps.js';
import { createRope, hang } from './ropes.js';

const COUNT = 2;
const LINE = [4.6, 2.8];             // m de cabo: da arte à primeira, e desta à segunda
const HITCH = [0.62, 1.2, -4.25];    // na popa da arte, a estibordo do motor
const PACE = 1.9;                    // m/s à ginga
const TURN = 0.7;                    // rad/s
const REEL = 2.6;                    // m/s, a encurtar o cabo quando voltam a ser rebocadas
const JUMP = 8;                      // m numa só imagem: a arte mudou de sítio, não navegou
const APART = 4.4;                   // m de cada cuba ao meio da luz: o peixe junta-se entre as duas
const LOST = 70;                     // m da arte: o reboque já não as vai buscar, voltam por si
const FAR = 1e6;                     // onde ficam os sólidos quando não contam
const BLINK = 0.45;                  // s acesa e s apagada, a chamar a arte
const WAY_OUT = [[-7, 35], [17, 15], [14, -8]]; // saída do cerco e volta à arte, pela proa
const TRAIL = [[0, 0], [3.5, 3]];    // a segunda não vai pelo mesmo sítio

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function createTow(scene, boat, ocean, shoal) {
  const mats = boatMaterials(scene);
  const cubas = Array.from({ length: COUNT }, (_, i) => ({
    ...createCuba(scene, i, i ? -1 : 1), rope: createRope(scene, mats.rope, 0.02), x: 0, z: 0, heading: 0, line: LINE[i], leg: 0, stroke: i,
  }));
  for (const cuba of cubas) cuba.lamps = createLamps(scene, ocean, cuba);
  const colliders = cubas.map(() => ({ minX: FAR, maxX: FAR, minZ: FAR, maxZ: FAR }));
  const last = { x: Infinity, z: 0 };
  let towing = true;
  let center = null;  // meio da luz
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
      cuba.lamps.stow();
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

  /** No sítio: cada cuba do seu lado da luz, com a proa para o rumo que a arte trazia. */
  function station(cuba, i, dt) {
    const [sin, cos] = [Math.sin(center.heading), Math.cos(center.heading)];
    const off = (i ? 1 : -1) * APART;
    const spot = { x: center.x + off * cos, z: center.z - off * sin };
    if (!row(cuba, spot, dt)) return;
    // Já lá está: acerta-se devagar e fica.
    const ease = 1 - Math.exp(-0.9 * dt);
    cuba.x += (spot.x - cuba.x) * ease;
    cuba.z += (spot.z - cuba.z) * ease;
    cuba.heading += wrap(center.heading - cuba.heading) * ease;
    cuba.there = Math.abs(wrap(center.heading - cuba.heading)) < 0.35;
  }

  /** Sólidas enquanto estão na luz, para a arte não as atravessar. */
  function block(cuba, box, on) {
    const [sin, cos] = [Math.abs(Math.sin(cuba.heading)), Math.abs(Math.cos(cuba.heading))];
    const [x, z] = on ? [cuba.x, cuba.z] : [FAR, FAR];
    Object.assign(box, { minX: x - 2 * sin - 0.4, maxX: x + 2 * sin + 0.4, minZ: z - 2 * cos - 0.4, maxZ: z + 2 * cos + 0.4 });
  }

  function float(cuba, i) {
    const [sin, cos] = [Math.sin(cuba.heading), Math.cos(cuba.heading)];
    const at = (side, ahead) => ocean.heightAt(cuba.x + side * cos + ahead * sin, cuba.z - side * sin + ahead * cos);
    const [bow, stern, right, left] = [at(0, 1.7), at(0, -1.7), at(0.7, 0), at(-0.7, 0)];
    cuba.root.position.set(cuba.x, (bow + stern + right + left) / 4 + FLOAT_Y * CUBA_SCALE, cuba.z);
    cuba.root.rotation.set(Math.atan2(stern - bow, 3.4), cuba.heading, Math.atan2(right - left, 1.4) * 0.8 + 0.03 * Math.sin(time * 1.3 + i));
  }

  line();
  return {
    colliders,
    /** As duas luzes estão na água, acesas. */
    get shining() { return cubas.every(({ lamps }) => lamps.afloat); },
    /** Onde ficam se se largarem agora. */
    midpoint: () => ({ x: (cubas[0].x + cubas[1].x) / 2, z: (cubas[0].z + cubas[1].z) / 2, heading: boat.heading }),

    /**
     * at: 'tow' (a reboque), 'light' (na luz, fixas) ou 'leave' (cerco fechado). light: o sítio da luz. blinking: a chamar
     * a arte. adrift: rede a sair, tudo vai com a corrente.
     */
    update(dt, at, light, blinking, adrift) {
      time += dt;
      const jumped = Math.hypot(boat.position.x - last.x, boat.position.z - last.z) > JUMP;
      Object.assign(last, { x: boat.position.x, z: boat.position.z });
      const tied = at === 'tow';
      const gone = tied && !towing && Math.hypot(cubas[0].x - boat.position.x, cubas[0].z - boat.position.z) > LOST;
      if (jumped && tied) line();
      if (gone) line();
      if (tied && !towing) {
        cubas.forEach((cuba, i) => {
          const hitch = hitchOf(i);
          cuba.line = Math.max(LINE[i], Math.hypot(hitch.x - cuba.x, hitch.z - cuba.z) - cuba.half);
          cuba.rope.show(true);
        });
      } else if (!tied && towing) {
        for (const cuba of cubas) {
          cuba.leg = 0;
          cuba.there = false;
          cuba.rope.show(false);
        }
      }
      towing = tied;
      if (at === 'light') center = adrift ? { x: shoal.x, z: shoal.z, heading: light.heading } : light;
      cubas.forEach((cuba, i) => {
        if (tied) follow(cuba, i, dt);
        else if (at === 'light') station(cuba, i, dt);
        else if (!cuba.lamps.stowed) cuba.scull(cuba.stroke); // primeiro as luzes para dentro
        else {
          const { leg } = cuba;
          const [side, ahead] = WAY_OUT[leg];
          if (row(cuba, ofBoat(side + TRAIL[i][0], ahead - (leg === 2 ? 5 * i : 0) + (leg === 0 ? TRAIL[i][1] : 0)), dt)) cuba.leg = Math.min(WAY_OUT.length - 1, leg + 1);
        }
        float(cuba, i);
        block(cuba, colliders[i], at === 'light' && cuba.there);
        cuba.lamps.update(dt, at === 'light' && cuba.there, !blinking || time % (2 * BLINK) < BLINK);
        if (tied) {
          const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
          const hitch = hitchOf(i);
          cuba.rope.draw(hang(hitch, bow, Math.max(cuba.line, BABYLON.Vector3.Distance(hitch, bow)) * 1.03, ocean.heightAt));
        }
      });
    },
  };
}

