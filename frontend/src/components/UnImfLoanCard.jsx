import { formatRoundedCurrency } from '../utils/displayNumber';
import { formatUnInGameDate } from '../utils/simulationUnUi';
import { GameButton } from './ui';


const STATUS_LABELS = {
  proposed: 'Predlog',
  active: 'Aktivan',
  completed: 'Zatvoren',
  unfunded: 'Nije isplacen',
  withdrawn: 'Povucen'
};

function describeOrigin(loan) {
  if (loan.status === 'proposed') {
    return loan.resolutionId
      ? `U rezoluciji #${loan.resolutionNumber} koja je na glasanju`
      : 'Ceka rezoluciju koja ce ga odobriti';
  }
  if (loan.status === 'unfunded') return `Rezolucija #${loan.resolutionNumber} usvojena, ali UN trezor nije imao dovoljno sredstava`;
  if (loan.status === 'withdrawn') return 'Predlagac je povukao predlog';
  return `Rezolucija #${loan.resolutionNumber} · ${loan.resolutionTitle}`;
}

// Kartica MMF kredita u svim fazama: predlog, aktivan, zatvoren, neisplacen ili povucen (REQ-SW-031, REQ-SW-257).
function UnImfLoanCard({ loan, canWithdraw = false, isBusy = false, onWithdraw }) {
  const paidInstallments = Number(loan.paidInstallments ?? 0);
  const installmentCount = Math.max(1, Number(loan.installmentCount ?? 1));
  const progressPercent = Math.min(100, Math.round((paidInstallments / installmentCount) * 100));
  const isRunning = loan.status === 'active' || loan.status === 'completed';

  return (
    <article className={`un-loan-card is-${loan.status}`}>
      <header>
        <div>
          <span className="un-eyebrow">Korisnik kredita</span>
          <strong>{loan.toStateName}</strong>
        </div>
        <span className={`un-status ${loan.status}`}>{STATUS_LABELS[loan.status] ?? loan.status}</span>
      </header>

      <p className="un-loan-resolution">{describeOrigin(loan)}</p>
      {loan.proposerStateName ? (
        <p className="muted-text un-loan-proposer">
          Predlozila: {loan.proposerStateName} · {formatUnInGameDate(loan.proposedYear, loan.proposedMonth)}
        </p>
      ) : null}

      <dl className="un-loan-facts">
        <div><dt>Glavnica</dt><dd>{formatRoundedCurrency(loan.principalAmount)}</dd></div>
        <div><dt>{isRunning ? 'Preostalo' : 'Za otplatu'}</dt><dd>{formatRoundedCurrency(loan.remainingAmount)}</dd></div>
        <div><dt>Rata</dt><dd>{formatRoundedCurrency(loan.installmentAmount)}</dd></div>
        <div><dt>Kamata</dt><dd>{Number(loan.interestPercent).toLocaleString('sr-RS')}%</dd></div>
      </dl>

      {isRunning ? (
        <div className="un-loan-progress">
          <span>Otplaceno {paidInstallments}/{installmentCount} rata</span>
          <div className="un-progress-track" aria-label={`Otplata kredita ${progressPercent}%`}>
            <span className="un-progress-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>
      ) : null}

      {canWithdraw ? (
        <GameButton variant="ghost" disabled={isBusy} onClick={() => onWithdraw(loan)}>Povuci predlog</GameButton>
      ) : null}
    </article>
  );
}

export default UnImfLoanCard;
