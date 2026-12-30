// O cartão da manhã: mostra o dia, o estado da arte, as condições do mar e a meta. Só lê o estado do jogo; o que cada botão faz está em week.js.
import { here } from './bases.js';
import { DAYS } from './calendar.js';
import { sayMiles } from './clock.js';
import { windOf } from './current.js';
import { rankOf } from './goal.js';
import { formatNumber } from './hud.js';
import { depthsOf } from './shoal.js';

const SHORT = ['Se', 'Te', 'Qa', 'Qi', 'Sx', 'Sá', 'Do'];
const LOW = 25;             // %: daí para baixo fica a vermelho
const KNOT = 1.944;         // nós por m/s
const [STIRRED, ROUGH] = [0.3, 0.45]; // mar, de 0 a 1: mexido e picado
const HELPS = 0.3;          // quanto a noite tem de escura, ou de luar, para se notar na luz da cuba
const FAR = 4;              // horas de viagem a partir das quais o peixe está longe
const PULLS = { 'maré viva': ' puxa mais', 'maré morta': ' puxa menos' };
const $ = (id) => document.getElementById(id);

const item = (icon, text, bad = false) => {
  const node = document.createElement('li');
  const sign = document.createElement('span');
  sign.textContent = icon;
  sign.setAttribute('aria-hidden', 'true');
  node.append(sign, ` ${text}`);
  node.classList.toggle('bad', bad);
  return node;
};
const capital = (text) => text[0].toUpperCase() + text.slice(1);

/** sea(): o mar de hoje, de 0 a 1. home: a boia de amarração, de onde se contam as distâncias. */
export function createMorning({ player, boat, faults, hulls, ledger, calendar, clock, moon, bases, sea, home }) {
  const [facts, more, news] = ['day-facts', 'day-more', 'day-news'].map($);
  const cells = DAYS.map((name, i) => {
    const cell = document.createElement('span');
    cell.textContent = SHORT[i];
    cell.setAttribute('aria-label', name);
    if (i === DAYS.length - 1) {
      const off = document.createElement('small');
      off.textContent = 'folga';
      cell.append(off);
      cell.setAttribute('aria-disabled', 'true');
    }
    return cell;
  });
  $('day-week').replaceChildren(...cells);
  let headlines = [];

  /** Abre ou fecha as notícias, no lugar das condições. */
  function read(open) {
    facts.classList.toggle('reading', open);
    more.setAttribute('aria-expanded', String(open));
    const others = headlines.length - 1;
    more.textContent = open ? '◂ Voltar às condições' : `📰 ${headlines[0]}`;
    if (!open && others > 0) {
      const count = document.createElement('b');
      count.textContent = `+${others}`;
      more.append(count);
    }
  }
  more.addEventListener('click', () => read(!facts.classList.contains('reading')));

  function drawState() {
    const fuel = Math.round((boat.fuel / boat.fuelCapacity) * 100);
    const cubas = hulls.left('cubas');
    const torn = faults.net > 0 && !faults.patched;
    $('day-state').replaceChildren(
      item('⛽', `Gasóleo ${fuel}%`, fuel < LOW),
      item('🛶', `Cubas ${cubas}%`, cubas < LOW),
      item('🕸️', `Rede ${torn ? 'rasgada' : faults.net ? 'remendada' : 'boa'}`, torn),
      item('💰', `${formatNumber(Math.floor(player.money))} Kz`),
    );
  }

  function drawSea() {
    const { area } = clock;
    const [low, high] = depthsOf(home, area.range, bases.to ?? here);
    const wind = windOf(clock.sea);
    const swell = sea();
    const { dark, glare, sign, name, tideName: tide } = moon.today;
    const lamp = glare > HELPS ? 'menos' : dark > HELPS ? 'mais' : null;
    const knots = Math.max(1, Math.round(wind.speed * KNOT));
    const water = swell >= ROUGH ? 'picado' : swell >= STIRRED ? 'mexido' : 'calmo';
    $('day-sea').replaceChildren(
      item('🐟', `Peixe ${area.name}: ${sayMiles(area)} milhas · fundo ${low}-${high} m`),
      item('💨', `Vento ${wind.from} ${knots} ${knots === 1 ? 'nó' : 'nós'}, mar ${water} · ${tide}${PULLS[tide] ?? ''}`),
      item(sign, `${name}: luz da cuba rende ${lamp ?? 'o costume'}`),
    );
    // Só repete o que está à vista: a sorte do dia nunca se diz.
    const against = [area.travel >= FAR && 'peixe longe', water === 'picado' && 'mar picado', calendar.canNight && lamp === 'menos' && 'muito luar para a cuba'].filter(Boolean);
    const good = [area.travel < FAR && `peixe ${area.name}`, water === 'calmo' && 'mar calmo', calendar.canNight && lamp === 'mais' && 'noite escura, a lua ajuda a cuba'].filter(Boolean);
    const words = against.length ? `atenção, ${against.join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : `${good.join(', ') || 'dia normal'}.`;
    $('day-word').textContent = `Contramestre: ${words}`;
  }

  function drawGoal() {
    const { from, to, target, share } = rankOf(player.money);
    $('day-rank').textContent = to ? `${from} → ${to}: ` : `${from}: `;
    $('day-sum').textContent = to ? `${formatNumber(Math.floor(player.money))} / ${formatNumber(target)} Kz` : `já tens os ${formatNumber(target)} Kz`;
    $('day-bar').style.width = `${share * 100}%`;
  }

  /** O que se diz por baixo do nome de um botão. */
  const says = (id, text) => { $(id).querySelector('small').textContent = text; };
  /** Escolha que hoje não há: fica cinzenta e diz porquê. */
  function choice(id, can, text, why) {
    $(id).disabled = !can;
    says(id, can ? text : why);
  }

  return {
    /** lines: as notícias desta manhã. */
    draw(lines) {
      const { to } = bases;
      headlines = to ? [`Viagem para ${to.name}: o dia todo e mais ${bases.litresTo(to)} L. Pesca-se pelo caminho.`, ...lines] : lines;
      $('day-title').textContent = `${capital(calendar.name.toLowerCase())} · Semana ${calendar.week}`;
      $('day-place').textContent = to ? `${here.name} → ${to.name}` : here.name;
      cells.forEach((cell, i) => {
        cell.className = i === calendar.day ? 'today' : i === DAYS.length - 1 ? 'off' : i < calendar.day ? 'past' : '';
      });
      drawState();
      drawSea();
      drawGoal();
      more.hidden = !headlines.length;
      news.replaceChildren(...headlines.map((text) => {
        const line = document.createElement('li');
        line.textContent = text;
        return line;
      }));
      if (headlines.length) read(false);
      const { lances, homes } = clock;
      choice('day-start', calendar.canDay, `só à sonda · regresso ${homes.day}h`, 'chegaste hoje');
      choice('day-night', calendar.canNight, `luz das cubas · ${lances} ${lances === 1 ? 'lanço possível' : 'lanços possíveis'}`, 'esta noite é folga');
      says('day-shop', ledger.debt > 0 ? `deves ${formatNumber(Math.ceil(ledger.debt))} Kz` : 'paga o dono');
      says('day-move', to ? `vais para ${to.name}` : 'perde 1 dia');
    },
  };
}
