// A Carreira, aberta no cartão do jogo: tudo o que é informação do jogador, em secções: fama, valores, propostas e registos. Só letras.
import { META_SAIR_DAS_RAPAS } from './afinar.js';
import { formatNumber } from './hud.js';
import { placeOf } from './proposals.js';
import { conditionName } from './rapa.js';
import { watchScroll } from './scrolls.js';

const $ = (id) => document.getElementById(id);
const element = (tag, ...inside) => {
  const node = document.createElement(tag);
  node.append(...inside);
  return node;
};
const TABS = ['fame', 'values', 'offers', 'records'];

/** Uma informação por linha: nome à esquerda, valor à direita. */
const line = (name, value) => {
  const shown = element('b', typeof value === 'number' ? formatNumber(value) : value);
  if (typeof value === 'number') shown.className = 'ring'; // os números vão num círculo
  return element('li', element('span', name), shown);
};

/** job: ver job.js. records: ver records.js. money(): Kz juntos. proposals: a tela de comparar. */
export function createPlayer({ job, records, money, proposals }) {
  const [dialog, list, search] = ['me', 'me-list', 'me-search'].map($);
  const shadow = watchScroll(list);
  let tab = TABS[0];
  let then = null;
  let mine = null; // a rapa que se tinha ao abrir
  let told = '';   // o que deu a procura

  /** Uma proposta: dono, praia, estado e Ver. */
  function offerRow(offer) {
    const see = element('button', 'Ver');
    see.type = 'button';
    see.addEventListener('click', () => {
      dialog.close();
      proposals.open(() => (job.rapa === mine ? show('offers') : then()), offer);
    });
    const about = element('span', offer.owner, element('small', `${placeOf(offer)}${offer.kind === 'barco' ? '' : `. Embarcação: ${conditionName(offer)}`}`));
    return element('li', about, see);
  }

  const pages = {
    fame: () => [line('Fama', job.fameName), line('Respeito do dono', job.respectName)],
    values: () => [line('Dinheiro junto', `${formatNumber(money())} Kz`), line('Meta', `${formatNumber(META_SAIR_DAS_RAPAS)} Kz`)],
    offers: () => (job.offers.length ? job.offers.map(offerRow) : [element('li', element('span', told || 'Ainda sem propostas'))]),
    records: () => records.sections.flatMap(([name, lines]) => [Object.assign(element('li', element('h3', name)), { className: 'title' }), ...lines.map(([what, value]) => line(what, value))]),
  };

  function draw() {
    for (const id of TABS) $(`me-${id}`).setAttribute('aria-pressed', String(id === tab));
    if (tab === 'offers') job.seen();
    list.replaceChildren(...pages[tab]());
    search.hidden = tab !== 'offers' || !job.canSearch;
    list.scrollTop = 0;
    shadow();
  }
  function show(next) {
    tab = next;
    dialog.showModal();
    draw();
  }

  for (const id of TABS) {
    $(`me-${id}`).addEventListener('click', () => {
      tab = id;
      draw();
    });
  }
  search.addEventListener('click', () => {
    told = job.search() ? '' : 'Hoje ninguém procura mestre';
    draw();
  });
  const leave = () => {
    dialog.close();
    then();
  };
  $('me-back').addEventListener('click', leave);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    leave();
  });

  return {
    /** next: o que se segue, ao fechar. on: a secção com que abre. */
    open(next, on = TABS[0]) {
      then = next;
      mine = job.rapa;
      told = '';
      show(on);
    },
  };
}
