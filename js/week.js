// O dia de trabalho, da manhã ao fim: cartão do dia, contratação, saída e regresso à boia.
import { DAYS, RENT } from './calendar.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);

/**
 * carry(load, then): leva o que falta da lobá para os barcos (load) ou guarda tudo.
 * canEnd: a arte está amarrada, sem nada em curso nem peixe por vender? onMoor: a arte volta para a boia, de um dia para o outro.
 * onSail(prepare): começa a faina; prepare: segunda-feira, com a arte por preparar.
 */
export function createWeek({ calendar, player, roster, hiring, carry, canEnd, onMoor, onSail }) {
  const [card, end] = ['day', 'btn-end-day'].map($);
  let open = false;
  let back = []; // quem acabou o castigo esta manhã

  $('day-week').replaceChildren(...DAYS.map((name) => {
    const cell = document.createElement('span');
    cell.textContent = name[0];
    cell.setAttribute('aria-hidden', 'true');
    return cell;
  }));

  function news() {
    const lines = [];
    for (const { who } of back) lines.push(`Acabou o castigo do homem ${who}.`);
    for (const { who, left } of roster.grounded) lines.push(`De castigo em terra: homem ${who}${left ? `, até ${left === 1 ? 'amanhã' : `daqui a ${left} dias`}` : ', último dia'}.`);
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
    const leave = () => {
      open = false;
      onSail(calendar.monday);
    };
    carry(true, leave);
  }

  for (const [id, night] of [['day-start', false], ['day-night', true]]) {
    $(id).addEventListener('click', () => {
      calendar.night = night;
      card.close();
      hiring.open(sail);
    });
  }
  card.addEventListener('cancel', (event) => event.preventDefault());

  function endDay() {
    end.hidden = true;
    open = true;
    const sleep = () => {
      calendar.next();
      back = roster.nextDay();
      onMoor();
      morning();
    };
    if (calendar.saturday) carry(false, sleep);
    else sleep();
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
