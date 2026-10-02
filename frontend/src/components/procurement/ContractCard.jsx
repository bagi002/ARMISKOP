import { CONTRACT_STATUS_LABELS, formatInteger, formatTurn } from '../../utils/procurementUi';
import ContractMoneyFacts from './ContractMoneyFacts';
import ContractScheduleTables from './ContractScheduleTables';

// Ugovor kao kartica (pregled kompanije, samo citanje): novac, serije i rate (REQ-SW-163, REQ-SW-164).
function ContractCard({ contract, timeline }) {
  return (
    <article className={`procurement-contract-card status-${contract.status}`}>
      <header className="procurement-variant-head">
        <div>
          <h4>#{contract.id} {contract.productName} · {contract.companyName}</h4>
          <p className="muted-text">
            {contract.stateName} → {contract.armyName ?? 'vojska'} · {formatInteger(contract.quantity)} kom · potpisan {formatTurn(contract.signedTurn, timeline)}
            {contract.terms?.label ? ` · ${contract.terms.label}` : ''}
          </p>
        </div>
        <span className={`procurement-status status-${contract.status}`}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</span>
      </header>
      <ContractMoneyFacts contract={contract} />
      <ContractScheduleTables contract={contract} timeline={timeline} />
    </article>
  );
}

export default ContractCard;
