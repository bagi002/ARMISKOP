import { useMultiplayer } from '../../context/MultiplayerContext';
import useStateArmyDetails from '../../hooks/useStateArmyDetails';
import StateArmyCard from './StateArmyCard';
import { EmptyState } from '../ui';

function StateArmyCards({ simulationId, armies, showState }) {
  const { ownsArmy } = useMultiplayer();
  const details = useStateArmyDetails(simulationId, armies, ownsArmy);
  if (!armies.length) return <EmptyState title="Nema vojski" message="Država još nema vojski." />;
  return <div className="state-army-cards">
    {armies.map((army) => <StateArmyCard key={army.id} simulationId={simulationId} army={army} showState={showState}
      detail={details[army.id]} canOpen={ownsArmy(army.id)} />)}
  </div>;
}

export default StateArmyCards;
