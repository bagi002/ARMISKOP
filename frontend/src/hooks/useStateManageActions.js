import {
  changeStateCapital,
  fetchSimulationStateEconomy,
  investInStateFactories,
  investInStateInfrastructure
} from '../api/simulationEconomyApi';
import { formatEur, formatXp } from '../utils/cityEconomyUi';

// Akcije sekcije "Upravljanje" (REQ-SW-621): grupna ulaganja, glavni grad i osvjezavanje drzave.
// "Uredi drzavu" (onEdit) je samo uz GM alate.
function useStateManageActions({ simulationId, stateId, runAction, busyAction, editor, canEdit }) {
  return {
    busyAction,
    onEdit: canEdit ? editor.open : null,
    isOpeningEditor: editor.isOpening,
    onRefresh: () => runAction('refresh', () => fetchSimulationStateEconomy(simulationId, stateId), 'Stanje države je osvježeno.'),
    onInvestInfrastructure: (points, cost) => runAction(
      'bulk-infrastructure',
      () => investInStateInfrastructure(simulationId, stateId, points),
      `Svaki grad je dobio ${points} poena infrastrukture (${formatEur(cost)}).`
    ),
    onInvestFactories: (points, cost) => runAction(
      'bulk-factories',
      () => investInStateFactories(simulationId, stateId, points),
      `Svaka fabrika je dobila ${formatXp(points)} (${formatEur(cost)}).`
    ),
    onChangeCapital: (city) => runAction('capital', () => changeStateCapital(simulationId, stateId, city.id), `${city.name} je novi glavni grad.`)
  };
}

export default useStateManageActions;
