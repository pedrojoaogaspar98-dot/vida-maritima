// O rumor da praia: da chamada para o gerente e para o dono, antes de se chegar com peixe, nasce o que se conta no dia seguinte. Guarda-se com o jogo.
import { safeNumber } from './save.js';

const MUCH = 45; // caixas a partir das quais se diz que foi muito peixe
const SECTORS = 4; // rumos do rumor, de norte (0) a sul (4) pelo oeste

/** saved: o que se guardou. */
export function createRumour(saved) {
  const restore = (one) => (one ? { boxes: safeNumber(one.boxes, 1, 1000, 1), hour: one.hour == null ? null : safeNumber(one.hour, 0, 100, 0), miles: Math.round(safeNumber(one.miles, 1, 60, 5)), sector: Math.round(safeNumber(one.sector, 0, SECTORS, 2)) } : null);
  let place = restore(saved?.place);         // onde foi o último lanço com peixe
  let today = restore(saved?.today);         // o que já hoje se soube
  let yesterday = restore(saved?.yesterday); // o que hoje se conta
  return {
    /** Apanhou-se peixe aqui: milhas a leste (x) e a norte (z) da boia. hour: horas do relógio do jogo. */
    caught({ x, z }, hour) {
      place = { boxes: 1, hour: place?.hour ?? hour, miles: Math.max(1, Math.round(Math.hypot(x, z))), sector: Math.round((Math.atan2(Math.max(0, -x), z) / Math.PI) * SECTORS) };
    },
    /** Horas que o peixe a bordo tem fora de água: conta-se do primeiro lanço ainda por vender. */
    age: (hour) => (place?.hour == null ? 0 : Math.max(0, hour - place.hour)),
    /** Chega-se com estas caixas. O que vier depois já é outro peixe. */
    call(boxes) {
      if (!place) return;
      today = { ...place, hour: null, boxes: boxes + (today?.boxes ?? 0) };
      place = { ...place, hour: null };
    },
    endDay() { [yesterday, today, place] = [today, null, null]; },
    /** Um dia parado: já ninguém fala disso. */
    forget() { yesterday = null; },
    /** O que se conta hoje: { much, miles, sector }; null se ontem não se vendeu nada. */
    get told() { return yesterday && { much: yesterday.boxes >= MUCH, miles: yesterday.miles, sector: yesterday.sector }; },
    get state() { return { place, today, yesterday }; },
  };
}
