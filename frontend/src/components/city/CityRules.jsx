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
  FACTORY_PROFIT_PER_WORKER,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_RATE,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP
} from '../../utils/economyEngine.js';
import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';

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
        <li>Prelaz sa nivoa L na L+1 trazi {FACTORY_XP_STEP} x L XP poena; nivo nema gornju granicu.</li>
        <li>
          Nivo 1 daje {formatPopulation(FACTORY_BASE_WORKERS)} radnih mesta; svaki XP poen nivoa dodaje {FACTORY_WORKERS_PER_XP} mesta.
        </li>
        <li>
          Profit je srazmeran popunjenosti: radnik donosi {formatEur(FACTORY_PROFIT_PER_WORKER)}, pa fabrika sa 600 od 1.000
          radnika daje 60% punog profita.
        </li>
        <li>Fabrika gubi {FACTORY_XP_DECAY_RATE * 100}% XP-a po potezu; XP poen kosta {formatEur(FACTORY_XP_POINT_COST)}.</li>
        <li>
          Prva fabrika u gradu kosta {formatEur(FACTORY_BUILD_COST)}, svaka sledeca{' '}
          {formatEur(FACTORY_BUILD_COST * FACTORY_BUILD_COST_STEP_RATIO)} vise.
        </li>
        <li>
          Inzenjeri: racionalizacija (manje radnih mesta za pun profit - kad nema dovoljno ljudi, isti radnici
          popunjavaju veci deo fabrike), produktivnost (profit), razvoj (jeftiniji XP), odrzavanje (sporiji pad).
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
          Prvi univerzitet u gradu kosta {formatEur(UNIVERSITY_BUILD_COST)}, svaki sledeci {UNIVERSITY_BUILD_COST_STEP_RATIO * 100}% vise.
        </li>
        <li>XP poen {formatEur(UNIVERSITY_XP_POINT_COST)}, pad {UNIVERSITY_XP_DECAY_RATE * 100}% po potezu, nivo bez granice.</li>
        <li>Odrzavanje 2.500 + 1.500 x nivo EUR po potezu placa se i kad je budzet prazan.</li>
        <li>Ocekivano 0,2 x nivo^0,8 inzenjera po potezu; pocetni nivo raste sa nivoom univerziteta.</li>
        <li>Inzenjer radi 40 poteza za drzavu univerziteta i sam bira fabriku; iz siromasnih drzava odlazi u bogatije.</li>
        <li>U okupiranom gradu univerzitet je zatvoren: bez odrzavanja i diplomaca, XP i dalje opada.</li>
      </ul>
    </RulesPopover>
  );
}

export { FactoryRules, UniversityRules };
