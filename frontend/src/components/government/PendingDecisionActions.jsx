import { useState } from 'react';
import { PASSAGE_TURNS, SPLIT_PERCENT } from '../../../../shared/confederation/index.js';

// Akcije na jednoj odluci na cekanju (traka vlade i red cekanja posle poteza).
function PendingDecisionActions({
  decision,
  busy,
  canEdit,
  onAnswer,
  onDefer = null,
  showDefer = false
}) {
  const [peacefulDraft, setPeacefulDraft] = useState({ passageTurns: '', splitPercent: '' });

  if (!canEdit) return null;

  const turns = Number(peacefulDraft.passageTurns);
  const percent = Number(peacefulDraft.splitPercent);
  const canPeaceful = Number.isInteger(turns) && turns >= PASSAGE_TURNS.min && turns <= PASSAGE_TURNS.max
    && Number.isInteger(percent) && percent >= SPLIT_PERCENT.min && percent <= SPLIT_PERCENT.max;

  if (decision.kind === 'independence_response') {
    return (
      <div className="gov-pending-actions gov-pending-independence">
        <label>
          Prolaz (poteza, {PASSAGE_TURNS.min}-{PASSAGE_TURNS.max})
          <input
            type="number"
            min={PASSAGE_TURNS.min}
            max={PASSAGE_TURNS.max}
            placeholder="obavezno"
            value={peacefulDraft.passageTurns}
            disabled={busy}
            onChange={(event) => setPeacefulDraft((prev) => ({ ...prev, passageTurns: event.target.value }))}
          />
        </label>
        <label>
          Raspad jedinica (%, {SPLIT_PERCENT.min}-{SPLIT_PERCENT.max})
          <input
            type="number"
            min={SPLIT_PERCENT.min}
            max={SPLIT_PERCENT.max}
            placeholder="obavezno"
            value={peacefulDraft.splitPercent}
            disabled={busy}
            onChange={(event) => setPeacefulDraft((prev) => ({ ...prev, splitPercent: event.target.value }))}
          />
        </label>
        <button type="button" className="button danger" disabled={busy} onClick={() => onAnswer('war')}>
          Objavi rat
        </button>
        <button
          type="button"
          className="button primary"
          disabled={busy || !canPeaceful}
          title={!canPeaceful ? 'Unesi broj poteza prolaza i procenat raspada' : undefined}
          onClick={() => onAnswer('peaceful', {
            passageTurns: Number(peacefulDraft.passageTurns),
            splitPercent: Number(peacefulDraft.splitPercent)
          })}
        >
          Mirno rjesenje
        </button>
        {showDefer && typeof onDefer === 'function' ? (
          <button type="button" className="button ghost" disabled={busy} onClick={onDefer}>
            Cekaj sledeci potez
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <div className="gov-pending-actions">
      <button type="button" className="button primary" disabled={busy} onClick={() => onAnswer('confirm')}>
        Potvrdi
      </button>
      <button type="button" className="button ghost" disabled={busy} onClick={() => onAnswer('reject')}>
        Odbij
      </button>
      {showDefer && typeof onDefer === 'function' ? (
        <button type="button" className="button secondary" disabled={busy} onClick={onDefer}>
          Cekaj sledeci potez
        </button>
      ) : null}
    </div>
  );
}

export default PendingDecisionActions;
