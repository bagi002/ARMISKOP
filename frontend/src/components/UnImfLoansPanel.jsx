import { useMemo, useState } from 'react';
import UnImfLoanCard from './UnImfLoanCard';
import UnImfLoanForm from './UnImfLoanForm';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';

function createEmptyImfLoanDraft() {
  return {
    toStateId: '',
    resolutionId: '',
    principalAmount: '',
    interestPercent: '3',
    installmentCount: '6'
  };
}

function UnImfLoansPanel({ unOrganization, isBusy, onCreateImfLoan }) {
  const [draft, setDraft] = useState(createEmptyImfLoanDraft());
  const [isLoanFormOpen, setIsLoanFormOpen] = useState(false);
  const imfLoans = unOrganization.imfLoans ?? [];
  const usedResolutionIds = useMemo(() => new Set(imfLoans.map((loan) => Number(loan.resolutionId))), [imfLoans]);
  const pendingTransitionTargetIds = useMemo(
    () =>
      new Set(
        (unOrganization.resolutions ?? [])
          .filter(
            (resolution) =>
              ['replacement', 'repeal'].includes(resolution.resolutionType) && resolution.status === 'pending'
          )
          .map((resolution) => Number(resolution.repealsResolutionId ?? resolution.replacesResolutionId))
      ),
    [unOrganization.resolutions]
  );
  const availableResolutions = useMemo(() => {
    const targetStateId = Number(draft.toStateId);

    if (!Number.isInteger(targetStateId) || targetStateId <= 0) {
      return [];
    }

    return (unOrganization.resolutions ?? []).filter(
      (resolution) =>
        resolution.isEnforced &&
        resolution.targetScope === 'state' &&
        Number(resolution.targetStateId) === targetStateId &&
        !usedResolutionIds.has(Number(resolution.id)) &&
        !pendingTransitionTargetIds.has(Number(resolution.id))
    );
  }, [draft.toStateId, pendingTransitionTargetIds, unOrganization.resolutions, usedResolutionIds]);

  const handleSubmit = async () => {
    const isSuccess = await onCreateImfLoan(draft);

    if (isSuccess) {
      setDraft(createEmptyImfLoanDraft());
      setIsLoanFormOpen(false);
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head un-block-head-actions">
        <div>
          <h3>MMF krediti</h3>
          <p className="muted-text">
            Kredit se odobrava clanici u krizi uz vazecu rezoluciju ciljanu na tu clanicu.
          </p>
        </div>
        <button
          type="button"
          className="button primary"
          aria-expanded={isLoanFormOpen}
          onClick={() => setIsLoanFormOpen((isOpen) => !isOpen)}
        >
          {isLoanFormOpen ? 'Zatvori formu' : 'Odobri novi kredit'}
        </button>
      </header>

      {isLoanFormOpen ? (
        <div className="un-action-form-panel">
          <UnImfLoanForm
            draft={draft}
            memberStates={unOrganization.memberStates}
            availableResolutions={availableResolutions}
            isBusy={isBusy}
            onDraftChange={setDraft}
            onSubmit={handleSubmit}
          />
        </div>
      ) : null}

      {imfLoans.length > 0 ? (
        <div className="un-loan-grid">
          {imfLoans.map((loan) => (
            <UnImfLoanCard key={loan.id} loan={loan} />
          ))}
        </div>
      ) : (
        <div className="un-empty-state">
          <strong>Nema odobrenih MMF kredita</strong>
          <p className="muted-text">Kada postoji odgovarajuca rezolucija, kredit se odobrava kroz akciju iznad.</p>
        </div>
      )}

      <h4 className="un-subhead">Poslednje otplate</h4>
      {(unOrganization.recentImfInstallments ?? []).length > 0 ? (
        <ul className="un-simple-list">
          {unOrganization.recentImfInstallments.map((installment) => (
            <li key={installment.id}>
              <div>
                <strong>{installment.toStateName}</strong>
                <span className="muted-text">
                  Rata · {formatUnInGameDate(installment.paymentYear, installment.paymentMonth)}
                </span>
              </div>
              <span>{formatRoundedCurrency(installment.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted-text">Nema zabelezenih otplata.</p>
      )}
    </section>
  );
}

export default UnImfLoansPanel;
