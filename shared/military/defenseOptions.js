import { collectParamLabels, defaultSpecParams, flagSpec, normalizeSpecParams, numberSpec } from './optionParamSpecs.js';

// Opcije mandata ministra odbrane (REQ-SW-403).
const DEFENSE_OPTION_SPECS = Object.freeze([
  {
    key: 'defense.createArmy',
    label: 'Pravljenje vojske',
    summary: 'Pravi vojsku kada država nema nijednu ili kada front prema neprijatelju nije pokriven, a scenario mape predviđa još vojski.',
    paramSpecs: [
      numberSpec('maxArmies', 'Najviše vojski države', 1, 10, 1, 4),
      flagSpec('coverFronts', 'Nova vojska za nepokriven front', true)
    ]
  },
  {
    key: 'defense.armyBalance',
    label: 'Raspored jedinica između vojski',
    summary: 'Prebacuje slobodne jedinice iz vojske sa najviše jedinica u vojsku koja ih ima premalo; u miru briše praznu vojsku (novac vojske prelazi u drugu vojsku).',
    paramSpecs: [
      flagSpec('moveUnits', 'Prebacuje jedinice u slabu vojsku', true),
      numberSpec('minUnits', 'Vojska treba bar', 1, 20, 1, 2, 'jedinica'),
      numberSpec('donorKeepUnits', 'Davalac zadržava bar', 1, 30, 1, 4, 'jedinica'),
      flagSpec('deleteEmpty', 'U miru briše praznu vojsku', true)
    ]
  },
  {
    key: 'defense.generals',
    label: 'Generali i ciljevi',
    summary: 'Uključuje generala na vojskama bez njega i postavlja ciljeve iz ratova (napad, kontranapad kada je država jača, odbrana granice, oslobađanje, odbrana države) i pripremu napada kada premijer sprema rat.',
    paramSpecs: [
      flagSpec('enableGenerals', 'Uključuje generala na novim vojskama', true),
      flagSpec('attackWhenAggressor', 'Napada kada je država napadač', true),
      numberSpec('maxTerritoryPercent', 'Napad do % teritorije mete', 1, 100, 5, 30, '%'),
      numberSpec('reserveSharePercent', 'Rezerva pri odbrani države', 0, 80, 5, 20, '%'),
      flagSpec('liberate', 'Oslobađa okupirane gradove', true),
      flagSpec('counterAttack', 'Kontranapad kada je država jača', true),
      numberSpec('counterAttackPercent', 'Kontranapad pri snazi bar', 100, 500, 10, 150, '% neprijatelja'),
      flagSpec('prepareForWar', 'Priprema napada kada premijer sprema rat', true)
    ]
  },
  {
    key: 'defense.airBases',
    label: 'Vazduhoplovne baze',
    summary: 'Gradi vazduhoplovnu bazu gdje granica nije pokrivena radijusom grada ili baze; plaća iz neraspoređenog dijela kase Vojska. Sa "samo prijetnja" u miru bira najgoreg susjeda (odnos <= -20 ili meta rata u pripremi).',
    paramSpecs: [
      flagSpec('onlyAtWar', 'Samo granica prema prijetnji', true),
      numberSpec('minUncoveredCells', 'Gradi kada je nepokriveno bar', 1, 100, 1, 3, 'celija'),
      numberSpec('maxPerTurn', 'Najviše baza po potezu', 1, 3, 1, 1)
    ]
  },
  {
    key: 'defense.reform',
    label: 'Reforma vojske',
    summary: 'U miru rasformira najslabije jedinice kad ih država ne može popuniti za godinu dana ili kad je vojska veća od snage koju je odobrio premijer, i njihovim naoružanjem popunjava ostale. Zastarjelo prodaje državama kojima treba, a veličinu i sastav novih jedinica prilagođava dobu (1940–60, 1980–2000, 2000–2020).',
    paramSpecs: [
      flagSpec('disband', 'Rasformira slabe jedinice', true),
      flagSpec('sellObsolete', 'Prodaje zastarjelo drugim državama', true),
      numberSpec('obsoletePercent', 'Zastarjelo ispod', 10, 90, 5, 55, '% poena najbolje ponude'),
      flagSpec('periodOrganization', 'Organizacija vojske po dobu', true)
    ]
  },
  {
    key: 'defense.armyBudgets',
    label: 'Raspodjela budžeta vojski',
    summary: 'Jednom u ciklusu i pri rebalansu dijeli priliv kase Vojska na vojske po zahtjevima (obavezno, popuna, rast) i prenosi višak neraspoređenog.',
    paramSpecs: [
      numberSpec('cycleTurns', 'Ciklus raspodjele', 1, 12, 1, 4, 'poteza'),
      numberSpec('unassignedPercent', 'Najmanje neraspoređeno', 0, 50, 1, 5, '%'),
      numberSpec('warWeight', 'Težina vojske u ratu', 1, 5, 0.5, 3),
      numberSpec('attackWeight', 'Težina vojske sa ciljem napada', 1, 5, 0.5, 2),
      flagSpec('rebalanceOnEvents', 'Rebalans pri ratu, novoj vojsci i manjku', true),
      flagSpec('transferSurplus', 'Prenosi višak neraspoređenog vojskama', true)
    ]
  }
]);

const SPEC_BY_KEY = new Map(DEFENSE_OPTION_SPECS.map((spec) => [spec.key, spec]));

// Redoslijed u obracunu: vojska i generali prije baza i reforme, raspodjela na kraju (zna za novu vojsku, cijenu baze i
// rasformirane jedinice).
const DEFENSE_RUN_ORDER = Object.freeze(['defense.createArmy', 'defense.armyBalance', 'defense.generals', 'defense.airBases', 'defense.reform', 'defense.armyBudgets']);

function defaultDefenseParams(optionKey) {
  return defaultSpecParams(SPEC_BY_KEY.get(optionKey));
}

function normalizeDefenseParams(optionKey, params = {}) {
  return normalizeSpecParams(SPEC_BY_KEY.get(optionKey), params);
}

const DEFENSE_PARAM_LABELS = Object.freeze(collectParamLabels(DEFENSE_OPTION_SPECS));

export { DEFENSE_OPTION_SPECS, DEFENSE_PARAM_LABELS, DEFENSE_RUN_ORDER, defaultDefenseParams, normalizeDefenseParams };
