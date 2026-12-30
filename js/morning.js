// O cartão do jogo: mostra o dia, o estado da arte, as condições do mar e a meta. Só lê o estado do jogo; o que cada botão faz está em week.js.
import { PROVINCES, here } from './bases.js';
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
const FAR = 15;             // milhas a partir das quais o peixe está longe
const $ = (id) => document.getElementById(id);

/** Uma linha do quadro. parts: textos, ou [texto, vermelho]; juntam-se com um ponto a meio. */
function line(id, parts) {
  $(id).replaceChildren(...parts.flatMap((part, i) => {
    const [text, bad] = [part].flat();
    const node = document.createElement(bad ? 'b' : 'span');
    node.textContent = text;
    return i ? [' · ', node] : [node];
  }), '.');
}

/** sea(): o mar de hoje, de 0 a 1. home: a boia de amarração, de onde se contam as distâncias. */
export function createMorning({ player, boat, faults, hulls, ledger, calendar, clock, moon, bases, sea, home }) {
  const cells = DAYS.map((name, i) => {
    const cell = document.createElement('span');
    cell.textContent = SHORT[i];
    cell.setAttribute('aria-label', name);
    if (i === DAYS.length - 1) cell.setAttribute('aria-disabled', 'true');
    return cell;
  });
  $('day-week').replaceChildren(...cells);
  function drawState() {
    const fuel = Math.round((boat.fuel / boat.fuelCapacity) * 100);
    const cubas = hulls.left('cubas');
    const torn = faults.net > 0 && !faults.patched;
    line('day-state', [
      [`Gasóleo ${fuel}%`, fuel < LOW],
      [`Cubas ${cubas}%`, cubas < LOW],
      [`Rede ${torn ? 'rasgada' : faults.net ? 'remendada' : 'boa'}`, torn],
    ]);
  }

  function drawSea() {
    const { area } = clock;
    const [low, high] = depthsOf(home, area.range, bases.to ?? here, area.miles);
    const wind = windOf(clock.sea);
    const swell = sea();
    const { dark, glare, name, tideName: tide } = moon.today;
    const lamp = glare > HELPS ? 'menos' : dark > HELPS ? 'mais' : null;
    const knots = Math.max(1, Math.round(wind.speed * KNOT));
    const water = swell >= ROUGH ? 'picado' : swell >= STIRRED ? 'mexido' : 'calmo';
    line('day-sea', [`Peixe ${area.name}: ${sayMiles(area)} milhas, fundo ${low}-${high} m. Vento ${wind.from} ${knots} ${knots === 1 ? 'nó' : 'nós'}, mar ${water}`]);
    line('day-moon', [`${name}, ${tide}: luz da cuba rende ${lamp ?? 'o costume'}`]);
    // Só repete o que está à vista: a sorte do dia nunca se diz.
    const against = [area.miles >= FAR && 'peixe longe', water === 'picado' && 'mar picado', calendar.canNight && lamp === 'menos' && 'muito luar para a cuba'].filter(Boolean);
    const good = [area.miles < FAR && `peixe ${area.name}`, water === 'calmo' && 'mar calmo', calendar.canNight && lamp === 'mais' && 'a lua ajuda a cuba'].filter(Boolean);
    const words = against.length ? `atenção, ${against.join(', ').replace(/, ([^,]*)$/, ' e $1')}.` : `${good.join(', ') || 'dia normal'}.`;
    $('day-word').textContent = `Contramestre: ${words}`;
  }

  function drawGoal() {
    const { from, to, target, share } = rankOf(player.money);
    $('day-rank').textContent = to ? `${to}: ${formatNumber(Math.floor(player.money))} / ${formatNumber(target)} Kz` : `${from}: já tens os ${formatNumber(target)} Kz`;
    $('day-bar').style.width = `${share * 100}%`;
  }

  /** O que cada botão faz, dito no quadro e a quem ouve o ecrã; o que hoje não há fica cinzento e diz-se porquê. */
  function drawChoices(to) {
    const { homes } = clock;
    const lances = clock.lancesAt();
    const { canDay, canNight } = calendar;
    const day = canDay ? `Dia regressa ${homes.day}h` : 'Dia: chegaste hoje';
    const night = canNight ? `Noite dá ${lances} ${lances === 1 ? 'lanço' : 'lanços'}` : 'Noite: folga';
    const move = to ? `Vais para ${to.name}` : 'Mudar perde 1 dia';
    const debt = ledger.debt > 0 && `Deves ${formatNumber(Math.ceil(ledger.debt))} Kz ao dono`;
    line('day-choices', [day, night, move, debt].filter(Boolean));
    $('day-start').disabled = !canDay;
    $('day-night').disabled = !canNight;
    for (const [id, text] of [['day-start', day], ['day-night', night], ['day-shop', 'Loja: paga o dono'], ['day-move', move]]) $(id).setAttribute('aria-label', text);
  }

  return {
    /** lines: as notícias desta manhã. */
    draw(lines) {
      const { to } = bases;
      const headlines = to ? [`Viagem para ${to.name}: o dia todo e mais ${bases.litresTo(to)} L. Pesca-se pelo caminho.`, ...lines] : lines;
      $('day-title').textContent = calendar.name.toUpperCase();
      $('day-place').textContent = to ? `${here.name} → ${to.name}` : `${here.name}, ${PROVINCES[here.province]}`;
      cells.forEach((cell, i) => {
        cell.className = i === calendar.day ? 'today' : i === DAYS.length - 1 ? 'off' : i < calendar.day ? 'past' : '';
      });
      drawState();
      drawSea();
      drawGoal();
      drawChoices(to);
      $('day-news').replaceChildren(...headlines.map((text) => {
        const node = document.createElement('li');
        node.textContent = text;
        return node;
      }));
      $('day-facts').scrollTop = 0;
    },
  };
}
