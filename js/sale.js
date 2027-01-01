// A venda na praia: uma cena que corre sozinha, da boia de amarração à última caixa. O gerente é que vende; o mestre só vê.
// Não há dizeres: só no fim aparece a conta, com as caixas e o dinheiro. Aqui manda-se no tempo; as contas do preço estão em market.js e o que se vê em yard.js.
import { play } from './effects.js';
import { SPECIES } from './fish.js';
import { formatNumber } from './hud.js';
import { FULL, THIN, openMarket } from './market.js';

const SETTLE = 1.2;  // s com tudo parado, antes de a cena começar
const HURRY = 4;     // vezes mais depressa, com um toque, até ao fim da fase
const SLIDE = 3.2;   // s que o dourado leva a encalhar
const REST = 1.2;    // s entre o último despejo e o fim
const SHOWN = 3.5;   // s até a caixa de mostra estar pousada na areia
const NOISE = 0.28;  // s, em média, entre duas vozes do murmúrio

const $ = (id) => document.getElementById(id);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** A conversa do preço, só por gestos e vozes: [quem fala, s, quanto disputam, quanto reclamam]. O gerente fala com a mão. */
const TALK = {
  disputa: [['boss', 1.8, 0.2, 0.1], ['them', 2.4, 1, 0.1], ['boss', 1.8, 0.8, 0.1]],
  normal: [['boss', 1.8, 0.2, 0.3], ['them', 2.2, 0.3, 0.9], ['boss', 1.8, 0.3, 0.4]],
  queda: [['boss', 1.8, 0.1, 0.4], ['them', 2.6, 0.1, 1], ['boss', 1.8, 0.1, 0.8]],
  fraca: [['boss', 1.8, 0.1, 0.2], ['them', 1.8, 0.1, 0.5], ['boss', 1.6, 0.1, 0.2]],
};

/**
 * boat, tow e mooring: para a passagem na boia. yard(): a praia. canSell(): nada mais está aberto ou em curso; waiting(): o que ficou no saco, dito a olho.
 * rumour: donde veio o peixe e o que se vai contar. onSold(paid, boxes): vão fechar-se as contas.
 */
export function createSale({ hold, dourado, boat, tow, mooring, yard, clock, rumour, canSell, onSold }) {
  const [screen, panel, count, unit, money, go] = ['sale', 'sale-panel', 'sale-count', 'sale-unit', 'sale-money', 'sale-go'].map($);
  let phases = null;   // [{ name, seconds, ... }]: null, não há venda
  let at = 0;          // a fase em que se vai
  let time = 0;        // s dentro dela
  let landed = 0;      // s desde que o dourado pousou
  let calm = 0;        // s com tudo pronto para vender
  let fast = false;
  let gone = 0;        // homens que já saíram da arte
  let deal = null;     // ver market.js
  let total = 0;
  let done = 0;        // caixas já despejadas
  let work = null;     // ver plan em yard.js
  let hush = 0;

  function begin() {
    if (mooring.tied && hold.bowFish > 0) { // o que veio na proa da arte vai agora para a beira; se não couber, fica para a volta seguinte
      hold.passBow();
      dourado.setLoad(hold.fish);
    }
    total = hold.fish;
    const boxes = { ...hold.boxes };
    // A chamada para o gerente e para o dono: são eles que trazem a gente, e é dela que nasce o rumor.
    deal = openMarket({ boxes, hour: clock.hour, age: rumour.age(clock.hour) });
    rumour.call(total);
    const tied = mooring.tied;
    phases = [
      ...(tied ? [{ name: 'buoy', seconds: 0 }] : []),
      { name: 'slide', seconds: SLIDE },
      { name: 'spread', seconds: tied ? 3 : 1.2 },
      { name: 'ask', seconds: 1.5 },                  // perguntam que peixe é
      { name: 'ask', seconds: 1.5, answered: true },  // e o gerente diz
      { name: 'sample', seconds: SHOWN + 0.8 },
      ...TALK[deal.talk].map(([who, seconds, heat, sour]) => ({ name: 'price', who, seconds, heat, sour })),
      { name: 'lay', seconds: deal.deals.some(({ car }) => car) ? 1.6 : 0.4 },
      { name: 'unload', seconds: 0 },
      { name: 'end', seconds: Infinity },
    ];
    [at, time, landed, gone, done, fast, hush] = [-1, 0, 0, 0, 0, false, 0];
    panel.hidden = go.hidden = true;
    screen.hidden = false;
    document.body.classList.add('ashore');
    if (tied) dourado.pickUp(() => ({ position: boat.position, heading: boat.heading, side: 1.75 }));
    const other = tied && !dourado.small ? tow.berthed : null;
    const carts = deal.crowd >= FULL ? 2 : deal.crowd > THIN ? 1 : 0;
    yard().begin({ carrier: { root: dourado.root, small: Boolean(dourado.small), heap: dourado.heap, knot: dourado.knot, hold: dourado.hold }, from: tied ? boat.root : null, other, sale: deal, carts });
    next();
  }

  function next() {
    at += 1;
    time = 0;
    fast = false;
    const phase = phases[at];
    if (phase.name === 'buoy') phase.seconds = yard().crossing + 0.7;
    if (phase.name === 'slide') {
      if (mooring.tied) dourado.beach(0);
      dourado.unloaders = false; // quem descarrega são os de terra
    }
    if (phase.name === 'unload') {
      work = yard().plan();
      phase.seconds = Math.max(work.last, work.gone) + REST;
      tally(0);
    }
    if (phase.name === 'end') {
      tally(total);
      for (const { id } of SPECIES) if (hold.boxes[id] > 0) hold.remove(id, hold.boxes[id]);
      dourado.setLoad(0);
      money.textContent = kwanzas(deal.total);
      panel.hidden = money.hidden = go.hidden = false;
      play('money', 0.8);
      go.focus({ preventScroll: true });
    }
  }

  function tally(n) {
    if (n === done && count.textContent) return;
    done = n;
    count.textContent = n;
    unit.textContent = n === 1 ? 'caixa' : 'caixas';
    dourado.setLoad(total - n);
  }

  function close() {
    phases = null;
    screen.hidden = true;
    count.textContent = '';
    document.body.classList.remove('ashore');
    dourado.unloaders = true;
    boat.people(true);
    onSold(deal.total, total);
  }

  screen.addEventListener('pointerdown', () => { if (phases && phases[at].name !== 'end') fast = true; });
  go.addEventListener('click', () => { if (phases?.[at].name === 'end') close(); });

  /** Vozes da meia-lua. */
  function murmur(dt, loud) {
    if (loud <= 0 || (hush -= dt) > 0) return;
    hush = NOISE * (0.5 + Math.random());
    play('murmur', loud * (0.4 + 0.5 * deal.crowd));
  }

  function run(real) {
    const dt = real * (fast ? HURRY : 1);
    time += dt;
    const phase = phases[at];
    const { name } = phase;
    if (name !== 'end') clock.sail(dt); // a venda também leva o seu tempo
    const place = yard();
    const mood = { heat: 0.1, sour: 0.1, laid: 0 };
    let speaking = 0;
    if (name === 'buoy') gone = place.buoy(time, boat.root);
    else {
      if (name !== 'slide') landed += dt;
      if (name === 'slide') {
        if (mooring.tied) dourado.beach(clamp01(time / SLIDE));
        place.ashore(Math.min(0, time / SLIDE - 1), null, 'beach');
      } else if (name === 'spread') place.ashore(landed, null, 'beach');
      else if (name === 'ask') {
        Object.assign(mood, { heat: 0.3, sour: 0.2 });
        speaking = Number(Boolean(phase.answered));
        place.ashore(landed, null, 'ask');
      } else if (name === 'sample') place.ashore(landed, clamp01(time / SHOWN), 'near');
      else if (name === 'price') {
        Object.assign(mood, { heat: phase.heat, sour: phase.sour });
        speaking = Number(phase.who === 'boss');
        place.ashore(landed, 1, 'near');
      } else if (name === 'lay') {
        mood.laid = clamp01(time / 1.3);
        place.ashore(landed, 1, 'unload');
      } else {
        Object.assign(mood, { laid: 1, heat: 0, sour: 0 });
        if (name === 'unload') {
          const k = work.last > work.first ? (time - work.first) / (work.last - work.first) : Number(time >= work.last);
          const n = time < work.first ? 0 : Math.min(total, Math.max(1, Math.floor(1 + k * (total - 1) + 1e-6)));
          if (n > done) play('splash', 0.25);
          tally(n);
        }
        place.unload(name === 'end' ? phases[at - 1].seconds + time : time, 1 - done / total);
      }
      murmur(dt, name === 'slide' || name === 'spread' ? 0.12 : name === 'price' ? 0.3 + 0.7 * Math.max(phase.heat, phase.sour) : 0.25);
    }
    place.update(dt, mood, speaking);
    if (time >= phase.seconds) next();
  }

  return {
    get open() { return phases !== null; },
    /** Ainda na boia de amarração: a arte vê-se e mexe-se com as ondas. */
    get buoy() { return phases?.[at].name === 'buoy'; },
    /** Homens que já saíram da arte. */
    get gone() { return gone; },
    update(dt) {
      if (phases) return run(dt);
      const tied = mooring.tied;
      // Com a arte ainda no mar, o dourado só vende se já não cabe mais.
      const ready = (hold.fish > 0 || (tied && hold.bowFish > 0)) && dourado.moored && (tied || (!dourado.small && hold.room === 0)) && canSell() && !document.querySelector('dialog[open]');
      calm = ready ? calm + dt : 0;
      if (calm < SETTLE) return undefined;
      calm = 0;
      return begin();
    },
  };
}
