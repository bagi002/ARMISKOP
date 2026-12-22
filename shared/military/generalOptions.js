import { collectParamLabels, defaultSpecParams, flagSpec, normalizeSpecParams, numberSpec } from './optionParamSpecs.js';

// Opcije mandata generala (REQ-SW-389): parametri sa granicama i podrazumijevanim vrijednostima.

const GENERAL_OPTION_SPECS = Object.freeze([
  {
    key: 'general.moveFight',
    label: 'Kretanje i borba',
    summary: 'Dijeli front na sektore, dodjeljuje jedinice po prijetnji i ciljevima, napada uz nadmoć, šalje pojačanja i avijaciju u bitke i povlači jedinice pred porazom.',
    paramSpecs: [
      numberSpec('reserveSharePercent', 'Udio snage u rezervi', 0, 80, 5, 20, '%'),
      numberSpec('defenseFactor', 'Faktor odbrane (potreba = prijetnja x)', 0.5, 3, 0.1, 1.2),
      numberSpec('attackSuperiority', 'Nadmoć za napad', 1, 4, 0.1, 1.5),
      numberSpec('reinforceRatio', 'Pojačanje kada je odnos ispod', 0.3, 2, 0.05, 1),
      numberSpec('airRatio', 'Avijacija kada je odnos ispod', 0.3, 3, 0.05, 1.2),
      numberSpec('reinforceKm', 'Domet pojačanja', 20, 400, 10, 120, 'km'),
      flagSpec('allowRetreat', 'Dobrovoljno povlačenje pred porazom', true),
      flagSpec('peaceBorderWatch', 'U miru rasporedi jedinice po gradovima', true)
    ]
  },
  {
    key: 'general.refill',
    label: 'Popuna iz Rezerve',
    summary: 'Popunjava aktivne jedinice iz Rezerve do formacijske tablice.',
    paramSpecs: [numberSpec('fillThresholdPercent', 'Popunjava ispod popunjenosti', 10, 100, 5, 90, '%')]
  },
  {
    key: 'general.buy',
    label: 'Kupovina naoružanja',
    summary: 'Kupuje naoružanje koje nedostaje formacijskoj tablici i opremu novih jedinica po sastavu vojske (prvo RV i PVO), samo iz budžeta vojske koji ostane poslije obaveza; raspisuje tender samo kada na marketu nema ponude za kategoriju i odmah bira najbolju ponudu (prvo gotov proizvod), a otkazuje ugovore koji kasne. Višak novca iznad sigurnosne rezerve troši na dodatne nove jedinice, i iznad cilja susjeda.',
    paramSpecs: [
      numberSpec('budgetSharePercent', 'Najviše % raspoloživog budžeta', 5, 100, 5, 50, '%'),
      numberSpec('maxQuantityPerOrder', 'Najviše komada po ugovoru', 1, 5000, 1, 500),
      flagSpec('useTenders', 'Tender kada na marketu nema ponude', true),
      numberSpec('tenderMinQuantity', 'Tender za manjak od bar', 1, 5000, 1, 20),
      numberSpec('tenderDeadlineTurns', 'Rok isporuke tendera', 2, 40, 1, 8, 'poteza'),
      flagSpec('cancelLate', 'Otkazuje ugovore koji kasne', true),
      numberSpec('lateTurns', 'Otkazuje kada serija kasni bar', 1, 20, 1, 3, 'poteza'),
      flagSpec('surplusGrowth', 'Višak novca troši na nove jedinice (i iznad cilja)', true),
      numberSpec('surplusReserveTurns', 'Sigurnosna rezerva', 2, 60, 1, 10, 'poteza obaveza'),
      numberSpec('surplusMaxUnits', 'Najviše novih jedinica u planu iz viška', 3, 12, 1, 6)
    ]
  },
  {
    key: 'general.reorganize',
    label: 'Reorganizacija',
    summary: 'Spaja oslabljene jedinice, razbija prevelike i kako vojska raste gradi hijerarhiju po blizini: mješovite brigade (manevarske jedinice uz podršku), pa divizije (od dvije susjedne brigade) i armije (kada vid ima 4 divizije); kompaktne formacije imaju prednost nad velikim; dopunjava nepopunjene formacije i rasformira one sa jednom podjedinicom.',
    paramSpecs: [
      flagSpec('merge', 'Spaja oslabljene jedinice', true),
      flagSpec('group', 'Gradi hijerarhiju (brigade, divizije, armije)', true),
      flagSpec('split', 'Razbija prevelike jedinice', true),
      numberSpec('brigadeKm', 'Radijus brigade (divizija x2, armija x4)', 30, 400, 10, 150, 'km'),
      numberSpec('divisionMinUnits', 'Divizije kada vid ima bar', 6, 200, 1, 12, 'jedinica'),
      numberSpec('armyMinDivisions', 'Armije kada vid ima bar', 2, 40, 1, 4, 'divizija')
    ]
  },
  {
    key: 'general.recruit',
    label: 'Regrutacija',
    summary: 'Dopunjava ljude do broja pušaka i veličine tipa, otpušta nenaoružane i od pušaka u Rezervi pravi nove jedinice po sastavu vojske (svaka vojska ima RV i PVO, rod koji najviše zaostaje), inače prema teškom naoružanju u Rezervi.',
    paramSpecs: [
      numberSpec('budgetSharePercent', 'Najviše % raspoloživog budžeta za nove plate', 0, 100, 5, 20, '%'),
      numberSpec('newUnitMinRifles', 'Najmanje pušaka u Rezervi za novu jedinicu', 50, 1500, 50, 300)
    ]
  },
  {
    key: 'general.modernize',
    label: 'Modernizacija',
    summary: 'Modernizuje naoružanje kada je cijena po dobijenom poenu povoljnija od kupovine novog.',
    paramSpecs: [
      numberSpec('priceFactor', 'Najviše x cijena po poenu novog', 0.2, 2, 0.05, 1),
      numberSpec('budgetSharePercent', 'Najviše % raspoloživog budžeta', 5, 100, 5, 30, '%')
    ]
  },
  {
    key: 'general.reserveMoves',
    label: 'Rezervni sastav',
    summary: 'Drži spremnim bar zadati udio ukupne snage i bar zadati udio spremne snage najjačeg susjeda; manjak aktivira rezervni sastav najbliži granici, a u rezervni sastav ide samo višak daleko od granice i rata.',
    paramSpecs: [
      numberSpec('farKm', 'Udaljenost od rata', 50, 1000, 10, 300, 'km'),
      numberSpec('keepActivePercent', 'Udio ukupne snage koji ostaje spreman', 0, 100, 5, 50, '%'),
      numberSpec('matchNeighborPercent', 'Spremno bar % najjačeg susjeda', 0, 200, 5, 60, '%'),
      numberSpec('activateKm', 'Aktivira kada je neprijatelj bliže od', 20, 800, 10, 200, 'km')
    ]
  },
  {
    key: 'general.retire',
    label: 'Povlačenje zastarjelog naoružanja',
    summary: 'Povlači iz upotrebe naoružanje čije je stanje ispod praga i zastarjelo naoružanje iz Rezerve koje ne treba jedinicama (bez prodaje).',
    paramSpecs: [
      numberSpec('minConditionPercent', 'Povlači ispod stanja', 5, 90, 5, 40, '%'),
      flagSpec('retireObsolete', 'Povlači zastarjelo iz Rezerve', true),
      numberSpec('obsoletePercent', 'Zastarjelo ispod', 10, 90, 5, 40, '% poena najbolje ponude')
    ]
  }
]);

const SPEC_BY_KEY = new Map(GENERAL_OPTION_SPECS.map((spec) => [spec.key, spec]));

// Redoslijed izvrsavanja u obracunu (REQ-SW-391): logistika prije kretanja.
const GENERAL_RUN_ORDER = Object.freeze([
  'general.retire', 'general.refill', 'general.recruit', 'general.reorganize',
  'general.modernize', 'general.buy', 'general.reserveMoves', 'general.moveFight'
]);

function defaultGeneralParams(optionKey) {
  return defaultSpecParams(SPEC_BY_KEY.get(optionKey));
}

function normalizeGeneralParams(optionKey, params = {}) {
  return normalizeSpecParams(SPEC_BY_KEY.get(optionKey), params);
}

function findGeneralOptionSpec(optionKey) {
  return SPEC_BY_KEY.get(optionKey) ?? null;
}

const GENERAL_PARAM_LABELS = Object.freeze(collectParamLabels(GENERAL_OPTION_SPECS));

export {
  GENERAL_OPTION_SPECS,
  GENERAL_PARAM_LABELS,
  GENERAL_RUN_ORDER,
  defaultGeneralParams,
  findGeneralOptionSpec,
  normalizeGeneralParams
};
