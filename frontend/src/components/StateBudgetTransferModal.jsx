import { useEffect, useMemo, useState } from 'react';
import { createEmptyStateBudgetTransferDraft } from '../utils/stateBudgetTransfersUi';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { resolveSpendBudget } from '../utils/stateBudgetSpendUi';

function StateBudgetTransferModal({ isOpen, states, senderStates = states, isSubmitting, errorMessage, onClose, onSubmit }) {
  const [draft, setDraft] = useState(() => createEmptyStateBudgetTransferDraft(states));

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDraft(createEmptyStateBudgetTransferDraft(states));
  }, [isOpen, states]);

  const isCreditMode = draft.mode === 'credit';
  const transferAmount = Number(draft.amount);
  const interestPercent = Number(draft.interestPercent);
  const totalRepaymentAmount = useMemo(() => {
    if (!isCreditMode || !Number.isFinite(transferAmount) || transferAmount <= 0) {
      return 0;
    }

    if (!Number.isFinite(interestPercent) || interestPercent < 0) {
      return transferAmount;
    }

    return transferAmount * (1 + interestPercent / 100);
  }, [interestPercent, isCreditMode, transferAmount]);

  const installmentCount = Number(draft.installmentCount);
  const installmentAmount =
    isCreditMode && Number.isFinite(totalRepaymentAmount) && Number.isFinite(installmentCount) && installmentCount > 0
      ? totalRepaymentAmount / installmentCount
      : 0;

  const sender = senderStates.find((state) => String(state.id) === String(draft.fromStateId)) ?? null;
  const senderBudget = sender ? resolveSpendBudget(sender.budgetPots, 'foreign', sender.startingBudgetEur ?? sender.startingBudget) : null;
  const exceedsBudget = senderBudget !== null && Number.isFinite(transferAmount) && transferAmount > senderBudget.amount;

  const handleDraftChange = (field, value) => {
    setDraft((previous) => ({
      ...previous,
      [field]: value
    }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      fromStateId: draft.fromStateId,
      toStateId: draft.toStateId,
      mode: draft.mode,
      amount: draft.amount,
      interestPercent: draft.interestPercent,
      installmentCount: draft.installmentCount
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section
        className="panel-card modal-card state-transfer-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Transfer budzeta izmedju drzava"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2>Transfer budzeta izmedju drzava</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={isSubmitting}>
            Zatvori
          </button>
        </div>

        <form className="simulation-form" onSubmit={handleSubmit}>
          <div className="form-grid transfer-form-grid">
            <label>
              Drzava posiljalac
              <select value={draft.fromStateId} onChange={(event) => handleDraftChange('fromStateId', event.target.value)} required>
                <option value="">Izaberi drzavu</option>
                {senderStates.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
              {senderBudget ? (
                <small className={exceedsBudget ? 'form-message error' : 'muted-text'}>
                  {senderBudget.label}: {formatRoundedCurrency(senderBudget.amount)}
                </small>
              ) : null}
            </label>

            <label>
              Drzava primalac
              <select value={draft.toStateId} onChange={(event) => handleDraftChange('toStateId', event.target.value)} required>
                <option value="">Izaberi drzavu</option>
                {states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Rezim transfera
              <select value={draft.mode} onChange={(event) => handleDraftChange('mode', event.target.value)}>
                <option value="grant">Bespovratno</option>
                <option value="credit">Kredit</option>
              </select>
            </label>

            <label>
              Iznos (EUR)
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={draft.amount}
                onChange={(event) => handleDraftChange('amount', event.target.value)}
                required
              />
            </label>

            {isCreditMode ? (
              <label>
                Kamata (%)
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  value={draft.interestPercent}
                  onChange={(event) => handleDraftChange('interestPercent', event.target.value)}
                  required
                />
              </label>
            ) : null}

            {isCreditMode ? (
              <label>
                Broj rata (naredni potezi)
                <input
                  type="number"
                  min="1"
                  max="240"
                  step="1"
                  value={draft.installmentCount}
                  onChange={(event) => handleDraftChange('installmentCount', event.target.value)}
                  required
                />
              </label>
            ) : null}
          </div>

          {isCreditMode ? (
            <div className="transfer-credit-preview">
              <p>
                Ukupno za vracanje: <strong>{formatRoundedCurrency(totalRepaymentAmount || 0)}</strong>
              </p>
              <p>
                Priblizna rata po potezu: <strong>{formatRoundedCurrency(installmentAmount || 0)}</strong>
              </p>
            </div>
          ) : null}

          {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={isSubmitting}>
              {isSubmitting ? 'Slanje...' : 'Potvrdi transfer'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default StateBudgetTransferModal;
