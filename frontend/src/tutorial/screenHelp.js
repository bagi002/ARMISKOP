import { TOUR } from './tutorialTargets.js';
import { resolveTutorialSteps } from './tutorialSteps.js';

// Objašnjenje jednog ekrana (REQ-SW-1446): koraci obilaska koji govore baš o njemu, bez menija, trake i drugih ekrana.
const FRAME_STEPS = new Set(['welcome', 'hud', 'hud-state', 'rail', 'rail-gm', 'end-turn', 'dispatch', 'pause', 'done']);

const section = (id, title, body) => Object.freeze({ id, title, body, target: TOUR.pageState, placement: 'top' });
const STATE_SECTIONS = Object.freeze({
  overview: section('help-overview', 'Pregled države', 'Desno su odluke koje čekaju i novac ovog obračuna. Klik na pokazatelj mijenja grafikon razvoja države.'),
  people: section('help-people', 'Narod', 'Stanovništvo, zaposlenost i obrazovanje države. Upozorenje uz pokazatelj znači rizik od odliva.'),
  science: section('help-science', 'Nauka', 'Nivo tehnologije po granama, šta donosi i koliko istraživača ga čuva. Granu svakog naučnog centra biraš ovdje; dok vlada vodi budžet ili ulaganja prosvjete, bira je ona. Centar gradiš na stranici grada.'),
  economy: section('help-economy', 'Ekonomija', 'Novac dijeli prihod po kasama, Obaveze pokazuju šta dospijeva, a Knjiga sve stavke obračuna. Traka iznad njih računa šta ostaje poslije sljedećeg obračuna.'),
  government: section('help-government', 'Vlada', 'Ministri za stolom vlade i njihova mjesta. Izaberi mjesto da vidiš ko ga drži, da ga popuniš ili mu zadaš zadatak.'),
  relations: section('help-relations', 'Odnosi', 'Odnosi, ponude i sporazumi tvoje države. Izaberi državu, pa joj ponudi sporazum ili odgovori na njenu ponudu.'),
  territory: section('help-territory', 'Teritorija', 'Gradovi i zemljište države. Iz grada ulažeš u infrastrukturu, fabrike i univerzitete.'),
  defense: section('help-defense', 'Odbrana', 'Ministar odbrane, njegov mandat, budžeti vojski i jedinice izvan države. Manjak opreme vodi pravo na nabavku.')
});
const SECTION_OF_TAB = Object.freeze({
  overview: 'overview', people: 'people', education: 'people', science: 'science', economy: 'economy', government: 'government', relations: 'relations',
  cities: 'territory', factories: 'territory', manage: 'territory', defense: 'defense', armies: 'defense'
});
const STATES_REGISTRY = Object.freeze({
  id: 'help-states', title: 'Države', body: 'Sve države partije u jednoj tabeli. Klik na zaglavlje ređa po toj koloni, a ime otvara državu.',
  target: TOUR.content, placement: 'top'
});

function listScreenSteps(navProfile, hasState, suffix) {
  return resolveTutorialSteps(navProfile, { hasState }).filter((step) => !FRAME_STEPS.has(step.id) && !step.id.startsWith('nav-')
    && 'routeSuffix' in step && (step.routeSuffix ?? '').split('?')[0] === suffix);
}

// Prazan spisak znači da ekran nema svoje objašnjenje, pa ni znak „?“.
function resolveScreenHelp({ simulationId, pathname, search = '', navProfile = 'play', ownedStates = [] }) {
  const root = `/simulations/${simulationId}`;
  const path = (pathname ?? '').replace(/\/$/, '');
  if (path !== root && !path.startsWith(`${root}/`)) return [];
  const suffix = path.slice(root.length);
  const stateId = /^\/states\/(\d+)$/.exec(suffix)?.[1];
  if (stateId) {
    if (navProfile !== 'full' && !ownedStates.some(({ id }) => String(id) === stateId)) return [];
    const tab = new URLSearchParams(search).get('tab') ?? 'overview';
    // Kod GM-a su vojske zaseban spisak, a kod igrača dio Odbrane.
    const help = navProfile === 'full' && tab === 'armies' ? null : STATE_SECTIONS[SECTION_OF_TAB[tab]];
    return help ? [help] : [];
  }
  if (suffix === '/states') return [STATES_REGISTRY];
  const own = listScreenSteps(navProfile, ownedStates.length > 0, suffix);
  // Isti ekran u drugom profilu ima isti opis (npr. Fabrike), a igrač bez države vidi i opis vojski.
  return own.length ? own : listScreenSteps(navProfile === 'full' ? 'play' : 'full', true, suffix);
}

export { resolveScreenHelp };
