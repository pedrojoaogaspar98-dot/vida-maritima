// O motor do guincho: arranca com a bateria, puxa, fica ao ralenti quando se larga o cabo e desliga-se com o fundo fechado.

const CRANK = 1.1; // s de arranque, com as peças boas

export function createWinch() {
  let state = 'off'; // off, cranking (a bateria a dar arranque) ou running
  let left = 0;
  return {
    lag: 0, // s a mais para pegar, com a bateria ou o arranque gastos (ver winchparts.js)
    roped: false, // tem os cabos nos cabeços (só aparência)
    get state() { return state; },
    /** Pede-lhe que puxe; se estava parado, primeiro arranca. Devolve true se está mesmo a puxar. */
    pull(on) {
      if (on && state === 'off') {
        state = 'cranking';
        left = CRANK + this.lag;
      }
      return on && state === 'running';
    },
    stop() { state = 'off'; },
    update(dt) {
      if (state !== 'cranking') return;
      left -= dt;
      if (left <= 0) state = 'running';
    },
  };
}
