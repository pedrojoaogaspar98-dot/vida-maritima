// As duas cubas. Não ficam na boia: esperam em terra, na areia, e quando a arte sai vão a reboque até ao destino da pesca. De dia vão
// sem luz: ao arrear a rede soltam o cabo, esperam fora do cerco e voltam ao reboque no fim da alagem. De noite, no destino,
// larga-se uma de cada vez, onde o jogador quiser, e cada uma fica fixa no seu lugar, com a luz acesa. Com o cerco fechado, a que
// lá estava dentro apaga, sai por cima das boias e espera; com a rede arrumada, volta à ginga para o lugar dela. Só mudam de lugar
// se o mestre as levar outra vez a reboque.
import { FLOAT_Y, boatMaterials } from './arte.js';
import { CUBA_SCALE, createCuba } from './cuba.js';
import { play } from './effects.js';
import { createRope, hang } from './ropes.js';
import { weighCuba } from './weight.js';

export const CUBAS = 2;
const LINE = [4.6, 2.8];             // m de cabo: da arte à primeira, e desta à segunda
const HITCH = [0.62, 1.2, -4.25];    // na popa da arte, a estibordo do motor
const PACE = 1.9;                    // m/s à ginga
const TURN = 0.7;                    // rad/s
const REEL = 2.6;                    // m/s, a encurtar o cabo quando voltam a ser rebocadas
const JUMP = 8;                      // m numa só imagem: a arte mudou de sítio, não navegou
const SETTLING = 3;                  // s até acender, depois de largada
const LOST = 70;                     // m da arte: o reboque já não a vai buscar, volta por si
const FAR = 1e6;                     // onde ficam os sólidos quando não contam
const BLINK = 0.45;                  // s acesa e s apagada, a chamar a arte
const WAY_OUT = [[-7, 35], [17, 15], [14, -8]]; // saída do cerco e volta à arte, pela proa
const ASIDE = [[24, -6], [24, -14]]; // onde esperam, a estibordo de onde a arte larga a rede
const NEARBY = [[14, -8], [14, -15]]; // e com o cerco fechado, ao pé da arte
const AROUND = 9;                    // m: por onde contorna a arte, a caminho do lugar
const BEACHED = 0.29;                // m da origem à quilha: pousada na areia

const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** arte e dourado: quem as pode rebocar. É o dourado, se for com ela; senão, a arte. ashore: { spots, groundAt }, onde esperam em terra. */
export function createTow(scene, arte, dourado, ocean, ashore) {
  const mats = boatMaterials(scene);
  // state: 'shore' (na areia), 'berth' (presa à arte, na boia, sem ninguém), 'ferry' (a levar os homens, embark.js), 'tow' (a reboque), 'post' (fixa, com a luz), 'leave' (a sair do cerco), 'back' (a voltar
  // para o lugar) ou 'aside' (à espera, fora do cerco). place: o lugar onde o mestre a pôs.
  const cubas = Array.from({ length: CUBAS }, (_, i) => ({
    ...createCuba(scene, i), rope: createRope(scene, mats.rope, 0.02), index: i, state: '', place: null, x: 0, z: 0, heading: 0, line: 0, leg: 0, stroke: i, time: 0, load: 0,
  }));
  const colliders = cubas.map(() => ({ minX: FAR, maxX: FAR, minZ: FAR, maxZ: FAR }));
  const last = { x: Infinity, z: 0 };
  let boat = arte;    // de quem vai o reboque preso
  let train = [];     // as que vão a reboque, por ordem a partir da arte
  let time = 0;
  let rigged = false; // levam o gerador e as luzes
  let dark = false;   // já escureceu: só então se acendem

  const seenFrom = ({ position, heading }, side, ahead) => {
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    return { x: position.x + side * cos + ahead * sin, z: position.z - side * sin + ahead * cos };
  };
  const ofArte = (side, ahead) => seenFrom(arte, side, ahead);
  const hitchOf = (place) => (place ? BABYLON.Vector3.TransformCoordinates(train[place - 1].stern, train[place - 1].root.computeWorldMatrix(true))
    : BABYLON.Vector3.TransformCoordinates(v3(...HITCH), boat.root.computeWorldMatrix(true)));

  function enter(cuba, state) {
    cuba.state = state;
    cuba.time = cuba.leg = 0;
    if (state !== 'tow' && state !== 'berth') train = train.filter((other) => other !== cuba);
    if (state === 'shore' || state === 'berth' || state === 'tow' || state === 'post') cuba.scull(null);
    cuba.man(state !== 'shore' && state !== 'berth');
    if (state !== 'tow' && state !== 'berth') cuba.rope.show(false);
  }

  /** Atrás de quem as leva, a direito. */
  function line() {
    let ahead = HITCH[2];
    train.forEach((cuba, place) => {
      ahead -= LINE[place] + cuba.half;
      Object.assign(cuba, seenFrom(boat, 0.5, ahead), { heading: boat.heading, line: LINE[place] });
      ahead -= cuba.half;
      float(cuba);
    });
  }

  function beach(cuba) {
    const { x, z, heading } = ashore.spots[cuba.index];
    enter(cuba, 'shore');
    Object.assign(cuba, { x, z, heading });
    const ahead = { x: Math.sin(heading), z: Math.cos(heading) };
    const at = (k) => ashore.groundAt(x + ahead.x * k, z + ahead.z * k);
    cuba.root.position.set(x, (at(1.4) + at(-1.4)) / 2 + BEACHED, z);
    cuba.root.rotation.set(Math.atan2(at(-1.4) - at(1.4), 2.8), heading, 0.07);
  }

  /** Volta para o reboque, atrás das que já lá vão. */
  function join(cuba) {
    if (!train.length) boat = dourado.escorting ? dourado : arte;
    enter(cuba, 'tow');
    train.push(cuba);
    const hitch = hitchOf(train.length - 1);
    cuba.line = Math.max(LINE[train.length - 1], Math.hypot(hitch.x - cuba.x, hitch.z - cuba.z) - cuba.half);
    cuba.rope.show(true);
  }

  /** O dourado foi-se embora: a arte fica com as que ele levava. */
  function handOver() {
    boat = arte;
    if (!train.length) return;
    const hitch = hitchOf(0);
    train[0].line = Math.max(LINE[0], Math.hypot(hitch.x - train[0].x, hitch.z - train[0].z) - train[0].half);
  }

  /** O cabo puxa-as; com folga, ficam a cair devagar para trás de quem as leva. */
  function follow(cuba, place, dt) {
    const hitch = hitchOf(place);
    const lead = place ? train[place - 1].heading : boat.heading;
    cuba.line = Math.max(LINE[place], cuba.line - REEL * dt);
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
    const speed = PACE * weighCuba(rigged).pace * Math.max(0.15, Math.cos(turn)) * Math.min(1, far / 3);
    cuba.x += Math.sin(cuba.heading) * speed * dt;
    cuba.z += Math.cos(cuba.heading) * speed * dt;
    cuba.stroke += dt * 4.4;
    cuba.scull(cuba.stroke);
    return far < 3;
  }

  function leave(cuba, dt) {
    const [side, ahead] = WAY_OUT[cuba.leg];
    if (row(cuba, ofArte(side, ahead), dt)) cuba.leg = Math.min(WAY_OUT.length - 1, cuba.leg + 1);
  }

  /** À ginga para o lugar dela, sem passar por cima da arte. */
  function goBack(cuba, dt) {
    const { place } = cuba;
    const [dx, dz] = [place.x - cuba.x, place.z - cuba.z];
    const far = Math.max(0.01, Math.hypot(dx, dz));
    const [ax, az] = [arte.position.x - cuba.x, arte.position.z - cuba.z];
    const along = (ax * dx + az * dz) / far;
    const side = (ax * dz - az * dx) / far; // m da arte ao caminho; positivo: fica à direita dele
    const blocked = along > 0 && along < far + AROUND / 2 && Math.abs(side) < AROUND - 1;
    if (blocked && far - along < AROUND) { // a arte está em cima do lugar: espera ao lado
      if (along < AROUND + 2) return;
      row(cuba, place, dt);
    } else if (blocked) {
      const way = side > 0 ? -1 : 1;
      const [px, pz] = [arte.position.x + (way * AROUND * dz) / far, arte.position.z - (way * AROUND * dx) / far];
      row(cuba, { x: px + (dx / far) * 4, z: pz + (dz / far) * 4 }, dt);
    } else if (far < 1.3) enter(cuba, 'post'); else row(cuba, place, dt);
  }

  /** Larga o cabo e fica fora do cerco, à ginga. */
  function wait(cuba) {
    enter(cuba, 'aside');
    cuba.spot = ofArte(...ASIDE[cuba.index]);
  }

  /** Enquanto a rede sai, o sítio da espera vai com a corrente, como tudo o que está na água. */
  function standBy(cuba, lance, dt) {
    if (lance === 'open') {
      cuba.spot.x += ocean.current.x * dt;
      cuba.spot.z += ocean.current.z * dt;
    } else cuba.spot = ofArte(...NEARBY[cuba.index]);
    row(cuba, cuba.spot, dt);
  }

  /** Sólidas enquanto estão fixas, para a arte não as atravessar. */
  function block(cuba) {
    const [sin, cos] = [Math.abs(Math.sin(cuba.heading)), Math.abs(Math.cos(cuba.heading))];
    const [x, z] = cuba.state === 'post' && cuba.time > SETTLING ? [cuba.x, cuba.z] : [FAR, FAR];
    Object.assign(colliders[cuba.index], { minX: x - 1.7 * sin - 0.4, maxX: x + 1.7 * sin + 0.4, minZ: z - 1.7 * cos - 0.4, maxZ: z + 1.7 * cos + 0.4 });
  }

  function float(cuba) {
    const [sin, cos] = [Math.sin(cuba.heading), Math.cos(cuba.heading)];
    const sink = weighCuba(rigged, cuba.load).sink;
    const at = (side, ahead) => {
      const [x, z] = [cuba.x + side * cos + ahead * sin, cuba.z - side * sin + ahead * cos];
      const water = ocean.heightAt(x, z);
      return cuba.state === 'ferry' ? Math.max(water, ashore.groundAt(x, z) + BEACHED - FLOAT_Y * CUBA_SCALE + sink) : water; // na areia, pousada
    };
    const [bow, stern, right, left] = [at(0, 1.5), at(0, -1.5), at(0.6, 0), at(-0.6, 0)];
    cuba.root.position.set(cuba.x, (bow + stern + right + left) / 4 + FLOAT_Y * CUBA_SCALE - sink, cuba.z);
    cuba.root.rotation.set(Math.atan2(stern - bow, 3), cuba.heading, Math.atan2(right - left, 1.2) * 0.8 + 0.03 * Math.sin(time * 1.3 + cuba.index));
  }

  for (const cuba of cubas) {
    cuba.rig(false);
    beach(cuba);
  }
  return {
    colliders,
    /** As que estão fixas no mar: { x, z }. */
    get posts() { return cubas.filter(({ state }) => state === 'post'); },
    /** Os lugares das que estão fixas ou a caminho de lá: { cuba, x, z }. */
    get places() { return cubas.filter(({ state }) => state === 'post' || state === 'back').map((cuba) => ({ cuba, x: cuba.place.x, z: cuba.place.z })); },
    /** A que vai a voltar para o seu lugar, se houver: { blocked } com a arte em cima dele. */
    get returning() {
      const cuba = cubas.find(({ state }) => state === 'back');
      return cuba ? { blocked: Math.hypot(cuba.place.x - arte.position.x, cuba.place.z - arte.position.z) < AROUND } : null;
    },
    shining: (cuba) => dark && cuba.state === 'post' && cuba.time > SETTLING,
    /** A última do reboque, que é a primeira a largar-se. */
    get next() { return train.at(-1) ?? null; },
    /** Larga a última do reboque, que fica fixa onde está. */
    drop() {
      const cuba = train.at(-1);
      play('plunge', 0.7, cuba, 30);
      cuba.place = { x: cuba.x, z: cuba.z };
      enter(cuba, 'post');
    },
    /** A que está em terra vai levar os homens: devolve-a, para quem a conduz. */
    ferry() {
      enter(cubas[0], 'ferry');
      return cubas[0];
    },
    /** Já com todos embarcados, a de terra fica atrás da outra, presa à arte. */
    gather() {
      boat = arte;
      train = [cubas[1], cubas[0]];
      for (const cuba of train) {
        enter(cuba, 'berth');
        cuba.rope.show(true);
      }
      line();
    },
    /** De um dia para o outro: uma volta para a areia. */
    part() { beach(cubas[0]); },
    /** O mestre quer mudá-la de lugar: volta para o reboque. */
    take(cuba) { join(cuba); },

    /**
     * moored: a arte está na boia. lance: '' (sem rede na água), 'open' (rede a sair), 'closed' (cerco fechado) ou
     * 'laden' (a arte leva o saco cheio).
     * enclosed: as cubas à volta das quais a rede saiu. light: a cuba que tem o peixe; blinking: a chamar a arte.
     * night: levam gerador e luzes. isDark: já escureceu. eye: a câmara.
     */
    update(dt, { moored, lance, enclosed, light, blinking, night, isDark, eye }) {
      dark = isDark;
      if (boat === dourado && !dourado.escorting) handOver();
      time += dt;
      if (rigged !== night) {
        rigged = night;
        for (const cuba of cubas) cuba.rig(night);
      }
      const jumped = Math.hypot(arte.position.x - last.x, arte.position.z - last.z) > JUMP;
      Object.assign(last, { x: arte.position.x, z: arte.position.z });
      if (moored) {
        const [first, second] = cubas; // uma em terra, a outra bem presa à popa da arte
        if (!['shore', 'ferry', 'berth'].includes(first.state)) beach(first);
        if (second.state !== 'berth') {
          boat = arte;
          train = [second];
          enter(second, 'berth');
          second.rope.show(true);
          line();
        } else if (jumped) line();
      } else if (cubas.some(({ state }) => state === 'shore' || state === 'berth')) {
        // A arte saiu da boia: já as leva a reboque.
        for (const cuba of cubas) {
          enter(cuba, 'tow');
          cuba.rope.show(true);
        }
        boat = dourado.escorting ? dourado : arte;
        train = [...cubas];
        line();
      } else if (jumped) line();
      if (lance === 'open') for (const cuba of [...train]) wait(cuba);
      if (lance === 'closed') for (const cuba of enclosed) if (cuba.state === 'post' || cuba.state === 'back') enter(cuba, 'leave');
      if (!lance || lance === 'laden') for (const cuba of cubas) if (cuba.state === 'leave') enter(cuba, 'back');
      if (!lance) {
        for (const cuba of cubas.filter(({ state }) => state === 'aside')) {
          const lost = Math.hypot(cuba.x - boat.position.x, cuba.z - boat.position.z) > LOST;
          join(cuba);
          if (lost) line();
        }
      }
      for (const cuba of cubas) {
        cuba.time += dt;
        if (lance === 'open' && enclosed.includes(cuba)) { // dentro do cerco, vai com a corrente, como o peixe
          cuba.x += ocean.current.x * dt;
          cuba.z += ocean.current.z * dt;
        } else if (cuba.state === 'post' && lance !== 'open') { // assenta no lugar certo
          const ease = 1 - Math.exp(-dt);
          cuba.x += (cuba.place.x - cuba.x) * ease;
          cuba.z += (cuba.place.z - cuba.z) * ease;
        } else if (cuba.state === 'leave') leave(cuba, dt);
        else if (cuba.state === 'back') goBack(cuba, dt);
        else if (cuba.state === 'aside') standBy(cuba, lance, dt);
      }
      train.forEach((cuba, place) => follow(cuba, place, dt));
      for (const cuba of cubas) {
        if (cuba.state !== 'shore') float(cuba);
        block(cuba);
        const calling = blinking && cuba === light;
        const lit = dark && cuba.state === 'post' && cuba.time > SETTLING && (!calling || time % (2 * BLINK) < BLINK);
        cuba.lamps.update(lit, eye);
        ocean.setLamp(cuba.index, cuba.x, cuba.z, lit ? 1 : 0);
      }
      train.forEach((cuba, place) => {
        const bow = BABYLON.Vector3.TransformCoordinates(cuba.bow, cuba.root.computeWorldMatrix(true));
        const hitch = hitchOf(place);
        cuba.rope.draw(hang(hitch, bow, Math.max(cuba.line, BABYLON.Vector3.Distance(hitch, bow)) * 1.03, ocean.heightAt));
      });
    },
  };
}
