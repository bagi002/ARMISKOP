import { formatRoundedCurrency } from '../utils/displayNumber';

function UnTreasurySummary({ unOrganization }) {
  const expectedTaxIncome = (unOrganization.complianceBoard ?? []).reduce(
    (total, complianceRow) => total + Number(complianceRow.estimatedTaxAmount ?? 0),
    0
  );
  const activeLoanCount = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active').length;

  return (
    <section className="un-treasury-overview" aria-label="Finansijski sazetak UN">
      <div className="un-treasury-overview-copy">
        <span className="un-eyebrow">Finansijski pregled</span>
        <strong>Trezor UN</strong>
        <p>Sazetak ostaje vidljiv dok radis sa prilivima, kreditima ili vojskama.</p>
      </div>

      <div className="un-treasury-stats">
        <div className="un-treasury-stat is-primary">
          <span>Raspolozivo</span>
          <strong>{formatRoundedCurrency(unOrganization.treasuryBudget ?? 0)}</strong>
        </div>
        <div className="un-treasury-stat">
          <span>Ocekivana taksa</span>
          <strong>{formatRoundedCurrency(expectedTaxIncome)}</strong>
          <small>Sledeci potez</small>
        </div>
        <div className="un-treasury-stat">
          <span>Aktivni MMF krediti</span>
          <strong>{activeLoanCount}</strong>
          <small>Otvorene obaveze</small>
        </div>
      </div>
    </section>
  );
}

export default UnTreasurySummary;
