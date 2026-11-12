import { StatePeoplePanel } from './StateSidePanels';

// Kartica "Stanovnistvo": zaposlenost, BDP po stanovniku i nacionalnosti (premesteno sa Pregleda, REQ-SW-259).
function StatePeopleTab({ simulationId, record }) {
  const { state, nationalities, education } = record;
  return (
    <div className="state-detail-tab">
      <StatePeoplePanel simulationId={simulationId} state={state} nationalities={nationalities} gdp={education?.gdp} />
    </div>
  );
}

export default StatePeopleTab;
