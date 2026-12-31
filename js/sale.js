// A venda na praia: uma cena que corre sozinha, da boia de amarração à última caixa. O gerente é que vende; o mestre só vê.
// Aqui manda-se no tempo e nas palavras; as contas do preço estão em market.js e o que se vê em yard.js.
import { play } from './effects.js';
import { SPECIES, describe } from './fish.js';
import { formatNumber } from './hud.js';
import { FULL, THIN, openMarket } from './market.js';

const SETTLE = 1.2;  // s com tudo parado, antes de a cena começar
const HURRY = 4;     // vezes mais depressa, com um toque, até ao fim da fase
const SLIDE = 3.2;   // s que o dourado leva a encalhar
const REST = 1.2;    // s entre o último despejo e o fim
const NOISE = 0.28;  // s, em média, entre duas vozes do murmúrio

const $ = (id) => document.getElementById(id);
const clamp01 = (n) => Math.max(0, Math.min(1, n));
const kwanzas = (n) => `${formatNumber(n)} Kz`;

/** A conversa do preço: [quem fala, o que se diz, s, quanto disputam, quanto reclamam]. Só o gerente fala com a mão. */
function talkOf({ talk, first, offer, agreed, main, tired, crowd }) {
  const price = (n) => formatNumber(n);
  const start = ['boss', `Gerente: ${price(first)} por caixa.`, 2.8, 0.2, 0.3];
  const close = ['boss', `Preço fechado: ${kwanzas(agreed)} por caixa.`, 2.4, 0.2, 0];
  const bid = (words) => ['them', `${words} Damos ${price(offer)}.`, 2.6, 0.3, 1];
  if (talk === 'disputa') {
    return crowd > THIN
      ? [start, ['them', 'É grande e fresco. Todas querem.', 2.6, 1, 0.1], ['boss', 'Gerente: não desço.', 2, 0.8, 0.2], close]
      : [start, bid('É bom, mas é caro.'), ['boss', 'Gerente: não desço.', 2, 0.4, 0.4], close];
  }
  if (talk === 'queda') return [start, bid(tired ? 'O peixe já vem cansado.' : `É miúdo, ${main.dryOnly ? 'só dá para secar' : 'não vale isso'}.`), ['boss', 'Gerente: vai descendo.', 2, 0.1, 0.8], close];
  if (talk === 'fraca') return [start, bid('Somos poucas.'), ['boss', 'Gerente: há pouca gente, desço.', 2, 0.1, 0.4], close];
  return [start, bid('Está caro!'), ['boss', 'Gerente: um pouco menos.', 2, 0.3, 0.6], close];
}

/**
 * boat, tow e mooring: para a passagem na boia. yard(): a praia. canSell(): nada mais está aberto ou em curso; waiting(): o que ficou no saco, dito a olho.
 * rumour: donde veio o peixe e o que se vai contar. onSold(paid): vão fechar-se as contas.
 */
export function createSale({ hold, dourado, boat, tow, mooring, yard, clock, rumour, canSell, onSold }) {
  const [screen, line, sum, count, unit, money, go] = ['sale', 'sale-line', 'sale-sum', 'sale-count', 'sale-unit', 'sale-money', 'sale-go'].map($);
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
  let work = null;     // { first, last }: s do primeiro e do último despejo
  let hush = 0;

  const say = (words) => { if (line.textContent !== words) line.textContent = words; };
  const inBoat = () => (dourado.small ? 'a cuba' : 'o dourado');

  function begin() {
    total = hold.fish;
    const boxes = { ...hold.boxes };
    // A chamada para o gerente e para o dono: são eles que trazem a gente, e é dela que nasce o rumor.
    deal = openMarket({ boxes, hour: clock.hour, age: rumour.age(clock.hour) });
    rumour.call(total);
    const tied = mooring.tied;
    const heard = [
      { words: 'Que peixe é?', seconds: 2 },
      { words: `É ${describe(boxes)}.`, seconds: 3 },
    ];
    phases = [
      ...(tied ? [{ name: 'buoy', words: `Arte na boia. O pessoal passa para ${inBoat()}.`, seconds: 0 }] : []),
      { name: 'slide', words: `Encalha de popa. Os homens dizem: ${hold.say(total)}.`, seconds: SLIDE },
      { name: 'spread', words: null, seconds: tied ? 3 : 1.2 },
      ...heard.map((part) => ({ name: 'ask', ...part })),
      { name: 'sample', words: 'Uma caixa na areia. Elas veem o tamanho e o fresco.', seconds: 4.6 },
      ...talkOf(deal).map(([who, words, seconds, heat, sour]) => ({ name: 'price', who, words, seconds, heat, sour })),
      { name: 'lay', words: 'Banheiras e lonas no chão.', seconds: 1.8 },
      { name: 'unload', words: 'Os rapazes descarregam.', seconds: 0 },
      { name: 'end', words: null, seconds: Infinity },
    ];
    [at, time, landed, gone, done, fast, hush] = [-1, 0, 0, 0, 0, false, 0];
    sum.hidden = go.hidden = true;
    screen.hidden = false;
    document.body.classList.add('ashore');
    if (tied) dourado.pickUp(() => ({ position: boat.position, heading: boat.heading, side: 1.75 }));
    const other = tied && !dourado.small ? tow.berthed : null;
    const carts = deal.crowd >= FULL ? 2 : deal.crowd > THIN ? 1 : 0;
    yard().begin({ carrier: { root: dourado.root, small: Boolean(dourado.small) }, from: tied ? boat.root : null, other, sale: deal, carts });
    next();
  }

  function next() {
    at += 1;
    time = 0;
    fast = false;
    const phase = phases[at];
    if (phase.words) say(phase.words);
    if (phase.name === 'buoy') phase.seconds = yard().crossing + 0.7;
    if (phase.name === 'slide') {
      if (mooring.tied) dourado.beach(0);
      dourado.unloaders = true;
    }
    if (phase.name === 'spread') dourado.unloaders = false; // já lá estão os da descarga
    if (phase.name === 'unload') {
      work = yard().plan();
      phase.seconds = work.last + REST;
      sum.hidden = false;
      money.hidden = true;
      tally(0);
    }
    if (phase.name === 'end') {
      tally(total);
      for (const { id } of SPECIES) if (hold.boxes[id] > 0) hold.remove(id, hold.boxes[id]);
      dourado.setLoad(0);
      say('Última caixa.');
      money.textContent = kwanzas(deal.total);
      money.hidden = go.hidden = false;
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
    onSold(deal.total);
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
    const place = yard();
    const mood = { heat: 0.1, sour: 0.1, laid: 0 };
    let speaking = 0;
    if (name === 'buoy') gone = place.buoy(time, boat.root);
    else {
      if (name !== 'slide') landed += dt;
      if (name === 'slide') {
        if (mooring.tied) dourado.beach(clamp01(time / SLIDE));
        place.ashore(-1, null, 'beach');
      } else if (name === 'spread') place.ashore(landed, null, 'beach');
      else if (name === 'ask') {
        Object.assign(mood, { heat: 0.3, sour: 0.2 });
        speaking = Number(phase.words !== 'Que peixe é?');
        place.ashore(landed, null, 'ask');
      } else if (name === 'sample') place.ashore(landed, clamp01(time / 2.9), 'near');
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
        place.unload(name === 'end' ? 1e3 : time, done, total);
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
      const ready = hold.fish > 0 && dourado.moored && (tied || (!dourado.small && hold.room === 0)) && canSell() && !document.querySelector('dialog[open]');
      calm = ready ? calm + dt : 0;
      if (calm < SETTLE) return undefined;
      calm = 0;
      return begin();
    },
  };
}
