// Fase da saída e da procura: navegar pelos sinais do mar (aves, água a ferver, mancha), largar as cubas com a luz
// e patrulhar longe até o peixe subir. Os homens da luz avisam, e a arte põe-se ao lado, devagar e com o cardume a
// bombordo. Quem passa depressa por cima assusta-o.
import { seabedAt, createShoal } from './shoal.js';
import { createPhone } from './phone.js';
import { createBoil } from './boil.js';
import { createGulls } from './gulls.js';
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
// A luz das cubas.
const OFFSHORE = 90;           // m da boia de amarração, no mínimo
const DEEP = 8;                // m de fundo, no mínimo
const AWAY = 55;               // m: mais perto do que isto, a arte espanta o peixe que vem à luz
const LURE = [25, 0.12, 75];   // s a juntar o peixe: ao pé dele, por cada metro de distância e no máximo
const POOR = 110;              // m do cardume: daqui para lá, a luz demora
const IN_SIGHT = 140;          // m: daqui a arte vê a luz piscar; de mais longe, telefonam
const BLINK = 12;              // s a piscar
const SUNK = 0.55;             // quanto peixe fica junto quando se assusta debaixo da luz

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
  const phone = createPhone();
  const [panel, dropButton] = [$('sonar'), $('btn-cubas')];
  const { say } = order;
  let running = false;
  let paused = false;  // durante o lanço
  let ready = false;   // em posição para largar a rede
  let held = 0;        // s em posição
  let scared = 0;      // s a avisar que o cardume fugiu
  let think = 0;
  let wasTied = false;
  let cubas = null;    // o reboque, que as leva e as deixa
  let light = null;    // onde estão as cubas com a luz: { x, z, heading }
  let gather = 0;      // peixe junto na luz, de 0 a 1
  let wait = LURE[0];  // s que a luz demora a juntá-lo
  let blinking = 0;    // s que ainda pisca

  /** Nova saída: o peixe já não está onde estava, e há bandos que não têm nada por baixo. */
  function begin() {
    ready = false;
    held = scared = think = gather = blinking = 0;
    light = null;
    phone.hangUp();
    shoal.move({ x: boat.position.x, z: boat.position.z });
    fishing.place(shoal);
    const taken = [{ x: shoal.x, z: shoal.z }];
    for (const decoy of decoys) {
      const spot = shoal.pickSpot(taken);
      taken.push(spot);
      decoy.place(spot);
    }
  }

  /** Há muito peixe na luz: já se pode largar a rede. */
  const full = () => light !== null && gather >= 1;

  /** Pode-se deixar aqui as cubas: ao largo, com fundo e a arte quase parada. */
  const canDrop = () => running && !paused && !light && !mooring.tied && !faults.any && scared === 0 && Boolean(cubas)
    && Math.abs(boat.speed) < STILL_SPEED && distanceTo(boat, mooring.mapMarker) > OFFSHORE && seabedAt(boat.position.x, boat.position.z) > DEEP;

  dropButton.addEventListener('click', () => {
    if (!canDrop()) return;
    light = cubas.midpoint();
    const far = Math.hypot(shoal.x - light.x, shoal.z - light.z);
    wait = Math.min(LURE[2], LURE[0] + LURE[1] * far + (far > POOR ? 15 : 0));
    gather = think = 0;
  });

  /** O peixe só vem com a luz acesa e a arte longe. Quando sobe, os homens da luz avisam. */
  function lure(dt) {
    blinking = Math.max(0, blinking - dt);
    if (gather >= 1) return;
    const distance = distanceTo(boat, light);
    if (cubas.shining && distance > AWAY) gather = Math.min(1, gather + dt / wait);
    shoal.lure(light, gather);
    if (gather < 1) return;
    think = 0;
    if (distance < IN_SIGHT) blinking = BLINK;
    else phone.call('Mestre, subiu muito peixe na luz. Pode vir!');
  }

  /** Enquanto a luz trabalha. */
  function speakOfLight() {
    if (!cubas.shining) return say('As cubas estão a pôr a luz', '💡');
    if (distanceTo(boat, light) < AWAY) return say('Afasta-te: espantas o peixe', '▲');
    if (gather < 0.35) return say('Luz acesa: patrulha longe', '💡');
    return say(gather < 0.75 ? 'O peixe vem à luz: espera longe' : 'Junta-se peixe: espera o aviso', '💡');
  }

  /** O aviso veio: rumo à luz. */
  function comeBack() {
    const turn = bearing(boat, light);
    const way = Math.abs(turn) < 0.3 ? '▲' : turn > 0 ? '▶' : '◀';
    return say(blinking > 0 ? 'A luz pisca: muito peixe! Vem' : 'Muito peixe na luz: vai para lá', way, 'ok');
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
    if (scared > 0) return light ? say('O peixe afundou! Afasta-te', '!', 'bad') : say('O cardume fugiu! Segue as aves', '!', 'bad');
    if (light && !full()) return speakOfLight();
    if (!full()) return speakOfSigns(distance);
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
    return light ? comeBack() : speakOfSigns(distance);
  }

  /** Ainda sem luz: os sinais do mar dizem onde vale a pena largar as cubas. */
  function speakOfSigns(distance) {
    if (shoal.surface > 0.5 && distance < BOIL) {
      if (distance < OVER) return say('Em cima do cardume: sai devagar', '!', 'bad');
      if (canDrop()) return say('Bom sítio: larga aqui as cubas', '💡', 'ok');
      return say('Há peixe: pára e larga as cubas', '🐟', 'ok');
    }
    const near = Math.min(...decoys.map((decoy) => distanceTo(boat, decoy)));
    if (near < EMPTY) return say('Só aves: aqui não há peixe', '✕');
    if (distanceTo(boat, fishing) < SIGHT && !shoal.fleeing) return say('Aves baixas a mergulhar', '👁');
    if (near < SIGHT) return say('Aves altas: vai confirmar', '👁');
    return say('Procura aves a mergulhar', '👁');
  }

  /** Assustou-se: foge, e as aves vão atrás. */
  function scare() {
    if (light) {
      shoal.sink();
      gather = SUNK;
      blinking = 0;
    } else fishing.head(shoal.flee(boat.position));
    phone.hangUp();
    scared = 5;
    ready = false;
    think = 0;
  }

  return {
    shoal,
    scare,
    /** Arte em posição para largar. */
    get ready() { return running && !paused && full() && ready && beside(distanceTo(boat, shoal)) && Math.abs(boat.speed) < STILL_SPEED * 1.6; },

    /** As cubas que vão a reboque. */
    join(tow) { cubas = tow; },
    /** Onde está a luz das cubas; null enquanto vão a reboque. */
    get light() { return light; },
    /** A luz pisca, a chamar a arte. */
    get blinking() { return blinking > 0; },

    /** Pára a procura durante o lanço; ao voltar, o cardume está noutro sítio. */
    pause(on) {
      paused = on;
      panel.hidden = on;
      phone.hangUp();
      dropButton.hidden = true;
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
      phone.hangUp();
      dropButton.hidden = true;
      document.body.classList.remove('searching');
      panel.hidden = true;
      order.hide();
    },

    update(dt, eye) {
      if (!running) return;
      if (wasTied !== mooring.tied) begin(); // amarrada outra vez, as cubas voltam para o reboque
      wasTied = mooring.tied;
      if (light && !paused) lure(dt);
      phone.update(dt);
      shoal.update(dt);
      const distance = distanceTo(boat, shoal);

      if (!paused && !shoal.fleeing && shoal.surface > 0.3 && distance < OVER && Math.abs(boat.speed) > SCARE_SPEED) {
        scare();
      }
      scared = Math.max(0, scared - dt);

      fishing.update(dt, shoal.surface > 0.3 ? Math.max(0.1, shoal.shallow) : 0, eye, ocean);
      for (const decoy of decoys) decoy.update(dt, 0, eye, ocean);
      boil.update(dt, shoal, eye, boat.position);
      if (light) fishing.head(shoal);
      if (paused) {
        if (!shoal.fleeing) fishing.head(shoal);
        return;
      }
      sonar.update(dt, boat.position, shoal, shoal.surface > 0.3 ? distance : Infinity, Boolean(light));
      dropButton.hidden = !canDrop();

      held = full() && beside(distance) && Math.abs(boat.speed) < STILL_SPEED && !mooring.tied ? held + dt : 0;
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
