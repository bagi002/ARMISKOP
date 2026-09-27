import { LumpSumFields, ReparationFields, TributeFields } from './PeaceClauseEconomyFields';
import { ArmsLimitationFields, ConfederationFields, DisarmamentFields, NonAggressionFields } from './PeaceClauseSecurityFields';
import { DemilitarizedZoneFields, TerritoryFields, TerritoryRestorationFields } from './PeaceClauseTerritoryFields';

const FIELDS_BY_TYPE = {
  territory_transfer: TerritoryFields,
  territory_restoration: TerritoryRestorationFields,
  demilitarized_zone: DemilitarizedZoneFields,
  reparation: ReparationFields,
  lump_sum_payment: LumpSumFields,
  income_tribute: TributeFields,
  disarmament: DisarmamentFields,
  arms_limitation: ArmsLimitationFields,
  non_aggression: NonAggressionFields,
  confederation_withdrawal: ConfederationFields
};

// Parametri izabrane vrste odredbe (REQ-SW-141): svaka vrsta ima sopstvena, obavezna polja.
function PeaceClauseFields(props) {
  const Fields = FIELDS_BY_TYPE[props.draft.type];
  return Fields ? <Fields {...props} /> : null;
}

export default PeaceClauseFields;
