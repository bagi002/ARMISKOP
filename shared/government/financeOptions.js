import { collectParamLabels, flagSpec, numberSpec } from '../military/optionParamSpecs.js';

// Opcije mandata ministra finansija i ministra unutrasnjih poslova (REQ-SW-424, paket C).
const FINANCE_OPTION_SPECS = Object.freeze([
  {
    key: 'finance.forecast',
    label: 'Prognoza priliva',
    summary: 'Prognoza redovnih prihoda iz prosjeka zadnjih poteza i trenda; koriste je budzet premijera i ministar odbrane.',
    paramSpecs: [
      numberSpec('lookbackTurns', 'Prosjek zadnjih', 2, 12, 1, 6, 'poteza'),
      numberSpec('trendWeightPercent', 'Tezina trenda', 0, 100, 5, 50, '%')
    ]
  },
  {
    key: 'finance.transfers',
    label: 'Hitni prenos izmedju kasa',
    summary: 'Kada kasa ne pokriva obaveze sledeceg poteza, prebacuje manjak iz kase sa najvecim viskom.',
    paramSpecs: [
      numberSpec('maxDonorPercent', 'Najvise od stanja davaoca', 5, 100, 5, 25, '%'),
      numberSpec('donorKeepTurns', 'Davalac zadrzava obaveze za', 0, 12, 1, 2, 'poteza')
    ]
  },
  {
    key: 'finance.repay',
    label: 'Prijevremena otplata',
    summary: 'Kada je spoljna kasa iznad obaveza za zadati broj poteza, otplacuje ostatak duga sa najvecom kamatom.',
    paramSpecs: [
      numberSpec('surplusTurns', 'Spoljna kasa iznad obaveza za', 1, 40, 1, 8, 'poteza'),
      numberSpec('keepTurns', 'Posle otplate ostaju obaveze za', 0, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'finance.borrow',
    label: 'Uzimanje kredita',
    summary: 'Kada kase ne pokrivaju obaveze, trazi kredit od drzave sa najboljim odnosom i kamatom, inace od MMF-a.',
    paramSpecs: [
      numberSpec('coverTurns', 'Kase pokrivaju obaveze za', 1, 12, 1, 2, 'poteza'),
      numberSpec('maxIncomeTurns', 'Kredit najvise', 1, 20, 1, 4, 'poteza priliva'),
      numberSpec('maxDebtServicePercent', 'Rate najvise od priliva', 5, 100, 5, 30, '%'),
      numberSpec('minRelation', 'Zajmodavac sa odnosom bar', -100, 100, 5, 0),
      numberSpec('installmentCount', 'Broj rata', 2, 60, 1, 12),
      flagSpec('useImf', 'Bez zajmodavca predlaze MMF kredit', true),
      numberSpec('imfInterestPercent', 'Kamata MMF kredita', 0, 50, 1, 5, '%')
    ]
  },
  {
    key: 'finance.lend',
    label: 'Davanje kredita',
    summary: 'Kada spoljna kasa ima visak, nudi kredit drzavi sa odnosom bar 0 kojoj kase ne pokrivaju obaveze.',
    paramSpecs: [
      numberSpec('surplusTurns', 'Visak iznad obaveza za', 1, 40, 1, 4, 'poteza'),
      numberSpec('maxLendPercent', 'Najvise od viska', 5, 100, 5, 25, '%'),
      numberSpec('minRelation', 'Primalac sa odnosom bar', 0, 100, 5, 0),
      numberSpec('interestPercent', 'Kamata', 0, 100, 1, 8, '%'),
      numberSpec('installmentCount', 'Broj rata', 2, 60, 1, 12)
    ]
  }
]);

const INTERIOR_OPTION_SPECS = Object.freeze([
  {
    key: 'interior.successor',
    label: 'Izbor premijera',
    summary: 'Kada drzava nema premijera, imenuje inzenjera sa najvecom koordinacijom; bez lokalnog kandidata uzima iz iste konfederacije (prednost titularne nacionalnosti).',
    paramSpecs: [flagSpec('allowMinisters', 'Smije izabrati ministra sa druge funkcije', false)]
  },
  {
    key: 'interior.occupied',
    label: 'Okupirani gradovi',
    summary: 'Gradove koje drzimo a nisu zvanicno nasi upisuje u mandate ministara kao "Prvo ovdje", "Normalno" ili "Nikad".',
    paramSpecs: [
      numberSpec('prioritySharePercent', '"Prvo ovdje" od udjela nase nacionalnosti', 0, 100, 5, 50, '%'),
      numberSpec('excludeSharePercent', '"Nikad" ispod udjela', 0, 100, 5, 20, '%')
    ]
  },
  {
    key: 'interior.uprising',
    label: 'Ustanak vlade u egzilu',
    summary: 'Drzava u egzilu prvo gradi gerilu, pa pokrece ustanak u drzavi jurisdikcije kada meta ima dovoljno gradova iznad praga i procjena snage je povoljna.',
    paramSpecs: [
      numberSpec('minOwnPoints', 'Priprema: nasi vojni poeni bar', 0, 100000, 10, 1),
      numberSpec('minCities', 'Gradova iznad praga bar', 1, 20, 1, 2),
      numberSpec('minStrengthPercent', 'Nasi vojni poeni bar od mete', 0, 500, 5, 30, '%'),
      flagSpec('targetAtWarCounts', 'Meta u ratu je povoljna procjena', true)
    ]
  }
]);

const FINANCE_RUN_ORDER = Object.freeze(['finance.forecast', 'finance.transfers', 'finance.repay', 'finance.borrow', 'finance.lend']);
const INTERIOR_BEFORE_ORDER = Object.freeze(['interior.successor']);
const INTERIOR_AFTER_ORDER = Object.freeze(['interior.occupied', 'interior.uprising']);
const FINANCE_PARAM_LABELS = Object.freeze(collectParamLabels([...FINANCE_OPTION_SPECS, ...INTERIOR_OPTION_SPECS]));

export {
  FINANCE_OPTION_SPECS,
  FINANCE_PARAM_LABELS,
  FINANCE_RUN_ORDER,
  INTERIOR_AFTER_ORDER,
  INTERIOR_BEFORE_ORDER,
  INTERIOR_OPTION_SPECS
};
