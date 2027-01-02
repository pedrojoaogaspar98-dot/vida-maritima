// Um barco a reboque, com peso e inércia seus: só o cabo o puxa, e só quando estica. Só contas, sem 3D. Rumo 0 = +z, a crescer para +x.

// ===== VALORES PARA AFINAR =====
/** O cabo. puxa: m/s² por cada m que estica; amacia: por segundo, para não saltar como um elástico; limite: m/s² no máximo; ceder: vezes o comprimento a que já não estica mais. */
export const CABO = { puxa: 8, amacia: 1.3, limite: 16, ceder: 1.3 };
/** O casco na água. frente e frente2: o que o trava a direito, por segundo e por metro; lado: o mesmo de lado; gira: por segundo, a deixar de virar; endireita: a proa a virar-se para onde vai;
 * alavanca: o que um puxão na ponta o faz virar; peixe: vezes que pesa a mais, cheia; guina: rad/s², o bordejar de quem vai a reboque. */
export const CASCO = { frente: 0.085, frente2: 0.01, lado: 8, gira: 1, endireita: 0.1, alavanca: 3, peixe: 0.9, guina: 0.14 };
/** A encostar a quem a puxa: os homens empurram-na com os pés. */
export const ENCOSTO = { empurra: 30, amacia: 5, limite: 30 };
/** Sempre atrás de quem a puxa: os homens governam-na com a ginga. popa: m, no mínimo, da popa dele para trás; abre: m para o lado por cada m para trás, no máximo; firme: por segundo, a voltar para lá; alinha: rad/s², a proa a virar-se para ele quando ele trava ou vem à ré. */
export const ATRAS = { popa: 0.35, abre: 1.5, firme: 14, alinha: 1.3 };
// ===============================

const STEP = 1 / 60;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));

/**
 * body: { x, z, vx, vz, heading, spin }, que se muda. hitch: { x, z, fromX, fromZ }, onde o cabo prende em quem puxa, agora e na imagem anterior.
 * length: m de cabo; ahead: m do meio dela ao olhal da proa; half: m do meio à ponta; fish: parte cheia de peixe, de 0 a 1;
 * behind: { x, z, side, ahead } força (m/s²) da que vem presa a ela e onde prende, ou null; hull: { x, z, heading, half, beam } de quem puxa, para não lhe entrar por dentro, e stern: m do meio dele à popa, para ela nunca passar daí; shun: [{ x, z, heading, half, beam, vx, vz }], outros barcos em que também não toca; time, seed: o bordejar.
 * Devolve { x, z }: a força que faz em quem a puxa, em m/s².
 */
export function towStep(body, { hitch, length, ahead, half, beam, fish = 0, behind = null, hull = null, shun = [], time = 0, seed = 0 }, dt) {
  const steps = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / steps;
  const mass = 1 + CASCO.peixe * fish;
  const away = { x: (hitch.x - hitch.fromX) / dt, z: (hitch.z - hitch.fromZ) / dt };
  const pull = { x: 0, z: 0 };
  for (let i = 1; i <= steps; i += 1) {
    const k = i / steps;
    const [hx, hz] = [hitch.fromX + (hitch.x - hitch.fromX) * k, hitch.fromZ + (hitch.z - hitch.fromZ) * k];
    const [sin, cos] = [Math.sin(body.heading), Math.cos(body.heading)];
    let [ax, az, turn] = [0, 0, 0];
    /** Uma força num ponto dela: side para a direita e fore para a proa. */
    const push = (fx, fz, side, fore) => {
      ax += fx;
      az += fz;
      turn += ((fx * cos - fz * sin) * fore - (fx * sin + fz * cos) * side) * (CASCO.alavanca / half);
    };
    // O cabo.
    const [dx, dz] = [hx - body.x - sin * ahead, hz - body.z - cos * ahead];
    const far = Math.hypot(dx, dz) || 1e-6;
    const [nx, nz] = [dx / far, dz / far];
    const [bx, bz] = [body.vx + body.spin * ahead * cos, body.vz - body.spin * ahead * sin];
    if (far > length) {
      const parting = (away.x - bx) * nx + (away.z - bz) * nz;
      const t = clamp(CABO.puxa * (far - length) + CABO.amacia * parting, 0, CABO.limite);
      push((nx * t) / mass, (nz * t) / mass, 0, ahead);
      pull.x -= (nx * t) / steps;
      pull.z -= (nz * t) / steps;
    }
    if (behind) push(behind.x / mass, behind.z / mass, behind.side, behind.ahead);
    // A encostar: três pontos dela contra o comprido do outro casco.
    for (const other of hull ? [hull, ...shun] : shun) {
      const { vx = away.x, vz = away.z } = other;
      const [hs, hc] = [Math.sin(other.heading), Math.cos(other.heading)];
      for (const [fore, wide] of [[half * 0.9, 0.35], [0, 1], [-half * 0.9, 0.8]]) {
        const [px, pz] = [body.x + sin * fore, body.z + cos * fore];
        const along = clamp((px - other.x) * hs + (pz - other.z) * hc, -other.half, other.half);
        const [ox, oz] = [px - other.x - hs * along, pz - other.z - hc * along];
        const gap = Math.hypot(ox, oz) || 1e-6;
        const over = other.beam + beam * wide - gap;
        if (over <= 0) continue;
        const [ux, uz] = [ox / gap, oz / gap];
        const closing = (vx - body.vx - body.spin * fore * cos) * ux + (vz - body.vz + body.spin * fore * sin) * uz;
        const f = clamp(ENCOSTO.empurra * over + ENCOSTO.amacia * closing, 0, ENCOSTO.limite);
        push(ux * f, uz * f, 0, fore);
      }
    }
    // A água: fácil a direito, dura de lado, e a proa vira-se para onde ela vai.
    const [fore, side] = [body.vx * sin + body.vz * cos, body.vx * cos - body.vz * sin];
    const [df, ds] = [-(CASCO.frente + CASCO.frente2 * Math.abs(fore)) * fore / mass, -(CASCO.lado * side) / mass];
    ax += sin * df + cos * ds;
    az += cos * df - sin * ds;
    const going = clamp(fore / 3, 0, 1);
    turn += CASCO.endireita * side * going - CASCO.gira * body.spin;
    turn += CASCO.guina * going * (Math.sin(0.83 * time + seed) + 0.6 * Math.sin(0.47 * time + 2.3 * seed + 1));
    body.vx += ax * h;
    body.vz += az * h;
    body.spin = clamp(body.spin + turn * h, -1.6, 1.6);
    body.x += body.vx * h;
    body.z += body.vz * h;
    body.heading += body.spin * h;
    if (hull?.stern) stayAstern(body, hull, hitch, { half, away, ahead }, h);
    // O cabo não cede mais: a proa vem com ele.
    const [s, c] = [Math.sin(body.heading), Math.cos(body.heading)];
    const [ex, ez] = [hx - body.x - s * ahead, hz - body.z - c * ahead];
    const over = Math.hypot(ex, ez) - length * CABO.ceder;
    if (over > 0) {
      const [ux, uz] = [ex / (over + length * CABO.ceder), ez / (over + length * CABO.ceder)];
      body.x += ux * over;
      body.z += uz * over;
      const slow = (away.x - body.vx) * ux + (away.z - body.vz) * uz;
      if (slow > 0) {
        body.vx += ux * slow;
        body.vz += uz * slow;
      }
    }
  }
  return pull;
}

/** Nunca à frente da popa de quem a puxa, nem ao lado dele. */
function stayAstern(body, { x, z, heading, stern }, hitch, { half, away, ahead }, h) {
  const [hs, hc, s, c] = [Math.sin(heading), Math.cos(heading), Math.sin(body.heading), Math.cos(body.heading)];
  const firm = 1 - Math.exp(-ATRAS.firme * h);
  // Para trás: o ponto dela que vai mais à frente.
  const middle = (body.x - x) * hs + (body.z - z) * hc;
  const over = middle + Math.abs(s * hs + c * hc) * half + stern + ATRAS.popa;
  if (over > 0) {
    body.x -= hs * over * firm;
    body.z -= hc * over * firm;
    const closing = (body.vx - away.x) * hs + (body.vz - away.z) * hc;
    if (closing > 0) {
      body.vx -= hs * closing * firm;
      body.vz -= hc * closing * firm;
    }
  }
  // Para o lado: quanto mais perto da popa, menos pode abrir.
  const [nx, nz] = [body.x + s * ahead - hitch.x, body.z + c * ahead - hitch.z];
  const [side, back] = [nx * hc - nz * hs, Math.max(0, -nx * hs - nz * hc)];
  const wide = Math.abs(side) - ATRAS.abre * back - 1;
  if (wide > 0) {
    const way = Math.sign(side);
    body.x -= hc * way * wide * firm;
    body.z += hs * way * wide * firm;
    const opening = ((body.vx - away.x) * hc - (body.vz - away.z) * hs) * way;
    if (opening > 0) {
      body.vx -= hc * way * opening * firm;
      body.vz += hs * way * opening * firm;
    }
  }
  // Com ele parado ou à ré não há cabo que a endireite: viram-lhe a proa para ele.
  const going = away.x * hs + away.z * hc;
  const slow = clamp(1 - going / 1.2, 0, 1);
  const turn = Math.atan2(Math.sin(heading - body.heading), Math.cos(heading - body.heading));
  const hard = clamp((Math.abs(turn) - 1.2) * 4, 0, 1); // nunca de través
  body.spin += (ATRAS.alinha * Math.sin(turn / 2) * Math.max(slow * Math.min(1, 0.25 + Math.max(0, -going)), 2 * hard) - 0.8 * slow * body.spin) * h;
}

/** O balanço de um casco: uma mola mole que as ondas, os puxões e as curvas vão mexendo. state: { at, v }; rate: rad/s dela; calm: quanto amortece, de 0 a 1. */
export function rock(state, target, rate, calm, dt) {
  const steps = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i += 1) {
    state.v += ((target - state.at) * rate * rate - 2 * calm * rate * state.v) * h;
    state.at += state.v * h;
  }
  return state.at;
}
