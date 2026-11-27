import { MAX_GOALS_PER_STATE } from '../../../../shared/government/nationalGoalPolicy.js';
import { addStateGoal, listStateGoals, removeStateGoal, updateStateGoal } from '../../utils/mapScenarioGoalsUi';
import { GameButton } from '../ui';
import MapEditorGoalRow from './MapEditorGoalRow';

// Lista ciljeva: van rasporeda (band = null) ili jednog raspona godina (REQ-SW-687, REQ-SW-704).
function MapEditorGoalList({ stateName, band = null, scenario, onScenarioChange, stateNames, cityHint, emptyText }) {
  const goals = listStateGoals(scenario, stateName, band);
  return (
    <div className="me-goal-list">
      {goals.length ? (
        <ul>
          {goals.map((goal, index) => (
            <MapEditorGoalRow key={`${band ?? 'base'}-${index}`} goal={goal} stateNames={stateNames} cityHint={cityHint}
              onChange={(patch) => onScenarioChange(updateStateGoal(scenario, stateName, index, patch, band))}
              onRemove={() => onScenarioChange(removeStateGoal(scenario, stateName, index, band))} />
          ))}
        </ul>
      ) : <p className="ui-muted">{emptyText}</p>}
      <GameButton size="small" disabled={goals.length >= MAX_GOALS_PER_STATE}
        onClick={() => onScenarioChange(addStateGoal(scenario, stateName, band))}>
        Dodaj cilj
      </GameButton>
    </div>
  );
}

export default MapEditorGoalList;
