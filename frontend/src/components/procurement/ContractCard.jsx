import { CONTRACT_STATUS_LABELS, formatInteger, formatTurn } from '../../utils/procurementUi';
import { statusAccent } from '../../utils/procurementTone';
import { GamePanel } from '../ui';
import ContractMoneyFacts from './ContractMoneyFacts';
import ContractScheduleTables from './ContractScheduleTables';
import StatusChip from './StatusChip';

// Ugovor kao kartica kita (pregled kompanije, samo citanje): novac, serije i rate (REQ-SW-163, REQ-SW-164).
function ContractCard({ contract, timeline }) {
  return (
    <GamePanel as="article" chamfered={false} accent={statusAccent(contract.status)} className="procurement-contract-card">
      <header className="procurement-variant-head">
        <div>
          <h4>#{contract.id} {contract.productName} · {contract.companyName}</h4>
          <p className="ui-muted">
            {contract.stateName} → {contract.armyName ?? 'vojska'} · {formatInteger(contract.quantity)} kom · potpisan {formatTurn(contract.signedTurn, timeline)}
            {contract.terms?.label ? ` · ${contract.terms.label}` : ''}
          </p>
        </div>
        <StatusChip status={contract.status} label={CONTRACT_STATUS_LABELS[contract.status]} />
      </header>
      <ContractMoneyFacts contract={contract} />
      <ContractScheduleTables contract={contract} timeline={timeline} />
    </GamePanel>
  );
}

export default ContractCard;
