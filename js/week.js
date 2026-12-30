// O dia de trabalho, da manhã ao fim: cartão do dia, contratação, saída e regresso à boia.
import { createMoving } from './moving.js';
import { RENT } from './calendar.js';
import { CUBA_MEN } from './deal.js';
import { formatNumber } from './hud.js';
import { createMorning } from './morning.js';

const $ = (id) => document.getElementById(id);

/**
 * carry(load, then, again): leva o que falta da lobá para os barcos (load) ou guarda tudo; again: segunda saída do mesmo dia.
 * embark(then): os homens embarcam, da praia para o dourado e para a arte.
 * canEnd: a arte está amarrada, sem nada em curso nem peixe por vender? onMoor: a arte volta para a boia, de um dia para o outro.
 * onWaited: passaram os dias à espera de dinheiro para a rede.
 * onRest: a arte e o dourado voltam ao lugar deles, a meio do dia.
 * hours: a hora de embarque, antes da contratação.
 * kit: quantas cubas vão ao mar e com que luz.
 * away: horas que a arte ainda leva daqui à boia (hours) e passá-las (pass), se o dia acaba com ela no mar.
 * anchorage: onde o dourado passa a noite.
 * deal: o que se combina com os homens das cubas e do guincho, depois da contratação.
 * status: o que o cartão do jogo mostra, além do que está aqui (ver morning.js).
 * machines: o motor da arte, o guincho e os cascos, com o que está gasto.
 * shipyard: os barcos em obra, que chegam de manhã.
 * bases: a praia da base e a mudança para outra.
 * onSail(prepare): começa a faina; prepare: primeiro dia da semana, com a arte por preparar.
 */
export function createWeek({ status, machines, shipyard, calendar, bases, moon, ledger, clock, roster, stamina, hours, kit, hiring, deal, anchorage, away, carry, embark, canEnd, onMoor, onRest, onWaited, onSail }) {
  const [card, end] = ['day', 'btn-end-day'].map($);
  let open = false;
  let waited = 0;      // dias parados à espera do dono
  let resting = false; // a voltar ao mar no mesmo dia, à hora que for
  const moving = createMoving(bases, () => calendar.week, () => show());
  let back = []; // quem acabou o castigo esta manhã

  const sheet = createMorning({ ...status, calendar, bases, moon, ledger, clock });

  let headlines = []; // as notícias desta manhã, que se fazem uma vez só

  function news() {
    const lines = [];
    for (const { who } of back) lines.push(`Acabou o castigo do homem ${who}.`);
    for (const { who, left } of roster.grounded) lines.push(`De castigo em terra: homem ${who}${left ? `, até ${left === 1 ? 'amanhã' : `daqui a ${left} dias`}` : ', último dia'}.`);
    if (ledger.advanced > 0) lines.push(`Não houve venda: o dono adiantou ${formatNumber(ledger.advanced)} Kz de despesas.`);
    if (calendar.rentDue()) {
      ledger.ownerPays(RENT);
      lines.push(`O dono pagou a renda da lobá: ${formatNumber(RENT)} Kz.`);
    }
    const boats = shipyard.morning();
    lines.push(...[boats.coming, ...machines.map(({ news }) => news)].filter(Boolean));
    if (stamina.mood !== 'boa') lines.push(`Moral dos homens: ${stamina.mood}.`);
    const { away } = calendar;
    if (away.missed.length) lines.unshift(`Dias perdidos no mar: ${away.missed.join(', ').toLowerCase()}.`);
    if (away.restless) lines.unshift('A faina entrou pelo domingo: os homens não tiveram folga e estão cansados.');
    else if (calendar.opening) lines.unshift(calendar.worked ? 'Domingo foi folga. Começa outra semana.' : 'Primeiro dia da semana. Domingo é folga.');
    if (calendar.late) lines.unshift('A faina acabou já hoje: os homens descansam até à tarde.');
    if (calendar.friday) lines.unshift('Última noite da semana: acaba no sábado de manhã e segue-se a folga.');
    if (calendar.saturday) lines.unshift('Último dia da semana. Esta noite já é folga, e domingo também.');
    if (anchorage.news) lines.unshift(anchorage.news);
    if (boats.arrived) lines.unshift(boats.arrived);
    if (waited) lines.unshift(`${waited === 1 ? 'Passou 1 dia' : `Passaram ${waited} dias`}: o dono pagou e a rede está consertada.`);
    return lines;
  }

  function morning() {
    open = true;
    clock.morning();
    bases.morning();
    headlines = news();
    show();
  }

  function show() {
    sheet.draw(headlines);
    card.showModal();
  }

  function sail() {
    const leave = () => {
      open = false;
      onSail(calendar.opening);
    };
    carry(true, () => embark(leave));
  }

  for (const [id, night] of [['day-start', false], ['day-night', true]]) {
    $(id).addEventListener('click', () => {
      calendar.night = night;
      card.close();
      const crew = () => hiring.open(() => deal.open({ night, pay: clock.area.pay, cubas: kit.cubas }, (agreed) => {
        ledger.openDay(night, { ...agreed, cubaMen: kit.cubas * CUBA_MEN });
        sail();
      }));
      const when = () => hours.open(night, () => kit.open(night, crew, when), () => card.showModal());
      when();
    });
  }
  $('shop').addEventListener('close', () => { if (card.open) sheet.draw(headlines); }); // o que se comprou ou consertou
  $('day-move').addEventListener('click', () => {
    card.close();
    moving.open();
  });
  card.addEventListener('cancel', (event) => event.preventDefault());

  const slots = () => (bases.travelling ? [] : clock.rests(calendar.canNight, away.hours));

  /** Vendido o peixe, os homens descansam umas horas em casa e voltam ao mar no mesmo dia. */
  function rest() {
    end.hidden = true;
    open = true;
    hours.rest(slots(), (slot) => {
      stamina.overtime(clock.extra);
      stamina.nap(slot.rest);
      if (slot.night && !calendar.night) ledger.addNight();
      calendar.night = slot.night;
      clock.embark(slot.hour);
      onRest();
      resting = true;
      carry(true, () => embark(() => {
        open = resting = false;
        onSail(false);
      }), true);
    }, () => { open = false; });
  }

  /** À espera de que o dono arranje dinheiro para a rede: a arte fica na boia estes dias, sem pescar. */
  function wait(days) {
    waited = days;
    endDay();
  }

  function endDay() {
    end.hidden = true;
    open = true;
    away.pass();
    const sleep = () => {
      ledger.closeDay();
      clock.endDay();
      stamina.overtime(clock.extra);
      calendar.next(clock.hour);
      back = roster.nextDay();
      if (waited) {
        calendar.skip(waited);
        for (let day = 0; day < waited; day += 1) back.push(...roster.nextDay());
        onWaited();
      }
      stamina.nextDay(calendar.away.restless);
      onMoor();
      morning();
      waited = 0;
    };
    anchorage.choose(() => (calendar.endsWeek(clock.hour) || calendar.skipEnds(clock.hour, waited) ? carry(false, sleep) : sleep()));
  }
  end.addEventListener('click', () => { if (!end.hidden) endDay(); });

  return {
    /** A tratar do dia: a arte e o mar esperam. */
    get open() { return open; },
    get resting() { return resting; },
    /** Ainda dá para descansar e voltar ao mar hoje? */
    get canRest() { return slots().length > 0; },
    morning,
    rest,
    endDay,
    wait,
    update() {
      const show = !open && canEnd();
      if (end.hidden === show) end.hidden = !show;
    },
  };
}
