import { useState } from 'react';
import { SECTOR_MODE_LABELS, describeGoal } from '../../../utils/armyGeneralUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import GeneralGoalForm from './GeneralGoalForm';
import { GameButton } from '../../ui';

// Ciljevi generala po prioritetu i sektori fronta koje iz njih računa (REQ-SW-390, REQ-SW-392, REQ-SW-401, REQ-SW-1373);
// oznaka "ministar odbrane" za ciljeve koje je postavio ministar (REQ-SW-409).
function GeneralGoalsCard({ record, busy, onAdd, onUpdate, onMove, onDelete }) {
  const [editing, setEditing] = useState(null);
  const { goals, choices, sectors, mandateDriven } = record;
  const close = () => setEditing(null);
  const submit = async (payload) => {
    const ok = editing === 'new' ? await onAdd(payload) : await onUpdate(editing, payload.params);
    if (ok) close();
  };

  return (
    <section className="ks-panel ks-general-goals" aria-labelledby="general-ciljevi">
      <header>
        <h2 id="general-ciljevi">Ciljevi</h2>
        {mandateDriven ? null : (
          <GameButton size="small" disabled={busy || editing !== null} onClick={() => setEditing('new')}>Dodaj cilj</GameButton>
        )}
      </header>
      {mandateDriven ? (
        <p className="ui-muted">
          UN vojska: ciljeve postavlja važeći mandat rezolucije (napad samo na stranu naspram mandata).
          Ručna izmjena nije dozvoljena.
        </p>
      ) : null}
      {goals.length === 0 ? <p className="ui-muted">Nema zadatih ciljeva, pa general brani cijelu državu i drži 20% snaga u rezervi.</p> : null}
      <ol className="general-goals">
        {goals.map((goal, index) => (
          <li key={goal.id}>
            {editing === goal.id ? (
              <GeneralGoalForm choices={choices} ownStateId={record.stateId} goal={goal} busy={busy} onSubmit={submit} onCancel={close} />
            ) : (
              <>
                <span className="general-goal-text">
                  <strong>
                    {index + 1}. {goal.label}
                    {mandateDriven ? (
                      <span className="mandate-chip" title="Iz važećih UN rezolucija o mandatu">mandat UN</span>
                    ) : goal.setBy === 'minister' ? (
                      <span className="mandate-chip" title="Izmjena GM-a preuzima ciljeve od ministra">ministar odbrane</span>
                    ) : null}
                  </strong>
                  <small>{describeGoal(goal, choices)}</small>
                </span>
                {mandateDriven ? null : (
                  <span className="general-goal-actions">
                    <GameButton size="small" variant="ghost" title="Više prioriteta" aria-label={`Više prioriteta: ${goal.label}`} disabled={busy || index === 0} onClick={() => onMove(goal.id, 'up')}>↑</GameButton>
                    <GameButton size="small" variant="ghost" title="Manje prioriteta" aria-label={`Manje prioriteta: ${goal.label}`} disabled={busy || index === goals.length - 1} onClick={() => onMove(goal.id, 'down')}>↓</GameButton>
                    <GameButton size="small" variant="ghost" disabled={busy || editing !== null} onClick={() => setEditing(goal.id)}>Izmijeni</GameButton>
                    <GameButton size="small" variant="danger" disabled={busy} onClick={() => onDelete(goal.id)}>Obriši</GameButton>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ol>
      {editing === 'new' && !mandateDriven ? <GeneralGoalForm choices={choices} ownStateId={record.stateId} busy={busy} onSubmit={submit} onCancel={close} /> : null}
      <h3>Sektori fronta</h3>
      {sectors.length === 0 ? <p className="ui-muted">Nema sektora: nijedan cilj trenutno nema neprijatelja ni metu.</p> : (
        <ul className="general-sectors">
          {sectors.map((sector, index) => (
            <li key={`${sector.goalId}-${index}`} className={`is-${sector.mode}`}>
              <span>{SECTOR_MODE_LABELS[sector.mode] ?? sector.mode}</span>
              <strong>{sector.label}</strong>
              <small>snaga protivnika {formatRoundedNumber(sector.threat)}</small>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default GeneralGoalsCard;
