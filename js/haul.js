// Fase da alagem: a rede volta para bordo até o peixe ficar no saco, o dourado encosta e recebe-o,
// e o convés fica arrumado para o próximo lanço. Acaba com a arte pronta a voltar à procura.
// Num lanço grande o dourado enche e ainda sobra peixe: a arte leva o saco cheio, devagar, até ele se vender e voltar para o resto.
import { createCloseView } from './closeview.js';
import { createCatch } from './catch.js';
import { boatMaterials } from './arte.js';
import { DUMP_AT } from './salabardo.js';
import { BOX_KG, countBoxes, describe, sortCatch } from './fish.js';
import { play } from './effects.js';
import { createStrands } from './gear.js';
import { createHoldButtons } from './hold.js';
import { MOTOR_OFF } from './launch.js';
import { LENGTH } from './seine.js';
import { ALAR } from './torrent.js';

const BAG = 0.9;          // parte da rede a bordo quando só resta o saco
const CALL = 0.45;        // parte da rede a bordo quando o dourado é chamado
const PASS_TIME = 1.6;    // s a passar ou a soltar a espia
const SCOOP = 2;          // caixas por salabardo
const SCOOP_TIME = 3;     // s
const BIG_SCOOP = 5;      // e com o saco pesado, em que se usa o salabardo grande
const HEAVY = 72;         // caixas: daqui para cima o saco pesa e tem de se alar aos poucos
const STRAIN_TIME = 4.5;  // s seguidos a forçar até o saco rasgar
const EASE_TIME = 2.5;    // s a aliviar
const WARN = 0.45;        // de 0 a 1: daqui avisa-se
const FEW = 10;           // caixas: sobrando menos, soltam-se vivas
const CREEP = 1.6;        // m/s (3 nós): mais depressa, com o saco cheio ao lado, força-se a rede
const LADEN = { limit: 0.3, burden: 12 }; // força do motor e combustível com o saco cheio
const LADEN_LOSS = 0.3;   // parte do peixe que se perde se o saco rasgar no caminho
const SURE = 3;           // s para confirmar que se solta o peixe
const LAST_TIME = 3;      // s a meter o saco vazio dentro
const OVERBOARD = 0.15;   // parte do peixe que foge quando se folga a rede por causa da água a bordo
const DRY = 0.5;          // com a arte cheia de água, só se volta a alar daqui para baixo
const TIES = [[1.5, 1.6], [-2.7, -2.5], [0.4, 0.4], [-0.8, -0.8], [-1.9, -1.9]]; // z na arte e no dourado; as três últimas seguram o saco

/** Arrumação do convés, por ordem; seconds com o botão premido. */
const TIDY = [
  { ids: ['net'], seconds: 5, name: 'Boias e pano' },
  { ids: ['rings'], seconds: 6, name: 'Argolas' },
  { ids: ['line', 'coil'], seconds: 3.5, name: 'Cabos' },
  { ids: ['rail'], seconds: 2.5, name: 'Atritos' },
];

const TIDY_TIME = TIDY.reduce((sum, { seconds }) => sum + seconds, 0); // com a tripulação mínima

const $ = (id) => document.getElementById(id);
const v3 = (x, y, z) => new BABYLON.Vector3(x, y, z);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (a, b, k) => a + (b - a) * k;
const setText = (element, text) => { if (element.textContent !== text) element.textContent = text; };

export function createHaul({ scene, boat, ocean, search, seine, order, dourado, hold, bow, faults, roster, stamina, onLance, onFull, onDrag, onEnd }) {
  const { shoal } = search;
  const { gear } = boat;
  const close = createCloseView({ scene, boat, seine });
  /** Quem recebe o peixe: o dourado ou, numa rapa sem ele, uma cuba. */
  const words = () => (dourado.small ? { the: 'a cuba', in: hold.rooms?.length > 1 && hold.fish > hold.rooms[0] ? 'nas cubas' : 'na cuba', name: 'Cuba', full: 'Cuba cheia', beside: 'Cuba encostada' } : { the: 'o dourado', in: 'no dourado', name: 'Dourado', full: 'Dourado cheio', beside: 'Dourado encostado' });
  const fish = createCatch(scene, ocean);
  const work = createHoldButtons(['work-first', 'work-second']);
  const [buttons, first, second, clearButton, clearName, clearBar, viewButton, panel, dialog] = ['work', 'work-first', 'work-second', 'btn-clear', 'clear-name', 'clear-bar', 'btn-view', 'deck', 'lance'].map($);
  const freeButton = $('btn-free');
  const [netText, bagText, loadText, forceText, netBar, loadBar, forceBar, list] = ['deck-net', 'deck-bag', 'deck-load', 'deck-force', 'deck-net-bar', 'deck-load-bar', 'deck-force-bar', 'deck-list'].map($);
  const chips = TIDY.map(({ name }) => {
    const chip = document.createElement('span');
    chip.textContent = name;
    list.append(chip);
    return chip;
  });
  const empty = Array.from({ length: 12 }, () => v3(0, -6, 0));
  const ties = createStrands(scene, null, boatMaterials(scene).rope, 0.028, TIES.map(() => empty), 6);
  ties.mesh.setEnabled(false);

  let stage = 'off';   // off, haul, couple, transfer, release, laden (com o saco cheio, sem o dourado), last, done
  let time = 0;
  let crew = roster.effects; // o que a tripulação contratada muda
  let given = null;    // { caught, current, mishaps, hurry, log, sea }
  let home = null;     // onde estava o cardume quando se começou a alar
  let share = 0;       // rede a bordo
  let whole = 0;       // caixas de peixe no cerco quando se começou
  let bag = 0;         // caixas ainda no saco
  let moved = 0;       // caixas já passadas neste lanço
  let kinds = [];      // espécie de cada caixa do saco
  let landed = {};     // caixas de cada espécie passadas neste lanço
  let tied = 0;        // espia passada
  let scoop = 0;       // volta do salabardo
  let bowward = false; // já não cabe mais no dourado ou nas cubas: vai para a proa da arte
  let crooked = 0;     // monte torto
  let strain = 0;      // de 0 a 1: quanto se força o saco; em 1 rasga
  let swamped = false; // a arte encheu-se de água: não se ala até a tirarem
  let tense = false;   // já se avisou; só passa depois de aliviar bem
  let trips = 0;       // vezes que o dourado já saiu com peixe deste lanço, ficando mais no saco
  let sure = 0;        // s que faltam para confirmar que se solta o peixe
  let tidy = [];       // cada passo da arrumação, de 0 a 1
  let deck = false;    // vista do convés
  let notice = null;

  clearButton.addEventListener('click', () => {
    if (stage !== 'haul') return;
    if (given.mishaps.canClear(work.read()[0])) given.mishaps.clear();
    else tell('A alar não se resolve', '!', 'bad', 1.5);
  });
  viewButton.addEventListener('click', () => { deck = !deck; });
  dialog.addEventListener('close', () => { if (stage === 'done') finish(); });

  freeButton.addEventListener('click', () => {
    if (stage !== 'laden') return;
    if (sure > 0) letGo();
    else sure = SURE;
  });

  function tell(words, sign, tone = '', left = 2.5) { notice = { words, sign, tone, left }; }
  function go(next) {
    stage = next;
    time = 0;
    work.drop();
  }

  /** from: { caught, current, mishaps, hurry, log, sea, tilt, pullOver } do cerco. */
  function begin(from) {
    given = from;
    crew = roster.effects;
    go('haul');
    bowward = false;
    share = tied = scoop = crooked = moved = strain = trips = 0;
    whole = bag = from.caught;
    stamina.begin(whole, from.sea, 1 + ALAR.cansa * from.current.force);
    landed = {};
    tidy = TIDY.map(() => 0);
    deck = tense = swamped = false;
    notice = null;
    home = { x: shoal.x, z: shoal.z, radius: shoal.radius };
    gear.unpack();
    document.body.classList.add('launching', 'pursing');
    for (const part of [panel, buttons, viewButton]) part.hidden = false;
  }

  function finish() {
    stage = 'off';
    for (const part of [panel, buttons, clearButton]) part.hidden = true;
    bow.k = 0;
    fish.hideCova();
    boat.handsBusy = boat.motorOff = false;
    boat.chief = null;
    onEnd();
  }

  /** Força o saco, ou alivia-o. Devolve true quando rasga. */
  function press(dt, forcing) {
    strain = forcing ? strain + (dt / STRAIN_TIME) * (crew.risks.alagem ?? 1) : Math.max(0, strain - dt / EASE_TIME);
    tense = strain > WARN || (tense && strain > 0.1);
    if (strain < 1) return false;
    strain = 0;
    faults.add('net');
    return true;
  }

  /** O dourado foi cheio e ainda há peixe: a arte segue com o saco cheio a bombordo. */
  function carryOn() {
    go('laden');
    if (!trips) onDrag();
    trips += 1;
    strain = sure = 0;
    tense = false;
    deck = false;
    given.current = { x: 0, z: 0, knots: 0, speed: 0, force: 0 };
    buttons.hidden = viewButton.hidden = true;
    freeButton.hidden = false;
    boat.order = null;
    boat.handsBusy = false;
    boat.chief = null;
    document.body.classList.remove('launching', 'pursing');
  }

  function stopCarrying(next) {
    go(next);
    buttons.hidden = viewButton.hidden = false;
    freeButton.hidden = true;
    document.body.classList.add('launching', 'pursing');
  }

  function letGo() {
    given.log.push({ text: 'Soltaste o resto do saco, com o peixe vivo.', good: true });
    bag = kinds.length = 0;
    stopCarrying('last');
  }

  /** Com o saco cheio: devagar, até o dourado vazio poder voltar. */
  function carry(dt) {
    sure = Math.max(0, sure - dt);
    if (press(dt, Math.abs(boat.speed) > CREEP)) {
      kinds.length = Math.round(kinds.length * (1 - LADEN_LOSS));
      bag = kinds.length;
      given.log.push({ text: 'Andaste depressa com o saco cheio: rasgou e saiu peixe.', good: false });
      tell('O saco rasgou! Está a fugir peixe', '!', 'bad', 3);
      if (!bag) return stopCarrying('last');
    }
    if (dourado.moored && hold.fish === 0 && Math.abs(boat.speed) < 0.6) {
      stopCarrying('couple');
      dourado.call(hail);
    }
    return undefined;
  }

  /** A rede molhada a entrar e o peixe no saco puxam a arte para bombordo, até o dourado o segurar. */
  function lean(dt, pulling, packed) {
    const { tilt } = given;
    const trouble = given.pullOver(dt, tilt.hauling({ pulling, kg: bag * BOX_KG, packed, held: smooth(tied), sea: given.sea, men: roster.haulers, drag: ALAR.puxa * given.current.force }));
    if (swamped && tilt.water < DRY) swamped = false;
    if (trouble === 'enrola') {
      bag *= 1 - OVERBOARD;
      given.log.push({ text: `A arte adernou de mais a alar e meteu água: folgaram a rede${whole > 0 ? ' e fugiu peixe' : ''}.`, good: false });
      tell(whole > 0 ? 'Folgaram a rede: fugiu peixe' : 'Folgaram a rede', '!', 'bad', 3);
    } else if (trouble === 'cheia') swamped = true;
  }

  const hail = () => ({ position: boat.position, heading: boat.heading, side: seine.loop.outer, grow: boat.grow });

  /** Ponto da arte ou do dourado no mundo. */
  const on = (root, x, y, z) => BABYLON.Vector3.TransformCoordinates(v3(x, y, z), root.computeWorldMatrix(true));

  function haulNet(dt, pulling) {
    const { mishaps } = given;
    const { active } = mishaps;
    if (pulling && !active) {
      // As argolas estão a bordo: daqui em diante ala-se à mão, sem guincho.
      const before = share;
      share = Math.min(BAG, share + (dt / (crew.haulTime * (1 + ALAR.demora * given.current.force))) * stamina.pace * BAG);
      const fresh = !stamina.spent;
      bag *= 1 - stamina.pull(dt, (share - before) / BAG);
      if (fresh && stamina.spent) given.log.push({ text: `Os homens ficaram exaustos a alar${whole > 0 ? ': foi mais devagar e fugiu peixe' : ''}.`, good: false });
    } else stamina.rest(dt);
    mishaps.check('haul', share / BAG, given.hurry);
    // Pano dobrado: o monte cresce torto até se resolver.
    crooked += ((mishaps.active ? 1 : 0) - crooked) * (1 - Math.exp(-(mishaps.active ? 1.2 : 2.5) * dt));
    const result = mishaps.update(dt, 0, pulling);
    if (result?.fixed) {
      given.log.push({ text: result.fixed, good: true });
      tell('Resolvido', '✓', 'ok');
    } else if (result) {
      given.log.push({ text: result.failed.text, good: false });
      faults.add(result.failed.broken, result.failed.tears);
      bag *= 1 - result.failed.loss;
      tell('Rasgou pano! Está a fugir peixe', '!', 'bad', 3);
    }
    if (whole > 0 && share > CALL && !dourado.called) dourado.call(hail);
    if (press(dt, pulling && !active && whole >= HEAVY && share > 0.5)) {
      bag *= 1 - crew.tear;
      given.log.push({ text: 'Alaste sem parar com tanto peso: o saco rasgou e saiu peixe.', good: false });
      tell('Rasgou com o peso! Está a fugir peixe', '!', 'bad', 3);
    }
    if (share >= BAG && !mishaps.active) {
      bag = Math.round(bag);
      kinds = sortCatch(bag);
      go(whole > 0 && bag > 0 ? 'couple' : 'last');
      if (stage === 'last') dourado.leave();
    }
  }

  /** Os homens do dourado metem o salabardo na cova e despejam no monte; só param depois de despejar. */
  function transfer(dt, taking) {
    if (scoop === 0 && bowward !== (hold.room === 0)) {
      bowward = hold.room === 0;
      if (bowward && bag > 0 && hold.bowRoom > 0) tell(`${words().full}: o resto vai para a proa`, '⚓', 'ok', 3);
    }
    const room = () => (bowward ? hold.bowRoom : Math.min(hold.room, dourado.small?.room ?? Infinity));
    if ((taking && room() > 0) || scoop > 0) {
      const before = scoop;
      scoop += dt / SCOOP_TIME;
      if (before < DUMP_AT && scoop >= DUMP_AT) {
        for (let i = Math.min(bag, whole >= HEAVY ? BIG_SCOOP : SCOOP, room()); i > 0; i--) {
          const id = kinds.pop();
          if (bowward) hold.addBow(id);
          else hold.add(id);
          landed[id] = (landed[id] ?? 0) + 1;
        }
        bag = kinds.length;
        moved = countBoxes(landed);
        play('dump', 0.8, bowward ? boat.position : dourado.root.position, 30);
        if (!bowward) dourado.setLoad(hold.fish);
        if (bowward) { /* o dourado ou a cuba já estavam cheios */ } else if (dourado.small ? dourado.small.full : hold.room === 0) onFull();
      }
      if (scoop >= 1) scoop = bag > 0 && room() > 0 && taking ? 0.001 : 0;
    }
    if (scoop === 0 && bag > 0 && hold.room > 0 && dourado.small?.full && dourado.beside) return dourado.swap();
    const full = bag > 0 && hold.room === 0 && hold.bowRoom === 0;
    if (full && scoop === 0 && bag >= FEW && !dourado.small) { // o que não cabe numa cuba não entra: solta-se
      go('release');
      return tell('Dourado e proa cheios! O resto fica no saco', '⚓', 'ok', 3);
    }
    if (full && scoop === 0) {
      given.log.push({ text: `${words().full} e proa cheia: o resto soltou-se vivo.`, good: false });
      bag = 0;
    }
    if (bag <= 0 && scoop === 0) {
      go('release');
      tell(full ? 'Proa cheia! O resto solta-se vivo' : bowward ? 'Peixe todo a bordo!' : `Peixe todo ${words().in}!`, full ? '!' : '✓', 'ok');
    }
    return undefined;
  }

  function arrange(dt, working) {
    const step = tidy.findIndex((t) => t < 1);
    if (!working || step < 0) return;
    tidy[step] = Math.min(1, tidy[step] + (dt / TIDY[step].seconds) * (TIDY_TIME / crew.tidyTime));
    for (const id of TIDY[step].ids) gear.set(id, tidy[step]);
  }

  /** O mestre acompanha a alagem de pé e só se senta com a rede arrumada. */
  function gesture(main, side) {
    if (stage === 'off' || stage === 'laden' || stage === 'done') return null;
    if (given.mishaps.active || swamped) return 'stop';
    if (stage === 'haul' || stage === 'last') return main ? 'haul' : 'watch';
    if (main && dourado.beside) return 'side';
    return side ? 'tidy' : 'watch';
  }

  /** Os dois camaradas da arte fazem com as mãos o que está mandado. */
  function direct(main, side) {
    boat.handsBusy = stage !== 'off' && stage !== 'laden';
    const { deckhands } = boat;
    boat.chief = gesture(main, side);
    if (stage === 'laden') return undefined;
    const step = TIDY[tidy.findIndex((t) => t < 1)];
    const { active } = given.mishaps;
    if (stage === 'haul') return active?.clearing > 0 ? deckhands.work('net') : deckhands.work('haul', main && !active);
    if (stage === 'couple' || stage === 'release') if (main && dourado.beside) return deckhands.work('rail');
    if (step && side && stage !== 'couple' && stage !== 'done') return deckhands.work(step.ids[0]);
    if (stage === 'last' && share < 1) return deckhands.work('haul', main);
    return deckhands.work('rest');
  }

  function showSummary() {
    stamina.lance(moved);
    onLance(moved);
    setText($('lance-title'), 'Rede arrumada');
    dialog.classList.remove('lost');
    setText($('lance-fish'), moved > 0
      ? `Veio ${hold.say(moved)}${trips ? `, em ${trips + (hold.fish > 0 ? 1 : 0)} viagens do dourado` : dourado.escorting ? `, ${words().in}, que ${words().in === 'nas cubas' ? 'seguem' : 'segue'} com a arte` : ', a caminho de terra'}${hold.bowFish > 0 ? ', e na proa da arte' : ''}. É ${describe(landed)}.`
      : 'Não veio peixe no saco, mas a arte está arrumada e pronta para outro lanço.');
    const log = $('lance-log');
    log.textContent = '';
    for (const { text, good } of [...given.log, { text: 'Convés validado: boias de um lado, pano em camadas, chumbo e argolas a bombordo.', good: true }]) {
      const item = document.createElement('li');
      item.className = good ? 'good' : 'bad';
      item.textContent = text;
      log.append(item);
    }
    setText($('lance-close'), 'VOLTAR À PROCURA');
    dialog.showModal();
  }

  function speak() {
    const { active } = given.mishaps;
    if (stage === 'haul' && active) {
      return active.clearing > 0 ? order.say('A rearrumar em camadas...', '✓', 'ok') : order.say(`${active.name}!`, '!', 'bad');
    }
    if (stage === 'haul' && given.tilt.flooding) return order.say('Está a entrar água por bombordo', '!', 'bad');
    if (notice) return order.say(notice.words, notice.sign, notice.tone);
    if (stage === 'haul' && tense) return order.say('Muito peso: o saco vai rasgar!', '!', 'bad');
    if (stage === 'haul' && swamped) return order.say('Arte cheia de água: estão a tirá-la', '!', 'bad');
    if (stage === 'haul' && given.tilt.steep) return order.say('A arte está a adernar muito', '!', 'bad');
    if (stage === 'haul' && stamina.weary && !stamina.tired) return order.say('Homens cansados', '!');
    if (stage === 'haul' && stamina.tired) return order.say(whole > 0 && work.read()[0] ? 'Homens exaustos: está a fugir peixe' : 'Homens exaustos', '!', 'bad');
    if (stage === 'haul' && whole >= HEAVY && share > 0.5) return order.say('Saco pesado', '⇊', 'ok');
    if (stage === 'laden') {
      if (strain > 0.1 && Math.abs(boat.speed) > CREEP) return order.say('Depressa de mais: o saco vai rasgar!', '!', 'bad');
      return hold.fish === 0 && dourado.moored ? order.say('Dourado vazio, à espera na beira', '⚓', 'ok') : order.say('Saco cheio a bombordo', '⚓');
    }
    if (stage === 'couple' || (stage === 'haul' && dourado.called)) return dourado.beside ? order.say(words().beside, '⚓', 'ok') : order.say(`${words().the[0].toUpperCase()}${words().the.slice(1)} vem aí`, '⚓');
    if (stage === 'release') return order.say(bag > 0 ? words().full : 'Cova vazia', '⚓');
    return stage === 'done' ? order.say('Convés arrumado e safo', '✓', 'ok') : boat.motorOff ? order.say(MOTOR_OFF, '⚓') : order.quiet();
  }

  /** Botões de cada etapa: [título, legenda] ou nada. */
  function labels() {
    const tidying = tidy.some((t) => t < 1) ? ['ARRUMAR', 'a rede'] : null;
    if (stage === 'haul') return [['ALAR', 'a rede'], null];
    if (stage === 'couple') return [dourado.beside ? ['PASSAR', 'a espia'] : null, null];
    if (stage === 'transfer') return [['SALABARDO', bowward ? 'para a proa' : whole >= HEAVY ? 'o grande' : 'tirar peixe'], tidying];
    if (stage === 'release') return [['SOLTAR', 'a espia'], tidying];
    if (stage === 'last') return [share < 1 ? ['ALAR', 'o saco'] : null, tidying];
    return [null, null];
  }

  function drawPanel() {
    list.hidden = stage === 'haul' || stage === 'couple'; // só interessa quando há o que arrumar
    labels().forEach((label, i) => {
      const button = [first, second][i];
      if (button.hidden !== !label) button.hidden = !label;
      if (label) {
        setText(button.firstElementChild, label[0]);
        setText(button.lastElementChild, label[1]);
      }
    });
    setText(netText, `${Math.round(share * LENGTH)} m`);
    setText(bagText, hold.say(Math.round(stage === 'haul' ? bag * smooth(clamp01(share / BAG)) : bag))); // cresce à medida que a rede entra
    const forward = bowward && hold.bowFish > 0;
    setText(loadText, hold.say(forward ? hold.bowFish : undefined));
    setText($('deck-carrier'), forward ? 'Proa' : words().name);
    setText(forceText, String(Math.round(stamina.force)));
    forceBar.style.width = `${stamina.force.toFixed(1)}%`;
    forceBar.classList.toggle('low', stamina.tired);
    netBar.style.width = `${(share * 100).toFixed(1)}%`;
    loadBar.style.width = `${(whole ? (moved / Math.max(1, moved + bag)) * 100 : 0).toFixed(1)}%`;
    chips.forEach((chip, i) => {
      chip.classList.toggle('ready', tidy[i] >= 1);
      chip.classList.toggle('now', tidy[i] < 1 && tidy.findIndex((t) => t < 1) === i && share >= BAG);
      setText(chip, `${tidy[i] >= 1 ? '✓ ' : ''}${TIDY[i].name}`);
    });
  }

  /** Duas espias entre os cascos e três cabos curtos que seguram a borda do saco ao dourado. */
  function drawTies() {
    const shown = tied > 0 && dourado.beside;
    ties.mesh.setEnabled(shown);
    if (!shown) return;
    TIES.forEach(([near, far], i) => {
      const goal = on(dourado.root, 1.22, 1.3, far);
      let from;
      if (i < 2) from = on(boat.root, near > 0 ? -1.3 : -1.32, 1.36, near);
      else {
        const { x, z, a, b } = seine.loop;
        const [dx, dz] = [-a * 0.98, (i - 3) * -b * 0.55];
        const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
        from = v3(x + dx * cos + dz * sin, 0, z - dx * sin + dz * cos);
        from.y = ocean.heightAt(from.x, from.z) + 0.08;
      }
      const reach = clamp01(tied * 1.5 - i * 0.12);
      ties.set(i, Array.from({ length: 12 }, (_, n) => {
        const k = n / 11;
        const p = BABYLON.Vector3.Lerp(from, goal, k * reach);
        p.y += (i < 2 ? -0.22 : -0.05) * 4 * k * (1 - k) + (1 - reach) * Math.sin(k * 3) * 0.5;
        return p;
      }));
    });
    ties.flush();
  }

  return {
    begin,
    get active() { return stage !== 'off'; },
    /** Ainda se está a alar a rede. */
    get hauling() { return stage === 'haul'; },
    /** A arte anda com o saco cheio ao lado, enquanto o dourado vai vender. */
    get laden() { return stage === 'laden'; },
    /** Caixas ainda no saco. */
    get bag() { return Math.round(bag); },
    /** Vezes que o dourado já foi e ficou peixe no saco. */
    get trips() { return trips; },
    /** Com o saco cheio, a arte anda e vira devagar e gasta mais. */
    drive: (given) => ({ ...given, ...LADEN }),

    /** Donde a câmara vê a alagem. */
    view(portrait) {
      if (stage === 'off' || stage === 'laden') return null;
      const { position, heading } = boat;
      const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
      const look = (eye, aim) => {
        const at = ([x, y, z]) => [position.x + x * cos + z * sin, y, position.z - x * sin + z * cos];
        return { eye: at(eye), aim: at(aim) };
      };
      const onDeck = stage === 'last' || stage === 'done';
      if (onDeck !== deck) return portrait ? look([-0.3, 12.2, -6.4], [0, -2.2, -2.1]) : look([-1.2, 9.6, -5.2], [0, -0.6, -0.9]);
      if (stage === 'haul') return close.look();
      return portrait ? look([-1.6, 13.5, -12.5], [-2.9, -3.2, -1.6]) : look([-0.6, 9.2, -10.5], [-2.9, -0.6, -0.9]);
    },

    update(dt) {
      if (stage !== 'haul') stamina.idle(dt);
      if (stage === 'off') return;
      time += dt;
      if (notice && (notice.left -= dt) <= 0) notice = null;
      const { current } = given;
      boat.position.x += current.x * dt;
      boat.position.z += current.z * dt;
      home.x += current.x * dt;
      home.z += current.z * dt;
      boat.order = stage === 'laden' ? null : 0;
      const [held, side] = work.read();
      const main = held && !swamped; // cheia de água, primeiro tira-se

      boat.winchOn = false;
      // Ala-se com o motor desligado; com o saco cheio a reboque, ou a rede arrumada, volta a pegar.
      if (stage === 'laden' || stage === 'done') boat.motorOff = false;
      else if (Math.abs(boat.speed) < 0.3) boat.motorOff = true;
      if (stage === 'haul') haulNet(dt, main);
      if (stage === 'couple' && dourado.beside && main) {
        tied = Math.min(1, tied + dt / PASS_TIME);
        if (tied === 1) {
          go('transfer');
          tell('Saco seguro entre os cascos', '✓', 'ok');
        }
      } else if (stage === 'transfer') transfer(dt, main && dourado.beside);
      else if (stage === 'release' && main) {
        tied = Math.max(0, tied - dt / PASS_TIME);
        if (tied === 0) {
          dourado.leave();
          if (bag > 0) carryOn();
          else go('last');
          tell('Espia solta: boa viagem!', '✓', 'ok');
        }
      } else if (stage === 'laden') carry(dt);
      else if (stage === 'last') {
        if (main) share = Math.min(1, share + (dt / LAST_TIME) * (1 - BAG));
        if (share >= 1 && tidy.every((t) => t >= 1)) go('done');
      } else if (stage === 'done' && time - dt < 3 && time >= 3) showSummary();
      if (stage === 'transfer' || stage === 'release' || stage === 'last') arrange(dt, side);

      direct(main, side);

      // A rede cresce no convés à medida que sai da água.
      const aboard = Math.min(1, share / BAG);
      // As argolas ficam no molho, com a artinida amarrada ao guincho, até se arrumarem uma a uma na pistola.
      seine.bunch = Math.max(0, gear.ringCount - Math.ceil(tidy[1] * (gear.ringCount + 2)));
      gear.pay(1 - aboard, seine.bunch);
      gear.skew(0.16 * crooked);
      seine.haul = share;
      seine.cova = smooth(tied);
      seine.update(dt, current);

      // O peixe vai ficando no saco.
      const { loop } = seine;
      const k = smooth(clamp01(share / 0.35));
      const left = whole ? bag / whole : 0;
      if (bag > 0) shoal.keepIn({ x: mix(home.x, loop.x, k), z: mix(home.z, loop.z, k) }, mix(home.radius, Math.max(1.4, Math.min(loop.a, loop.b) * 0.95), k));
      else if (whole > 0) search.keep(false); // num lanço vazio, longe do cardume, ele continua onde estava
      const packed = smooth(clamp01((share - 0.5) / 0.35));
      if (packed > 0 && Math.random() < 5 * left * dt) play('splash', 0.7, loop, 30); // o peixe bate-se no saco
      if (packed > 0 && bag > 0) fish.drawCova(dt, loop, boat.heading, packed * Math.min(1, 0.12 + left) * clamp01(0.35 + bag / 20));
      else fish.hideCova();
      const from = v3(loop.x, ocean.heightAt(loop.x, loop.z), loop.z);
      dourado.scoop(bowward ? 0 : scoop, from);
      bow.k = bowward ? scoop : 0;
      bow.from = from;
      lean(dt, stage === 'haul' && main && !given.mishaps.active, packed);
      drawTies();

      const { active } = given.mishaps;
      clearButton.hidden = !(stage === 'haul' && active);
      if (active) {
        clearName.textContent = active.name.toUpperCase();
        clearButton.classList.toggle('calm', !main);
        clearBar.style.transform = `scaleX(${(active.clearing > 0 ? active.clearing : active.left / active.time).toFixed(3)})`;
      }
      if (stage === 'laden') setText(freeButton, sure > 0 ? 'TOCA OUTRA VEZ' : 'SOLTAR O PEIXE');
      speak();
      drawPanel();
    },
  };
}
