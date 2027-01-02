import {
  DEVELOPMENT_COMPANY_BUILD_COST,
  DEVELOPMENT_COMPANY_BUILD_COST_STEP_RATIO,
  DEVELOPMENT_COMPANY_SEATS_PER_LEVEL,
  DEVELOPMENT_COMPANY_XP_POINT_COST,
  OFF_PROFESSION_FACTOR
} from '../../../../shared/economy/developmentCompanyPolicy.js';
import { formatEur } from '../../utils/cityEconomyUi';

function DevelopmentRules() {
  return (
    <ul>
      <li>Razvojna kompanija se otvara u gradu sa univerzitetom i zapošljava samo inženjere: {DEVELOPMENT_COMPANY_SEATS_PER_LEVEL} mjesta po nivou.</li>
      <li>Inženjer donosi više što su viši nivo kompanije i njegov nivo; van svoje struke radi sa {OFF_PROFESSION_FACTOR * 100}% učinka.</li>
      <li>Nivoi traže iste XP poene kao kod fabrike, a XP opada 1,5% po potezu; poen košta {formatEur(DEVELOPMENT_COMPANY_XP_POINT_COST)}.</li>
      <li>
        Prva u gradu košta {formatEur(DEVELOPMENT_COMPANY_BUILD_COST)}, svaka sljedeća{' '}
        {formatEur(DEVELOPMENT_COMPANY_BUILD_COST * DEVELOPMENT_COMPANY_BUILD_COST_STEP_RATIO)} više.
      </li>
      <li>Vrste se otvaraju sa nivoom grane nauke države. Neke daju i posebnu korist, koja raste sa nivoom i ima gornju granicu.</li>
      <li>Razvojne kompanije nisu proizvođači oružja: modeli naoružanja i njihova tehnologija ostaju kod „Kompanija“ iz menija.</li>
      <li>U okupiranom gradu ne radi. Prazna kompanija ne donosi ništa, a i dalje opada.</li>
    </ul>
  );
}

const DEVELOPMENT_EXPLANATIONS = Object.freeze([{ title: 'Kako rade razvojne kompanije', body: <DevelopmentRules /> }]);

export { DEVELOPMENT_EXPLANATIONS };
