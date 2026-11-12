import StateAlertsPanel from './StateAlertsPanel';
import StateCitiesSnapshot from './StateCitiesSnapshot';
import StateEconomyPanel from './StateEconomyPanel';
import StateEducationSummary from './StateEducationSummary';
import StateQuickActions from './StateQuickActions';
import StateVitals from './StateVitals';

// Kartica "Pregled" staje na jedan ekran: 4 pokazatelja, paznja + brze akcije, tri kratke kartice (REQ-SW-259).
function StateOverviewTab({ simulationId, record, canManage, onOpenTab }) {
  const { state, cities, education, armies, armyCategories, armyPoints } = record;
  return (
    <div className="state-dashboard">
      <StateVitals state={state} knowledge={education?.knowledge} armies={armies} armyPoints={armyPoints} armyCategories={armyCategories} onOpenTab={onOpenTab} />
      <div className="state-overview-row is-wide">
        <StateAlertsPanel simulationId={simulationId} state={state} education={education} onOpenTab={onOpenTab} />
        <StateQuickActions simulationId={simulationId} state={state} canManage={canManage} onOpenTab={onOpenTab} />
      </div>
      <div className="state-overview-row">
        <StateEconomyPanel state={state} onOpen={() => onOpenTab('economy')} />
        <StateCitiesSnapshot simulationId={simulationId} cities={cities} onShowAll={() => onOpenTab('cities')} />
        <StateEducationSummary education={education} onOpen={() => onOpenTab('education')} />
      </div>
    </div>
  );
}

export default StateOverviewTab;
