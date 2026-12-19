import GamePanel from '../../ui/GamePanel';
import { useState } from 'react';
import { SECTOR_MODE_LABELS, describeGoal } from '../../../utils/armyGeneralUi';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import GeneralGoalForm from './GeneralGoalForm';
import { GameButton } from '../../ui';


// Ciljevi generala po prioritetu i sektori fronta koje iz njih racuna (REQ-SW-390, REQ-SW-392, REQ-SW-401);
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
    <GamePanel chamfered={false} className="army-card general-card">
      <header className="army-card-head">
        <h2>Ciljevi</h2>
        {mandateDriven ? null : (
          <GameButton variant="ghost" disabled={busy || editing !== null} onClick={() => setEditing('new')}>Dodaj cilj</GameButton>
        )}
      </header>
      {mandateDriven ? (
        <p className="dir-hint">
          UN vojska: ciljeve postavlja važeći mandat rezolucije (napad samo na stranu naspram mandata).
          Ručna izmjena nije dozvoljena.
        </p>
      ) : null}
      {goals.length === 0 ? <p className="dir-hint">Nema zadatih ciljeva - general brani cijelu državu (20% snaga u rezervi).</p> : null}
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
                    <GameButton variant="ghost" title="Više prioriteta" disabled={busy || index === 0} onClick={() => onMove(goal.id, 'up')}>↑</GameButton>
                    <GameButton variant="ghost" title="Manje prioriteta" disabled={busy || index === goals.length - 1} onClick={() => onMove(goal.id, 'down')}>↓</GameButton>
                    <GameButton variant="ghost" disabled={busy || editing !== null} onClick={() => setEditing(goal.id)}>Izmijeni</GameButton>
                    <GameButton variant="danger" disabled={busy} onClick={() => onDelete(goal.id)}>Obriši</GameButton>
                  </span>
                )}
              </>
            )}
          </li>
        ))}
      </ol>
      {editing === 'new' && !mandateDriven ? <GeneralGoalForm choices={choices} ownStateId={record.stateId} busy={busy} onSubmit={submit} onCancel={close} /> : null}
      <h3 className="general-subtitle">Sektori fronta</h3>
      {sectors.length === 0 ? <p className="dir-hint">Nema sektora - nijedan cilj trenutno nema neprijatelja ni metu.</p> : (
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
    </GamePanel>
  );
}

export default GeneralGoalsCard;
