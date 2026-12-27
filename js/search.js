// Fase da saída e da procura. Os sinais do mar (aves, água a ferver, mancha) dizem onde pode haver peixe. De dia confirma-se com a
// sonda: só se larga a rede quando ela marca. De noite largam-se as cubas com a luz, uma longe da outra, e patrulha-se até o peixe
// subir a uma delas e a sonda o marcar lá; também se pode pescar só à sonda, longe da luz.
// De dia e de noite há ainda peixe espalhado, sem sinais no mar, que só a sonda encontra e que dá menos caixas. Em ambos, a arte põe-se ao lado, devagar e com o cardume a bombordo. Quem passa depressa por cima assusta-o.
import { seabedAt, createShoal } from './shoal.js';
import { createPhone } from './phone.js';
import { createBoil } from './boil.js';
import { createGulls } from './gulls.js';
import { createSonar } from './sonar.js';
import { CUBAS } from './tow.js';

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
const APART = 100;             // m entre as duas cubas, no mínimo
const OFFSHORE = 90;           // m da boia de amarração, no mínimo
const DEEP = 8;                // m de fundo, no mínimo
const AWAY = 55;               // m: mais perto do que isto, a arte espanta o peixe que vem à luz
const LURE = [25, 0.12, 75];   // s a juntar o peixe: ao pé dele, por cada metro de distância e no máximo
const POOR = 110;              // m do cardume: daqui para lá, a luz demora
const TAKE = 12.5;             // m: daqui apanha-se uma cuba que está fixa, para a mudar de lugar
const IN_SIGHT = 140;          // m: daqui a arte vê a luz piscar; de mais longe, telefonam
const BLINK = 12;              // s a piscar
const OTHER = [90, 130];       // m da luz a que pode andar outro cardume, que só a sonda apanha
const CLEAR = 60;              // m: com uma cuba fixa mais perto do peixe do que isto, a rede passava-lhe por cima
const LEFT = 60;               // m: a arte foi-se embora do peixe que a sonda encontrou
const PATCHES = [3, 5];        // sítios com peixe espalhado, em cada saída
const AROUND = [-90, -10];      // m a mais do que a distância a que está o cardume, da mais curta e da mais longa
const BIG = 1 / 12;            // cardumes que são grandes
const BIG_LIT = 1 / 22;        // e os que a luz ainda faz crescer: na luz, ao todo, 1 em cada 8
const LIT = 90;                // m: mais perto do que isto, a luz de uma cuba já levou o peixe espalhado
const SUNK = 0.55;             // quanto peixe fica junto quando se assusta debaixo da luz

const $ = (id) => document.getElementById(id);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Marcação de um ponto visto da arte: 0 em frente, positivo a estibordo. */
const bearing = (boat, { x, z }) => wrap(Math.atan2(x - boat.position.x, z - boat.position.z) - boat.heading);
const distanceTo = (boat, { x, z }) => Math.hypot(x - boat.position.x, z - boat.position.z);

/**
 * night(): pesca-se também com a luz das cubas; senão, só à sonda. clock: onde está hoje o peixe, se já escureceu e se é hora de voltar.
 * upgrades: alcance da sonda e força das luzes.
 */
export function createSearch(scene, boat, mooring, ocean, order, faults, hold, night, clock, upgrades) {
  const shoal = createShoal({ x: boat.position.x, z: boat.position.z }, () => clock.area.range);
  const flocks = createGulls(scene, FLOCKS);
  const [fishing, ...decoys] = flocks;
  const boil = createBoil(scene, ocean);
  const sonar = createSonar(upgrades);
  const phone = createPhone();
  const [panel, dropButton] = [$('sonar'), $('btn-cubas')];
  const { say } = order;
  let running = false;
  let paused = false;  // durante o lanço
  let ready = false;   // em posição para largar a rede
  let held = 0;        // s em posição
  let scared = 0;      // s a avisar que o cardume fugiu
  let sunk = false;    // esse peixe estava na luz: afundou, mas não fugiu
  let think = 0;
  let wasTied = false;
  let cubas = null;    // o reboque, que as leva e as deixa
  let light = null;    // a cuba onde o peixe se junta, depois de largadas as duas
  let hidden = [];     // peixe sem sinais no mar, que só a sonda encontra: { x, z, scattered, big }; de noite, um deles é cardume
  let elsewhere = null; // o que deles a arte está a pescar
  let left = null;     // o que ficou para trás entretanto: { x, z, light, gather }
  let near = null;     // o que a sonda apanha agora: { spot, distance }; spot null: é o cardume dos sinais
  const start = { x: boat.position.x, z: boat.position.z };
  let gather = 0;      // peixe junto na luz, de 0 a 1
  let wait = LURE[0];  // s que a luz demora a juntá-lo
  let blinking = 0;    // s que ainda pisca

  /** Nova saída: o peixe já não está onde estava, e há bandos que não têm nada por baixo. */
  function begin() {
    ready = false;
    held = scared = think = gather = blinking = 0;
    light = elsewhere = left = near = null;
    phone.hangUp();
    sonar.forget();
    shoal.move({ x: boat.position.x, z: boat.position.z });
    shoal.big = Math.random() < BIG;
    fishing.place(shoal);
    const taken = [{ x: shoal.x, z: shoal.z }];
    for (const decoy of decoys) {
      const spot = shoal.pickSpot(taken);
      taken.push(spot);
      decoy.place(spot);
    }
    scatter(taken);
  }

  /** Peixe espalhado, em sítios novos, longe do cardume e das aves que enganam. */
  function scatter([school, ...birds]) {
    hidden = [];
    const apart = (spot, points, least) => points.every((point) => Math.hypot(point.x - spot.x, point.z - spot.z) > least);
    const count = PATCHES[0] + Math.floor(Math.random() * (PATCHES[1] - PATCHES[0] + 1));
    for (let i = 0; i < count * 3 && hidden.length < count; i++) {
      const spot = shoal.spotNear(start, clock.area.range.map((m, i) => m + AROUND[i]), (at) => seabedAt(at.x, at.z) > DEEP && apart(at, [school], 110) && apart(at, birds, 70)
        && apart(at, hidden, 80) && distanceTo(boat, at) > LEFT && distanceTo({ position: mooring.mapMarker }, at) > OFFSHORE);
      if (spot) hidden.push({ ...spot, scattered: true });
    }
  }

  /** Há muito peixe na luz: já se pode largar a rede. */
  const full = () => light !== null && gather >= 1;

  /** Não há cubas fixas no caminho da rede; a da luz fica dentro do cerco. */
  const clear = () => !cubas?.places.some(({ cuba, x, z }) => cuba !== light && Math.hypot(x - shoal.x, z - shoal.z) < CLEAR);

  /** A sonda marca peixe; na luz, só depois de lá ter subido muito. */
  const found = () => sonar.marks && (!light || full()) && clear();

  /** m que faltam para a próxima cuba ficar bem longe das que já estão no mar. */
  const tooNear = () => (cubas?.next ? Math.max(0, ...cubas.places.map(({ x, z }) => APART - Math.hypot(cubas.next.x - x, cubas.next.z - z))) : 0);

  /** Pode-se deixar aqui uma cuba: ao largo, com fundo, longe da outra e a arte quase parada. */
  const canDrop = () => night() && clock.nightAhead && running && !elsewhere && !paused && !mooring.tied && !faults.stopper && scared === 0 && Boolean(cubas?.next) && tooNear() === 0
    && Math.abs(boat.speed) < STILL_SPEED && distanceTo(boat, mooring.mapMarker) > OFFSHORE && seabedAt(boat.position.x, boat.position.z) > DEEP;

  /** A cuba fixa ao pé da arte, que se pode levar para outro lugar. */
  const canTake = () => (night() && running && !paused && !mooring.tied && scared === 0 && Math.abs(boat.speed) < STILL_SPEED
    ? cubas?.posts.find((post) => distanceTo(boat, post) < TAKE) : undefined);

  // O mesmo botão larga e leva: perto de uma cuba fixa nunca se pode largar outra.
  dropButton.addEventListener('click', () => {
    const post = canTake();
    if (post) take(post);
    else if (canDrop()) cubas.drop();
    think = 0;
  });

  /** Sai do lugar, com a luz apagada. Se o peixe estava a vir para ela, fica por ali à solta. */
  function take(post) {
    if (post === light) {
      phone.hangUp();
      light = null;
      gather = blinking = 0;
      shoal.settle({ x: shoal.x, z: shoal.z, big: shoal.big });
    }
    if (left?.light === post) left.light = null;
    cubas.take(post);
  }

  function showButton() {
    const taking = Boolean(canTake());
    const words = taking ? '🪢 LEVAR CUBA' : '💡 LARGAR CUBA';
    if (dropButton.textContent !== words) dropButton.textContent = words;
    dropButton.hidden = !taking && !canDrop();
  }

  /** Com as duas no mar, o peixe vai para a que lhe fica mais perto. */
  function chooseLight() {
    const far = (post) => Math.hypot(shoal.x - post.x, shoal.z - post.z);
    light = cubas.posts.reduce((best, post) => (far(post) < far(best) ? post : best));
    setWait();
    gather = think = 0;
    shoal.big ||= Math.random() < BIG_LIT;
    const spot = shoal.spotNear(light, OTHER, (at) => seabedAt(at.x, at.z) > DEEP && distanceTo(boat, at) > AWAY
      && cubas.posts.every((post) => Math.hypot(post.x - at.x, post.z - at.z) >= OTHER[0]));
    hidden = hidden.filter(({ scattered }) => scattered);
    if (spot) hidden.push({ ...spot, scattered: false, big: Math.random() < BIG });
  }

  /** O peixe mais perto da arte, dos sinais ou escondido. Junto da luz de uma cuba já não há espalhado. */
  function nearest(distance) {
    let best = { spot: null, distance: shoal.surface > 0.3 || elsewhere ? distance : Infinity };
    if (elsewhere) return best;
    for (const spot of hidden) {
      if (cubas?.places.some(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < LIT)) continue;
      const far = distanceTo(boat, spot);
      if (far < best.distance) best = { spot, distance: far };
    }
    return best;
  }

  /** A sonda deu com peixe escondido: pode-se pescar esse. O outro fica à espera, também o que já estava na luz. */
  function turnTo(spot) {
    left = { x: shoal.x, z: shoal.z, big: shoal.big, light, gather };
    shoal.settle(spot);
    phone.hangUp();
    light = null;
    elsewhere = spot;
    gather = blinking = think = 0;
  }

  /** A arte foi-se embora, ou assustou esse peixe: volta tudo ao que estava. */
  function turnBack() {
    shoal.settle(left);
    ({ light, gather } = left);
    if (light) shoal.lure(light, gather);
    elsewhere = left = null;
    sonar.forget();
    ready = false;
    held = think = 0;
  }

  function setWait() {
    const far = Math.hypot(shoal.x - light.x, shoal.z - light.z);
    wait = upgrades.luring * Math.min(LURE[2], LURE[0] + LURE[1] * far + (far > POOR ? 15 : 0));
  }

  /** O peixe só vem com a luz acesa e a arte longe. Quando sobe, os homens da luz avisam. */
  function lure(dt) {
    blinking = Math.max(0, blinking - dt);
    if (gather >= 1) return;
    const distance = distanceTo(boat, light);
    if (cubas.shining(light) && distance > AWAY) gather = Math.min(1, gather + dt / wait);
    shoal.lure(light, gather);
    if (gather < 1) return;
    think = 0;
    if (distance < IN_SIGHT) blinking = BLINK;
    else phone.call('Mestre, subiu muito peixe na nossa luz. Pode vir!');
  }

  /** Enquanto a luz trabalha. */
  function speakOfLight() {
    if (!clock.dark) return say('Já amanheceu: procura com a sonda', '📟');
    if (cubas.posts.some((post) => distanceTo(boat, post) < AWAY)) return say('Afasta-te: espantas o peixe', '▲');
    if (gather < 0.35) return say('Luzes acesas: patrulha com a sonda', '💡');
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
    if (mooring.tied) return hold.fish > 0 ? say('Vende o peixe antes de acabar o dia', '💰') : say(clock.late ? 'Arte amarrada. Termina o dia' : 'Arte amarrada. Acelera para sair', '⚓');
    if (scared > 0) return sunk ? say('O peixe afundou! Afasta-te', '!', 'bad') : say(clock.dark ? 'O peixe fugiu! Procura com a sonda' : 'O peixe fugiu! Segue as aves', '!', 'bad');
    if (clock.late) return say(hold.fish > 0 ? 'São horas: vende e volta à boia' : 'São horas: volta à boia', '⚓');
    if (near?.spot && near.distance < upgrades.reach) return say('A sonda dá sinal: abranda', '📟', 'ok');
    if (light && !full()) return speakOfLight();
    if (elsewhere && shoal.surface <= 0.5) return say('Peixe na sonda: pára aqui', '📟', 'ok');
    const fish = elsewhere ? 'peixe' : 'cardume'; // o que só a sonda viu não se sabe se é cardume
    // De noite, sem luz ainda, só se pesca aqui se a sonda marcar; senão, trata-se das cubas.
    if (night() && (clock.dark || (clock.nightAhead && cubas?.next) || cubas?.returning) && !light && !elsewhere && !(sonar.marks && clear())) return cubas?.places.length ? speakOfSecond() : speakOfSigns(distance);
    if (shoal.surface > 0.5) {
      if (distance < OVER) return say(`Em cima do ${fish}: sai devagar`, '!', 'bad');
      if (distance < BESIDE[1] + 8) {
        const turn = offPort();
        if (speed > SCARE_SPEED) return say('Mais devagar, não o assustes', '▼', 'bad');
        if (beside(distance)) {
          if (!found()) return say('Aguenta: a sonda ainda não marca', '📟');
          if (ready) return say('Pronto: toca em ARREIA!', '✓', 'ok');
          return speed > STILL_SPEED ? say(elsewhere ? 'Peixe a bombordo: pára' : 'Cardume a bombordo: pára', '■', 'ok') : say('Aguenta aqui…', '✓', 'ok');
        }
        if (distance >= BESIDE[1]) return say('Chega-te mais, devagar', '🐟', 'ok');
        if (distance <= BESIDE[0]) return say('Perto de mais: afasta-te devagar', '!', 'bad');
        boat.order = Math.max(-1, Math.min(1, turn));
        return say(`Vira: ${fish} a bombordo`, turn > 0 ? '▶' : '◀', 'ok');
      }
      if (elsewhere) return say('Peixe na sonda: volta devagar', '📟', 'ok');
      if (distance < BOIL) {
        return speed > APPROACH_SPEED ? say('Água a ferver: abranda', '▼', 'ok') : say(light ? 'Água a ferver: passa ao lado' : 'Água a ferver: vai ver à sonda', '🐟', 'ok');
      }
    }
    return light ? comeBack() : speakOfSigns(distance);
  }

  /** Uma cuba já está no mar: falta levar a outra para longe dela. */
  function speakOfSecond() {
    if (cubas.returning) return cubas.returning.blocked ? say('Dá lugar à cuba: afasta-te', '▲') : say('A cuba volta ao lugar dela', '💡');
    if (!cubas.next) return speakOfSigns(Infinity);
    const left = Math.ceil(tooNear() / 5) * 5;
    if (left > 0) return say(`Leva a outra cuba para longe: ${left} m`, '▲');
    return canDrop() ? say('Boa distância: larga a outra cuba', '💡', 'ok') : say('Boa distância: pára e larga a cuba', '■', 'ok');
  }

  /** Ainda sem luz: os sinais do mar dizem onde vale a pena largar as cubas. */
  function speakOfSigns(distance) {
    if (shoal.surface > 0.5 && distance < BOIL) {
      if (distance < OVER) return say('Em cima do cardume: sai devagar', '!', 'bad');
      if (canDrop()) return say('Bom sítio: larga aqui uma cuba', '💡', 'ok');
      return say('Há peixe: larga cuba ou vê a sonda', '🐟', 'ok');
    }
    if (clock.dark) return say(night() && canDrop() ? 'Larga uma cuba ou procura com a sonda' : 'Procura devagar com a sonda', '📟');
    const near = Math.min(...decoys.map((decoy) => distanceTo(boat, decoy)));
    if (near < EMPTY) return say('Só aves: aqui não há peixe', '✕');
    if (distanceTo(boat, fishing) < SIGHT && !shoal.fleeing) return say('Aves baixas a mergulhar', '👁');
    if (near < SIGHT) return say('Aves altas: vai confirmar', '👁');
    return say('Procura aves a mergulhar', '👁');
  }

  /** Assustou-se: foge, e as aves vão atrás. */
  function scare() {
    sunk = light !== null;
    if (elsewhere && !paused) { // esse foi-se de vez
      hidden = hidden.filter((spot) => spot !== elsewhere);
      turnBack();
    } else if (light) {
      shoal.sink();
      gather = SUNK;
      blinking = 0;
    } else {
      const refuge = shoal.flee(boat.position);
      if (!elsewhere) fishing.head(refuge);
    }
    phone.hangUp();
    sonar.forget();
    scared = 5;
    ready = false;
    think = 0;
  }

  return {
    shoal,
    scare,
    /** Arte em posição para largar. */
    get ready() { return running && !paused && !clock.late && found() && ready && beside(distanceTo(boat, shoal)) && Math.abs(boat.speed) < STILL_SPEED * 1.6; },

    /** As cubas que vão a reboque. */
    join(tow) { cubas = tow; },
    /** A cuba onde o peixe se junta; null enquanto não estão as duas no mar. */
    get light() { return light; },
    /** Já subiu muito peixe nessa luz. */
    get full() { return full(); },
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
    get flocks() { return running && !clock.dark ? flocks : []; },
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
      if (wasTied !== mooring.tied) begin(); // amarrada outra vez, as cubas vão para terra
      wasTied = mooring.tied;
      if (elsewhere && !paused && distanceTo(boat, shoal) > LEFT) turnBack();
      if (night() && clock.dark && !light && !elsewhere && !paused && !mooring.tied && scared === 0 && cubas?.posts.length === CUBAS && !sonar.marks) chooseLight();
      if (light && !paused) lure(dt);
      phone.update(dt);
      shoal.update(dt);
      const distance = distanceTo(boat, shoal);

      if (!paused && !shoal.fleeing && shoal.surface > 0.3 && distance < OVER && Math.abs(boat.speed) > SCARE_SPEED) {
        scare();
      }
      scared = Math.max(0, scared - dt);

      if (clock.dark) for (const flock of flocks) flock.hide();
      else {
        fishing.update(dt, elsewhere || shoal.surface > 0.3 ? Math.max(0.1, shoal.shallow) : 0, eye, ocean);
        for (const decoy of decoys) decoy.update(dt, 0, eye, ocean);
      }
      boil.update(dt, shoal, eye, boat.position);
      if (light) fishing.head(shoal);
      if (paused) {
        if (!shoal.fleeing && !elsewhere) fishing.head(shoal);
        return;
      }
      near = nearest(distance);
      sonar.update(dt, boat.position, { distance: near.distance, depth: shoal.depth, scattered: (near.spot ?? shoal).scattered, big: (near.spot ?? shoal).big }, Boolean(light));
      if (sonar.marks && near.spot && near.distance < upgrades.reach) {
        turnTo(near.spot);
        near = null;
      }
      showButton();

      held = found() && beside(distance) && Math.abs(boat.speed) < STILL_SPEED && !mooring.tied ? held + dt : 0;
      if (!ready && held > HOLD) {
        ready = true;
        think = 0;
      }
      think -= dt;
      if (faults.stopper) {
        ready = false;
        if (think <= 0) {
          think = THINK;
          say(`${faults.stopper.words}: vende o peixe ou volta à boia para consertar`, '🔧');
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
