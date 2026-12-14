import { collectParamLabels, defaultSpecParams, flagSpec, normalizeSpecParams, numberSpec } from './optionParamSpecs.js';

// Opcije mandata ministra odbrane (REQ-SW-403).
const DEFENSE_OPTION_SPECS = Object.freeze([
  {
    key: 'defense.createArmy',
    label: 'Pravljenje vojske',
    summary: 'Pravi vojsku kada drzava nema nijednu ili kada front prema neprijatelju nije pokriven, a scenario mape predvidja jos vojski.',
    paramSpecs: [
      numberSpec('maxArmies', 'Najvise vojski drzave', 1, 10, 1, 4),
      flagSpec('coverFronts', 'Nova vojska za nepokriven front', true)
    ]
  },
  {
    key: 'defense.armyBalance',
    label: 'Raspored jedinica izmedju vojski',
    summary: 'Prebacuje slobodne jedinice iz vojske sa najvise jedinica u vojsku koja ih ima premalo; u miru brise praznu vojsku (novac vojske prelazi u drugu vojsku).',
    paramSpecs: [
      flagSpec('moveUnits', 'Prebacuje jedinice u slabu vojsku', true),
      numberSpec('minUnits', 'Vojska treba bar', 1, 20, 1, 2, 'jedinica'),
      numberSpec('donorKeepUnits', 'Davalac zadrzava bar', 1, 30, 1, 4, 'jedinica'),
      flagSpec('deleteEmpty', 'U miru brise praznu vojsku', true)
    ]
  },
  {
    key: 'defense.generals',
    label: 'Generali i ciljevi',
    summary: 'Ukljucuje generala na vojskama bez njega i postavlja ciljeve iz ratova (napad, kontranapad kada je drzava jaca, odbrana granice, oslobadjanje, odbrana drzave) i pripremu napada kada premijer sprema rat.',
    paramSpecs: [
      flagSpec('enableGenerals', 'Ukljucuje generala na novim vojskama', true),
      flagSpec('attackWhenAggressor', 'Napada kada je drzava napadac', true),
      numberSpec('maxTerritoryPercent', 'Napad do % teritorije mete', 1, 100, 5, 30, '%'),
      numberSpec('reserveSharePercent', 'Rezerva pri odbrani drzave', 0, 80, 5, 20, '%'),
      flagSpec('liberate', 'Oslobadja okupirane gradove', true),
      flagSpec('counterAttack', 'Kontranapad kada je drzava jaca', true),
      numberSpec('counterAttackPercent', 'Kontranapad pri snazi bar', 100, 500, 10, 150, '% neprijatelja'),
      flagSpec('prepareForWar', 'Priprema napada kada premijer sprema rat', true)
    ]
  },
  {
    key: 'defense.airBases',
    label: 'Vazduhoplovne baze',
    summary: 'Gradi vazduhoplovnu bazu gdje granica nije pokrivena radijusom grada ili baze; placa iz nerasporedjenog dijela kase Vojska. Sa "samo prijetnja" u miru bira najgoreg susjeda (odnos <= -20 ili meta rata u pripremi).',
    paramSpecs: [
      flagSpec('onlyAtWar', 'Samo granica prema prijetnji', true),
      numberSpec('minUncoveredCells', 'Gradi kada je nepokriveno bar', 1, 100, 1, 3, 'celija'),
      numberSpec('maxPerTurn', 'Najvise baza po potezu', 1, 3, 1, 1)
    ]
  },
  {
    key: 'defense.armyBudgets',
    label: 'Raspodjela budzeta vojski',
    summary: 'Jednom u ciklusu i pri rebalansu dijeli priliv kase Vojska na vojske po zahtjevima (obavezno, popuna, rast) i prenosi visak nerasporedjenog.',
    paramSpecs: [
      numberSpec('cycleTurns', 'Ciklus raspodjele', 1, 12, 1, 4, 'poteza'),
      numberSpec('unassignedPercent', 'Najmanje nerasporedjeno', 0, 50, 1, 5, '%'),
      numberSpec('warWeight', 'Tezina vojske u ratu', 1, 5, 0.5, 3),
      numberSpec('attackWeight', 'Tezina vojske sa ciljem napada', 1, 5, 0.5, 2),
      flagSpec('rebalanceOnEvents', 'Rebalans pri ratu, novoj vojsci i manjku', true),
      flagSpec('transferSurplus', 'Prenosi visak nerasporedjenog vojskama', true)
    ]
  }
]);

const SPEC_BY_KEY = new Map(DEFENSE_OPTION_SPECS.map((spec) => [spec.key, spec]));

// Redoslijed u obracunu: vojska i generali prije baza, raspodjela na kraju (zna za novu vojsku i cijenu baze).
const DEFENSE_RUN_ORDER = Object.freeze(['defense.createArmy', 'defense.armyBalance', 'defense.generals', 'defense.airBases', 'defense.armyBudgets']);

function defaultDefenseParams(optionKey) {
  return defaultSpecParams(SPEC_BY_KEY.get(optionKey));
}

function normalizeDefenseParams(optionKey, params = {}) {
  return normalizeSpecParams(SPEC_BY_KEY.get(optionKey), params);
}

const DEFENSE_PARAM_LABELS = Object.freeze(collectParamLabels(DEFENSE_OPTION_SPECS));

export { DEFENSE_OPTION_SPECS, DEFENSE_PARAM_LABELS, DEFENSE_RUN_ORDER, defaultDefenseParams, normalizeDefenseParams };
