// A viagem entre a boia e o pesqueiro: as milhas são as verdadeiras e 1 segundo é 1 minuto (ver scale.js). O contramestre leva a arte a 6,5 nós.
import { here } from './bases.js';
import { sayHour } from './clock.js';
import { KNOTS, MILE, PUSHED, eventsOf, milesIn, sayMinutes, tripMinutes } from './scale.js';
import { createPassing } from './passing.js';

const CLEAR = 22;         // m da boia: a viagem começa
const ASTRAY = 150;       // m: voltou, não se amarrou e foi-se outra vez embora
const PACE = KNOTS.arte / 1.943844; // m/s
const FULL = 11.3;        // m/s com o motor a fundo
const ASTERN = 2.6;       // m/s com ele a fundo à ré
const CHANGE = 0.7;       // quanto muda o andamento num segundo, a acelerar ou a travar
const EASE = 0.4;         // milhas em que a costa começa a afastar-se devagar
const STOP = 13;          // m da boia a que o contramestre pára
const LATE = 12;          // s a mais, no regresso, até o jogador ficar com a arte
const MARK = 9;           // minutos que a mancha leva a passar por baixo da sonda
const GUST = 0.6;         // quanto o mar mexe quando o vento levanta
const SURE = 3;           // s para tocar outra vez em REGRESSAR
const MARKED = { top: 6, belly: 15, scattered: false, boxes: 40, compact: 0.8, alarm: 0, circled: false }; // a mancha do caminho

const $ = (id) => document.getElementById(id);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, from, to) => Math.max(from, Math.min(to, n));
const sayMiles = (miles) => `${miles.toFixed(1).replace('.', ',')} milhas`;

/** free(): nada em curso no mar. onLeave(): larga-se o pesqueiro, com as cubas outra vez a reboque. onBurn(litros). */
export function createVoyage({ scene, boat, mooring, clock, ocean, hud, order, free, onLeave, onBurn }) {
  const [homeButton, homeWords] = [$('btn-home'), $('home-words')];
  const passing = createPassing(scene, ocean);
  let mode = '';      // '' na boia ou ao pé dela, out (a ir), sea (no pesqueiro), home (a voltar)
  let minutes = 0;    // já feitos desta viagem: os que ela leva a 6,5 nós até aqui
  let pace = 1;       // andamento pedido ao contramestre: 1 são 6,5 nós; abaixo de 0, à ré
  let pushed = 0;     // 1 a acelerar, -1 a travar
  let events = [];
  let marked = 0;     // minutos que a sonda ainda mostra a mancha
  let sure = 0;
  let told = false;   // já se disse que não cabe outro lanço
  let arrived = false; // já de volta, mas ainda por chegar bem à boia
  const total = () => tripMinutes(clock.area.miles);
  const share = () => Math.min(1, minutes / total());

  const voyage = {
    /** A caminho, a ir ou a voltar. */
    get under() { return mode === 'out' || mode === 'home'; },
    /** No pesqueiro. */
    get there() { return mode === 'sea'; },
    /** Milhas a que a arte está da costa. */
    get miles() { return mode === 'out' ? Math.min(clock.area.miles, milesIn(minutes)) : mode === 'sea' ? clock.area.miles : mode === 'home' ? clock.area.miles * (1 - share()) : 0; },
    /** O mesmo em m; ao princípio, a costa afasta-se devagar. */
    get coast() {
      const { miles } = voyage;
      return (miles * miles * MILE) / (miles + EASE);
    },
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
    /** Quem leva a arte: em viagem, o contramestre, a 6,5 nós; o jogador acelera e trava e, na ida, dá o rumo. */
    drive(given) {
      if (!voyage.under || boat.fuel <= 0) return given;
      pushed = given.throttle;
      let [want, steer] = [PACE, given.steer];
      if (mode === 'home') {
        const [dx, dz] = [mooring.mapMarker.x - boat.position.x, mooring.mapMarker.z - boat.position.z];
        want = Math.max(0, Math.min(FULL, (Math.hypot(dx, dz) - STOP) / Math.max(1.5, total() - minutes)));
        steer = clamp(2 * wrap(Math.atan2(dx, dz) - boat.heading), -1, 1);
        if (want < 0.4 && minutes >= total() && !pushed) return { throttle: 0, steer: 0 };
        if (boat.speed < 0) steer = 0;
      }
      want *= pace;
      return { throttle: clamp(want / (want < 0 ? ASTERN : FULL) + 0.4 * (want - boat.speed), pushed < 0 ? -1 : 0, 1), steer };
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
        const rate = mode === 'out' ? boat.speed / PACE : pace; // na ida conta o que a arte anda; na volta, o pedido, que o mar do jogo é mais curto
        minutes = Math.max(0, minutes + rate * dt);
        if (minutes <= total()) {
          const hurry = rate > 1 ? ((rate * rate - 1) * rate * dt * clock.area.litres) / total() : 0; // depressa gasta-se mais por milha
          onBurn(boat.spend(clock.sail(dt, mode === 'out' ? share() : undefined) + hurry));
        }
        marked = Math.max(0, marked - dt);
        while (events.length && events[0].minute <= minutes) happen(events.shift());
        if (mode === 'out' && minutes >= total()) {
          end('sea');
          hud.showMessage(`Chegaste ao peixe: ${clock.area.miles} milhas da costa`, true);
        } else if (mode === 'home' && minutes >= total() && (away < STOP + 1.5 || minutes > total() + LATE)) {
          end('');
          arrived = true;
        }
      } else if (mode === 'sea') clock.work(dt, phase);
      passing.update(dt);
      here.miles = clock.area.miles;
      here.out = voyage.miles;
    },
    /** Botões e palavras, uma vez por imagem. busy: há um ecrã aberto. */
    show(dt, busy) {
      sure = Math.max(0, sure - dt);
      homeButton.hidden = mode !== 'sea' || busy || !free() || boat.fuel <= 0;
      const trip = sayMinutes(total());
      const words = sure > 0 ? 'Voltar mesmo?' : `${clock.area.miles} milhas, ${trip}`;
      if (homeWords.textContent !== words) homeWords.textContent = words;
      if (voyage.under && !busy) {
        const left = Math.max(0, total() - minutes);
        const miles = mode === 'out' ? clock.area.miles - voyage.miles : voyage.miles;
        order.say(`${mode === 'out' ? 'Até ao peixe' : 'Até à boia'}: ${sayMiles(miles)}, às ${sayHour(clock.hour + left / 60)}`, '🧭');
      }
      if (mode === 'sea' && clock.full && !told && free()) {
        told = true;
        hud.showMessage(`Já não cabe outro lanço antes das ${clock.home % 24}`, false);
      }
    },
  };

  function begin(next) {
    mode = next;
    minutes = marked = pushed = 0;
    pace = 1;
    events = eventsOf((clock.sea + (next === 'home' ? 0.5 : 0)) % 1, total());
    if (next === 'out') hud.showMessage(`${clock.area.miles} milhas até ao peixe: ${sayMinutes(total())} a 6,5 nós`, true);
  }

  function end(next) {
    if (mode === next) return;
    mode = next;
    minutes = marked = sure = 0;
    told = false;
    events = [];
    passing.stop();
    ocean.setSea(0);
  }

  function happen({ id, words }) {
    if (id === 'mancha') marked = MARK;
    else if (id === 'vento') ocean.setSea(GUST);
    else passing.start(boat);
    hud.showMessage(words, true);
  }

  homeButton.addEventListener('click', () => {
    if (sure === 0) {
      sure = SURE;
      return;
    }
    sure = 0;
    clock.leave();
    onLeave();
    begin('home');
  });
  return voyage;
}
