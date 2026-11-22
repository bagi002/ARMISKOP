import GamePanel from '../../ui/GamePanel';
import useArmyGeneral from '../../../hooks/useArmyGeneral';
import GeneralBudgetCard from './GeneralBudgetCard';
import GeneralGoalsCard from './GeneralGoalsCard';
import GeneralOptionCard from './GeneralOptionCard';
import ErrorState from '../../ui/ErrorState';
import LoadingState from '../../ui/LoadingState';

// Kartica General vojske: ciljevi, sektori, opcije mandata generala sa pregledom i izvjestajima, zahtjev za budzet (REQ-SW-401).
function ArmyGeneralView({ simulationId, armyId }) {
  const general = useArmyGeneral(simulationId, armyId);
  const { record, error, busy } = general;

  if (!record) {
    return error ? <ErrorState message={error} /> : <LoadingState message="Ucitavanje generala..." />;
  }
  const enabledCount = record.options.filter((option) => option.enabled).length;

  return (
    <div className="general-view">
      {error ? <p className="form-message error">{error}</p> : null}
      <GamePanel chamfered={false} className="army-card general-card">
        <header className="army-card-head">
          <h2>General vojske {record.armyName}</h2>
          <span className="mandate-chip">{enabledCount} / {record.options.length} ukljuceno</span>
        </header>
        <p className="dir-hint">
          {record.mandateDriven
            ? 'UN vojska: AI general uvijek ukljucen; ciljevi i neprijatelji dolaze iskljucivo iz vazecih mandata rezolucija.'
            : 'General radi posle obracuna poteza i samo sa jedinicama bez rucnog naredjenja; njegova naredjenja na mapi su oznacena sa AI.'}
          Rucno naredjenje jedinici uvijek ima prednost.
        </p>
        <div className="mandate-options">
          {record.options.map((option) => (
            <GeneralOptionCard key={option.key} option={option} busy={busy}
              onToggle={(enabled) => general.toggleOption(option.key, enabled)}
              onSaveParams={(params) => general.saveParams(option.key, params)} />
          ))}
        </div>
      </GamePanel>
      <div className="general-side">
        <GeneralGoalsCard record={record} busy={busy} onAdd={general.addGoal} onUpdate={general.updateGoal}
          onMove={general.moveGoal} onDelete={general.deleteGoal} />
        <GeneralBudgetCard budget={record.budget} request={record.budgetRequest} />
      </div>
    </div>
  );
}

export default ArmyGeneralView;
