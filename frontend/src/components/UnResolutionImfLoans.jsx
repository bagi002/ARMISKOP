import { formatRoundedCurrency } from '../utils/displayNumber';
import { toggleImfLoan } from '../utils/simulationUnResolutionDraftUi';

function describeImfLoan(loan) {
  return `${loan.toStateName}: ${formatRoundedCurrency(loan.principalAmount)}, ${loan.interestPercent}% kamate, ${loan.installmentCount} rata`;
}

// Odredba "Odobravanje MMF kredita": rezolucija navodi predloge na cekanju i isplacuje ih po usvajanju (REQ-SW-257).
function UnResolutionImfLoans({ draft, proposals, onDraftChange }) {
  return (
    <section className="un-imf-provision">
      <header>
        <h5>Odobravanje MMF kredita</h5>
        <p className="muted-text">Izabrani predlozi se isplacuju iz UN trezora kada rezolucija bude usvojena; odbijena ih vraca na cekanje.</p>
      </header>
      {proposals.length === 0 ? (
        <p className="muted-text">Nema predloga na cekanju. Kredit se predlaze u Trezor &gt; MMF krediti.</p>
      ) : (
        <ul className="un-imf-provision-list">
          {proposals.map((loan) => (
            <li key={loan.id}>
              <label>
                <input type="checkbox" checked={draft.imfLoanIds.includes(String(loan.id))} onChange={() => onDraftChange(toggleImfLoan(draft, loan.id))} />
                <span>
                  <strong>#{loan.id} · {describeImfLoan(loan)}</strong>
                  <small>Predlog: {loan.proposerStateName ?? 'nepoznato'}</small>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export { describeImfLoan };
export default UnResolutionImfLoans;
