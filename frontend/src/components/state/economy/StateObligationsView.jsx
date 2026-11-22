import StateArmyUpkeepCard from '../StateArmyUpkeepCard';
import StateUnPaymentsCard from '../StateUnPaymentsCard';

// Tema "Obaveze" (REQ-SW-623): sve sto se placa automatski - odrzavanje vojske po kategoriji i spremnosti,
// UN taksa, kazne i uplate.
function StateObligationsView({ record }) {
  return (
    <div className="se-obligations">
      <StateArmyUpkeepCard upkeep={record.armyUpkeep} />
      <StateUnPaymentsCard un={record.un} lastTurn={record.expenses.last} />
    </div>
  );
}

export default StateObligationsView;
