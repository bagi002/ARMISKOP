import { useState } from 'react';
import { toTargetPayload } from '../../utils/contractTermsUi';
import { NEGOTIATION_STATUS_LABELS, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import ArmyTargetFields from './ArmyTargetFields';
import ContractAllocationLoader from './ContractAllocationLoader';
import ContractVariantCard from './ContractVariantCard';
import NegotiationCounterForm from './NegotiationCounterForm';
import { ErrorState, GameButton } from '../ui';
import ProcurementNotice from './ProcurementNotice';
import StatusChip from './StatusChip';

// Pregovor sa jednom kompanijom: poruka kompanije, varijante, kontraponuda, potpis (REQ-SW-161, REQ-SW-162)
// i raspored u jedinice posle potpisa (REQ-SW-205).
function NegotiationPanel({ simulationId, armies = [], negotiation, signedContract, timeline, isBusy, error, onSign, onCounter, onCancel }) {
  const isOpen = negotiation.status === 'offered';
  const needsTarget = isOpen && !negotiation.armyId && !signedContract;
  const [target, setTarget] = useState({ armyId: '' });
  const handleSign = (variant) => onSign(variant, needsTarget ? toTargetPayload(target) : null);

  return (
    <section className="procurement-negotiation">
      <header className="procurement-negotiation-head">
        <div>
          <h3>{negotiation.companyName}: {negotiation.productName}</h3>
          <p className="ui-muted">
            Kupac {negotiation.stateName} · {formatInteger(negotiation.quantity)} kom · krug {negotiation.round}
            {isOpen ? ` · vazi do ${formatTurn(negotiation.expiresTurn, timeline)}` : ''}
          </p>
        </div>
        <StatusChip status={negotiation.status} label={NEGOTIATION_STATUS_LABELS[negotiation.status]} />
      </header>

      <blockquote className="procurement-company-message">
        <p>{negotiation.message}</p>
        <cite>{negotiation.origin === 'proactive' ? 'Ponuda na inicijativu kompanije' : 'Odgovor kompanije po pravilima i parametrima'}</cite>
      </blockquote>

      {signedContract ? (
        <ProcurementNotice tone="green">
          Ugovor #{signedContract.id} je potpisan ({formatMoney(signedContract.totalValue)}). Pregled, uplate, aneks i otkaz su na stranici vojske u panelu „Nabavke vojske“.
        </ProcurementNotice>
      ) : null}
      {signedContract?.allocationPending ? <ContractAllocationLoader simulationId={simulationId} contract={signedContract} /> : null}
      {error ? <ErrorState title="Radnja nije izvrsena" message={error} /> : null}

      {needsTarget ? (
        <div className="procurement-target-box">
          <p className="ui-muted">Ovo je ponuda kompanije; pre potpisa izaberi vojsku koja prima opremu.</p>
          <ArmyTargetFields simulationId={simulationId} armies={armies} stateId={negotiation.stateId} value={target} onChange={setTarget} />
        </div>
      ) : null}

      <div className="procurement-variant-list">
        {negotiation.variants.map((variant) => (
          <ContractVariantCard
            key={variant.id}
            variant={variant}
            timeline={timeline}
            canSign={isOpen && !signedContract && (!needsTarget || Boolean(target.armyId))}
            isBusy={isBusy}
            onSign={handleSign}
          />
        ))}
      </div>

      {isOpen && !signedContract ? (
        <>
          <NegotiationCounterForm negotiation={negotiation} timeline={timeline} isBusy={isBusy} onCounter={onCounter} />
          <div className="co-actions">
            <GameButton variant="ghost" disabled={isBusy} onClick={onCancel}>Odustani od pregovora</GameButton>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default NegotiationPanel;
