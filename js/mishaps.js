// Empachos do lanço: quando podem acontecer, como se resolvem e o que custam. Nunca sem aviso.
// Na largada resolvem-se com um toque, sem parar a arte; no fecho e na alagem, é preciso não puxar.

const CLEARING = { set: 2, purse: 1.6, haul: 1.6 }; // s que a tripulação leva a resolver
const UNLUCKY = 0.01;    // risco de cada um dos seis empachos por acaso, igual em todos os lanços: ao todo, cerca de 1 lanço em 17
const HURRIED = 0.4;     // a mais, no fecho e na alagem, com a rede largada com toda a pressa
const SLIP = 0.1;        // peixe que foge se não se acudir a um deles
const SET_TIME = 9;      // s para acudir na largada

/**
 * Sem at, não acontece sozinha: provoca-se com strike(). quick: há menos tempo para acudir. name: o que dizem o aviso e o botão, se não for só Empacho.
 * stage: 'set' (largada), 'purse' (fecho) ou 'haul' (alagem). at: altura do lanço em que pode acontecer (0 a 1).
 * fail(speed): o que acontece a quem força ou não acode. loss: parte do peixe; lost: perde-se o cerco; broken: o que fica por consertar (ver faults.js); tears: graus de rasgo (1 se não diz).
 */
const KINDS = [
  {
    id: 'amurada', stage: 'set', at: 0.2,
    good: 'Boias encravadas na amurada: a tripulação desfez a dobra.',
    fail: () => ({ loss: SLIP, text: 'As boias ficaram encravadas na amurada: a rede abriu mal e fugiu algum peixe.' }),
  },
  {
    id: 'coca', stage: 'set', at: 0.45, name: 'Coca no cabo',
    good: 'Coca no cabo de fechar: a tripulação desfez a torcida e o cabo voltou a correr.',
    fail: () => ({ loss: SLIP, text: 'Ficou uma coca no cabo de fechar: o fundo abriu mal e fugiu algum peixe por baixo.' }),
  },
  {
    id: 'ponta', stage: 'set', at: 0.7,
    good: 'Ponta de caça presa numa dobra: a tripulação soltou-a a tempo.',
    fail: () => ({ loss: SLIP, text: 'A ponta de caça ficou presa numa dobra: fugiu algum peixe por baixo.' }),
  },
  {
    id: 'helice', stage: 'set', quick: 0.7, name: 'Pano na hélice',
    good: 'O pano fugia para a hélice: a tripulação voltou a encostá-lo ao cunho.',
    fail: () => ({ lost: true, broken: 'net', tears: 2, text: 'O pano enrolou-se na hélice: o motor parou e perdeu-se o cerco.' }),
  },
  {
    id: 'monte', stage: 'set',
    good: 'Monte atravessado: a tripulação endireitou as camadas.',
    fail: (speed) => (speed > 3.5
      ? { lost: true, broken: 'net', tears: 2, text: 'Forçaste com o monte atravessado: a rede saltou o cunho, foi à hélice e o motor teve de parar.' }
      : { loss: 0.25, broken: 'net', text: 'Forçaste com o monte atravessado: o pano saiu embrulhado, rasgou e fugiu peixe.' }),
  },
  {
    id: 'enrola', stage: 'set',
    good: 'Adernou de mais e a rede começou a enrolar-se: a tripulação desembrulhou-a.',
    fail: () => ({ lost: true, text: 'Seguiste com a arte adernada e água a bordo: a rede enrolou-se toda e perdeu-se o lanço.' }),
  },
  {
    id: 'argolas', stage: 'purse', at: 0.3,
    good: 'Volta cruzada nas argolas: aliviaste a tensão e desfizeste a coca.',
    fail: () => ({ loss: 0.6, broken: 'net', text: 'Puxaste à força com volta cruzada: partiu a patilha e o fundo ficou aberto.' }),
  },
  {
    id: 'guincho', stage: 'purse', at: 0.62,
    good: 'Cabo encavalitado no cabeço do guincho: paraste e enrolaste direito.',
    fail: () => ({ loss: 0.2, broken: 'winch', text: 'Insististe com o cabo encavalitado: o guincho avariou. Conserto em terra: 5.000 Kz.' }),
  },
  {
    id: 'alagem', stage: 'haul', at: 0.4,
    good: 'Pano dobrado na alagem: paraste, aliviaste o peso e rearrumaste em camadas.',
    fail: (speed, crew) => ({ loss: crew.tear, broken: 'net', text: 'Alaste à força com o pano dobrado: rasgou o saco e saiu peixe.' }),
  },
];

/** Um azar por lanço, no máximo: o que é por erro de manobra não conta para isso. */
export function createMishaps() {
  let conditions = null;
  let pending = [];
  let spent = false; // este lanço já teve o seu azar
  let active = null;

  function start(kind) {
    const time = (kind.stage === 'set' ? SET_TIME : 9) * (kind.quick ?? 1);
    active = { ...kind, name: kind.name ?? 'Empacho', time, left: time, clearing: 0 };
  }

  return {
    get active() { return active; },
    /** O que não é por acaso: provocou-o a manobra. */
    strike(id) {
      if (active) return;
      spent = true;
      start(KINDS.find((kind) => kind.id === id));
    },

    /** Já houve um azar neste lanço: não vem outro. */
    get spent() { return spent; },
    spend() { spent = true; },

    /** hard: a corrente forte já é o azar deste lanço; crew: efeitos da tripulação (ver roster.js). */
    begin(given) {
      conditions = given;
      pending = KINDS.filter((kind) => kind.at !== undefined);
      active = null;
      spent = given.hard;
    },

    /** Vê se está na altura de algum empacho. hurry: pressa com que se largou, 0 a 1. */
    check(stage, progress, hurry) {
      if (active) return;
      const due = pending.filter((kind) => kind.stage === stage && progress >= kind.at);
      for (const kind of due) {
        pending.splice(pending.indexOf(kind), 1);
        const risk = (UNLUCKY + (stage === 'set' ? 0 : HURRIED * hurry)) * (conditions.crew.risks[kind.id] ?? 1);
        if (spent || Math.random() >= risk) continue;
        spent = true;
        start(kind);
        return;
      }
    },

    /** Já se pode resolver? Na largada, sempre; no fecho e na alagem, sem puxar. */
    canClear: (pulling) => active?.stage === 'set' || !pulling,

    clear() { if (active && !active.clearing) active.clearing = 0.001; },

    /** Devolve { fixed: texto, id } ou { failed: {...} } quando a falha se resolve. */
    update(dt, speed, pulling) {
      if (!active) return null;
      const calm = this.canClear(pulling);
      if (active.clearing > 0) {
        if (!calm) active.clearing = 0;
        else {
          active.clearing += dt / CLEARING[active.stage];
          if (active.clearing >= 1) {
            const { good, id } = active;
            active = null;
            return { fixed: good, id };
          }
        }
      }
      // No fecho e na alagem, o tempo só corre enquanto se força; na largada, até se acudir.
      if (active.stage === 'set' ? !active.clearing : !calm) active.left -= dt;
      if (active.left > 0) return null;
      const failed = active.fail(speed, conditions.crew);
      active = null;
      return { failed };
    },
  };
}
