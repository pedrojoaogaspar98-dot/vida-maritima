// Testes da tripulação: quantos são, como se repartem e como mudam de saída para saída. Correm com: node tests/roster.test.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRoster, crewFor, crewWanted, PASSO_POR_SAIDA, POSTS, TRIPULACAO_MAX, TRIPULACAO_MIN } from '../js/roster.js';

const sum = (counts) => Object.values(counts).reduce((all, n) => all + n, 0);
const FIXED = ['engine', 'rings', 'boatman', 'winch', 'stern'];
/** Saídas seguidas com estas caixas em cada uma; confere tudo a cada passo. */
function fish(roster, days, boxes) {
  const seen = [];
  for (let i = 0; i < days; i++) {
    const before = roster.total;
    roster.sail();
    roster.lance(boxes);
    roster.nextDay();
    assert.ok(Math.abs(roster.total - before) <= PASSO_POR_SAIDA);
    assert.ok(roster.total >= TRIPULACAO_MIN && roster.total <= TRIPULACAO_MAX);
    assert.equal(sum(roster.counts), roster.total);
    seen.push(roster.counts);
  }
  return seen;
}

test('as oito funções, por ordem', () => {
  assert.deepEqual(POSTS.map(({ name }) => name), ['Mestre', 'Contramestre', 'Arguleiro', 'Lancheiro', 'Guincheiro', 'Popeiro', 'Chateiro', 'Marinheiros na rede']);
});

test('a soma bate sempre com o total, e as funções passam uma de cada vez', () => {
  let before = null;
  for (let total = TRIPULACAO_MIN; total <= TRIPULACAO_MAX; total++) {
    const counts = crewFor(total);
    assert.equal(sum(counts), total);
    assert.equal(counts.master, 1);
    if (before) for (const id of Object.keys(counts)) assert.ok(id === 'net' ? Math.abs(counts.net - before.net) <= 1 : counts[id] - before[id] === 0 || counts[id] - before[id] === (id === 'chata' ? 2 : 1));
    assert.ok(counts.chata === 2 || counts.chata === 4);
    assert.ok(counts.net >= 7 && counts.net <= 10);
    before = counts;
  }
  assert.deepEqual(crewFor(TRIPULACAO_MIN), { master: 1, engine: 1, rings: 1, boatman: 1, winch: 1, stern: 1, chata: 2, net: 7 });
  assert.deepEqual(crewFor(TRIPULACAO_MAX), { master: 1, engine: 2, rings: 2, boatman: 2, winch: 2, stern: 2, chata: 4, net: 10 });
});

test('mestre a começar numa rapa ruim: 15; a pescar muito numa boa ou nova: perto dos 25', () => {
  assert.equal(crewWanted({ caught: 0, fame: 0, condition: 0 }), 15);
  assert.ok(crewWanted({ caught: 100, fame: 2, condition: 2 }) >= 24);
  assert.equal(crewWanted({ caught: 500, fame: 3, condition: 3 }), 25);
});

test('produção alta e depois fraca: a rede e as funções sobem e voltam a descer', () => {
  const standing = { fame: 3, condition: 3 };
  const roster = createRoster((e) => e, () => standing);
  const up = fish(roster, 20, 120);
  assert.equal(roster.total, TRIPULACAO_MAX);
  assert.ok(up.at(-1).net > 7 && FIXED.every((id) => up.at(-1)[id] === 2) && up.at(-1).chata === 4);
  const down = fish(roster, 25, 0);
  assert.ok(down.at(-1).net < up.at(-1).net && FIXED.every((id) => down.at(-1)[id] === 1) && down.at(-1).chata === 2);
  Object.assign(standing, { fame: 0, condition: 0 });
  assert.equal(sum(fish(roster, 5, 0).at(-1)), TRIPULACAO_MIN);
});

test('sem sair ao mar não muda; o castigo tira um homem e nunca passa abaixo do mínimo', () => {
  const roster = createRoster();
  roster.nextDay();
  assert.equal(roster.total, 15);
  assert.equal(roster.punish(2), null);
  fish(roster, 8, 200);
  const before = roster.total;
  assert.equal(typeof roster.punish(2), 'string');
  assert.equal(roster.total, before - 1);
  assert.equal(sum(roster.counts), roster.total);
  for (let i = 0; i < 3; i++) roster.nextDay();
  assert.equal(roster.total, before);
});

test('jogos guardados: o novo volta igual e o antigo entra dentro dos limites', () => {
  const roster = createRoster();
  fish(roster, 6, 90);
  const again = createRoster();
  again.restore(JSON.parse(JSON.stringify(roster.state)));
  assert.deepEqual(again.state, roster.state);
  again.restore({ counts: { master: 1, engine: 1, winch: 1, rings: 1, net: 6, bow: 1 }, grounded: [{ id: 'net', left: 1 }] });
  assert.equal(again.total, 18);
  for (const broken of [undefined, {}, { size: 'x', caught: null, grounded: 3 }, { size: 900 }]) {
    again.restore(broken);
    assert.ok(again.total >= 15 && again.total <= 25);
  }
});
