import { describeNavShortcuts } from './tutorialCopy.js';
import { queryTourTarget, queryVisibleTourTarget } from './tutorialTargets.js';

// Odredišta su ista kao u meniju. Cilj migriranog koraka je radna kontrola, a postojeća varijanta
// zadržava svoje oznake data-tour i opis iz kataloga.
const DESK_STEPS = Object.freeze({
  rail: { shell: true, selector: '.ks-nav' },
  'rail-gm': {
    shell: true, selector: '.ks-nav', title: 'Komandni meni',
    body: ({ shortcutMode }) => `Gornji meni grupiše stranice prema poslu. Otvori grupu za njena odredišta. ${describeNavShortcuts(shortcutMode)}`
  },
  'hq-my-state': { module: 'headquarters', selector: '.ks-hq-queue' },
  'hq-feed': { module: 'headquarters', selector: '.ks-hq .hq-changes' },
  'hq-map': { module: 'headquarters', selector: '.ks-hq .hq-map' },
  'map-tools': {
    module: 'map', selector: '.ks-map-toolbar',
    body: '„Pronađi“ vodi do države ili grada. Meni „Sloj“ mijenja prikaz države i nacionalnosti, a „Prikaz“ uključuje gradove, granice opština i detalje. „Jedinice“, „Legenda“ i zum imaju zasebne kontrole.'
  },
  'page-chronicle': { module: 'chronicle', selector: '.ks-chronicle-archive', body: 'Pretraži i filtriraj arhivu lijevo. Desno čitaš izdanje i prelaziš na stariji ili noviji broj.' },
  'page-statistics': {
    module: 'statistics', selector: '.ks-statistics-question', routeSuffix: '/statistics?tab=states',
    body: 'Izaberi pokazatelj, period i države za poređenje. Iste vrijednosti vidiš na grafikonu i u tabeli po potezima.'
  },
  'nav-my-cities': {
    module: 'state', selector: '[data-tour="page-state-rail"] [data-tour="nav-my-cities"]',
    routeKind: 'ownedState', stateTab: 'cities', title: 'Teritorija',
    body: 'Država → Teritorija otvara gradove izabrane države. U Svijet → Gradovi možeš pregledati i ostale gradove.'
  },
  'page-cities': { module: 'worldDirectories', selector: '.ks-world-directory-register' },
  'page-cities-gm': { module: 'worldDirectories', selector: '.ks-world-directory-register' },
  'page-factories': { module: 'worldDirectories', selector: '.ks-world-directory-register' },
  'page-companies': {
    module: 'companies', selector: '.ks-company-list',
    body: 'Lijevo je registar kompanija sa novcem, prihodom i ciljevima. Desno je dosije izabrane: strategija, kupci i proizvodi.'
  },
  'page-universities': { module: 'worldDirectories', selector: '.ks-world-directory-register' },
  'page-engineers': { module: 'worldDirectories', selector: '.ks-world-directory-register' },
  'page-armies': { module: 'armies', selector: '.ks-army-register' },
  'page-armies-gm': { module: 'armies', selector: '.ks-army-register' },
  'nav-market': { shell: true, title: 'Nabavka' },
  'page-market': { module: 'market', selector: '.ks-market-register', title: 'Nabavka' },
  'page-wars': { module: 'wars', selector: '.ks-war-register' },
  'page-diplomacy': {
    module: 'worldDiplomacy', selector: '.ks-world-map-selector', routeSuffix: '/diplomacy?tab=map',
    body: 'Izaberi polaznu državu na karti ili u izborniku. Boje i ocjene prikazuju njen odnos s ostalima. Važeći sporazumi su u susjednoj kartici.'
  },
  'page-un': {
    module: 'un', selector: '.ks-un-page .ks-bar',
    body: 'Kartica Na glasanju pokazuje rezolucije koje čekaju glas. Usvojene odluke i završena glasanja imaju zasebne registre.'
  }
});

function tutorialModule(step) {
  return DESK_STEPS[step?.id]?.module;
}

function resolveTutorialPresentation(step, { shellDesk = false, moduleDesk = false } = {}) {
  const variant = DESK_STEPS[step?.id];
  const isDesk = variant && (variant.shell ? shellDesk : moduleDesk);
  if (isDesk) return { ...step, ...variant };
  if (!shellDesk && step?.id === 'rail') {
    return {
      ...step, ensureRail: true, title: 'Lijeva navigacija', placement: 'right',
      body: ({ shortcutMode }) => `Lijeva navigacija grupiše ekrane partije. ${describeNavShortcuts(shortcutMode)}`
    };
  }
  return step;
}

function findTutorialTarget(step) {
  return step?.selector ? queryVisibleTourTarget(step.selector) : queryTourTarget(step?.target);
}

function tutorialUnavailableMessage(step) {
  if (step?.id === 'map-legend') return 'Legenda je trenutno skrivena. Na mapi je otvara dugme „Legenda“.';
  return 'Ova kontrola trenutno nije dostupna na ekranu. Možeš nastaviti na sljedeći korak.';
}

export { findTutorialTarget, resolveTutorialPresentation, tutorialModule, tutorialUnavailableMessage };
