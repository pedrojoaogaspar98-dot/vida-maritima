// Cascos a bater em cascos: a arte, o dourado, as cubas e os barcos das outras rapas. Ninguém atravessa ninguém: encostam, raspam ou batem, e separam-se. As contas estão em contact.js.
import { collide } from './contact.js';
import { play } from './effects.js';

// ===== VALORES PARA AFINAR =====
/** m/s de um casco contra o outro. range: daqui para baixo só encosta, com madeira a ranger; raspa: m/s a deslizar ao lado do outro; bate: uma pancada que se sente. */
export const TOQUE = { range: 0.35, raspa: 0.8, bate: 1.2 };
// ===============================
const TWICE = 2;    // vezes que se acerta cada imagem, para não ficarem encravados entre dois
const APART = 3;    // m/s, no máximo, a que dois cascos metidos um no outro se separam
const AGAIN = 1.1;  // s até a mesma pancada contar outra vez

/** Dois barcos que andam presos um ao outro não batem por isto. */
const joined = (a, b) => a.leader === b.craft || b.leader === a.craft || (a.busy && b.kind === 'arte' && b.mine) || (b.busy && a.kind === 'arte' && a.mine) || (a.fixed && b.fixed);

/** onHit({ a, b, x, z, nx, nz, closing, sliding }): houve uma pancada. closing: m/s a que iam um contra o outro. */
export function createBumps(onHit = () => {}) {
  const recent = new Map(); // par: s que ainda faltam
  const names = new WeakMap();
  let count = 0;
  const nameOf = (craft) => {
    if (!names.has(craft)) names.set(craft, count += 1);
    return names.get(craft);
  };
  return {
    /** bodies: os cascos todos (ver hull em boat.js, body em dourado.js, bodies em tow.js e fleet.js). near: { x, z }, o meio do que se vê. */
    update(dt, bodies, near) {
      for (const [pair, left] of recent) if (left <= dt) recent.delete(pair); else recent.set(pair, left - dt);
      const list = bodies.filter((body) => Math.abs(body.x - near.x) < 420 && Math.abs(body.z - near.z) < 420);
      for (let round = 0; round < TWICE; round += 1) {
        for (let i = 0; i < list.length; i += 1) {
          for (let j = i + 1; j < list.length; j += 1) {
            const [a, b] = [list[i], list[j]];
            const reach = a.half + b.half + 0.1;
            if (Math.abs(a.x - b.x) > reach || Math.abs(a.z - b.z) > reach || joined(a, b)) continue;
            const hit = collide(a, b);
            if (!hit) continue;
            for (const [body, change] of [[a, hit.a], [b, hit.b]]) {
              if (body.fixed) continue;
              const far = Math.hypot(change.dx, change.dz);
              const ease = Math.min(1, ((APART + Math.max(0, hit.closing)) * dt) / (far || 1)); // nunca de um salto
              body.move(change.dx * ease, change.dz * ease);
              body.x += change.dx * ease;
              body.z += change.dz * ease;
              if (round) continue;
              body.kick(change.vx, change.vz, change.spin);
              body.vx += change.vx;
              body.vz += change.vz;
            }
            if (round) continue;
            const pair = `${nameOf(a.craft)}-${nameOf(b.craft)}`;
            const fresh = !recent.has(pair);
            const { closing, sliding, x, z } = hit;
            if (closing > TOQUE.bate && fresh) play('thump', Math.min(1, 0.25 + closing / 7), { x, z }, 40);
            else if (sliding > TOQUE.raspa) play('scrape', Math.min(1, 0.3 + sliding / 6), { x, z }, 25);
            else if (closing > 0.03 && fresh) play('creak', Math.min(0.8, 0.25 + closing), { x, z }, 18);
            if (!fresh) continue;
            if (closing > TOQUE.range || sliding > TOQUE.raspa) {
              recent.set(pair, AGAIN);
              onHit({ a, b, ...hit });
            } else if (closing > 0.03) recent.set(pair, AGAIN);
          }
        }
      }
    },
  };
}
