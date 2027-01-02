import {
  UNIVERSITY_BUILD_COST,
  UNIVERSITY_BUILD_COST_STEP_RATIO,
  UNIVERSITY_XP_DECAY_RATE,
  UNIVERSITY_XP_POINT_COST
} from '../../../../shared/education/index.js';
import {
  FACTORY_BASE_WORKERS,
  FACTORY_BUILD_COST,
  FACTORY_BUILD_COST_STEP_RATIO,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_RATE,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP,
  resolveFactoryWorkerProfit
} from '../../utils/economyEngine.js';
import { formatEur, formatPopulation, formatWorkerProfit } from '../../utils/cityEconomyUi';

// Objašnjenja pravila, prikazana na zahtjev u detalju fabrike i univerziteta (REQ-SW-1581).
function FactoryRules() {
  return (
    <ul>
      <li>Prelaz sa nivoa L na L+1 traži {FACTORY_XP_STEP} x L XP poena; nivo nema gornju granicu.</li>
      <li>
        Nivo 1 daje {formatPopulation(FACTORY_BASE_WORKERS)} radnih mjesta; svaki XP poen nivoa dodaje {FACTORY_WORKERS_PER_XP} mjesta.
      </li>
      <li>
        Što je nivo viši, radnik donosi više: {[1, 5, 10, 20].map((level) => (
          `${formatWorkerProfit(resolveFactoryWorkerProfit(level))} na nivou ${level}`)).join(', ')}. Razlika je najveća na prvim nivoima, a rast nema gornju granicu.
      </li>
      <li>Profit je srazmjeran popunjenosti: fabrika sa 600 od 1.000 radnika daje 60% punog profita.</li>
      <li>
        Kad u gradu nema dovoljno ljudi, dijele se svim fabrikama srazmjerno mjestima, pa nova mala fabrika uzima radnike većoj.
      </li>
      <li>Fabrika gubi {FACTORY_XP_DECAY_RATE * 100}% XP-a po potezu; XP poen košta {formatEur(FACTORY_XP_POINT_COST)}.</li>
      <li>
        Prva fabrika u gradu košta {formatEur(FACTORY_BUILD_COST)}, svaka sljedeća{' '}
        {formatEur(FACTORY_BUILD_COST * FACTORY_BUILD_COST_STEP_RATIO)} više.
      </li>
      <li>
        Inženjeri: racionalizacija (manje radnih mjesta za pun profit - kad nema dovoljno ljudi, isti radnici
        popunjavaju veći dio fabrike), produktivnost (profit), razvoj (jeftiniji XP), održavanje (sporiji pad).
      </li>
    </ul>
  );
}

function UniversityRules() {
  return (
    <ul>
      <li>
        Prvi univerzitet u gradu košta {formatEur(UNIVERSITY_BUILD_COST)}, svaki sljedeći {UNIVERSITY_BUILD_COST_STEP_RATIO * 100}% više.
      </li>
      <li>XP poen {formatEur(UNIVERSITY_XP_POINT_COST)}, pad {UNIVERSITY_XP_DECAY_RATE * 100}% po potezu, nivo bez granice.</li>
      <li>Održavanje 2.500 + 1.500 x nivo EUR po potezu plaća se i kad je budžet prazan.</li>
      <li>Očekivano 0,2 x nivo^0,8 inženjera po potezu; početni nivo raste sa nivoom univerziteta.</li>
      <li>Inženjer radi 40 poteza, sam bira posao (najviše gleda koliko bi tu donio) i sam ga mijenja; iz siromašnih država odlazi u bogatije.</li>
      <li>U okupiranom gradu univerzitet je zatvoren: bez održavanja i diplomaca, XP i dalje opada.</li>
    </ul>
  );
}

const FACTORY_EXPLANATIONS = Object.freeze([{ title: 'Kako rade fabrike', body: <FactoryRules /> }]);
const UNIVERSITY_EXPLANATIONS = Object.freeze([{ title: 'Kako rade univerziteti', body: <UniversityRules /> }]);

function ScienceRules() {
  return (
    <>
      <p>Istraživač daje nivo^0,75 poena po potezu, a van struke 60 % od toga. Znanje zastarijeva 1 % po potezu, pa nivo drže samo ljudi.</p>
      <p>Od nivoa 8 svaki sljedeći nivo je još 35 % skuplji. Ko zaostaje za najboljom državom uči 30 % brže po nivou razlike.</p>
      <p>Centar ima 3 mjesta po nivou, ne može preći nivo univerziteta i gubi 1,5 % XP-a po potezu. Inženjeri sami biraju hoće li u njemu raditi.</p>
    </>
  );
}

const SCIENCE_EXPLANATIONS = Object.freeze([{ title: 'Kako radi naučni centar', body: <ScienceRules /> }]);

export { FACTORY_EXPLANATIONS, SCIENCE_EXPLANATIONS, UNIVERSITY_EXPLANATIONS };
