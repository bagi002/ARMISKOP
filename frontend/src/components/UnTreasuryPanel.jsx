import { useState } from 'react';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';

function resolveTransferTypeLabel(transferType) {
  if (transferType === 'tax') {
    return 'Taksa po rezoluciji';
  }

  if (transferType === 'fine') {
    return 'Novcana kazna';
  }

  return 'Rucni transfer';
}

function UnTreasuryPanel({ unOrganization, isBusy, onCreateTransfer }) {
  const [transferDraft, setTransferDraft] = useState({ fromStateId: '', amount: '' });
  const [isTransferFormOpen, setIsTransferFormOpen] = useState(false);
  const recentTransfers = unOrganization.recentBudgetTransfers ?? [];

  const handleSubmit = async () => {
    const isSuccess = await onCreateTransfer(transferDraft);

    if (isSuccess) {
      setTransferDraft({ fromStateId: '', amount: '' });
      setIsTransferFormOpen(false);
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head un-block-head-actions">
        <div>
          <h3>Prilivi u trezor</h3>
          <p className="muted-text">Pregled transfera, naplacenih taksi i novcanih kazni.</p>
        </div>
        <button
          type="button"
          className="button primary"
          aria-expanded={isTransferFormOpen}
          onClick={() => setIsTransferFormOpen((isOpen) => !isOpen)}
        >
          {isTransferFormOpen ? 'Zatvori formu' : 'Novi transfer'}
        </button>
      </header>

      {isTransferFormOpen ? (
        <div className="un-action-form-panel">
          <div className="un-inline-form">
            <label>
              Clanica posiljalac
              <select
                value={transferDraft.fromStateId}
                onChange={(event) =>
                  setTransferDraft((previous) => ({ ...previous, fromStateId: event.target.value }))
                }
              >
                <option value="">Izaberi clanicu</option>
                {unOrganization.memberStates.map((memberState) => (
                  <option key={memberState.stateId} value={memberState.stateId}>
                    {formatUnEntityOptionLabel(memberState)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Iznos
              <input
                type="number"
                min="0"
                step="1"
                value={transferDraft.amount}
                onChange={(event) => setTransferDraft((previous) => ({ ...previous, amount: event.target.value }))}
                placeholder="15000"
              />
            </label>
            <button
              type="button"
              className="button primary"
              disabled={isBusy || !transferDraft.fromStateId || !transferDraft.amount}
              onClick={handleSubmit}
            >
              Prebaci u trezor
            </button>
          </div>
        </div>
      ) : null}

      <h4 className="un-subhead">Poslednji prilivi</h4>
      {recentTransfers.length > 0 ? (
        <ul className="un-simple-list">
          {recentTransfers.map((transfer) => (
            <li key={transfer.id}>
              <div>
                <strong>{transfer.fromStateName}</strong>
                <span className="muted-text">
                  {resolveTransferTypeLabel(transfer.transferType)} ·{' '}
                  {formatUnInGameDate(transfer.transferYear, transfer.transferMonth)}
                </span>
              </div>
              <span>{formatRoundedCurrency(transfer.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Trezor jos nije primio uplate.</p>
      )}
    </section>
  );
}

export default UnTreasuryPanel;
