import { formatRoundedCurrency } from '../utils/displayNumber';

function resolveImfLoanStatusLabel(status) {
  return status === 'completed' ? 'Zatvoren' : 'Aktivan';
}

function UnImfLoanCard({ loan }) {
  const paidInstallments = Number(loan.paidInstallments ?? 0);
  const installmentCount = Math.max(1, Number(loan.installmentCount ?? 1));
  const progressPercent = Math.min(100, Math.round((paidInstallments / installmentCount) * 100));

  return (
    <article className={`un-loan-card is-${loan.status}`}>
      <header>
        <div>
          <span className="un-eyebrow">Korisnik kredita</span>
          <strong>{loan.toStateName}</strong>
        </div>
        <span className={`un-status ${loan.status}`}>{resolveImfLoanStatusLabel(loan.status)}</span>
      </header>

      <p className="un-loan-resolution">
        Rezolucija #{loan.resolutionNumber} · {loan.resolutionTitle}
      </p>

      <dl className="un-loan-facts">
        <div>
          <dt>Glavnica</dt>
          <dd>{formatRoundedCurrency(loan.principalAmount)}</dd>
        </div>
        <div>
          <dt>Preostalo</dt>
          <dd>{formatRoundedCurrency(loan.remainingAmount)}</dd>
        </div>
        <div>
          <dt>Rata</dt>
          <dd>{formatRoundedCurrency(loan.installmentAmount)}</dd>
        </div>
        <div>
          <dt>Kamata</dt>
          <dd>{Number(loan.interestPercent).toLocaleString('sr-RS')}%</dd>
        </div>
      </dl>

      <div className="un-loan-progress">
        <span>
          Otplaceno {paidInstallments}/{installmentCount} rata
        </span>
        <div className="un-progress-track" aria-label={`Otplata kredita ${progressPercent}%`}>
          <span className="un-progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
      </div>
    </article>
  );
}

export default UnImfLoanCard;
