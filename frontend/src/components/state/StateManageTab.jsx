import StateBulkActionsPanel from '../StateBulkActionsPanel';
import StateCapitalPicker from '../StateCapitalPicker';
import AdmitConfederationMemberCard from '../confederation/AdmitConfederationMemberCard';
import AssignTerritoryCard from '../confederation/AssignTerritoryCard';
import ConfederationDissolutionCard from '../confederation/ConfederationDissolutionCard';
import IndependenceActions from '../confederation/IndependenceActions';
import DashCard from './DashCard';
import FoundCityCard from './FoundCityCard';
import PeacekeepingContributeCard from './PeacekeepingContributeCard';
import { GameButton } from '../ui';


// Kartica "Upravljanje": grupna ulaganja levo, glavni grad i podaci drzave desno; "Uredi drzavu" samo uz GM alate (REQ-SW-621).
function StateManageTab({
  simulationId, record, busyAction, onInvestInfrastructure, onInvestFactories, onChangeCapital, onEdit, isOpeningEditor, onRefresh
}) {
  const { state, cities, factories, limits, armies = [] } = record;
  // Konfederacija ima canInvestMembers, ne canManage — admin akcije (primi clanicu, formiraj republiku) idu preko toga.
  const canAdminConfederation = Boolean(state.isConfederation && state.canInvestMembers);
  const canFoundCity = Boolean(!state.isUnEntity && (state.canManage || state.canInvestMembers));
  const canPeacekeeping = Boolean(!state.isUnEntity && state.canManage);
  return (
    <div className="state-manage-grid">
      <div className="state-manage-main">
        {state.canManage || state.canInvestMembers ? (
          <StateBulkActionsPanel
            state={state}
            cities={cities}
            factories={factories}
            limits={limits}
            busyAction={busyAction}
            onInvestInfrastructure={onInvestInfrastructure}
            onInvestFactories={onInvestFactories}
          />
        ) : (
          <DashCard title="Konfederacija">
            <p className="ui-muted">Gradove i fabrike vode republike clanice; konfederacija bira samo svoj glavni grad.</p>
          </DashCard>
        )}
        {canFoundCity ? (
          <FoundCityCard simulationId={simulationId} stateId={state.id} onDone={onRefresh} />
        ) : null}
        {canAdminConfederation ? (
          <AdmitConfederationMemberCard
            simulationId={simulationId}
            stateId={state.id}
            onDone={onRefresh}
          />
        ) : null}
        {canAdminConfederation ? (
          <AssignTerritoryCard
            simulationId={simulationId}
            confederationStateId={state.id}
            members={state.members ?? []}
            onDone={onRefresh}
          />
        ) : null}
        {state.canManage && !state.isUnEntity && !state.isConfederation ? (
          <ConfederationDissolutionCard key={state.id} simulationId={simulationId} state={state} onDone={onRefresh} />
        ) : null}
        <IndependenceActions
          simulationId={simulationId}
          state={state}
          canManage={Boolean(state.canManage || canAdminConfederation)}
          onDone={onRefresh}
        />
        {canPeacekeeping ? (
          <PeacekeepingContributeCard
            simulationId={simulationId}
            stateId={state.id}
            armies={armies}
            canManage={canPeacekeeping}
            onDone={onRefresh}
          />
        ) : null}
      </div>
      <div className="state-manage-side">
        <DashCard title={state.isConfederation ? 'Glavni grad konfederacije' : 'Glavni grad'} meta="bez troska">
          {cities.length > 1 ? (
            <StateCapitalPicker cities={cities} isBusy={busyAction === 'capital'} onChange={onChangeCapital} />
          ) : (
            <p className="ui-muted">Drzava ima samo jedan grad, pa je on glavni grad.</p>
          )}
        </DashCard>
        {onEdit ? (
          <DashCard title="Podaci drzave">
            <p className="ui-muted">Ime, boja na mapi, tip drzave i clanice konfederacije.</p>
            <GameButton onClick={onEdit} disabled={isOpeningEditor}>
              {isOpeningEditor ? 'Ucitavanje...' : '✎ Uredi drzavu'}
            </GameButton>
          </DashCard>
        ) : null}
      </div>
    </div>
  );
}

export default StateManageTab;
