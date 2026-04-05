import { useMemo, useState } from 'react';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnEntityOptionLabel, formatUnInGameDate, resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function resolveTransferTypeLabel(transferType) {
  if (transferType === 'tax') {
    return 'UN porez';
  }

  return 'Rucni transfer';
}

function UnBudgetAndArmyPanel({
  unOrganization,
  armies,
  transferError,
  transferMessage,
  armyError,
  armyMessage,
  isSubmittingTransfer,
  isSubmittingArmy,
  onCreateTransfer,
  onCreateArmy
}) {
  const [transferDraft, setTransferDraft] = useState({
    fromStateId: '',
    amount: ''
  });
  const [armyDraft, setArmyDraft] = useState({
    name: ''
  });
  const unArmies = useMemo(
    () => (armies ?? []).filter((army) => Number(army.stateId) === Number(unOrganization?.armyStateId)),
    [armies, unOrganization]
  );
  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  const handleTransferSubmit = async () => {
    const isSuccess = await onCreateTransfer(transferDraft);

    if (isSuccess) {
      setTransferDraft({
        fromStateId: '',
        amount: ''
      });
    }
  };

  const handleArmySubmit = async () => {
    const isSuccess = await onCreateArmy(armyDraft);

    if (isSuccess) {
      setArmyDraft({
        name: ''
      });
    }
  };

  return (
    <section className="panel-card un-budget-card">
      <div className="un-panel-header">
        <h2>UN budzet i vojska</h2>
        <p className="muted-text">UN moze primati transfere clanica i formirati sopstvene vojske.</p>
      </div>

      <div className="un-budget-hero">
        <span>UN trezor</span>
        <strong>{formatRoundedCurrency(unOrganization?.treasuryBudget ?? 0)}</strong>
      </div>

      {transferError ? <p className="form-message error">{transferError}</p> : null}
      {transferMessage ? <p className="form-message success">{transferMessage}</p> : null}

      <div className="un-inline-form">
        <label>
          Clanica posiljalac
          <select
            value={transferDraft.fromStateId}
            onChange={(event) => setTransferDraft((previous) => ({ ...previous, fromStateId: event.target.value }))}
          >
            <option value="">Izaberi clanicu</option>
            {(unOrganization?.memberStates ?? []).map((stateOption) => (
              <option key={stateOption.stateId} value={stateOption.stateId}>
                {resolveEntityLabel(stateOption)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Iznos transfera
          <input
            type="number"
            min="0"
            step="1"
            value={transferDraft.amount}
            onChange={(event) => setTransferDraft((previous) => ({ ...previous, amount: event.target.value }))}
            placeholder="15000"
          />
        </label>
        <button type="button" className="button secondary" disabled={isSubmittingTransfer} onClick={handleTransferSubmit}>
          Transfer ka UN
        </button>
      </div>

      <div className="un-transfer-history">
        <h3>Nedavni transferi ka UN</h3>
        {(unOrganization?.recentBudgetTransfers ?? []).length > 0 ? (
          <div className="un-transfer-list">
            {(unOrganization?.recentBudgetTransfers ?? []).map((transfer) => (
              <article key={transfer.id} className="un-transfer-item">
                <div className="un-transfer-origin">
                  <strong>{transfer.fromStateName}</strong>
                  <span className={`un-type-badge ${transfer.fromStateIsConfederation ? 'confederation' : 'state'}`}>
                    {resolveUnEntityTypeLabel(transfer.fromStateIsConfederation)}
                  </span>
                </div>
                <span>{resolveTransferTypeLabel(transfer.transferType)}</span>
                <span>{formatRoundedCurrency(transfer.amount)}</span>
                <span className="muted-text">{formatUnInGameDate(transfer.transferYear, transfer.transferMonth)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema zabelezenih transfera.</p>
        )}
      </div>

      {armyError ? <p className="form-message error">{armyError}</p> : null}
      {armyMessage ? <p className="form-message success">{armyMessage}</p> : null}

      <div className="un-inline-form">
        <label>
          Nova UN vojska
          <input
            type="text"
            value={armyDraft.name}
            onChange={(event) => setArmyDraft({ name: event.target.value })}
            placeholder="UN Peacekeeping Force"
          />
        </label>
        <button type="button" className="button primary" disabled={isSubmittingArmy} onClick={handleArmySubmit}>
          Kreiraj UN vojsku
        </button>
      </div>

      <div className="un-transfer-history">
        <h3>Aktivne UN vojske</h3>
        {unArmies.length > 0 ? (
          <div className="un-army-list">
            {unArmies.map((army) => (
              <article key={army.id} className="un-army-item">
                <strong>{army.name}</strong>
                <span className="muted-text">Poeni: {Number(army.points ?? 0).toLocaleString('sr-RS')}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">UN trenutno nema kreiranih vojski.</p>
        )}
      </div>
    </section>
  );
}

export default UnBudgetAndArmyPanel;
