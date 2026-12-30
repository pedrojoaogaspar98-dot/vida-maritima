// O caminho da arte em milhas verdadeiras, para o mapa. Só lê a condução e a viagem; não muda nada nelas.
// Em viagem 1 segundo é 1 minuto: cada metro andado no mar do jogo são 60 no mapa. No pesqueiro e junto à boia é um por um.
import { MILE } from './scale.js';

const HASTE = 60 / MILE; // milhas do mapa por metro andado em viagem
const STEP = 0.06;       // milhas entre pontos guardados do rasto
const OFFING = 0.12;     // milhas: no pesqueiro nunca se desenha mais perto da costa do que isto

/** buoy: { x, z }: donde se sai. shore: x da beira da água, no mar do jogo. */
export function createTrack(buoy, shore) {
  const beach = (shore - buoy.x) / MILE; // milhas da boia à beira, para leste
  let leg = '';
  let last = null;
  let from = null; // donde se começou a voltar
  const track = {
    beach,
    /** Milhas a leste (x) e a norte (z) da boia. */
    at: { x: 0, z: 0 },
    /** Por onde se passou nesta saída, do princípio para o fim. */
    trail: [],
    /** voyage.leg: '' junto à boia, out, sea ou home; voyage.share: 0 a 1, quanto dela já se fez; voyage.offing: milhas à costa. pushed: milhas que a corrente levou a arte, no pesqueiro. */
    update({ x, z }, voyage, pushed = null) {
      const next = voyage?.leg ?? '';
      const { at } = track;
      if (next !== leg) {
        if (next === 'out') track.trail = [{ x: 0, z: 0 }]; // saída nova, rasto novo
        if (next === 'home') from = { ...at };
        leg = next;
      }
      if (leg === '') [at.x, at.z] = [(x - buoy.x) / MILE, (z - buoy.z) / MILE];
      else if (leg === 'home') [at.x, at.z] = [from.x * (1 - voyage.share), from.z * (1 - voyage.share)];
      else if (last) {
        at.x = leg === 'out' ? -voyage.offing : Math.min(beach - OFFING, at.x + (x - last.x) / MILE);
        at.z += (z - last.z) * (leg === 'out' ? HASTE : 1 / MILE);
      }
      if (leg === 'sea' && pushed) {
        at.x = Math.min(beach - OFFING, at.x + pushed.x);
        at.z += pushed.z;
      }
      last = { x, z };
      const end = track.trail.at(-1);
      if (leg && (!end || Math.hypot(at.x - end.x, at.z - end.z) > STEP)) track.trail.push({ ...at });
    },
  };
  return track;
}
