import { useMemo, useState } from 'react';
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

function resolveImfLoanStatusLabel(status) {
  return status === 'completed' ? 'Zatvoren' : 'Aktivan';
}

function UnImfLoansPanel({ unOrganization, isBusy, onCreateImfLoan }) {
  const [draft, setDraft] = useState(createEmptyImfLoanDraft());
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
    }
  };

  return (
    <section className="un-block">
      <header className="un-block-head">
        <h3>MMF krediti</h3>
        <p className="muted-text">
          Kredit se odobrava samo clanici u krizi i samo uz vazecu rezoluciju ciljanu na tu clanicu.
        </p>
      </header>

      <UnImfLoanForm
        draft={draft}
        memberStates={unOrganization.memberStates}
        availableResolutions={availableResolutions}
        isBusy={isBusy}
        onDraftChange={setDraft}
        onSubmit={handleSubmit}
      />

      {imfLoans.length > 0 ? (
        <div className="un-table-wrap">
          <table className="un-table">
            <thead>
              <tr>
                <th>Korisnik</th>
                <th>Rezolucija</th>
                <th>Glavnica</th>
                <th>Kamata</th>
                <th>Rata</th>
                <th>Otplaceno</th>
                <th>Preostalo</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {imfLoans.map((loan) => (
                <tr key={loan.id}>
                  <td>{loan.toStateName}</td>
                  <td>
                    #{loan.resolutionNumber} · {loan.resolutionTitle}
                  </td>
                  <td>{formatRoundedCurrency(loan.principalAmount)}</td>
                  <td>{Number(loan.interestPercent).toLocaleString('sr-RS')}%</td>
                  <td>{formatRoundedCurrency(loan.installmentAmount)}</td>
                  <td>
                    {loan.paidInstallments}/{loan.installmentCount}
                  </td>
                  <td>{formatRoundedCurrency(loan.remainingAmount)}</td>
                  <td>
                    <span className={`un-status ${loan.status}`}>{resolveImfLoanStatusLabel(loan.status)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted-text">Nema odobrenih MMF kredita.</p>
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
