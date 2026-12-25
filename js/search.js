// Fase da saída e da procura: a arte larga a boia e o mestre, com as gaivotas e a sonda, leva-a até ao cardume.
import { createGulls } from './gulls.js';
import { createShoal } from './shoal.js';
import { createSonar, echoAt } from './sonar.js';

const NEAR = 50;         // m: daqui para dentro, devagar
const NEAR_SPEED = 4;    // m/s
const STILL_SPEED = 1;   // m/s: quase parado
const HOLD = 1.5;        // s parado em cima do peixe
const THINK = 0.5;       // s entre ordens do mestre
const AHEAD = 0.35;      // rad para cada lado da proa
const ASTERN = 2.4;      // rad

const $ = (id) => document.getElementById(id);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Marcação de um ponto visto da arte: 0 em frente, positivo a estibordo. */
const bearing = (boat, { x, z }) => wrap(Math.atan2(x - boat.position.x, z - boat.position.z) - boat.heading);

function whereabouts(angle, last) {
  // Folga para a ordem não saltar de um lado para o outro.
  const ahead = last === 'em frente' ? AHEAD * 1.4 : AHEAD;
  const astern = last === 'atrás' ? ASTERN - 0.25 : ASTERN;
  if (Math.abs(angle) < ahead) return 'em frente';
  if (Math.abs(angle) > astern) return 'atrás';
  return angle < 0 ? 'a bombordo' : 'a estibordo';
}
const ARROWS = { 'em frente': '▲', 'atrás': '▼', 'a bombordo': '◀', 'a estibordo': '▶' };

/** mapZones: zonas desenhadas no mini-mapa; o cardume só lá entra depois de encontrado. */
export function createSearch(scene, boat, mooring, ocean, mapZones) {
  const shoal = createShoal({ x: boat.position.x, z: boat.position.z });
  const gulls = createGulls(scene);
  const sonar = createSonar();
  const [panel, order, arrow, text, done] = ['sonar', 'order', 'order-arrow', 'order-text', 'found'].map($);
  let running = false;
  let found = false;
  let held = 0;      // s parado em cima do peixe
  let think = 0;
  let where = '';
  let wasTied = false;

  /** Nova saída: o peixe já não está onde estava. */
  function begin() {
    found = false;
    held = think = 0;
    mapZones.length = 0;
    shoal.move();
    gulls.gather(shoal);
  }

  function say(words, sign, ok = false) {
    if (text.textContent !== words) text.textContent = words;
    if (arrow.textContent !== sign) arrow.textContent = sign;
    order.classList.toggle('ok', ok);
  }

  function command(distance) {
    if (mooring.tied) {
      boat.order = null;
      say('Arte amarrada. Acelera para sair', '⚓');
      return;
    }
    if (distance < shoal.radius) {
      boat.order = 0;
      if (found) say('Peixe encontrado', '🐟', true);
      else if (Math.abs(boat.speed) > STILL_SPEED) say('Em cima do peixe: pára', '■', true);
      else say('Aguenta aqui…', '🐟', true);
      return;
    }
    const heard = echoAt(distance) > 0;
    const angle = bearing(boat, heard ? shoal : gulls.center);
    where = whereabouts(angle, where);
    boat.order = where === 'em frente' ? 0 : Math.sign(angle) * Math.min(1, Math.abs(angle));
    const slow = heard && distance < NEAR && Math.abs(boat.speed) > NEAR_SPEED;
    say(`${slow ? 'Devagar, peixe' : heard ? 'Peixe' : 'Gaivotas'} ${where}`, ARROWS[where], heard);
  }

  return {
    start() {
      running = true;
      document.body.classList.add('searching');
      panel.hidden = order.hidden = false;
      wasTied = mooring.tied;
      begin();
    },

    update(dt, eye) {
      if (!running) return;
      if (wasTied && !mooring.tied) begin();
      wasTied = mooring.tied;
      shoal.update(dt);
      gulls.update(dt, shoal, eye, ocean);
      const distance = Math.hypot(shoal.x - boat.position.x, shoal.z - boat.position.z);
      sonar.update(dt, boat.position, shoal, distance);

      const still = !mooring.tied && distance < shoal.radius && Math.abs(boat.speed) < STILL_SPEED;
      held = still ? held + dt : 0;
      if (!found && held > HOLD) {
        found = true;
        mapZones.push(shoal);
        think = 0;
        done.showModal();
      }
      think -= dt;
      if (think <= 0) {
        think = THINK;
        command(distance);
      }
    },
  };
}
