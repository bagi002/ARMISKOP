import { useState } from 'react';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { useMultiplayer } from '../context/MultiplayerContext';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';
import { normalizeTransferType, resolveTransferTypeLabel, summarizeInflowsByType } from '../utils/unTreasuryUi';
import { GameButton } from './ui';


// Prilivi u trezor (REQ-SW-208): zbir po vrsti, knjiga priliva i forma transfera na zahtev.
function UnTreasuryPanel({ unOrganization, isBusy, onCreateTransfer }) {
  const [transferDraft, setTransferDraft] = useState({ fromStateId: '', amount: '' });
  const [isTransferFormOpen, setIsTransferFormOpen] = useState(false);
  const recentTransfers = unOrganization.recentBudgetTransfers ?? [];
  const { ownsState } = useMultiplayer();

  const handleSubmit = async () => {
    const isSuccess = await onCreateTransfer(transferDraft);
    if (isSuccess) {
      setTransferDraft({ fromStateId: '', amount: '' });
      setIsTransferFormOpen(false);
    }
  };

  return (
    <section className="un-card">
      <header className="un-card-head">
        <div>
          <h3>Prilivi u trezor</h3>
          <p className="ui-muted">Ručni transferi članica, naplaćene takse i novčane kazne.</p>
        </div>
        <GameButton variant="primary" aria-expanded={isTransferFormOpen} onClick={() => setIsTransferFormOpen((isOpen) => !isOpen)}>
          {isTransferFormOpen ? 'Zatvori formu' : 'Novi transfer'}
        </GameButton>
      </header>

      {isTransferFormOpen ? (
        <div className="un-action-form-panel">
          <div className="un-inline-form">
            <label>
              Članica pošiljalac
              <select value={transferDraft.fromStateId}
                onChange={(event) => setTransferDraft((previous) => ({ ...previous, fromStateId: event.target.value }))}>
                <option value="">Izaberi članicu</option>
                {unOrganization.memberStates.filter((memberState) => ownsState(memberState.stateId)).map((memberState) => (
                  <option key={memberState.stateId} value={memberState.stateId}>{formatUnEntityOptionLabel(memberState)}</option>
                ))}
              </select>
            </label>
            <label>
              Iznos
              <input type="number" min="0" step="1" value={transferDraft.amount} placeholder="15000"
                onChange={(event) => setTransferDraft((previous) => ({ ...previous, amount: event.target.value }))} />
            </label>
            <GameButton variant="primary" onClick={handleSubmit} disabled={isBusy || !transferDraft.fromStateId || !transferDraft.amount}>
              Prebaci u trezor
            </GameButton>
          </div>
        </div>
      ) : null}

      <div className="un-inflow-totals">
        {summarizeInflowsByType(recentTransfers).map((type) => (
          <div key={type.key} className={`un-inflow-total type-${type.key}`}>
            <span>{type.label}</span>
            <strong>{formatRoundedCurrency(type.total)}</strong>
          </div>
        ))}
      </div>

      <h4 className="un-section-title">Posljednji prilivi <span>{recentTransfers.length}</span></h4>
      {recentTransfers.length > 0 ? (
        <ul className="un-ledger">
          {recentTransfers.map((transfer) => (
            <li key={transfer.id}>
              <span className={`un-ledger-type type-${normalizeTransferType(transfer.transferType)}`}>
                {resolveTransferTypeLabel(transfer.transferType)}
              </span>
              <span>
                <strong>{transfer.fromStateName}</strong>
                <small>{formatUnInGameDate(transfer.transferYear, transfer.transferMonth)}</small>
              </span>
              <span className="un-ledger-amount">+{formatRoundedCurrency(transfer.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="un-empty-state">
          <strong>Trezor još nije primio uplate</strong>
          <p className="ui-muted">Takse i kazne stižu automatski svakog poteza; ručni transfer se šalje iznad.</p>
        </div>
      )}
    </section>
  );
}

export default UnTreasuryPanel;
