import test from 'node:test';
import assert from 'node:assert/strict';
import { createRecords } from '../js/records.js';

const all = (records) => Object.fromEntries(records.sections.flatMap(([, lines]) => lines));
const NONE = 'Ainda sem registo';
const day = (records, ...lances) => {
  records.sail();
  for (const lance of lances) records.lance({ night: false, found: 'sonar', south: true, ...lance });
  records.endDay();
};

test('no início, zeros e "Ainda sem registo"', () => {
  assert.deepEqual(createRecords().sections.map(([name]) => name), ['Feitos', 'Sequência', 'Como pescas']);
  for (const value of Object.values(all(createRecords()))) assert.ok(value === 0 || value === NONE);
});

test('a sequência quebra num dia de falha e um dia sem sair não conta', () => {
  const records = createRecords();
  for (let i = 0; i < 3; i++) day(records, { boxes: 20 });
  records.endDay(); // parado em terra
  day(records, { boxes: 0 }, { boxes: 5 });
  assert.equal(all(records)['Dias seguidos a vir com peixe'], 4);
  day(records, { boxes: 0 });
  day(records);
  assert.equal(all(records)['Dias seguidos a vir com peixe'], 0);
  assert.equal(all(records)['Pior sequência de falhas'], 2);
  records.endDay();
  day(records, { boxes: 9 });
  day(records);
  const now = all(records);
  assert.deepEqual([now['Maior sequência com peixe'], now['Dias de falha'], now['Pior sequência de falhas']], [4, 3, 2]);
});

test('onde rende mais conta pelas caixas, não pelo número de lanços', () => {
  const records = createRecords();
  day(records, { boxes: 10 }, { boxes: 10 });
  assert.equal(all(records)['Período'], NONE); // pouco registo
  day(records, { boxes: 10 });
  assert.deepEqual(Object.values(all(records)).slice(-3), ['Rendes mais de dia', 'Encontras mais pela sonda', 'Rendes mais para sul']);
  day(records, { boxes: 30, night: true, found: 'light', south: false });
  assert.deepEqual(Object.values(all(records)).slice(-3), [NONE, NONE, NONE]); // empate
  day(records, { boxes: 1, night: true, found: 'light', south: false });
  assert.deepEqual(Object.values(all(records)).slice(-3), ['Rendes mais de noite', 'Encontras mais pela luz', 'Rendes mais para norte']);
  day(records, { boxes: 40, found: 'eye' });
  assert.deepEqual(Object.values(all(records)).slice(-3), ['Rendes mais de dia', 'Encontras mais a olho', 'Rendes mais para sul']);
});

test('guarda-se e volta igual; um registo estragado começa do zero', () => {
  const records = createRecords();
  records.hire('Tio Zeca');
  records.hire('Tio Zeca');
  records.hire('Dona Rosa');
  records.fill();
  records.drag();
  day(records, { boxes: 12 });
  records.sail();
  records.lance({ boxes: 3, night: true, found: 'eye', south: false });
  const back = createRecords(JSON.parse(JSON.stringify(records.state)));
  assert.deepEqual(back.state, records.state);
  assert.equal(all(back)['Rapas onde trabalhou'], 'Tio Zeca, Dona Rosa');
  back.endDay();
  assert.equal(all(back)['Dias seguidos a vir com peixe'], 2);
  assert.equal(all(createRecords({ lances: 'x', by: 4, owners: 7 }))['Lanços'], 0);
});
