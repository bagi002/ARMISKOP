import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import UnImfLoansPanel from './UnImfLoansPanel';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';

function resolveTransferTypeLabel(transferType) {
  return transferType === 'tax' ? 'UN porez' : 'Rucni transfer';
}

function UnBudgetAndArmyPanel({
  simulationId,
  unOrganization,
  armies,
  transferError,
  transferMessage,
  imfLoanError,
  imfLoanMessage,
  armyError,
  armyMessage,
  isSubmittingTransfer,
  isSubmittingImfLoan,
  isSubmittingArmy,
  onCreateTransfer,
  onCreateImfLoan,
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
      setTransferDraft({ fromStateId: '', amount: '' });
    }
  };

  const handleArmySubmit = async () => {
    const isSuccess = await onCreateArmy(armyDraft);

    if (isSuccess) {
      setArmyDraft({ name: '' });
    }
  };

  return (
    <section className="unv2-board-panel">
      <header className="unv2-section-head">
        <h3>Trezor i izvrsne operacije</h3>
      </header>

      <div className="unv2-treasury">
        <span>Raspoloziv UN trezor</span>
        <strong>{formatRoundedCurrency(unOrganization?.treasuryBudget ?? 0)}</strong>
      </div>

      {transferError ? <p className="form-message error">{transferError}</p> : null}
      {transferMessage ? <p className="form-message success">{transferMessage}</p> : null}

      <section className="unv2-data-block">
        <h4>Transfer ka UN</h4>
        <div className="unv2-action-row">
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
            className="button secondary"
            disabled={!transferDraft.fromStateId || !transferDraft.amount || isSubmittingTransfer}
            onClick={handleTransferSubmit}
          >
            Potvrdi transfer
          </button>
        </div>
      </section>

      {armyError ? <p className="form-message error">{armyError}</p> : null}
      {armyMessage ? <p className="form-message success">{armyMessage}</p> : null}

      <section className="unv2-data-block">
        <h4>Kreiranje UN vojske</h4>
        <div className="unv2-action-row">
          <label>
            Naziv vojske
            <input
              type="text"
              value={armyDraft.name}
              onChange={(event) => setArmyDraft({ name: event.target.value })}
              placeholder="UN Rapid Response"
            />
          </label>
          <button type="button" className="button primary" disabled={!armyDraft.name.trim() || isSubmittingArmy} onClick={handleArmySubmit}>
            Kreiraj vojsku
          </button>
        </div>
      </section>

      <UnImfLoansPanel
        unOrganization={unOrganization}
        imfLoanError={imfLoanError}
        imfLoanMessage={imfLoanMessage}
        isSubmittingImfLoan={isSubmittingImfLoan}
        onCreateImfLoan={onCreateImfLoan}
      />

      <section className="unv2-data-block">
        <h4>Nedavni transferi</h4>
        {(unOrganization?.recentBudgetTransfers ?? []).length > 0 ? (
          <div className="unv2-compact-list">
            {(unOrganization?.recentBudgetTransfers ?? []).map((transfer) => (
              <article key={transfer.id} className="unv2-compact-item">
                <div>
                  <strong>{transfer.fromStateName}</strong>
                  <p className="muted-text">
                    {resolveTransferTypeLabel(transfer.transferType)} · {formatUnInGameDate(transfer.transferYear, transfer.transferMonth)}
                  </p>
                </div>
                <span>{formatRoundedCurrency(transfer.amount)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema zabelezenih transfera.</p>
        )}
      </section>

      <section className="unv2-data-block">
        <h4>UN vojske</h4>
        {unArmies.length > 0 ? (
          <div className="unv2-compact-list">
            {unArmies.map((army) => (
              <article key={army.id} className="unv2-compact-item">
                <div>
                  <strong>{army.name}</strong>
                  <p className="muted-text">Poeni: {Number(army.points ?? 0).toLocaleString('sr-RS')}</p>
                </div>
                <Link to={`/simulations/${simulationId}/armies/${army.id}`} className="button ghost">
                  Otvori
                </Link>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">UN trenutno nema aktivnih vojski.</p>
        )}
      </section>
    </section>
  );
}

export default UnBudgetAndArmyPanel;
