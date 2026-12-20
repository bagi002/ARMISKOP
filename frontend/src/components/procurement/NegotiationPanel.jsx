import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { marketContractLink } from '../../utils/marketDeskUi';
import { toTargetPayload } from '../../utils/contractTermsUi';
import { NEGOTIATION_STATUS_LABELS, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { statusTone } from '../../utils/procurementTone';
import ArmyTargetFields from './ArmyTargetFields';
import ContractAllocationLoader from './ContractAllocationLoader';
import ContractVariantCard from './ContractVariantCard';
import NegotiationCounterForm from './NegotiationCounterForm';
import { ErrorState, GameButton, useConfirm } from '../ui';
import ProcurementDetailHead from './ProcurementDetailHead';
import ProcurementNotice from './ProcurementNotice';

const MAX_ROUNDS = 3;

function negotiationFacts(negotiation, isOpen, timeline) {
  return [
    { key: 'quantity', label: 'Količina', value: `${formatInteger(negotiation.quantity)} kom` },
    { key: 'round', label: 'Krug', value: `${negotiation.round} od ${MAX_ROUNDS}` },
    ...(isOpen ? [{ key: 'expires', label: 'Važi do', value: formatTurn(negotiation.expiresTurn, timeline) }] : [])
  ];
}

// Pregovor sa jednom kompanijom: poruka kompanije, varijante, kontraponuda, potpis (REQ-SW-161, REQ-SW-162)
// i raspored u jedinice posle potpisa (REQ-SW-205). REQ-SW-1050/1051: zajedničko zaglavlje detalja, odustajanje uz
// potvrdu, a kad potpis ili odustajanje skloni dugme, fokus ide na naslov pregovora (`focusOnMount` i poslije zahtjeva).
function NegotiationPanel({ armies = [], negotiation, signedContract, timeline, isBusy, error, onSign, onCounter, onCancel, focusOnMount = false, simulationId, desk = false, buyerBudget }) {
  const { pathname, search } = useLocation();
  const origin = new URLSearchParams(search);
  if (origin.get('tab') === 'negotiations') origin.set('negotiationScope', 'closed');
  const contractId = signedContract?.id ?? negotiation.contractId;
  const contractLink = desk && contractId ? marketContractLink(simulationId, signedContract?.armyId ?? negotiation.armyId,
    contractId, `${pathname}?${origin}`) : null;
  const confirm = useConfirm();
  const headingRef = useRef(null);
  const stateKey = `${negotiation.id}:${negotiation.status}:${signedContract?.id ?? ''}`;
  const previousKey = useRef(focusOnMount ? null : stateKey);
  const isOpen = negotiation.status === 'offered';
  const needsTarget = isOpen && !negotiation.armyId && !signedContract;
  const [target, setTarget] = useState({ armyId: '' });
  const handleSign = (variant) => onSign(variant, needsTarget ? toTargetPayload(target) : null);
  const handleCancel = async () => {
    const confirmed = await confirm({
      title: 'Odustati od pregovora?',
      message: `Ponuda kompanije ${negotiation.companyName} se zatvara i ugovor se ne potpisuje. Novu ponudu možeš zatražiti na kartici Ponude.`,
      confirmLabel: 'Odustani od pregovora',
      cancelLabel: 'Nastavi pregovor',
      tone: 'red'
    });
    if (confirmed) onCancel();
  };

  useEffect(() => {
    if (previousKey.current !== stateKey) headingRef.current?.focus();
    previousKey.current = stateKey;
  }, [stateKey]);

  return (
    <section className="procurement-negotiation procurement-detail">
      <ProcurementDetailHead headingRef={headingRef} title={`${negotiation.companyName}: ${negotiation.productName}`} meta={`Kupac ${negotiation.stateName}`}
        status={{ label: NEGOTIATION_STATUS_LABELS[negotiation.status] ?? negotiation.status, tone: statusTone(negotiation.status) }}
        facts={negotiationFacts(negotiation, isOpen, timeline)} />

      <blockquote className="procurement-company-message">
        <p>{negotiation.message}</p>
        <cite>{negotiation.origin === 'proactive' ? 'Ponuda na inicijativu kompanije' : 'Odgovor kompanije po pravilima i parametrima'}</cite>
      </blockquote>

      {signedContract ? (
        <ProcurementNotice tone="green">
          Ugovor #{signedContract.id} je potpisan ({formatMoney(signedContract.totalValue)}).
        </ProcurementNotice>
      ) : null}
      {contractLink ? <GameButton size="small" to={contractLink}>Otvori ugovor</GameButton> : null}
      {signedContract?.allocationPending ? <ContractAllocationLoader simulationId={simulationId} contract={signedContract} /> : null}
      {error ? <ErrorState compact title="Radnja nije izvršena" message={error} /> : null}

      {needsTarget ? (
        <div className="procurement-target-box">
          <p className="ui-muted">Ovo je ponuda kompanije; prije potpisa izaberi vojsku koja prima opremu.</p>
          <ArmyTargetFields armies={armies} stateId={negotiation.stateId} value={target} onChange={setTarget} />
        </div>
      ) : null}

      <div className="procurement-variant-list">
        {negotiation.variants.map((variant) => (
          <ContractVariantCard
            key={variant.id}
            variant={variant}
            timeline={timeline} buyerBudget={desk && isOpen ? buyerBudget : undefined}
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
            <GameButton variant="ghost" disabled={isBusy} onClick={handleCancel}>Odustani od pregovora</GameButton>
          </div>
        </>
      ) : null}
    </section>
  );
}

export default NegotiationPanel;
