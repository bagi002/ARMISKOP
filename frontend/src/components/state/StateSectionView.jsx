import StateArmyPanel from '../StateArmyPanel';
import StateUprisingPanel from '../StateUprisingPanel';
import StateGuerrillaPanel from '../StateGuerrillaPanel';
import StateDefenseDesk from '../government/defense/StateDefenseDesk';
import { GameButton } from '../ui';
import StateGovernmentTab from '../government/StateGovernmentTab';
import StateRelationsTab from '../diplomacy/StateRelationsTab';
import ConfederationDissolutionCard from '../confederation/ConfederationDissolutionCard';
import AlliedDeploymentsCard from './AlliedDeploymentsCard';
import PeacekeepingContributeCard from './PeacekeepingContributeCard';
import StateEconomyTab from './StateEconomyTab';
import StateManageTab from './StateManageTab';
import StateOverviewTab from './StateOverviewTab';
import StatePeopleTab from './StatePeopleTab';
import StateScienceTab from './StateScienceTab';
import StateTerritoryDesk from './StateTerritoryDesk';

// Izvještaji bez svog rasporeda ploča dobijaju zajedničku ploču sa listanjem.
const REPORT_SECTIONS = Object.freeze(['uprising', 'science', 'manage', 'armies']);

function renderContent(sectionKey, props) {
  const { simulationId, stateId, record, finances, statistics, summary, summaryError, summaryLoading, isMine, manage } = props;
  const { state, armies, armyCategories, armyPoints, armySoldiers, armyFormationSoldiers } = record;
  const showMembers = state.isConfederation;
  switch (sectionKey) {
    case 'uprising':
      return (
        <>
          <StateUprisingPanel simulationId={simulationId} state={state} />
          <StateGuerrillaPanel simulationId={simulationId} state={state} />
        </>
      );
    case 'economy': return <StateEconomyTab simulationId={simulationId} stateId={stateId} finances={finances} statistics={statistics} state={state} simulation={record.simulation} />;
    case 'defense':
      return (
        <StateDefenseDesk simulationId={simulationId} stateId={stateId} finances={finances} abroad={!state.isUnEntity && state.canManage ? (
          <>
            <PeacekeepingContributeCard simulationId={simulationId} stateId={state.id} armies={armies} canManage={state.canManage} onDone={manage.onRefresh} />
            <AlliedDeploymentsCard simulationId={simulationId} stateId={state.id} onDone={manage.onRefresh} />
          </>
        ) : null} />
      );
    case 'government': return <StateGovernmentTab simulationId={simulationId} stateId={stateId} />;
    case 'people': return <StatePeopleTab simulationId={simulationId} record={record} statistics={statistics} />;
    case 'science': return <StateScienceTab simulationId={simulationId} state={state} />;
    case 'manage': return props.canManage ? <StateManageTab simulationId={simulationId} record={record} {...manage} /> : null;
    case 'armies':
      return (
        <>
          {props.defenseLink ? <GameButton size="small" to={props.defenseLink}>Otvori Ministarstvo odbrane</GameButton> : null}
          <StateArmyPanel simulationId={simulationId} stateId={stateId} armies={armies} armyCategories={armyCategories} armyPoints={armyPoints}
            armySoldiers={armySoldiers} armyFormationSoldiers={armyFormationSoldiers} showState={showMembers} showBudgets={!state.isUnEntity}>
            {!state.isUnEntity && state.canManage ? <PeacekeepingContributeCard simulationId={simulationId} stateId={state.id}
              armies={armies} canManage={state.canManage} onDone={manage.onRefresh} /> : null}
            {!state.isUnEntity && state.canManage ? <AlliedDeploymentsCard simulationId={simulationId} stateId={state.id} onDone={manage.onRefresh} /> : null}
          </StateArmyPanel>
        </>
      );
    case 'relations':
      return (
        <StateRelationsTab simulationId={simulationId} stateId={stateId}
          dissolution={(isMine || props.canUseGmTools) && state.canManage && !state.isConfederation && !state.isUnEntity ? (
            <ConfederationDissolutionCard key={state.id} simulationId={simulationId} state={state} simulation={record.simulation} onDone={manage.onRefresh} />
          ) : null} />
      );
    default:
      return (
        <StateOverviewTab simulationId={simulationId} record={record} finances={finances} statistics={statistics}
          summary={summary} summaryError={summaryError} summaryLoading={summaryLoading} isMine={isMine} onOpenSection={props.onOpenSection} />
      );
  }
}

// Sadržaj izabrane sekcije u zajedničkom okviru (REQ-SW-621, REQ-SW-956). Naslov sekcije je aktivna stavka navigacije,
// pa je h2 samo za čitač ekrana; iznad sadržaja stoji samo upozorenje sekcije (REQ-SW-1285).
function StateSectionView({ section, ...props }) {
  const content = ['cities', 'factories'].includes(section.key)
    ? <StateTerritoryDesk {...props} activeKey={section.key} /> : renderContent(section.key, props);
  return (
    <section className="sc-section" aria-labelledby={`sc-section-${section.key}`}>
      <div className="sc-section-head">
        <h2 id={`sc-section-${section.key}`} className="visually-hidden">{section.label}</h2>
        {section.alert && section.key !== 'overview' ? <p className="is-alert">! {section.alert}</p> : null}
      </div>
      {REPORT_SECTIONS.includes(section.key) ? <div className="ks-plate ks-state-report ks-scroll">{content}</div> : content}
    </section>
  );
}

export default StateSectionView;
