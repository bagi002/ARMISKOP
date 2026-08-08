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
  const recentTransfers = unOrganization.recentBudgetTransfers ?? [];
  const expectedTaxIncome = (unOrganization.complianceBoard ?? []).reduce(
    (total, complianceRow) => total + Number(complianceRow.estimatedTaxAmount ?? 0),
    0
  );

  const handleSubmit = async () => {
    const isSuccess = await onCreateTransfer(transferDraft);

    if (isSuccess) {
      setTransferDraft({ fromStateId: '', amount: '' });
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>Trezor UN</h3>
        <p className="muted-text">Iz trezora se finansiraju UN vojske i MMF krediti.</p>
      </header>

      <div className="un-treasury-stats">
        <div className="un-treasury-stat">
          <span>Raspolozivo</span>
          <strong>{formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</strong>
        </div>
        <div className="un-treasury-stat">
          <span>Ocekivana taksa u sledecem potezu</span>
          <strong>{formatRoundedCurrency(expectedTaxIncome)}</strong>
        </div>
        <div className="un-treasury-stat">
          <span>Aktivni MMF krediti</span>
          <strong>{(unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active').length}</strong>
        </div>
      </div>

      <div className="un-inline-form">
        <label>
          Clanica posiljalac
          <select
            value={transferDraft.fromStateId}
            onChange={(event) => setTransferDraft((previous) => ({ ...previous, fromStateId: event.target.value }))}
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
