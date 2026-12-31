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
  FACTORY_LEVEL_PROFIT_MAX,
  FACTORY_PROFIT_PER_WORKER,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_RATE,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP,
  resolveFactoryWorkerProfit
} from '../../utils/economyEngine.js';
import { formatEur, formatPopulation, formatWorkerProfit } from '../../utils/cityEconomyUi';

// Pravila u sklopivom oblacicu "?" na traci kartice; ne zauzimaju mesto dok se ne otvore.
function RulesPopover({ label, children }) {
  return (
    <details className="rules-popover">
      <summary title={label}><span aria-hidden="true">?</span> {label}</summary>
      <div className="rules-popover-body">{children}</div>
    </details>
  );
}

function FactoryRules() {
  return (
    <RulesPopover label="Kako rade fabrike">
      <ul>
        <li>Prelaz sa nivoa L na L+1 traži {FACTORY_XP_STEP} x L XP poena; nivo nema gornju granicu.</li>
        <li>
          Nivo 1 daje {formatPopulation(FACTORY_BASE_WORKERS)} radnih mjesta; svaki XP poen nivoa dodaje {FACTORY_WORKERS_PER_XP} mjesta.
        </li>
        <li>
          Što je nivo viši, radnik donosi više: {[1, 5, 10, 20].map((level) => (
            `${formatWorkerProfit(resolveFactoryWorkerProfit(level))} na nivou ${level}`)).join(', ')}, a nikad više od{' '}
          {formatWorkerProfit(FACTORY_PROFIT_PER_WORKER * (1 + FACTORY_LEVEL_PROFIT_MAX))}.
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
    </RulesPopover>
  );
}

function UniversityRules() {
  return (
    <RulesPopover label="Kako rade univerziteti">
      <ul>
        <li>
          Prvi univerzitet u gradu košta {formatEur(UNIVERSITY_BUILD_COST)}, svaki sljedeći {UNIVERSITY_BUILD_COST_STEP_RATIO * 100}% više.
        </li>
        <li>XP poen {formatEur(UNIVERSITY_XP_POINT_COST)}, pad {UNIVERSITY_XP_DECAY_RATE * 100}% po potezu, nivo bez granice.</li>
        <li>Održavanje 2.500 + 1.500 x nivo EUR po potezu plaća se i kad je budžet prazan.</li>
        <li>Očekivano 0,2 x nivo^0,8 inženjera po potezu; početni nivo raste sa nivoom univerziteta.</li>
        <li>Inženjer radi 40 poteza za državu univerziteta i sam bira fabriku; iz siromašnih država odlazi u bogatije.</li>
        <li>U okupiranom gradu univerzitet je zatvoren: bez održavanja i diplomaca, XP i dalje opada.</li>
      </ul>
    </RulesPopover>
  );
}

export { FactoryRules, UniversityRules };
