// As outras rapas da praia: o que cada uma tem, o tamanho, as cores, o nome, onde ancora cada barco e a que horas sai e volta. Só contas: sempre iguais na mesma praia. Quem as desenha e mexe é fleet.js.

// ===== VALORES PARA AFINAR =====
/** quantas: rapas em cada praia; tamanho: do mais pequeno ao maior, com a arte do jogador a valer 1; gasto: quanto a pintura pode estar velha;
 * ancora: parte das cubas que têm âncora sua. */
export const RAPAS = { quantas: 10, tamanho: [0.84, 1.16], gasto: [0.1, 1], ancora: 0.55 };
/** Partes das rapas que naquele dia vão à noite, de dia ou ficam na boia; e as horas a que umas e outras saem e voltam, da primeira à última. */
export const RITMO = { noite: 0.6, dia: 0.3, saiNoite: [14.5, 21.5], voltaNoite: [25, 31], saiDia: [4.5, 9.5], voltaDia: [11, 18] };
/** Onde se pode ancorar, em m do mapa da praia (x cresce para terra): a faixa de cada barco, o espaço que pede à volta e a diferença mínima de x entre dois iguais, para nunca estarem à mesma distância da praia. */
export const FUNDEADOURO = { z: [-430, -128], arte: [-250, -48, 36], dourado: [-92, 2, 30], cuba: [4, 31, 19], desigual: 2.5 };
// ===============================

/** O que é do jogador e por onde os barcos dele passam: [x, z, x, z, folga em m]. Ali ninguém ancora. */
const KEPT = [
  [-100, -220, -100, -220, 40], [-100, -220, -420, -140, 26], [-21, -183, -37, -166, 30], [27, -250, 27, -250, 22],
  [50, -240, 27, -250, 14], [50, -215, -21, -183, 16], [-21, -183, -100, -220, 15], [-37, -166, -120, -200, 15], [50, -185, 20, -185, 34],
];
/** dourado e cubas: as configurações que há, completas e incompletas. */
const KINDS = [[true, 2], [false, 2], [true, 0], [false, 1], [true, 1]];
const NAMES = ['Kianda', 'Deus Dará', 'Dois Irmãos', 'Mãe Ximinha', 'São Pedro', 'Filho do Mar', 'Boa Esperança', 'Rei da Ilha', 'Kalunga', 'Vida Dura', 'Ti Domingas', 'Paciência', 'Sagrada Família', 'Mwana Ngola', 'Bela Aurora', 'Três Marias'];
const WORDS = ['Deus é grande', 'Só Deus sabe', 'O mar é de todos', 'Devagar se chega', 'Obrigado, mãe', 'Amanhã há mais', 'Inveja não pesca', 'Fé e trabalho', 'Volta sempre', 'Quem espera alcança', 'Calma, patrão', 'Sorte de pobre', 'Olha por nós', 'Ninguém é dono', 'Já cá estou', 'Vai com Deus'];
/** Casco, faixa, interior e fundo. Nenhuma é a do jogador, que é turquesa. */
const PAINTS = [
  ['#2f5fa8', '#e8e2cf', '#7fa6c9', '#7d2a22'], ['#3c8a4b', '#d9b23a', '#86b98a', '#5a2320'], ['#d8a52f', '#2c4f86', '#e2c987', '#7b2f22'],
  ['#b23a30', '#efe6d2', '#c98f7c', '#33414a'], ['#e6e0d0', '#27599a', '#a9c3cf', '#8b2c22'], ['#d2702b', '#1f4b57', '#dba878', '#5b2a22'],
  ['#274b6d', '#d8432f', '#6f92a8', '#8a3328'], ['#7a9c3f', '#f0ead8', '#aebf86', '#6d2b20'], ['#8fb7cf', '#a3322a', '#c9dbe2', '#3a4650'],
  ['#5b4a86', '#e5c04a', '#9a90b8', '#6f2b24'], ['#1f6b5a', '#efe2c4', '#7db0a2', '#7b2a22'], ['#c9c0a6', '#3d7a3f', '#9fae93', '#5f2a24'],
  ['#3f86c4', '#f2c23c', '#a4c9e2', '#8b2c22'], ['#9c4a63', '#ece4d3', '#c899a5', '#37424a'],
];

/** Números sempre iguais para a mesma semente. */
export function dice(seed) {
  let state = (Math.floor(seed * 2147483646) % 2147483646) + 1;
  const roll = () => (state = (state * 48271) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i += 1) roll();
  return roll;
}
const hash = (...numbers) => {
  const s = Math.sin(numbers.reduce((sum, n, i) => sum + n * [127.1, 311.7, 74.7][i % 3], 0.5)) * 43758.5453;
  return s - Math.floor(s);
};
const between = (roll, [from, to]) => from + (to - from) * roll();
const shuffled = (list, roll) => list.map((item) => [roll(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);

/** m de um ponto a um troço. */
export function offLine(x, z, [ax, az, bx, bz]) {
  const [dx, dz] = [bx - ax, bz - az];
  const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - k * dx, z - az - k * dz);
}

/**
 * As rapas desta praia. seed: de 0 a 1, um por praia.
 * Cada uma: { id, name, words, size, paints, wear, dourado, cubas: [{ anchored }], berths: { arte, dourado, cubas } }, com { x, z } em cada lugar; a cuba sem âncora não tem lugar seu: fica ao lado do dourado ou, sem ele, da arte.
 */
export function rapasOf(seed) {
  const roll = dice(seed);
  const [names, words, paints] = [NAMES, WORDS, PAINTS].map((list) => shuffled(list, roll));
  const taken = []; // { x, z, room, kind }
  const place = (kind, beside = null) => {
    const [from, to, room] = FUNDEADOURO[kind];
    let best = null;
    for (let i = 0; i < 400; i += 1) {
      const near = beside && i < 200;
      const spot = { x: between(roll, [from, to]), z: near ? beside.z + between(roll, [-70, 70]) : between(roll, FUNDEADOURO.z), room, kind };
      if (spot.z < FUNDEADOURO.z[0] || spot.z > FUNDEADOURO.z[1]) continue;
      if (KEPT.some((line) => offLine(spot.x, spot.z, line) < line[4] + room / 3)) continue;
      const gap = Math.min(...taken.map((other) => Math.hypot(other.x - spot.x, other.z - spot.z) - Math.max(room, other.room)), 99);
      const odd = Math.min(...taken.filter((other) => other.kind === kind).map((other) => Math.abs(other.x - spot.x)), 99);
      if (gap >= 0 && odd >= (kind === 'cuba' ? 0.8 : FUNDEADOURO.desigual)) { best = spot; break; }
    }
    if (best) taken.push(best);
    return best && { x: best.x, z: best.z };
  };
  return Array.from({ length: RAPAS.quantas }, (_, id) => {
    const [dourado, count] = KINDS[id % KINDS.length];
    const size = between(roll, RAPAS.tamanho);
    const arte = place('arte');
    if (!arte) return null;
    const second = dourado ? place('dourado', arte) : null;
    const cubas = Array.from({ length: count }, () => {
      return { spot: roll() < RAPAS.ancora ? place('cuba', arte) : null };
    });
    return {
      id, name: names[id % names.length], words: words[id % words.length], size, dourado: Boolean(second),
      // Cada barco com a sua cor e a sua idade.
      paints: Array.from({ length: 4 }, (_, i) => paints[(id + i * 5) % paints.length]),
      wear: Array.from({ length: 4 }, () => between(roll, RAPAS.gasto)),
      cubas: cubas.map(({ spot }) => ({ anchored: spot !== null })),
      berths: { arte, dourado: second, cubas: cubas.map(({ spot }) => spot) },
    };
  }).filter(Boolean);
}

/** A saída desta rapa neste dia: { out, back }, em horas desde a meia-noite dele, ou null se fica na boia. Ao domingo ninguém sai. As horas repartem-se por todas, para nunca saírem nem voltarem juntas. */
export function outingOf(id, date, seed) {
  const week = ((date % 7) + 7) % 7;
  if (week === 6) return null;
  const luck = (n) => hash(n + 1, date + 3, seed * 97);
  const turn = Array.from({ length: RAPAS.quantas }, (_, n) => n).sort((a, b) => luck(a) - luck(b)).indexOf(id);
  const nights = week === 5 ? 0 : Math.round(RAPAS.quantas * RITMO.noite); // ao sábado só se sai de dia
  const days = Math.round(RAPAS.quantas * (week === 5 ? 2 * RITMO.dia : RITMO.dia));
  const [hours, back, count, place] = turn < nights ? [RITMO.saiNoite, RITMO.voltaNoite, nights, turn] : [RITMO.saiDia, RITMO.voltaDia, days, turn - nights];
  if (place >= count) return null;
  const spread = ([from, to], slot, n) => from + ((to - from) * (slot + luck(id + 20 * n))) / count;
  return { out: spread(hours, place, 1), back: spread(back, (place * (count - 1) + date) % count, 2) };
}

/** Onde anda esta rapa: { at: 'berth' } na boia ou { at: 'sea', since, left }, com as horas desde que saiu e as que faltam para chegar. hour: desde a meia-noite de date, e pode passar das 24. */
export function whereIs(id, date, hour, seed) {
  for (const day of [0, -1]) {
    const trip = outingOf(id, date + Math.floor(hour / 24) + day, seed);
    const now = (hour % 24) - 24 * day;
    if (trip && now >= trip.out && now < trip.back) return { at: 'sea', since: now - trip.out, left: trip.back - now };
  }
  return { at: 'berth' };
}
