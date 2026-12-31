// A viagem entre a boia e o pesqueiro: as milhas são as verdadeiras e 1 segundo é 1 minuto (ver scale.js). O contramestre leva a arte a 6,5 nós.
// Não há botão para voltar: quem aponta a arte à boia, pelo ponto laranja do mapa, vai-se embora do pesqueiro; quem dá meia volta fica outra vez a pescar.
import { here } from './bases.js';
import { SEM_GASOLINA, litresIn } from './fuel.js';
import { KNOTS, MILE, PUSHED, eventsOf, milesIn, offingAfter, tripMinutes } from './scale.js';
import { createPassing } from './passing.js';

const CLEAR = 22;         // m da boia: a viagem começa
const ASTRAY = 150;       // m: voltou, não se amarrou e foi-se outra vez embora
const PACE = KNOTS.arte / 1.943844; // m/s
const FULL = 11.3;        // m/s com o motor a fundo
const ASTERN = 2.6;       // m/s com ele a fundo à ré
const CHANGE = 0.7;       // quanto muda o andamento num segundo, a acelerar ou a travar
const HASTE = 60 / MILE;    // milhas verdadeiras por metro andado no mar do jogo, em viagem
const EASE = 0.4;         // milhas em que a costa começa a afastar-se devagar
const HOMING = { aim: 0.5, off: 0.9, run: 90, turn: 1.9 }; // para voltar: rad de desvio ao rumo da boia, os que já desfazem a conta e m a direito; e rad a que já se deu meia volta
const LEFT = 0.6;         // milhas: daqui em diante larga-se mesmo o pesqueiro, e as cubas vêm a reboque
const REACHED = 0.35;     // milhas: já se vê a boia
const MARK = 9;           // minutos que a mancha leva a passar por baixo da sonda
const GUST = 0.6;         // quanto o mar mexe quando o vento levanta
const MARKED = { top: 6, belly: 15, scattered: false, boxes: 40, compact: 0.8, alarm: 0, circled: false }; // a mancha do caminho

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, from, to) => Math.max(from, Math.min(to, n));

/** at(): onde está a arte no mapa, em milhas da boia. free(): nada em curso no mar, nem à vista à frente da proa. onLeave(): larga-se o pesqueiro, com as cubas outra vez a reboque. onArrive(): chegou-se ao pé da boia. onBurn(litros). */
export function createVoyage({ scene, boat, mooring, clock, ocean, hud, at, free, onLeave, onArrive, onBurn }) {
  const passing = createPassing(scene, ocean);
  let mode = '';      // '' na boia ou ao pé dela, out (a ir), sea (no pesqueiro), home (a voltar)
  let minutes = 0;    // já feitos desta viagem: os que ela leva a 6,5 nós até aqui
  let offing = 0;     // milhas à costa, no fim do que já se andou da ida: a direito para o largo, são as mesmas
  let last = boat.position.x; // o da imagem anterior
  let pace = 1;       // andamento pedido ao contramestre: 1 são 6,5 nós; abaixo de 0, à ré
  let pushed = 0;     // 1 a acelerar, -1 a travar
  let run = 0;        // m andados a direito para a boia ou, no regresso, já de costas para ela
  let long = 0;       // minutos que esta viagem deve levar
  let from = 'sea';   // donde se começou a voltar: do pesqueiro ou ainda a meio da ida
  let left = false;   // no regresso, já se largou o pesqueiro
  let events = [];
  let marked = 0;     // minutos que a sonda ainda mostra a mancha
  let led = false;     // é o contramestre que a leva; senão, vai a arrastar o saco cheio, com o motor em esforço
  let dry = 0;         // milhas à costa quando a gasolina acabou
  let arrived = false; // já de volta, mas ainda por chegar bem à boia
  const total = () => (mode === 'home' ? long : tripMinutes(clock.area.miles));
  const far = () => Math.hypot(at().x, at().z);
  /** Rad entre a proa e a boia, pelo mapa. */
  const astray = () => Math.abs(wrap(Math.atan2(-at().x, -at().z) - boat.heading));
  /** Quanto o peso e o motor gasto lhe deixam do andamento. */
  const drag = () => boat.weight.pace * boat.force;
  const empty = () => mode !== '' && boat.fuel <= 0 && boat.reserve <= 0;
  const share = () => Math.min(1, minutes / total());

  const voyage = {
    /** A caminho, a ir ou a voltar. */
    get under() { return mode === 'out' || mode === 'home'; },
    /** Para o mapa: '' junto à boia, out, sea ou home, e quanto da viagem já se fez, de 0 a 1. */
    get leg() { return mode; },
    get share() { return share(); },
    /** No pesqueiro. */
    get there() { return mode === 'sea'; },
    /** Milhas a que a arte está da costa: só contam as andadas para o largo. */
    get offing() { return mode ? offing : 0; },
    /** Milhas a que está da boia. */
    get miles() { return mode === 'out' ? Math.min(clock.area.miles, milesIn(minutes)) : mode ? far() : 0; },
    /** O mesmo em m; ao princípio, a costa afasta-se devagar. O que se andou para terra no mar do jogo não a traz mais para perto. */
    get coast() {
      const out = voyage.offing;
      return (out * out * MILE) / (out + EASE) + (out > 0 ? Math.max(0, boat.position.x - mooring.mapMarker.x) : 0);
    },
    /** À deriva e já em cima da costa. */
    get ashore() { return empty() && dry > SEM_GASOLINA.junto && offing < SEM_GASOLINA.junto; },
    /** Horas daqui à boia, a reboque. */
    get back() { return tripMinutes(voyage.miles) / 60; },
    /** Volta-se à boia sem se ver a viagem: passam as horas dela. */
    skip() {
      const { back } = voyage;
      clock.leave();
      clock.pass(back);
      end('');
    },
    /** O que a sonda mostra pelo caminho. */
    get fish() { return { ...MARKED, distance: marked > 0 ? 4 : Infinity }; },
    /** Quem leva a arte: em viagem, o contramestre, a 6,5 nós; o jogador acelera, trava e dá o rumo. */
    drive(given) {
      if (!voyage.under || boat.fuel <= 0) return given;
      pushed = given.throttle;
      led = true;
      const want = PACE * pace * drag(); // o mesmo motor, com mais peso, anda menos
      return { throttle: clamp(want / (want < 0 ? ASTERN : FULL) + 0.4 * (want - boat.speed), pushed < 0 ? -1 : 0, 1), steer: given.steer, burden: 0 };
    },
    /** Um passo da viagem ou da faina. phase: a fase do lanço (ver clock.work). */
    update(dt, phase) {
      const away = Math.hypot(boat.position.x - mooring.mapMarker.x, boat.position.z - mooring.mapMarker.z);
      if (away < CLEAR || mooring.tied) arrived = false;
      if (mooring.tied) end('');
      else if (mode === '' && away > (arrived ? ASTRAY : CLEAR)) begin('out');
      if (voyage.under && (boat.fuel > 0 || boat.reserve > 0)) {
        const aim = pushed > 0 ? PUSHED.fast / KNOTS.arte : pushed < 0 ? PUSHED.astern / KNOTS.arte : 1;
        pace += clamp(aim - pace, -CHANGE * dt, CHANGE * dt);
        const rate = boat.speed / PACE;
        minutes = Math.max(0, minutes + rate * dt);
        if (mode === 'out') offing = offingAfter(offing, (last - boat.position.x) * HASTE, voyage.miles);
        // O relógio e a gasolina andam com o tempo que a arte leva a fazer estas milhas.
        clock.sail(dt);
        onBurn(boat.spend(litresIn(dt, led ? pace : 1, clock.area.litres / clock.area.miles, boat.weight.burn)));
        led = false;
        marked = Math.max(0, marked - dt);
        while (events.length && events[0].minute <= minutes) happen(events.shift());
        if (mode === 'out' && minutes >= total()) {
          end('sea');
        } else if (mode === 'out') {
          if (far() > 1) headHome(dt);
        } else if (mode === 'home') comeBack(dt);
      } else if (empty() && (mode !== 'sea' || phase === 'procura' || phase === 'luz')) { // a meio de um lanço, contam as fases dele
        clock.sail(dt); // à deriva: o tempo passa e a corrente leva-a
        offing = Math.max(0, mode === 'out' ? offing + (last - boat.position.x) * HASTE : -at().x);
      } else if (mode === 'sea') {
        clock.work(dt, phase);
        headHome(dt);
      } else if (!mooring.tied) clock.idle(dt);
      if (!empty()) dry = voyage.offing;
      last = boat.position.x;
      passing.update(dt);
      here.miles = mode ? voyage.offing : clock.area.miles;
      here.out = voyage.offing;
    },
  };

  /** No pesqueiro, ou a meio da ida: a direito para a boia, sem nada em curso, é o regresso. */
  function headHome(dt) {
    const off = astray();
    if (boat.fuel <= 0 || off > HOMING.off || boat.speed < 0.5 || !free()) run = 0;
    else if (off < HOMING.aim) run += boat.speed * dt;
    if (run < HOMING.run) return;
    long = tripMinutes(far());
    offing = Math.max(0, -at().x);
    from = mode;
    begin('home');
  }

  /** O regresso é conduzido pelo jogador: conta o que o mapa mostra. */
  function comeBack(dt) {
    offing = Math.max(0, -at().x);
    if (!left && far() < Math.max(REACHED, (long / 60) * KNOTS.arte - LEFT)) {
      left = true;
      clock.leave();
      onLeave();
    }
    run = astray() > HOMING.turn && boat.speed > 0.5 ? run + boat.speed * dt : 0;
    if (far() < REACHED) {
      end('');
      arrived = true;
      onArrive();
    } else if (run > 6) {
      end(from);
      if (from === 'out') minutes = tripMinutes(far());
    }
  }

  function begin(next) {
    mode = next;
    minutes = marked = pushed = run = 0;
    left = false;
    pace = 1;
    events = eventsOf((clock.sea + (next === 'home' ? 0.5 : 0)) % 1, total());
    if (next !== 'out') return;
    offing = 0;
  }

  function end(next) {
    if (mode === next) return;
    mode = next;
    minutes = marked = run = 0;
    events = [];
    passing.stop();
    ocean.setSea(0);
  }

  function happen({ id, words }) {
    if (id === 'mancha') marked = MARK;
    else if (id === 'vento') ocean.setSea(GUST);
    else passing.start(boat);
    if (words) hud.showMessage(words, true);
  }

  return voyage;
}
