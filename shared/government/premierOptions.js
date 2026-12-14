import { collectParamLabels, defaultSpecParams, flagSpec, normalizeSpecParams, numberSpec } from '../military/optionParamSpecs.js';

// Opcije mandata premijera (REQ-SW-410): budzet, imenovanja, profil i ministri (paket B), rat i mir (paket F).
const PREMIER_OPTION_SPECS = Object.freeze([
  {
    key: 'premier.appoint',
    label: 'Imenovanje ministara',
    summary: 'Popunjava prazna ministarstva najboljim inzenjerom drzave (bez lokalnih: iz konfederacije) i u rekonstrukciji mijenja najmanje dva ministra znatno boljim kandidatima.',
    paramSpecs: [
      flagSpec('fillEmpty', 'Popunjava prazna ministarstva', true),
      flagSpec('replaceBetter', 'Rekonstruiše vladu s boljim kandidatima', true),
      numberSpec('minGainPercent', 'Zamjena kada je kandidat bolji bar', 5, 200, 5, 25, '%'),
      numberSpec('minTurnsInPost', 'Ministar na funkciji bar', 1, 20, 1, 4, 'poteza')
    ]
  },
  {
    key: 'premier.strategy',
    label: 'Strateski profil',
    summary: 'U ratu ili sa okupiranim gradom prelazi na Militaristicki profil; posle dugog mira vraca profil koji je izabrao GM.',
    paramSpecs: [
      numberSpec('calmTurns', 'Povratak profila posle mirnih', 1, 40, 1, 8, 'poteza'),
      numberSpec('relationFloor', 'Susjed ne smije imati odnos ispod', -100, 0, 5, -50)
    ]
  },
  {
    key: 'premier.budget',
    label: 'Budzet vlade',
    summary: 'Jednom u ciklusu i vanredno (rat, mir, manjak, pad glavnog grada, UN, nove obaveze, novi premijer) skuplja predloge ministara i odredjuje procente kasa po profilu.',
    paramSpecs: [
      numberSpec('cycleTurns', 'Ciklus budzeta', 1, 12, 1, 4, 'poteza'),
      flagSpec('rebalanceOnEvents', 'Vanredni ciklus pri okidacima', true)
    ]
  },
  {
    key: 'premier.tuneMinisters',
    label: 'Podesava mandate ministara',
    summary: 'Kod ministara kojima je dozvoljeno ("Premijer smije mijenjati") podesava parametre vec ukljucenih opcija prema profilu; ne pali nove AI opcije.',
    paramSpecs: [
      flagSpec('tuneByProfile', 'Podesava po profilu', true)
    ]
  },
  {
    key: 'premier.war',
    label: 'Predlog objave rata',
    summary: 'Racuna ratnu napetost prema susjedima i susjedima saveznika (slabija vojska i saveznici mete je smanjuju); kada je visoka, uz slucajni faktor odlucuje o ratu, ministar odbrane zadati broj poteza priprema vojsku na granici, pa predlaze rat koji GM potvrdjuje (ili ga sam objavljuje). Moze uci u tudji rat na strani prijatelja kada ta strana nije slabija.',
    needsConfirmation: true,
    paramSpecs: [
      numberSpec('minTension', 'Prag napetosti', 0, 100, 5, 40),
      numberSpec('chancePercent', 'Najveca sansa po potezu', 0, 100, 1, 25, '%'),
      numberSpec('prepareTurns', 'Priprema vojske prije objave', 0, 8, 1, 2, 'poteza'),
      flagSpec('autoDeclare', 'Objavljuje rat bez potvrde GM-a', false),
      flagSpec('joinWars', 'Ulazi u tudji rat na strani prijatelja', false),
      numberSpec('joinRelation', 'Prijatelj sa odnosom bar', -100, 100, 5, 70),
      numberSpec('joinStrengthPercent', 'Strana prijatelja sa nama ima bar', 50, 300, 10, 100, '% snage protivnika')
    ]
  },
  {
    key: 'premier.peace',
    label: 'Trazenje i prihvatanje mira',
    summary: 'Kada je rat izgubljen nudi prekid vatre onome ko drzi najvise nase teritorije; kada protivnik gubi rat nudi mir "zadrzi okupirano"; kada front miruje ili rat predugo traje nudi prekid vatre. Odgovara na ponude mira koje stignu drzavi.',
    paramSpecs: [
      numberSpec('losingTurns', 'Gubi teritoriju zaredom', 1, 20, 1, 4, 'poteza'),
      numberSpec('lostTerritoryPercent', 'Ili izgubio od pocetka rata', 1, 100, 1, 20, '%'),
      numberSpec('ceasefireTurns', 'Trajanje prekida vatre', 1, 40, 1, 8, 'poteza'),
      flagSpec('answerOffers', 'Sam odgovara na ponude mira', true),
      numberSpec('stalemateTurns', 'Pat: front miruje (0 = iskljuceno)', 0, 40, 1, 8, 'poteza'),
      numberSpec('exhaustionTurns', 'Iscrpljenost: rat traje (0 = iskljuceno)', 0, 100, 1, 24, 'poteza'),
      flagSpec('offerVictoryPeace', 'Pobjednik nudi mir "zadrzi okupirano"', true),
      numberSpec('victoryReparationsPercent', 'Reparacije u ponudi pobjednika', 0, 50, 1, 0, '%')
    ]
  }
]);

const SPEC_BY_KEY = new Map(PREMIER_OPTION_SPECS.map((spec) => [spec.key, spec]));

// Prije ministra odbrane i generala (budzet zna za novu vladu, profil i ukljucene mandate ministara); rat i mir posle generala.
const PREMIER_BEFORE_ORDER = Object.freeze(['premier.appoint', 'premier.strategy', 'premier.tuneMinisters', 'premier.budget']);
const PREMIER_AFTER_ORDER = Object.freeze(['premier.war', 'premier.peace']);
const PREMIER_RUN_ORDER = Object.freeze([...PREMIER_BEFORE_ORDER, ...PREMIER_AFTER_ORDER]);

function defaultPremierParams(optionKey) {
  return defaultSpecParams(SPEC_BY_KEY.get(optionKey));
}

function normalizePremierParams(optionKey, params = {}) {
  return normalizeSpecParams(SPEC_BY_KEY.get(optionKey), params);
}

const PREMIER_PARAM_LABELS = Object.freeze(collectParamLabels(PREMIER_OPTION_SPECS));

export {
  PREMIER_AFTER_ORDER,
  PREMIER_BEFORE_ORDER,
  PREMIER_OPTION_SPECS,
  PREMIER_PARAM_LABELS,
  PREMIER_RUN_ORDER,
  defaultPremierParams,
  normalizePremierParams
};
