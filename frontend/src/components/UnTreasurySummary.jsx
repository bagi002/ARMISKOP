import UnMetricsBar from './UnMetricsBar';
import { formatRoundedCurrency } from '../utils/displayNumber';

// Finansijski sazetak trezora, vidljiv iznad svih celina taba (REQ-SW-208).
function UnTreasurySummary({ unOrganization }) {
  const expectedTaxIncome = (unOrganization.complianceBoard ?? []).reduce(
    (total, complianceRow) => total + Number(complianceRow.estimatedTaxAmount ?? 0),
    0
  );
  const activeLoanCount = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active').length;
  const metrics = [
    { key: 'available', label: 'Raspoloživo', value: formatRoundedCurrency(unOrganization.treasuryBudget ?? 0), hint: 'Stanje trezora', tone: 'primary' },
    { key: 'tax', label: 'Očekivana taksa', value: formatRoundedCurrency(expectedTaxIncome), hint: 'Sljedeći potez' },
    { key: 'loans', label: 'Aktivni MMF krediti', value: activeLoanCount, hint: 'Otvorene obaveze članica' }
  ];

  return <UnMetricsBar metrics={metrics} />;
}

export default UnTreasurySummary;
