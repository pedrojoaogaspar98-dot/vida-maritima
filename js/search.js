// Fase da saída e da procura. Os sinais do mar (aves, água a ferver, mancha), a sonda e, de noite, a luz das cubas dizem onde pode haver
// peixe. Quem decide onde larga as cubas e quando arreia é o jogador: aqui só se vê se há mar para isso e o que está dentro da volta.
// Enquanto se procura vão aparecendo sinais novos à frente da arte (ver signs.js); quase metade não vale nada.
// O que mais dá, a olho, à sonda ou na luz, muda de saída para saída (ver methods.js).
// De dia e de noite há ainda peixe espalhado, sem sinais no mar, que só a sonda encontra e que dá menos caixas.
// Quem passa depressa por cima do peixe assusta-o.
import { bellyAt, createShoal, rollFish, seabedAt, topAt } from './shoal.js';
import { createPhone } from './phone.js';
import { createBoil } from './boil.js';
import { createLeaps } from './leaps.js';
import { createGulls } from './gulls.js';
import { createSonar } from './sonar.js';
import { createAlarm } from './alarm.js';
import { createSigns } from './signs.js';
import { here } from './bases.js';
import { zoneAt } from './waters.js';
import { courseOf } from './morning.js';
import { OUVE, wayOf } from './methods.js';
import { play } from './effects.js';
import { CONFIRMADO, LEITURA, ZONA, createShowing, plentyAt, readAt, zoneOf } from './patrol.js';

const AHEAD = [260, 0.5];      // m e rad: o que se tem à frente da proa
const FLOCKS = [14, 7, 6];     // aves: o primeiro bando anda por cima do peixe, os outros enganam
const OVER = 0.6;              // do raio do cardume: a arte está por cima do peixe
const PASSED = 95;             // m: tão longe, já é outra aproximação
const CORE = 9;                // m do meio de um cardume, por cima do qual a sonda marca tudo
const SCARE_SPEED = 3;         // m/s (6 nós): mais depressa do que isto, por cima, assusta-o
const STILL_SPEED = 1.2;       // m/s
const LOOK = [50, 28];         // m: a vista começa a virar-se para o cardume e fica toda virada
const THINK = 0.4;             // s entre frases
// A luz das cubas.
const APART = 100;             // m entre as duas cubas: mais juntas, tiram peixe uma à outra
const OFFSHORE = 90;           // m, no mínimo, de onde se chega ao pesqueiro até ao peixe espalhado
const DEEP = 8;                // m de fundo, no mínimo
const AWAY = 55;               // m: mais perto do que isto, a arte espanta o peixe que vem à luz
const LURE = [25, 0.12, 75];   // s a juntar o peixe: ao pé dele, por cada metro de distância e no máximo
const POOR = 110;              // m do cardume: daqui para lá, a luz demora e traz menos
const FADING = 300;            // m, para lá disso, até quase não vir peixe
const TAKE = 12.5;             // m: daqui apanha-se uma cuba que está fixa, para a mudar de lugar
const IN_SIGHT = 140;          // m: daqui a arte vê a luz piscar; de mais longe, telefonam
const BLINK = 12;              // s a piscar
const OTHER = [90, 130];       // m da luz a que pode andar outro cardume, que só a sonda apanha
const LEFT = 60;               // m: a arte foi-se embora do peixe que a sonda encontrou
const PATCHES = [3, 5];        // sítios com peixe espalhado, em cada saída
const AROUND = [-90, -10];      // m a mais do que a distância a que está o cardume, da mais curta e da mais longa
const SOME = 30;               // caixas: menos do que isto não é muito peixe
const LIT = 90;                // m: mais perto do que isto, a luz de uma cuba já levou o peixe espalhado
// Os sinais novos.
const VIEW = [110, 220];       // m à frente da arte onde aparecem aves e água a ferver: ao longe, nunca mesmo à proa
const ASIDE = 1.2;               // rad para cada lado
const ROUTE = [65, 100];       // m à frente do peixe que só a sonda apanha: fica no caminho da arte
const ON_ROUTE = 0.15;         // rad para cada lado
const WELL_SET = 0.9;          // parte do peixe que vem à luz, com as cubas bem postas
const UNDERWAY = 1;            // m/s: parada, a arte não anda à procura
const MINDED = 90;             // m: de dia, tão perto de um cardume à vista já há que decidir
const LET_GO = 150;            // m: tão longe, o cardume dos sinais deixa-se para trás
const ROOM = 80;               // m entre dois peixes
const TOO_DEEP = 33;           // m de fundo, no mínimo, para haver peixe fundo de mais para a rede
const MOST = 8;                // sítios com peixe escondido, no máximo
const CROWDED = 120;  // m de outra rapa a pescar: mais perto não nasce peixe do jogador
const BEATEN = [0.3, 230, 170]; // às vezes outra rapa chega primeiro ao cardume que dá sinais: quantas vezes, a quantos m ela o vê e a quantos o jogador ainda tem de estar
const DRAWN = 0.2;  // parte do peixe já junto na luz, a partir da qual foi ela que o encontrou
const SHOWN = 0.15; // força da fervura a partir da qual se dá por ela no escuro
const SUNK = 0.55;             // quanto peixe fica junto quando se assusta debaixo da luz

const NOTHING = { x: 0, z: 0, radius: 9, surface: 0, shallow: 0, compact: 0, boxes: 0, alarm: 0 }; // mar sem peixe

const $ = (id) => document.getElementById(id);
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Marcação de um ponto visto da arte: 0 em frente, positivo a estibordo. */
const bearing = (boat, { x, z }) => wrap(Math.atan2(x - boat.position.x, z - boat.position.z) - boat.heading);
const distanceTo = (boat, { x, z }) => Math.hypot(x - boat.position.x, z - boat.position.z);

// A luz do fundo (valores do utilizador). Vale o que a noite tem de escura vezes o tempo que já esteve acesa.
const DEEP_LAMP = {
  soak: 75,      // s até fazer efeito todo: 30 minutos do jogo
  reach: 120,    // m a que chama, na Lua Nova
  tight: 0.3,    // união a mais
  lift: 5,       // m que o peixe sobe a mais
  feeble: 0.1,   // o que ainda chama sem escura nenhuma
  scares: 0.25,  // alarme que mantém na Lua Cheia
};
const MOST_BOXES = 160;  // nenhum cardume passa disto

// A lua (ver moon.js), de todo na escura ou de todo na Lua Cheia.
const LOOSENED = 0.15; // união a menos com luar
const SLOWER = 1;      // tempo a mais que a luz das cubas demora com luar
const DULLED = 0.6;    // peixe que ela deixa de chamar
const TIGHTER = 0.08;  // união a mais debaixo dela, na escura
const CALMER = 0.35;   // o que a escura tira ao susto
const BURNS = [130, 60]; // m a que o fogo do cardume se começa a ver e a que se vê todo
const CLOSE = [45, 20]; // o mesmo, com ele sossegado

/**
 * night(): pesca-se também com a luz das cubas; senão, só à sonda. clock: onde está hoje o peixe e se já escureceu.
 * voyage: a viagem até ao pesqueiro: antes de lá chegar não há peixe. at(): onde está a arte no mapa, em milhas da boia. moon: a lua de hoje (ver moon.js). upgrades: alcance da sonda e força das luzes.
 */
export function createSearch(scene, boat, mooring, ocean, order, faults, night, clock, moon, upgrades, voyage, at) {
  const shoal = createShoal({ x: boat.position.x, z: boat.position.z }, () => clock.area.range);
  const flocks = createGulls(scene, FLOCKS);
  const [fishing, ...decoys] = flocks;
  const boil = createBoil(scene, ocean);
  const leaps = createLeaps(scene, ocean, { count: 7, rest: 9 });
  const sonar = createSonar(upgrades);
  const alarm = createAlarm();
  const signs = createSigns(() => clock.luck, () => (clock.dark ? moon.today : null));
  const phone = createPhone();
  /** Como se encontra o peixe nesta saída. Sem cubas não há luz: a vez dela é da sonda. */
  const way = (dark = clock.dark) => wayOf({ night: dark, lean: clock.lean, glare: moon.today.glare, lights: night() && Boolean(cubas?.count) });
  const [panel, dropButton] = [$('sonar'), $('btn-cubas')];
  let running = false;
  let paused = false;  // durante o lanço
  let scared = 0;      // s desde o susto, sem se procurar outro
  let scares = 0;      // vezes que se assustou, para a vista de cima
  let crossed = false; // a arte passou por cima deste peixe
  let think = 0;
  let wasTied = false;
  let reached = false; // já se chegou ao pesqueiro
  let cubas = null;    // o reboque, que as leva e as deixa
  let light = null;    // a cuba onde o peixe se junta, depois de largadas todas
  let idle = null;     // a mesma, numa noite em que a luz não chama peixe nenhum: está acesa, e mais nada
  let spotted = false; // no escuro, já se deu por este cardume a olho ou de ouvido
  let hidden = [];     // peixe sem sinais no mar, que só a sonda encontra: { x, z } e o que ele é (ver shoal.js)
  let found = 'sonar'; // como se encontrou o peixe do último lanço
  let elsewhere = null; // o que deles a arte está a pescar
  let left = null;     // o que ficou para trás entretanto: { x, z, light, gather }
  let heading = 0;     // da arte, para se saber quanto guina
  let near = null;     // o que a sonda apanha agora: { spot, distance }; spot null: é o cardume dos sinais
  const start = { x: boat.position.x, z: boat.position.z };
  let gather = 0;      // peixe junto na luz, de 0 a 1
  let wait = LURE[0];  // s que a luz demora a juntá-lo
  let drawn = 1;       // parte do peixe que vem à luz: menos com ela longe do cardume ou as cubas juntas
  let pull = 1;        // parte do peixe que hoje vem à luz, mesmo bem posta
  let blinking = 0;    // s que ainda pisca
  const showing = createShowing(); // de dia, quando o cardume se mostra (ver patrol.js)
  let reading = 1;     // quanto se lê do mar e da sonda, a este andamento
  const mood = { boil: 1, size: 1, stain: 1 };
  let ticket = null;   // como se há de encontrar o cardume novo que ainda não teve lugar
  let fleet = null;    // as outras rapas (ver fleet.js)
  let soaked = 0;      // s que a luz do fundo já esteve acesa ao pé deste peixe

  /** Peixe novo neste sítio, conforme a zona e a sorte do dia. */
  const born = ({ x, z }, kind) => {
    const zone = zoneAt(x, z);
    const glare = night() ? moon.today.glare : 0; // o luar espalha-o e fá-lo descer
    return { x, z, ...rollFish({ luck: clock.luck, zone: { ...zone, fish: zone.fish * here.fish * here.season, compact: zone.compact - LOOSENED * glare, sink: glare }, ...kind }) };
  };

  /** A zona de que se fala na praia, onde está a esta hora. */
  const zone = (hour) => zoneOf({ seed: clock.sea, course: courseOf(clock.sea), miles: clock.area.miles, hour });

  /** Para que lado fica o peixe, de dia: o da zona. De noite, qualquer um. */
  function aimed() {
    if (night()) return null;
    const { x, z } = zone(clock.hour + (mooring.tied ? clock.trip : 0));
    return { heading: Math.atan2(x, z), width: ZONA.largo };
  }

  /** Como o cardume se vê agora. De dia, a procurar, quase nunca ferve; achado com a sonda, vê-se um pouco; de noite, na luz e com a rede a sair, vê-se todo. */
  function reveal(dt) {
    const still = clock.dark ? way().eye.ritmo : undefined;
    showing.update(dt, still);
    const lured = light !== null && gather > DRAWN;
    const daily = !clock.dark && !paused && !light;
    const unseen = clock.dark && !paused && !lured; // no escuro, à solta: quase nunca se dá por ele
    reading += (readAt(daily ? boat.speed : 0) - reading) * (1 - Math.exp(-LEITURA.pressa * dt));
    const sure = sonar.marks || elsewhere !== null;
    const strong = Math.max(showing.boil * reading, sure ? CONFIRMADO.forca : 0);
    const big = Math.max(showing.size, sure ? CONFIRMADO.tamanho : 0);
    const ease = 1 - Math.exp(-2 * dt);
    mood.boil += ((daily || unseen ? strong : 1) - mood.boil) * ease;
    mood.size += ((daily || unseen ? big : 1) - mood.size) * ease;
    mood.stain = sure ? 1 : unseen ? mood.boil : daily ? reading : 1;
    if (!unseen || sure || shoal.hushed || shoal.layer === 'fundo' || shoal.surface < 0.5) return;
    if (showing.boil < SHOWN) return;
    if (distanceTo(boat, shoal) < BURNS[0]) spotted = true;
    play('simmer', showing.boil, shoal, OUVE); // no escuro, a água a ferver ouve-se antes de se ver
  }

  /** Nova saída: o peixe já não está onde estava, e há bandos que não têm nada por baixo. */
  function begin() {
    scared = think = gather = blinking = 0;
    light = idle = elsewhere = left = near = null;
    spotted = false;
    phone.hangUp();
    alarm.reset();
    signs.reset();
    sonar.forget();
    showing.reset();
    const today = way(night()); // à noite sai-se muitas vezes ainda com claridade
    const quiet = Math.random() < today.quiet;
    shoal.move((spot) => born(spot, { quiet }), [{ x: boat.position.x, z: boat.position.z }], aimed());
    if (!quiet) fishing.place(shoal);
    const taken = [{ x: shoal.x, z: shoal.z }];
    for (const decoy of quiet ? flocks : decoys) { // sem sinais no cardume, os bandos todos enganam
      const spot = shoal.pickSpot(taken);
      taken.push(spot);
      decoy.place(spot);
    }
    scatter(taken);
  }

  /** Cardumes sem sinal no mar e peixe espalhado, em sítios novos, longe do cardume e das aves que enganam. */
  function scatter([school, ...birds]) {
    hidden = [];
    const apart = (spot, points, least) => points.every((point) => Math.hypot(point.x - spot.x, point.z - spot.z) > least);
    const share = clock.luck === 'fraca' ? 0.5 : 1;
    const today = way(night());
    const schools = Math.ceil(today.schools * share);
    const count = schools + Math.round((PATCHES[0] + Math.floor(Math.random() * (PATCHES[1] - PATCHES[0] + 1))) * share * today.patches);
    const aim = aimed();
    for (let i = 0; i < count * 3 && hidden.length < count; i++) {
      const inZone = hidden.length < schools; // os cardumes ficam na zona; o peixe espalhado, em qualquer lado
      const spot = shoal.spotNear(start, clock.area.range.map((m, i) => m + AROUND[i]), (at) => seabedAt(at.x, at.z) > DEEP && !busy(at) && apart(at, [school], 110) && apart(at, birds, 70)
        && apart(at, hidden, 80) && distanceTo(boat, at) > LEFT && distanceTo({ position: mooring.mapMarker }, at) > OFFSHORE, inZone && aim ? { ...aim, width: 1.5 * aim.width } : undefined);
      if (spot) hidden.push(born(spot, hidden.length < schools ? { quiet: true } : { scattered: true }));
    }
  }

  /** Um sinal novo, à frente da arte. De dia, quase todos os cardumes trazem aves e água a ferver; no escuro, quase todos só a sonda os apanha. Devolve se houve lugar. */
  function show(kind) {
    ticket ??= { thin: Math.random(), hidden: Math.random() };
    const placed = place(kind, way(), ticket);
    if (placed) ticket = null;
    return placed;
  }

  function place(kind, today, ticket) {
    const [far, bird] = [(a, b) => Math.hypot(a.x - b.x, a.z - b.z), !clock.dark && Math.random() < today.birds];
    const free = (at) => seabedAt(at.x, at.z) > DEEP && !busy(at) && [shoal, ...hidden].every((fish) => far(fish, at) > ROOM)
      && !cubas?.places.some((place) => far(place, at) < LIT);
    const ahead = (range, width, fits = free) => shoal.spotNear(boat.position, range, fits, { heading: boat.heading, width });
    const hide = (spot, kind) => {
      if (spot) hidden.push(born(spot, kind));
      if (hidden.length > MOST) hidden = hidden.sort((a, b) => distanceTo(boat, a) - distanceTo(boat, b)).slice(0, MOST);
      return Boolean(spot);
    };
    if (kind === 'falso') {
      if (bird) { // aves sem peixe por baixo
        const spot = ahead(VIEW, ASIDE);
        if (spot) [...decoys].sort((a, b) => distanceTo(boat, b) - distanceTo(boat, a))[0].head(spot);
        return Boolean(spot);
      }
      const low = Math.random() < 0.5 && ahead(ROUTE, ON_ROUTE, (at) => free(at) && seabedAt(at.x, at.z) > TOO_DEEP);
      return low ? hide(low, { layer: 'fundo' }) : hide(ahead(ROUTE, ON_ROUTE), { scattered: true });
    }
    const fish = { layer: kind === 'bom' ? 'certo' : '' };
    if (light || ticket.hidden < today.hidden) return hide(ahead(ROUTE, ON_ROUTE), ticket.thin < today.thin ? { scattered: true } : { ...fish, quiet: true });
    if (shoal.fleeing || distanceTo(boat, shoal) < LET_GO) return false; // o que dá sinais ainda está por perto: espera-se
    // Os sinais mudam-se para o cardume novo; o que ficou para trás continua lá, sem eles.
    const spot = ahead(VIEW, ASIDE);
    if (!spot) return false;
    hidden.push({ x: shoal.x, z: shoal.z, ...shoal.traits });
    shoal.settle(born(spot, fish));
    alarm.reset();
    showing.reset();
    spotted = false;
    fishing.head(shoal);
    return true;
  }

  /** Ali já anda outra rapa: o peixe novo nasce longe dela. */
  const busy = (spot) => Boolean(fleet?.sites.some((site) => Math.hypot(site.x - spot.x, site.z - spot.z) < CROWDED));

  /** À procura: a navegar ao largo e sem nada ainda por decidir. */
  const seeking = () => offshore() && boat.speed > UNDERWAY && !elsewhere && !sonar.marks && scared === 0 && !full()
    && (clock.dark || shoal.surface < 0.5 || distanceTo(boat, shoal) > MINDED);

  /** Há muito peixe na luz: já se pode largar a rede. */
  const full = () => light !== null && gather >= 1;

  /** No mar do pesqueiro e com fundo. */
  const offshore = () => running && !paused && voyage.there && seabedAt(boat.position.x, boat.position.z) > DEEP;

  /** A última do reboque larga-se onde e quando o mestre quiser. */
  const canDrop = () => night() && offshore() && Boolean(cubas?.next);

  /** A cuba fixa ao pé da arte, que se pode levar para outro lugar. */
  const canTake = () => (night() && running && !paused && !mooring.tied && Math.abs(boat.speed) < STILL_SPEED
    ? cubas?.handy && cubas.posts.find((post) => distanceTo(boat, post) < TAKE) : undefined);

  // O mesmo botão larga e leva: parada ao pé de uma cuba fixa, a arte leva-a.
  dropButton.addEventListener('click', () => {
    const post = canTake();
    if (post) take(post);
    else if (canDrop()) cubas.drop();
    think = 0;
  });

  /** Sai do lugar, com a luz apagada. Se o peixe estava a vir para ela, fica por ali à solta. */
  function take(post) {
    if (post === light) {
      phone.hangUp();
      light = null;
      gather = blinking = 0;
      shoal.settle({ x: shoal.x, z: shoal.z, ...shoal.traits });
    }
    if (left?.light === post) left.light = null;
    idle = null;
    cubas.take(post);
  }

  function showButton() {
    const taking = Boolean(canTake());
    const words = taking ? 'LEVAR CUBA' : 'LARGAR CUBA';
    if (dropButton.textContent !== words) dropButton.textContent = words;
    dropButton.hidden = !taking && !canDrop();
  }

  /** As cubas fixas no mar que levam luz. */
  const lights = () => cubas?.posts.filter(({ sets }) => sets) ?? [];
  /** Até onde esta cuba chama o peixe, em m, sem ele demorar mais. */
  const reachOf = ({ leds, deep }) => Math.max(leds ? POOR : 0, deep ? DEEP_LAMP.reach * moon.today.dark : 0);

  /** Com todas as que levam luz no mar, o peixe vai para a que lhe fica mais perto. */
  function chooseLight() {
    const far = (post) => Math.hypot(shoal.x - post.x, shoal.z - post.z) - reachOf(post); // a que chama de mais longe ganha
    const lamp = lights().reduce((best, post) => (far(post) < far(best) ? post : best));
    if (way().pull === 0) { // hoje a luz falha: o peixe continua onde andava
      idle = lamp;
      return;
    }
    light = lamp;
    setWait();
    gather = think = soaked = 0;
    const spot = shoal.spotNear(light, OTHER, (at) => seabedAt(at.x, at.z) > DEEP && distanceTo(boat, at) > AWAY
      && cubas.posts.every((post) => Math.hypot(post.x - at.x, post.z - at.z) >= OTHER[0]));
    hidden = hidden.filter(({ spare }) => !spare); // o de outra largada das cubas
    if (spot && Math.random() < way().spare) hidden.push({ ...born(spot, { quiet: true }), spare: true });
  }

  /** Da arte à beira do cardume, em m, para a sonda: um cardume largo apanha-se de mais longe. */
  const edgeOf = (fish) => Math.max(0, distanceTo(boat, fish) - (fish.spread - CORE));

  /** O peixe mais perto da arte, dos sinais ou escondido. Junto da luz de uma cuba já não há espalhado. */
  function nearest() {
    let best = { spot: null, distance: shoal.surface > 0.3 || elsewhere ? edgeOf(shoal) : Infinity };
    if (elsewhere) return best;
    for (const spot of hidden) {
      if (cubas?.places.some(({ x, z }) => Math.hypot(x - spot.x, z - spot.z) < LIT)) continue;
      const far = edgeOf(spot);
      if (far < best.distance) best = { spot, distance: far };
    }
    return best;
  }

  /** A sonda deu com peixe escondido: pode-se pescar esse. O outro fica à espera, também o que já estava na luz. */
  function turnTo(spot) {
    left = { x: shoal.x, z: shoal.z, ...shoal.traits, light, gather, soaked };
    shoal.settle(spot);
    alarm.reset();
    phone.hangUp();
    light = null;
    spotted = false;
    elsewhere = spot;
    gather = blinking = think = 0;
  }

  /** A arte foi-se embora, ou assustou esse peixe: volta tudo ao que estava. */
  function turnBack() {
    shoal.settle(left);
    alarm.reset();
    ({ light, gather, soaked } = left);
    if (light) shoal.lure(light, gather);
    elsewhere = left = null;
    sonar.forget();
    think = 0;
  }

  function setWait() {
    const far = Math.hypot(shoal.x - light.x, shoal.z - light.z);
    const [a, b] = lights();
    const reach = reachOf(light);
    // As da borda chamam depressa; a do fundo, sozinha, demora o tempo todo dela.
    const quick = light.leds ? upgrades.luring * Math.min(LURE[2], LURE[0] + LURE[1] * far + (far > POOR ? 15 : 0)) : DEEP_LAMP.soak;
    const close = b ? Math.max(0, 1 - Math.hypot(a.x - b.x, a.z - b.z) / APART) : 0; // com uma só, nada lhe tira peixe
    pull = way().pull;
    wait = quick * way().wait * (1 + close) * (1 + SLOWER * moon.today.glare);
    drawn = Math.max(0.35, 1 - Math.max(0, far - reach) / FADING) * (1 - 0.4 * close);
  }

  /** Parte do peixe que a luz traz, conforme o dia e a lua: com luar, as cubas quase não o chamam. */
  const lit = () => drawn * pull * Math.max(light.leds ? 1 - DULLED * moon.today.glare : 0, light.deep ? Math.max(DEEP_LAMP.feeble, moon.today.dark) : 0);

  /** Debaixo da luz o peixe junta-se mais; com a do fundo, muito mais, e sobe. */
  function draw(dt) {
    if (light.deep && cubas.shining(light)) soaked += dt;
    const power = light.deep ? moon.today.dark * Math.min(1, soaked / DEEP_LAMP.soak) * gather : 0;
    shoal.lift = DEEP_LAMP.lift * power;
    shoal.tighten((light.leds && gather >= 1 ? TIGHTER * moon.today.dark : 0) + DEEP_LAMP.tight * power);
  }

  /** O peixe espalhado à volta da luz do fundo vem juntar-se ao cardume. */
  function collect() {
    const near = ({ x, z, scattered }) => scattered && Math.hypot(x - light.x, z - light.z) < DEEP_LAMP.reach * moon.today.dark;
    const more = hidden.filter(near).reduce((sum, { boxes }) => sum + boxes, 0);
    hidden = hidden.filter((spot) => !near(spot));
    shoal.boxes = Math.max(shoal.boxes, Math.min(MOST_BOXES, shoal.boxes + more));
  }

  /** O peixe só vem com a luz acesa e a arte longe. Quando sobe, os homens da luz avisam. */
  function lure(dt) {
    blinking = Math.max(0, blinking - dt);
    if (gather >= 1) { // a cuba vai com a corrente, e o peixe com ela
      if (cubas.shining(light)) shoal.lure(light, 1);
      return;
    }
    const distance = distanceTo(boat, light);
    if (cubas.shining(light) && distance > AWAY) gather = Math.min(1, gather + dt / wait);
    shoal.lure(light, gather);
    if (gather < 1) return;
    if (light.deep) collect();
    think = 0;
    if (distance < IN_SIGHT) blinking = BLINK;
    else phone.call(`Mestre, subiu ${shoal.boxes * lit() < SOME ? 'algum' : 'muito'} peixe na nossa luz. Pode vir!`);
  }

  /** O que o cardume ouve e vê da arte e da luz. */
  function listen(dt, distance) {
    const turn = dt > 0 && boat.helm ? (wrap(boat.heading - heading) / dt) * Math.min(1, Math.abs(boat.speed) / 1.2) : 0; // só o que o jogador vira; rodar parada não é guinar
    heading = boat.heading;
    if (mooring.tied || shoal.fleeing) alarm.reset();
    else alarm.update(dt, { distance, over: distance < OVER * shoal.radius && shoal.surface > 0.3, power: boat.power, speed: boat.speed, turn, drawn: light ? drawn : 1, dazzle: light?.deep && cubas.shining(light) ? DEEP_LAMP.scares * Math.max(0, 2 * moon.today.light - 1) : 0, hearing: zoneAt(shoal.x, shoal.z).hearing * (clock.dark ? 1 - CALMER * moon.today.dark : 1), ringed: paused });
    shoal.alarm = alarm.level;
    if (alarm.full && !paused) scare();
  }

  /** O fogo: na escura, a água brilha à volta do peixe que se mexe e denuncia-o ao longe. */
  function burn(fish) {
    const fire = clock.dark ? moon.today.dark : 0;
    const thick = fish.layer === 'fundo' ? 0 : fish.scattered ? 0.3 : 0.5 + 0.5 * fish.compact;
    // À solta e sossegado não se denuncia ao longe: só quando ferve, ou com a arte já em cima dele.
    const calm = !paused && !sonar.marks && !(light && gather > DRAWN);
    const [from, all] = calm && !(fish === shoal && mood.boil > SHOWN) ? CLOSE : BURNS;
    const seen = Math.max(0, Math.min(1, (from - distanceTo(boat, fish)) / (from - all)));
    const { x, z } = fish;
    ocean.setFire(fire, { x, z, radius: fish === shoal ? shoal.radius : fish.spread }, fire * thick * seen * (0.3 + 0.7 * zoneAt(x, z).clear) * (fish === shoal ? shoal.surface : 1));
  }

  /** A navegar só se diz que não se pode largar a rede. Do peixe e das luzes não se diz nada: lê-se no mar. */
  function speak() {
    boat.order = 0;
    return faults.stopper && !mooring.tied ? order.say(faults.stopper, '🔧') : order.quiet();
  }

  /** Assustou-se: foge, e as aves vão atrás. */
  function scare() {
    alarm.reset();
    scares += 1;
    if (elsewhere && !paused) { // esse foi-se de vez
      hidden = hidden.filter((spot) => spot !== elsewhere);
      turnBack();
    } else if (light) {
      shoal.sink();
      gather = SUNK;
      blinking = 0;
    } else {
      const refuge = shoal.flee(boat.position);
      if (!elsewhere && !shoal.quiet) fishing.head(refuge);
    }
    phone.hangUp();
    sonar.forget();
    scared = 5;
    think = 0;
  }

  return {
    shoal,
    scare,
    /** No mar do pesqueiro e com fundo. */
    get atSea() { return offshore(); },
    /** Há peixe a menos destes metros da arte e o jogador já deu por ele: pela sonda, pela luz ou pelo que se vê no mar. */
    sighted(range) {
      if (!offshore() || mooring.tied || shoal.fleeing || shoal.surface < 0.5 || distanceTo(boat, shoal) > range * (sonar.marks || elsewhere || light || paused ? 1 : reading)) return false;
      return sonar.marks || elsewhere !== null || (light !== null && gather > DRAWN) || (!shoal.hushed && (!clock.dark || mood.boil > SHOWN));
    },
    /** À frente da proa vê-se um bando, uma cuba com a luz ou o peixe a mexer a água: ainda se anda à pesca. */
    get ahead() {
      const seen = [...(clock.dark ? [] : flocks), ...(cubas?.posts ?? []), ...(this.sighted(150) ? [shoal] : [])];
      return seen.some((spot) => distanceTo(boat, spot) < AHEAD[0] && Math.abs(bearing(boat, spot)) < AHEAD[1]);
    },
    /** O mesmo durante o lanço: visto de cima, já nada o esconde. */
    within: (range) => !shoal.fleeing && distanceTo(boat, shoal) < range,
    /** Quanto a água deixa ver, por cima do cardume. */
    get clear() { return zoneAt(shoal.x, shoal.z).clear; },
    /** Há mar para largar a rede: a volta toda, a bombordo, tem fundo, e de noite o lanço ainda acaba a tempo. Se há peixe ou não, é com o mestre. */
    canLaunch(radius) {
      const [sin, cos] = [Math.sin(boat.heading), Math.cos(boat.heading)];
      const deep = (side, ahead) => seabedAt(boat.position.x + side * cos + ahead * sin, boat.position.z - side * sin + ahead * cos) > DEEP;
      return !faults.stopper && boat.fuel > 0 && offshore() && deep(-radius, radius) && deep(-radius, -radius) && deep(-2 * radius, 0);
    },
    alarm,
    /** Como o cardume se vê agora: quanto ferve, de que tamanho e quanto se lê da mancha. */
    mood,
    /** Quanto do peixe a luz trouxe, de 0 a 1; sem luz, 1. */
    get drawn() { return light ? lit() : 1; },
    /** Porque é que a luz trouxe pouco. */
    get dim() { return lit() < 0.8 * drawn * pull ? 'Com este luar, a luz chamou pouco peixe.' : drawn > WELL_SET ? 'Hoje o peixe vem pouco à luz.' : `A luz estava longe do cardume${lights().length > 1 ? ' ou as cubas muito juntas' : ''}: veio pouco peixe.`; },
    /** As cubas que estão no mar sem irem a reboque. */
    get posts() { return cubas?.places.map(({ cuba }) => cuba) ?? []; },
    /** A rede vai sair à volta deste sítio. Se é o peixe que só a sonda via que lá está, é esse que se pesca. Devolve se há peixe. */
    surround({ x, z }, radius) {
      const far = (fish) => Math.hypot(fish.x - x, fish.z - z);
      const spot = elsewhere ? null : hidden.filter((fish) => far(fish) < radius && !cubas?.places.some((place) => Math.hypot(place.x - fish.x, place.z - fish.z) < LIT)).sort((a, b) => far(a) - far(b))[0];
      if (spot && far(spot) < far(shoal)) turnTo(spot);
      // Como se deu com ele: pela luz que o juntou, a olho, pelos sinais à vista no mar, ou só pela sonda.
      const seen = !shoal.quiet && !shoal.scattered && shoal.layer !== 'fundo' && (!clock.dark || spotted);
      found = light && gather > DRAWN ? 'light' : !elsewhere && seen ? 'eye' : 'sonar';
      return far(shoal) < radius + shoal.radius;
    },

    /** Vezes que o peixe se assustou. */
    get scares() { return scares; },
    /** A arte passou por cima do peixe, nesta aproximação. */
    get crossed() { return crossed; },

    /** Como se encontrou o peixe do último lanço: 'sonar', 'light' ou 'eye' (ver records.js). */
    get found() { return found; },
    /** As cubas que vão a reboque. */
    join(tow) { cubas = tow; },
    meet(others) { fleet = others; },
    /** Onde há peixe do jogador, para as outras rapas não o irem buscar. */
    get schools() { return [shoal, ...hidden]; },
    /** Este peixe está com outra rapa: cercado ou na luz dela. */
    claimed: ({ x, z }, radius) => Boolean(fleet?.holds({ x, z }, radius)),
    /** Uma rapa que anda ali procura peixe. Às vezes chega primeiro ao cardume que dá sinais no mar: fica com ele, { x, z, boxes, radius }, e o do jogador passa a ser outro. */
    give(spot) {
      if (clock.dark || paused || light || elsewhere || sonar.marks || shoal.hushed || shoal.fleeing || !voyage.there) return null;
      if (Math.hypot(shoal.x - spot.x, shoal.z - spot.z) > BEATEN[1] || distanceTo(boat, shoal) < BEATEN[2] || Math.random() > BEATEN[0]) return null;
      const { x, z, boxes, radius } = shoal;
      shoal.move((at) => born(at, { quiet: false }), [{ x, z }, { x: boat.position.x, z: boat.position.z }], aimed());
      fishing.head(shoal);
      alarm.reset();
      return { x, z, boxes, radius };
    },
    /** A cuba onde o peixe se junta; null enquanto não estão no mar todas as que levam luz. */
    get light() { return light ?? idle; },
    /** Já subiu muito peixe nessa luz. */
    get full() { return full(); },
    get paused() { return paused; },
    /** A luz pisca, a chamar a arte. */
    get blinking() { return blinking > 0; },

    /** Pára a procura durante o lanço. moved: ao voltar, o cardume está noutro sítio; num lanço longe do peixe, fica onde estava. */
    pause(on, moved = true) {
      paused = on;
      if (!on) {
        panel.hidden = false;
        alarm.reset();
      }
      phone.hangUp();
      dropButton.hidden = true;
      think = 0;
      if (!on && moved) begin();
    },

    /** Durante o lanço a sonda continua a marcar: vê-se se o peixe está dentro ou fora do cerco. */
    sound(on) { if (panel.hidden === on) panel.hidden = !on; },

    /** Fim do cerco: com o peixe preso, a água continua a ferver; sem peixe, acalma. */
    keep(fish) { if (!fish) shoal.calm(); },

    /** Quanto a câmara se vira, para se ver o cardume ao lado da arte. */
    get flocks() { return running && !clock.dark ? flocks : []; },
    get lookAside() {
      if (!running || paused || mooring.tied || shoal.surface < 0.5 || (!sonar.marks && (shoal.hushed || (clock.dark && !light)))) return 0; // a vista não denuncia o que só a sonda sabe
      const near = (LOOK[0] - distanceTo(boat, shoal)) / (LOOK[0] - LOOK[1]);
      return 0.72 * Math.max(-2, Math.min(2, bearing(boat, shoal))) * Math.max(0, Math.min(1, near));
    },

    start() {
      running = true;
      document.body.classList.add('searching');
      panel.hidden = false;
      order.show();
      wasTied = mooring.tied;
      begin();
    },

    /** Arte por preparar: ainda não se procura nada. */
    rest() {
      running = false;
      phone.hangUp();
      dropButton.hidden = true;
      document.body.classList.remove('searching');
      panel.hidden = true;
      order.hide();
    },

    update(dt, eye) {
      if (!running) return;
      if (wasTied !== mooring.tied) begin(); // amarrada outra vez, as cubas vão para terra
      wasTied = mooring.tied;
      if (!voyage.there) { // o peixe ainda está longe: não se vê nada dele, e a sonda só mostra o caminho
        for (const flock of flocks) flock.hide();
        boil.update(dt, NOTHING, eye, boat.position);
        leaps.update(dt, 0, shoal, eye);
        ocean.setFire(clock.dark ? moon.today.dark : 0, NOTHING, 0);
        sonar.update(dt, boat.position, voyage.fish, false);
        if (reached) sonar.forget();
        reached = false;
        dropButton.hidden = true;
        if (!voyage.under) speak();
        return;
      }
      if (!reached) {
        reached = true;
        mood.boil = 0;
        sonar.forget();
      }
      if (elsewhere && !paused && edgeOf(shoal) > LEFT) turnBack();
      if (night() && clock.dark && !light && !idle && !elsewhere && !paused && !mooring.tied && scared === 0 && cubas?.lamps && lights().length === cubas.lamps && !sonar.marks) chooseLight();
      if (light && !paused) {
        lure(dt);
        draw(dt);
      }
      phone.update(dt);
      reveal(dt);
      if (!clock.dark) shoal.roam = true; // de dia nunca está parado: anda dentro da zona e pode sair dela
      shoal.update(dt);
      const distance = distanceTo(boat, shoal);

      if (!paused && !shoal.fleeing && shoal.surface > 0.3 && distance < OVER * shoal.radius && Math.abs(boat.speed) > SCARE_SPEED) {
        scare();
      }
      if (distance > PASSED && !paused) crossed = false;
      else if (distance < OVER * shoal.radius && shoal.surface > 0.3 && Math.abs(boat.speed) > 0.8) crossed = true;
      listen(dt, distance);
      scared = Math.max(0, scared - dt);

      if (clock.dark) for (const flock of flocks) flock.hide();
      else {
        fishing.update(dt, !(left ?? shoal).quiet && (elsewhere || shoal.surface > 0.3) ? (paused ? Math.max(0.1, shoal.shallow * (1 - shoal.alarm)) : showing.birds * (1 - shoal.alarm)) : 0, eye, ocean, reading);
        for (const decoy of decoys) decoy.update(dt, 0, eye, ocean, reading);
      }
      boil.update(dt, shoal, eye, boat.position, zoneAt(shoal.x, shoal.z).clear, !paused, mood);
      // De dia, com o peixe em cima e sossegado, salta um, sozinho; a ferver, mais alguns.
      const playing = !clock.dark && !paused && !shoal.scattered && !shoal.hushed && shoal.layer !== 'fundo' && shoal.alarm < 0.5 && shoal.surface > 0.5 && shoal.shallow > 0.3;
      leaps.update(dt, playing ? 1 + shoal.boxes * showing.boil : 0, shoal, eye);
      if (light) fishing.head(shoal);
      if (paused) {
        if (!shoal.fleeing && !elsewhere && !shoal.quiet) fishing.head(shoal);
        if (panel.hidden) return void burn(shoal);
      }
      near = nearest();
      const fish = near.spot ?? shoal;
      // Numa noite sem sinal, a sonda só dá pelo peixe quase em cima dele.
      const ear = clock.dark && !paused && !spotted ? way().eye.sonda ?? 1 : 1;
      sonar.update(dt, boat.position, { distance: near.distance / ear, top: near.spot ? topAt(fish, near.spot.top ??= 3 + 3 * Math.random()) : shoal.depth, belly: near.spot ? bellyAt(fish) : shoal.belly, scattered: fish.scattered, boxes: fish.boxes * (light && !near.spot ? lit() : 1), alarm: near.spot ? 0 : shoal.alarm, circled: paused }, Boolean(light), reading);
      burn(fish);
      if (paused) return;
      if (sonar.marks && near.spot && near.distance < upgrades.reach) {
        turnTo(near.spot);
        near = null;
      }
      if (seeking()) signs.update(dt * zoneAt(boat.position.x, boat.position.z).signs * way().pace * (clock.dark ? 1 : plentyAt(zone(clock.hour), at())), Boolean(light) && drawn > WELL_SET, show);
      showButton();

      think -= dt;
      if (think <= 0) {
        think = THINK;
        speak();
      }
    },
  };
}
