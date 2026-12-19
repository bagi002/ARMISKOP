import { formatMoney } from '../../utils/procurementUi';

// Novac ugovora: placeno = predato + placeno a nepredato + zadrzano + vraceno; svaka uplata je odmah kod firme (REQ-SW-164, REQ-SW-190, REQ-SW-191).
function ContractMoneyFacts({ contract }) {
  return (
    <dl className="procurement-variant-facts">
      <div><dt>Vrijednost</dt><dd>{formatMoney(contract.totalValue)}</dd></div>
      <div><dt>Plaćeno firmi</dt><dd>{formatMoney(contract.paidTotal)}</dd></div>
      <div><dt>Predato</dt><dd>{formatMoney(contract.deliveredValue)}</dd></div>
      <div><dt>Plaćeno, još nepredato</dt><dd>{formatMoney(contract.escrow)}</dd></div>
      {contract.retainedTotal > 0 && <div><dt>Zadržano (kupac nije platio)</dt><dd>{formatMoney(contract.retainedTotal)}</dd></div>}
      <div><dt>Vraćeno</dt><dd>{formatMoney(contract.refundedTotal)}</dd></div>
      <div><dt>Penali kupcu</dt><dd>{formatMoney(contract.penaltiesTotal)}</dd></div>
    </dl>
  );
}

export default ContractMoneyFacts;
