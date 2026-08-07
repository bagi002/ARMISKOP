import { useMemo, useState } from 'react';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnEntityOptionLabel, formatUnInGameDate } from '../utils/simulationUnUi';

function resolveImfLoanStatusLabel(status) {
  if (status === 'completed') {
    return 'Zatvoren';
  }

  return 'Aktivan';
}

function UnImfLoansPanel({
  unOrganization,
  imfLoanError,
  imfLoanMessage,
  isSubmittingImfLoan,
  onCreateImfLoan
}) {
  const [draft, setDraft] = useState({
    toStateId: '',
    resolutionId: '',
    principalAmount: '',
    interestPercent: '3',
    installmentCount: '6'
  });

  const usedResolutionIds = useMemo(() => {
    return new Set((unOrganization?.imfLoans ?? []).map((loan) => Number(loan.resolutionId)));
  }, [unOrganization]);

  const adoptedResolutionOptions = useMemo(() => {
    const normalizedTargetStateId = Number(draft.toStateId);

    if (!Number.isInteger(normalizedTargetStateId) || normalizedTargetStateId <= 0) {
      return [];
    }

    return (unOrganization?.resolutions ?? []).filter((resolution) => {
      return (
        resolution.status === 'adopted' &&
        resolution.targetScope === 'state' &&
        Number(resolution.targetStateId) === normalizedTargetStateId &&
        !usedResolutionIds.has(Number(resolution.id))
      );
    });
  }, [draft.toStateId, unOrganization, usedResolutionIds]);

  const handleTargetStateChange = (nextStateId) => {
    setDraft((previous) => ({
      ...previous,
      toStateId: nextStateId,
      resolutionId: ''
    }));
  };

  const handleSubmit = async () => {
    const isSuccess = await onCreateImfLoan(draft);

    if (isSuccess) {
      setDraft({
        toStateId: '',
        resolutionId: '',
        principalAmount: '',
        interestPercent: '3',
        installmentCount: '6'
      });
    }
  };

  return (
    <>
      {imfLoanError ? <p className="form-message error">{imfLoanError}</p> : null}
      {imfLoanMessage ? <p className="form-message success">{imfLoanMessage}</p> : null}

      <section className="unv2-data-block">
        <h4>MMF kredit drzavi u krizi</h4>
        <div className="unv2-action-row">
          <label>
            Ciljna clanica
            <select value={draft.toStateId} onChange={(event) => handleTargetStateChange(event.target.value)}>
              <option value="">Izaberi clanicu</option>
              {(unOrganization?.memberStates ?? []).map((stateOption) => (
                <option key={`imf-loan-state-${stateOption.stateId}`} value={stateOption.stateId}>
                  {formatUnEntityOptionLabel(stateOption)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Usvojena rezolucija
            <select
              value={draft.resolutionId}
              onChange={(event) => setDraft((previous) => ({ ...previous, resolutionId: event.target.value }))}
            >
              <option value="">
                {draft.toStateId ? (adoptedResolutionOptions.length > 0 ? 'Izaberi rezoluciju' : 'Nema dostupnih rezolucija') : 'Prvo izaberi clanicu'}
              </option>
              {adoptedResolutionOptions.map((resolution) => (
                <option key={`imf-loan-resolution-${resolution.id}`} value={resolution.id}>
                  #{resolution.resolutionNumber} · {resolution.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Glavnica
            <input
              type="number"
              min="0"
              step="1"
              value={draft.principalAmount}
              onChange={(event) => setDraft((previous) => ({ ...previous, principalAmount: event.target.value }))}
              placeholder="50000"
            />
          </label>
          <label>
            Kamata (%)
            <input
              type="number"
              min="0"
              step="0.1"
              value={draft.interestPercent}
              onChange={(event) => setDraft((previous) => ({ ...previous, interestPercent: event.target.value }))}
            />
          </label>
          <label>
            Broj rata
            <input
              type="number"
              min="1"
              step="1"
              value={draft.installmentCount}
              onChange={(event) => setDraft((previous) => ({ ...previous, installmentCount: event.target.value }))}
            />
          </label>
          <button
            type="button"
            className="button secondary"
            disabled={!draft.toStateId || !draft.resolutionId || !draft.principalAmount || !draft.installmentCount || isSubmittingImfLoan}
            onClick={handleSubmit}
          >
            Odobri MMF kredit
          </button>
        </div>
      </section>

      <section className="unv2-data-block">
        <h4>MMF krediti</h4>
        {(unOrganization?.imfLoans ?? []).length > 0 ? (
          <div className="unv2-card-list">
            {(unOrganization?.imfLoans ?? []).map((loan) => (
              <article key={`un-imf-loan-${loan.id}`} className="unv2-card">
                <div className="unv2-card-head">
                  <strong>{loan.toStateName}</strong>
                  <span className={`un-status-badge ${loan.status}`}>{resolveImfLoanStatusLabel(loan.status)}</span>
                </div>
                <p className="muted-text">
                  Rezolucija #{loan.resolutionNumber}: {loan.resolutionTitle}
                </p>
                <p className="muted-text">
                  Glavnica: {formatRoundedCurrency(loan.principalAmount)} · Kamata: {Number(loan.interestPercent).toLocaleString('sr-RS')}%
                </p>
                <p className="muted-text">
                  Rata: {formatRoundedCurrency(loan.installmentAmount)} · Otplata: {loan.paidInstallments}/{loan.installmentCount}
                </p>
                <p className="muted-text">
                  Preostalo: {formatRoundedCurrency(loan.remainingAmount)} · Odobreno: {formatUnInGameDate(loan.approvedYear, loan.approvedMonth)}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">UN trenutno nema aktivnih ni zatvorenih MMF kredita.</p>
        )}
      </section>

      <section className="unv2-data-block">
        <h4>Nedavne MMF rate</h4>
        {(unOrganization?.recentImfInstallments ?? []).length > 0 ? (
          <div className="unv2-compact-list">
            {(unOrganization?.recentImfInstallments ?? []).map((installment) => (
              <article key={`un-imf-installment-${installment.id}`} className="unv2-compact-item">
                <div>
                  <strong>{installment.toStateName}</strong>
                  <p className="muted-text">Otplata rate · {formatUnInGameDate(installment.paymentYear, installment.paymentMonth)}</p>
                </div>
                <span>{formatRoundedCurrency(installment.amount)}</span>
              </article>
            ))}
          </div>
        ) : (
          <p className="muted-text">Nema zabelezenih MMF otplata.</p>
        )}
      </section>
    </>
  );
}

export default UnImfLoansPanel;
