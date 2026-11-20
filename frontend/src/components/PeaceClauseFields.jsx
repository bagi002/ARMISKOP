import { LumpSumFields, ReparationFields, TributeFields } from './PeaceClauseEconomyFields';
import {
  ArmsLimitationFields, ConfederationFields, ConfederationTerritoryAssignFields, DisarmamentFields, NonAggressionFields
} from './PeaceClauseSecurityFields';
import { DemilitarizedZoneFields, TerritoryFields, TerritoryRestorationFields } from './PeaceClauseTerritoryFields';
import StateRestorationFields from './PeaceClauseRestorationFields';

const FIELDS_BY_TYPE = {
  territory_transfer: TerritoryFields,
  territory_restoration: TerritoryRestorationFields,
  state_restoration: StateRestorationFields,
  demilitarized_zone: DemilitarizedZoneFields,
  reparation: ReparationFields,
  lump_sum_payment: LumpSumFields,
  income_tribute: TributeFields,
  disarmament: DisarmamentFields,
  arms_limitation: ArmsLimitationFields,
  non_aggression: NonAggressionFields,
  confederation_withdrawal: ConfederationFields,
  confederation_territory_assign: ConfederationTerritoryAssignFields
};

// Parametri izabrane vrste odredbe (REQ-SW-141): svaka vrsta ima sopstvena, obavezna polja.
function PeaceClauseFields(props) {
  const Fields = FIELDS_BY_TYPE[props.draft.type];
  return Fields ? <Fields {...props} /> : null;
}

export default PeaceClauseFields;
