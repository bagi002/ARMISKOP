import { useState } from 'react';
import { buildLastTurnSpend } from '../../../utils/stateLastTurnSpendUi';
import { GameButton, GameModal } from '../../ui';
import StateLastTurnSpendDetail from './StateLastTurnSpendDetail';

// Kompaktan pregled zatvorenog poteza; detalji u modalu (REQ-SW-663).
function StateLastTurnSpendCard({ expenses, isConfederation = false, compact = true, detailsOnly = false }) {
  const [open, setOpen] = useState(false);
  const spend = buildLastTurnSpend(expenses?.last);
  const title = isConfederation ? 'KF — prošli potez' : 'Prošli potez';

  if (!spend) {
    if (detailsOnly) return null;
    return (
      <div className={`se-last-turn-bar${compact ? ' is-compact' : ''}`}>
        <span className="se-last-turn-bar-label">{title}</span>
        <span className="ui-muted">nema evidencije</span>
      </div>
    );
  }

  return (
    <>
      {detailsOnly ? <GameButton size="small" onClick={() => setOpen(true)}>Detalji rashoda</GameButton> : (
        <div className={`se-last-turn-bar${compact ? ' is-compact' : ''}`}>
          <div className="se-last-turn-bar-main">
            <span className="se-last-turn-bar-label">{title}</span>
            <strong>{spend.totalLabel}</strong>
            <span className="ui-muted">potez {spend.turnNumber} · {spend.month}/{spend.year}</span>
            {spend.actions.length ? (
              <span className="ui-muted">{spend.actions.length} akcija</span>
            ) : null}
          </div>
          <GameButton size="small" onClick={() => setOpen(true)}>Detalji</GameButton>
        </div>
      )}
      {open ? (
        <GameModal
          isOpen
          eyebrow="Ekonomija"
          title={`${title} · potez ${spend.turnNumber}`}
          onClose={() => setOpen(false)}
        >
          <StateLastTurnSpendDetail spend={spend} />
        </GameModal>
      ) : null}
    </>
  );
}

export default StateLastTurnSpendCard;
