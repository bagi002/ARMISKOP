import AdmitConfederationMemberCard from '../confederation/AdmitConfederationMemberCard';
import AssignTerritoryCard from '../confederation/AssignTerritoryCard';
import IndependenceActions from '../confederation/IndependenceActions';
import FoundCityCard from './FoundCityCard';

// Igracke teritorijalne akcije ostaju dostupne kada je Upravljanje sakriveno.
function StateTerritoryDecisions({ simulationId, state, onRefresh }) {
  return <div className="state-section-columns">
    <FoundCityCard simulationId={simulationId} stateId={state.id} onDone={onRefresh} />
    {state.isConfederation && state.canInvestMembers ? <>
      <AdmitConfederationMemberCard simulationId={simulationId} stateId={state.id} onDone={onRefresh} />
      <AssignTerritoryCard simulationId={simulationId} confederationStateId={state.id} members={state.members ?? []} onDone={onRefresh} />
    </> : null}
    <IndependenceActions simulationId={simulationId} state={state} canManage onDone={onRefresh} />
  </div>;
}

export default StateTerritoryDecisions;
