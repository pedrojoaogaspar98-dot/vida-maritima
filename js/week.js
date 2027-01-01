// O dia de trabalho, da manhã ao fim: cartão do dia, contratação, saída e regresso à boia.
import { createMoving } from './moving.js';
import { RENT } from './calendar.js';
import { createMorning } from './morning.js';

const $ = (id) => document.getElementById(id);

/**
 * carry(load, then, again): leva o que falta da lobá para os barcos (load) ou guarda tudo; again: segunda saída do mesmo dia.
 * embark(then): os homens embarcam, da praia para o dourado e para a arte.
 * canEnd: a arte está amarrada, sem nada em curso nem peixe por vender? onMoor: a arte volta para a boia, de um dia para o outro.
 * onWaited: passaram os dias à espera de dinheiro para a rede.
 * onStay: afinal não se descansa, volta-se às contas.
 * onRest: a arte e o dourado voltam ao lugar deles, a meio do dia.
 * hours: a hora de embarque, antes da contratação.
 * kit: quantas cubas vão ao mar e com que luz.
 * away: horas que a arte ainda leva daqui à boia (hours) e passá-las (pass), se o dia acaba com ela no mar.
 * anchorage: onde o dourado passa a noite.
 * leak: a água que os cascos meteram de noite.
 * tell(texto, bom): aviso no topo do ecrã, para o que é urgente e já não cabe no cartão do jogo.
 * shipyard: os barcos em obra, que chegam de manhã.
 * player: a Carreira, com a informação do jogador; records: os registos dele.
 * rumour: o que se conta na praia, do que se vendeu na véspera.
 * job e proposals: o dono para quem se trabalha e as propostas; sem trabalho, o dia não começa.
 * bases: a praia da base e a mudança para outra.
 * onSail(prepare): começa a faina; prepare: primeiro dia da semana, com a arte por preparar.
 */
export function createWeek({ tell, job, proposals, player, records, rumour, shipyard, calendar, bases, moon, ledger, clock, roster, stamina, hours, kit, hiring, anchorage, leak, away, carry, embark, canEnd, onMoor, onRest, onStay, onWaited, onSail }) {
  const [card, end] = ['day', 'btn-end-day'].map($);
  let open = false;
  let waited = 0;      // dias parados à espera do dono
  let resting = false; // a voltar ao mar no mesmo dia, à hora que for
  const moving = createMoving(bases, () => calendar.week, () => show());

  const sheet = createMorning({ calendar, bases, moon, clock, job, rumour });

  let urgent = []; // o que aconteceu de noite e não pode passar sem se dizer

  /** De manhã: paga-se a renda, entregam-se os barcos novos e junta-se o que é urgente. */
  function overnight() {
    if (calendar.rentDue()) ledger.ownerPays(RENT);
    urgent = [anchorage.news, shipyard.morning()].filter(Boolean);
  }

  function morning() {
    open = true;
    if (!job.rapa) return proposals.open(morning);
    job.morning();
    clock.morning();
    bases.morning();
    overnight();
    return job.honour ? proposals.celebrate(show) : show();
  }

  function show() {
    sheet.draw();
    card.showModal();
  }

  function sail() {
    const leave = () => {
      open = false;
      const water = leak.news; // antes de se abrir a semana: diz quem a tirou
      onSail(calendar.opening);
      const words = [...urgent, anchorage.wait && `${anchorage.wait}.`, water].filter(Boolean).join(' ');
      if (words) tell(words, !anchorage.news);
    };
    carry(true, () => embark(leave));
  }

  for (const [id, night] of [['day-start', false], ['day-night', true]]) {
    $(id).addEventListener('click', () => {
      calendar.night = night;
      card.close();
      const crew = () => hiring.open(() => {
        ledger.openDay(night, night && kit.cubas > 0);
        roster.sail();
        records.sail();
        sail();
      });
      const when = (again) => hours.open(night, () => kit.open(night, crew, () => when(true)), again);
      when(false);
    });
  }
  $('day-move').addEventListener('click', () => {
    card.close();
    moving.open();
  });
  const career = (on) => {
    const { rapa } = job;
    card.close();
    player.open(() => {
      if (job.rapa !== rapa) urgent = []; // o que se passou de noite foi com a rapa antiga
      show();
    }, on);
  };
  $('day-career').addEventListener('click', () => career());
  $('day-see').addEventListener('click', () => career('offers'));
  card.addEventListener('cancel', (event) => event.preventDefault());

  const slots = () => (bases.travelling ? [] : clock.rests(calendar.canNight, away.hours));

  /** Vendido o peixe, os homens descansam umas horas em casa e voltam ao mar no mesmo dia. */
  function rest() {
    end.hidden = true;
    open = true;
    hours.rest(slots(), (slot) => {
      stamina.overtime(clock.extra);
      stamina.nap(slot.rest);
      if (slot.night && !calendar.night) ledger.addNight(kit.cubas > 0);
      calendar.night = slot.night;
      clock.embark(slot.hour);
      onRest();
      resting = true;
      carry(true, () => embark(() => {
        open = resting = false;
        onSail(false);
      }), true);
    }, () => {
      open = false;
      onStay();
    });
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
      roster.nextDay();
      records.endDay();
      rumour.endDay();
      if (waited) {
        rumour.forget();
        calendar.skip(waited);
        for (let day = 0; day < waited; day += 1) roster.nextDay();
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
