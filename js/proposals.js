// Ecrã das propostas, uma de cada vez: a escolher a primeira rapa, a comparar com a atual e, aos 100 milhões, os barcos, num ecrã só deles.
import { META_SAIR_DAS_RAPAS } from './afinar.js';
import { PROVINCES, findBase } from './bases.js';
import { conditionName, conditionOf } from './rapa.js';
import { formatNumber } from './hud.js';

const $ = (id) => document.getElementById(id);
const element = (tag, className, ...inside) => {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...inside);
  return node;
};
export const placeOf = ({ base }) => {
  const { name, province } = findBase(base);
  return `${name}, ${PROVINCES[province]}`;
};

/** O cartão de uma rapa: dono, base e o estado numa palavra só. head: título por cima. against: a rapa com que se compara. */
function cardOf(offer, head = '', against = null) {
  const state = element('p', 'offer-state', 'Estado da embarcação: ', element('b', '', conditionName(offer)));
  if (against) {
    const more = conditionOf(offer) - conditionOf(against);
    state.append(element('em', more > 0 ? 'better' : more < 0 ? 'worse' : '', more > 0 ? 'melhor' : more < 0 ? 'pior' : 'igual'));
  }
  const [owner, place] = [element('b', 'offer-owner', offer.owner), element('small', 'offer-base', placeOf(offer))];
  return element('section', 'offer', ...(head ? [element('h3', '', head), place, owner] : [owner, place]), state);
}

/** job: ver job.js. now(): a rapa atual, como está agora. onHire(proposta): mudou-se de rapa. */
export function createProposals({ job, now, onHire }) {
  const [dialog, back, title, say, count, cards, before, after, stay, go] = ['offers', 'offers-back', 'offers-title', 'offers-say', 'offers-count', 'offers-list', 'offers-before', 'offers-after', 'offers-stay', 'offers-go'].map($);
  const [boat, boatBack, boatBefore, boatAfter, boatGo] = ['boat', 'boat-back', 'boat-before', 'boat-after', 'boat-go'].map($);
  let at = 0;    // a página à vista
  let then = null;

  function draw() {
    const { rapa } = job;
    const all = job.offers;
    at = Math.max(0, Math.min(at, all.length - 1));
    const offer = all[at];
    title.textContent = rapa ? 'Ficar ou mudar?' : 'Procurar rapa';
    back.hidden = !rapa;
    say.hidden = Boolean(rapa);
    count.textContent = `${at + 1} de ${all.length}`;
    before.hidden = after.hidden = all.length < 2;
    count.hidden = all.length < 2 || Boolean(rapa); // a comparar, a conta vai no título da proposta
    before.disabled = at === 0;
    after.disabled = at === all.length - 1;
    if (!rapa) cards.replaceChildren(cardOf(offer));
    else {
      const mine = now();
      cards.replaceChildren(cardOf(mine, 'A tua rapa'), cardOf(offer, all.length > 1 ? `Proposta nova, ${at + 1} de ${all.length}` : 'Proposta nova', mine));
    }
    dialog.classList.toggle('comparing', Boolean(rapa));
    stay.hidden = !rapa;
    go.textContent = rapa ? 'Mudar' : 'Trabalhar nesta rapa';
  }
  function drawBoat() {
    const { offers } = job;
    at = Math.max(0, Math.min(at, offers.length - 1));
    $('boat-owner').textContent = offers[at].owner;
    $('boat-base').textContent = placeOf(offers[at]);
    boatBefore.hidden = boatAfter.hidden = offers.length < 2;
    boatBefore.disabled = at === 0;
    boatAfter.disabled = at === offers.length - 1;
  }
  /** first: acabou de se chegar à meta. */
  function showBoat(first) {
    $('boat-say').textContent = first ? `Juntaste ${formatNumber(META_SAIR_DAS_RAPAS)} Kz.` : 'Fica guardada para ti.';
    boatBack.hidden = first;
    boatGo.hidden = !first;
    drawBoat();
    boat.showModal();
  }
  function leave() {
    dialog.close();
    then();
  }

  for (const [button, by, redraw] of [[before, -1, draw], [after, 1, draw], [boatBefore, -1, drawBoat], [boatAfter, 1, drawBoat]]) {
    button.addEventListener('click', () => {
      at += by;
      redraw();
    });
  }
  go.addEventListener('click', () => {
    const offer = job.offers[at];
    job.hire(offer);
    onHire(offer);
    leave();
  });
  stay.addEventListener('click', () => {
    job.refuse(job.offers[at]);
    if (!job.offers.length) return leave();
    at = Math.min(at, job.offers.length - 1);
    return draw();
  });
  back.addEventListener('click', leave);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    if (job.rapa) leave();
  });
  for (const button of [boatBack, boatGo]) {
    button.addEventListener('click', () => {
      boat.close();
      then();
    });
  }
  boat.addEventListener('cancel', (event) => event.preventDefault());

  return {
    /** next: o que se segue, ao fechar. offer: a proposta a mostrar primeiro. */
    open(next, offer = job.offers[0]) {
      then = next;
      job.seen();
      at = Math.max(0, job.offers.indexOf(offer));
      if (job.boats && job.offers.length) return showBoat(false);
      draw();
      dialog.showModal();
      dialog.scrollTop = 0;
      return undefined;
    },
    /** Há 100 milhões juntos: a primeira proposta de barco. */
    celebrate(next) {
      then = next;
      job.honoured();
      job.seen();
      at = 0;
      showBoat(true);
    },
  };
}
