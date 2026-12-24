import { useState } from 'react';
import UnImfLoanCard from './UnImfLoanCard';
import UnImfLoanForm from './UnImfLoanForm';
import { useMultiplayer } from '../context/MultiplayerContext';
import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { GameButton } from './ui';


function createEmptyImfLoanDraft() {
  return { proposerStateId: '', toStateId: '', principalAmount: '', interestPercent: '3', installmentCount: '6' };
}

// MMF: predlozi na cekanju (odobrava ih rezolucija), zatim aktivni i zatvoreni krediti i otplate (REQ-SW-031, REQ-SW-257).
function UnImfLoansPanel({ unOrganization, states, isBusy, onCreateImfLoan, onWithdrawImfLoan }) {
  const [draft, setDraft] = useState(createEmptyImfLoanDraft());
  const [isLoanFormOpen, setIsLoanFormOpen] = useState(false);
  const { ownsState } = useMultiplayer();
  const imfLoans = unOrganization.imfLoans ?? [];
  const proposals = imfLoans.filter((loan) => loan.status === 'proposed');
  const decided = imfLoans.filter((loan) => loan.status !== 'proposed');

  const handleSubmit = async () => {
    if (await onCreateImfLoan(draft)) {
      setDraft(createEmptyImfLoanDraft());
      setIsLoanFormOpen(false);
    }
  };

  return (
    <section className="un-card">
      <header className="un-card-head">
        <div>
          <h3>MMF krediti</h3>
          <p className="ui-muted">
            Kredit može dobiti bilo koja država. Predlog se čuva, a novac se isplaćuje iz UN trezora tek kada ga usvojena
            rezolucija odobri (Rezolucije &gt; Predlog rezolucije &gt; Odobravanje MMF kredita).
          </p>
        </div>
        <GameButton variant="primary" aria-expanded={isLoanFormOpen} onClick={() => setIsLoanFormOpen((isOpen) => !isOpen)}>
          {isLoanFormOpen ? 'Zatvori formu' : 'Predloži kredit'}
        </GameButton>
      </header>

      {isLoanFormOpen ? (
        <div className="un-action-form-panel">
          <UnImfLoanForm draft={draft} states={states} isBusy={isBusy} onDraftChange={setDraft} onSubmit={handleSubmit} />
        </div>
      ) : null}

      <h4 className="un-section-title">Predlozi na čekanju ({proposals.length})</h4>
      {proposals.length > 0 ? (
        <div className="un-loan-grid">
          {proposals.map((loan) => (
            <UnImfLoanCard key={loan.id} loan={loan} isBusy={isBusy} onWithdraw={onWithdrawImfLoan}
              canWithdraw={!loan.resolutionId && loan.proposerStateId !== null && ownsState(loan.proposerStateId)} />
          ))}
        </div>
      ) : (
        <p className="ui-muted">Nema predloga. Predloži kredit dugmetom iznad, pa ga uvrsti u rezoluciju.</p>
      )}

      <h4 className="un-section-title">Odobreni i zatvoreni krediti</h4>
      {decided.length > 0 ? (
        <div className="un-loan-grid">
          {decided.map((loan) => <UnImfLoanCard key={loan.id} loan={loan} />)}
        </div>
      ) : (
        <p className="ui-muted">Još nijedan kredit nije odobren rezolucijom.</p>
      )}

      <h4 className="un-section-title">Posljednje otplate</h4>
      {(unOrganization.recentImfInstallments ?? []).length > 0 ? (
        <ul className="un-ledger">
          {unOrganization.recentImfInstallments.map((installment) => (
            <li key={installment.id}>
              <span className="un-ledger-type type-imf">MMF rata</span>
              <span>
                <strong>{installment.toStateName}</strong>
                <small>{formatUnInGameDate(installment.paymentYear, installment.paymentMonth)}</small>
              </span>
              <span className="un-ledger-amount">+{formatRoundedCurrency(installment.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="ui-muted">Nema zabilježenih otplata.</p>
      )}
    </section>
  );
}

export default UnImfLoansPanel;
