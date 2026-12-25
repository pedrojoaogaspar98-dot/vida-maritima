// O dia de trabalho, da manhã ao fim: cartão do dia, contratação, saída e regresso à boia.
import { DAYS, RENT } from './calendar.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);

/**
 * canEnd: a arte está amarrada e sem nada em curso? onMoor: a arte volta para a boia, de um dia para o outro.
 * onSail(prepare): começa a faina; prepare: segunda-feira, com a arte por preparar.
 */
export function createWeek({ calendar, player, hiring, canEnd, onMoor, onSail }) {
  const [card, end] = ['day', 'btn-end-day'].map($);
  let open = false;

  $('day-week').replaceChildren(...DAYS.map((name) => {
    const cell = document.createElement('span');
    cell.textContent = name[0];
    cell.setAttribute('aria-hidden', 'true');
    return cell;
  }));

  function news() {
    const lines = [];
    const rent = calendar.payRent(player);
    if (rent?.owed) lines.push(`Renda da lobá: pagaste ${formatNumber(rent.paid)} Kz e ficaste a dever ${formatNumber(rent.owed)} Kz.`);
    else if (rent) lines.push(`Renda da lobá paga: ${formatNumber(rent.paid)} Kz.`);
    else if (calendar.monday) lines.push(`Renda da lobá: ${formatNumber(RENT)} Kz por mês. Paga-se daqui a ${calendar.rentIn} semana${calendar.rentIn > 1 ? 's' : ''}.`);
    if (calendar.monday) lines.unshift(calendar.worked ? 'Domingo foi folga. Começa outra semana.' : 'Primeiro dia da semana. Trabalha-se até sábado.');
    if (calendar.saturday) lines.unshift('Último dia da semana. Amanhã é folga.');
    if (!lines.length) lines.push('Novo dia, novo cardume.');
    return lines;
  }

  function morning() {
    open = true;
    $('day-title').textContent = calendar.name.toUpperCase();
    $('day-number').textContent = `Semana ${calendar.week}`;
    [...$('day-week').children].forEach((cell, i) => {
      cell.className = i === calendar.day ? 'today' : i < calendar.day ? 'past' : i === DAYS.length - 1 ? 'off' : '';
    });
    $('day-news').replaceChildren(...news().map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    }));
    card.showModal();
  }

  function sail() {
    open = false;
    onSail(calendar.monday);
  }

  $('day-start').addEventListener('click', () => {
    card.close();
    hiring.open(sail);
  });
  card.addEventListener('cancel', (event) => event.preventDefault());

  function endDay() {
    end.hidden = true;
    calendar.next();
    onMoor();
    morning();
  }
  end.addEventListener('click', () => { if (!end.hidden) endDay(); });

  return {
    /** A tratar do dia: a arte e o mar esperam. */
    get open() { return open; },
    morning,
    endDay,
    update() {
      const show = !open && canEnd();
      if (end.hidden === show) end.hidden = !show;
    },
  };
}
