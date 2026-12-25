// Fase da saída e da procura: navegar pelos sinais do mar (aves, água a ferver, mancha) até pôr a arte ao lado
// do cardume, devagar e com ele a bombordo. Quem passa depressa por cima assusta-o, e a procura continua.
import { createBoil } from './boil.js';
import { createGulls } from './gulls.js';
import { createShoal } from './shoal.js';
import { createSonar } from './sonar.js';

const FLOCKS = [14, 7, 6];     // aves: o primeiro bando anda por cima do peixe, os outros enganam
const SIGHT = 130;             // m: daqui já se percebe o que um bando faz
const EMPTY = 45;              // m: daqui vê-se que não há peixe por baixo
const BOIL = 75;               // m: daqui o mestre dá pela água a ferver
const BESIDE = [13, 27];       // m do cardume, para largar a rede
const OVER = 11.5;             // m: a arte está por cima do peixe
const SCARE_SPEED = 3;         // m/s (6 nós): mais depressa do que isto, por cima, assusta-o
const APPROACH_SPEED = 5;      // m/s
const STILL_SPEED = 1.2;       // m/s
const LOOK = [50, 28];         // m: a vista começa a virar-se para o cardume e fica toda virada
const ABEAM = 0.7;             // rad de folga para o cardume contar como a bombordo
const HOLD = 1.5;              // s em posição
const THINK = 0.4;             // s entre palavras do mestre

const $ = (id) => document.getElementById(id);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Marcação de um ponto visto da arte: 0 em frente, positivo a estibordo. */
const bearing = (boat, { x, z }) => wrap(Math.atan2(x - boat.position.x, z - boat.position.z) - boat.heading);
const distanceTo = (boat, { x, z }) => Math.hypot(x - boat.position.x, z - boat.position.z);

export function createSearch(scene, boat, mooring, ocean, order, faults) {
  const shoal = createShoal({ x: boat.position.x, z: boat.position.z });
  const flocks = createGulls(scene, FLOCKS);
  const [fishing, ...decoys] = flocks;
  const boil = createBoil(scene, ocean);
  const sonar = createSonar();
  const panel = $('sonar');
  const { say } = order;
  let running = false;
  let paused = false;  // durante o lanço
  let ready = false;   // em posição para largar a rede
  let held = 0;        // s em posição
  let scared = 0;      // s a avisar que o cardume fugiu
  let think = 0;
  let wasTied = false;

  /** Nova saída: o peixe já não está onde estava, e há bandos que não têm nada por baixo. */
  function begin() {
    ready = false;
    held = scared = think = 0;
    shoal.move({ x: boat.position.x, z: boat.position.z });
    fishing.place(shoal);
    const taken = [{ x: shoal.x, z: shoal.z }];
    for (const decoy of decoys) {
      const spot = shoal.pickSpot(taken);
      taken.push(spot);
      decoy.place(spot);
    }
  }

  /** Quanto falta virar para o cardume ficar de través, a bombordo; positivo: virar para estibordo. */
  const offPort = () => wrap(bearing(boat, shoal) + Math.PI / 2);

  function beside(distance) {
    return !shoal.fleeing && shoal.surface > 0.5 && distance > BESIDE[0] && distance < BESIDE[1] && Math.abs(offPort()) < ABEAM;
  }

  /** O mestre comenta o que se vê. Só ao pé do cardume é que manda virar. */
  function speak(distance) {
    const speed = Math.abs(boat.speed);
    boat.order = 0;
    if (mooring.tied) return say('Arte amarrada. Acelera para sair', '⚓');
    if (scared > 0) return say('O cardume fugiu! Segue as aves', '!', 'bad');
    if (shoal.surface > 0.5) {
      if (distance < OVER) return say('Em cima do cardume: sai devagar', '!', 'bad');
      if (distance < BESIDE[1] + 8) {
        const turn = offPort();
        if (speed > SCARE_SPEED) return say('Mais devagar, não o assustes', '▼', 'bad');
        if (beside(distance)) {
          if (ready) return say('Pronto: toca em ARREIA!', '✓', 'ok');
          return speed > STILL_SPEED ? say('Cardume a bombordo: pára', '■', 'ok') : say('Aguenta aqui…', '✓', 'ok');
        }
        if (distance >= BESIDE[1]) return say('Chega-te mais, devagar', '🐟', 'ok');
        if (distance <= BESIDE[0]) return say('Perto de mais: afasta-te devagar', '!', 'bad');
        boat.order = Math.max(-1, Math.min(1, turn));
        return say('Vira: cardume a bombordo', turn > 0 ? '▶' : '◀', 'ok');
      }
      if (distance < BOIL) {
        return speed > APPROACH_SPEED ? say('Água a ferver: abranda', '▼', 'ok') : say('Água a ferver: passa ao lado', '🐟', 'ok');
      }
    }
    const near = Math.min(...decoys.map((decoy) => distanceTo(boat, decoy)));
    if (near < EMPTY) return say('Só aves: aqui não há peixe', '✕');
    if (distanceTo(boat, fishing) < SIGHT && !shoal.fleeing) return say('Aves baixas a mergulhar', '👁');
    if (near < SIGHT) return say('Aves altas: vai confirmar', '👁');
    return say('Procura aves a mergulhar', '👁');
  }

  /** Assustou-se: foge, e as aves vão atrás. */
  function scare() {
    fishing.head(shoal.flee(boat.position));
    scared = 5;
    ready = false;
    think = 0;
  }

  return {
    shoal,
    scare,
    /** Arte em posição para largar. */
    get ready() { return running && !paused && ready && beside(distanceTo(boat, shoal)) && Math.abs(boat.speed) < STILL_SPEED * 1.6; },

    /** Pára a procura durante o lanço; ao voltar, o cardume está noutro sítio. */
    pause(on) {
      paused = on;
      panel.hidden = on;
      if (!on) begin();
    },

    /** Fim do cerco: com o peixe preso, a água continua a ferver; sem peixe, acalma. */
    keep(fish) { if (!fish) shoal.calm(); },

    /** Quanto a câmara se vira, para se ver o cardume ao lado da arte. */
    get lookAside() {
      if (!running || paused || mooring.tied || shoal.surface < 0.5) return 0;
      const near = (LOOK[0] - distanceTo(boat, shoal)) / (LOOK[0] - LOOK[1]);
      return 0.72 * Math.max(-2, Math.min(2, bearing(boat, shoal))) * Math.max(0, Math.min(1, near));
    },

    start() {
      running = true;
      document.body.classList.add('searching');
      panel.hidden = false;
      order.show();
      wasTied = mooring.tied;
      begin();
    },

    /** Arte por preparar: ainda não se procura nada. */
    rest() {
      running = false;
      document.body.classList.remove('searching');
      panel.hidden = true;
      order.hide();
    },

    update(dt, eye) {
      if (!running) return;
      if (wasTied && !mooring.tied) begin();
      wasTied = mooring.tied;
      shoal.update(dt);
      const distance = distanceTo(boat, shoal);

      if (!paused && !shoal.fleeing && shoal.surface > 0.3 && distance < OVER && Math.abs(boat.speed) > SCARE_SPEED) {
        scare();
      }
      scared = Math.max(0, scared - dt);

      fishing.update(dt, shoal.surface > 0.3 ? Math.max(0.1, shoal.shallow) : 0, eye, ocean);
      for (const decoy of decoys) decoy.update(dt, 0, eye, ocean);
      boil.update(dt, shoal, eye, boat.position);
      if (paused) {
        if (!shoal.fleeing) fishing.head(shoal);
        return;
      }
      sonar.update(dt, boat.position, shoal, shoal.surface > 0.3 ? distance : Infinity);

      held = beside(distance) && Math.abs(boat.speed) < STILL_SPEED && !mooring.tied ? held + dt : 0;
      if (!ready && held > HOLD) {
        ready = true;
        think = 0;
      }
      think -= dt;
      if (faults.any) {
        ready = false;
        if (think <= 0) {
          think = THINK;
          say(`${faults.list[0].words}: vende o peixe ou volta à boia para consertar`, '🔧');
        }
        return;
      }
      if (think <= 0) {
        think = THINK;
        speak(distance);
      }
    },
  };
}
