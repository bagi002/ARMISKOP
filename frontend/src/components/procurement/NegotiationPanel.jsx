import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { marketContractLink } from '../../utils/marketDeskUi';
import { isProgressTab } from '../../utils/procurementProgressUi';
import { toTargetPayload } from '../../utils/contractTermsUi';
import useCounterDraft from '../../hooks/useCounterDraft';
import { describeOfferDeadline } from '../../utils/negotiationDiffUi';
import { NEGOTIATION_STATUS_LABELS, formatInteger, formatMoney } from '../../utils/procurementUi';
import { statusTone } from '../../utils/procurementTone';
import ArmyTargetFields from './ArmyTargetFields';
import ContractAllocationLoader from './ContractAllocationLoader';
import NegotiationCounterForm from './NegotiationCounterForm';
import NegotiationDifference from './NegotiationDifference';
import NegotiationOffer from './NegotiationOffer';
import ProductArt from './ProductArt';
import { ErrorState, GameButton, useConfirm } from '../ui';
import ProcurementDetailHead from './ProcurementDetailHead';
import ProcurementNotice from './ProcurementNotice';

const MAX_ROUNDS = 3;

// Rok i iskorišteni krugovi su u zaglavlju, jer poslije njih ponuda propada (REQ-SW-1386).
function NegotiationClock({ negotiation, timeline }) {
  const deadline = describeOfferDeadline(negotiation.expiresTurn, timeline);
  const isFinal = negotiation.round >= MAX_ROUNDS;
  return (
    <div className="negotiation-clock">
      {deadline ? <strong className={deadline.urgent ? 'is-urgent' : undefined}>{deadline.text}</strong> : null}
      <span className="negotiation-rounds">
        <span aria-hidden="true">{Array.from({ length: MAX_ROUNDS }, (_, index) => <i key={index} className={index < negotiation.round ? 'is-used' : undefined} />)}</span>
        {isFinal ? 'Posljednja ponuda' : `Krug ${negotiation.round} od ${MAX_ROUNDS}`}
      </span>
    </div>
  );
}

// Pregovor sa jednom kompanijom: poruka kompanije, varijante, kontraponuda, potpis (REQ-SW-161, REQ-SW-162)
// i raspored u jedinice posle potpisa (REQ-SW-205). REQ-SW-1050/1051: zajedničko zaglavlje detalja, odustajanje uz
// potvrdu, a kad potpis ili odustajanje skloni dugme, fokus ide na naslov pregovora (`focusOnMount` i poslije zahtjeva).
// REQ-SW-1463: lijevo ponuda, desno kontraponuda sa razlikom ispod polja; potpis i slanje su na dnu svoje strane.
function NegotiationPanel({ armies = [], negotiation, signedContract, timeline, isBusy, error, onSign, onCounter, onCancel, focusOnMount = false, simulationId, desk = false, buyerBudget }) {
  const { pathname, search } = useLocation();
  const origin = new URLSearchParams(search);
  if (isProgressTab(origin.get('tab'))) origin.set('negotiation', negotiation.id);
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
  const [variantId, setVariantId] = useState(null);
  const variant = negotiation.variants.find(({ id }) => id === variantId) ?? negotiation.variants[0] ?? null;
  const draft = useCounterDraft(negotiation);
  const canCounter = isOpen && !signedContract;
  const isFinal = canCounter && negotiation.round >= MAX_ROUNDS;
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

  // Poslije posljednjeg kruga dugme slanja više ne prima fokus, pa ga preuzima naslov.
  const wasFinal = useRef(isFinal);
  useEffect(() => {
    if (isFinal && !wasFinal.current) headingRef.current?.focus();
    wasFinal.current = isFinal;
  }, [isFinal]);

  return (
    <section className="procurement-negotiation procurement-detail">
      <ProcurementDetailHead headingRef={headingRef} title={negotiation.productName}
        media={<ProductArt category={negotiation.category} productId={negotiation.productId} />}
        meta={`${negotiation.companyName} · ${negotiation.stateName} traži ${formatInteger(negotiation.quantity)} kom`}
        status={canCounter ? null : { label: NEGOTIATION_STATUS_LABELS[negotiation.status] ?? negotiation.status, tone: statusTone(negotiation.status) }}
        actions={canCounter ? <NegotiationClock negotiation={negotiation} timeline={timeline} /> : null} />

      {signedContract ? (
        <ProcurementNotice tone="green">
          Ugovor #{signedContract.id} je potpisan ({formatMoney(signedContract.totalValue)}).
        </ProcurementNotice>
      ) : null}
      {contractLink ? <GameButton size="small" to={contractLink}>Otvori ugovor</GameButton> : null}
      {signedContract?.allocationPending ? <ContractAllocationLoader simulationId={simulationId} contract={signedContract} /> : null}
      {error ? <ErrorState compact title="Radnja nije izvršena" message={error} /> : null}

      <div className={`negotiation-board${canCounter ? '' : ' is-closed'}`}>
        <NegotiationOffer negotiation={negotiation} variant={variant} onSelect={setVariantId} timeline={timeline}
          buyerBudget={desk && isOpen ? buyerBudget : undefined} canSign={canCounter && (!needsTarget || Boolean(target.armyId))}
          isSigned={negotiation.status === 'signed' || Boolean(signedContract)} installments={signedContract?.installments} isBusy={isBusy} onSign={handleSign}>
          {needsTarget ? (
            <div className="procurement-target-box">
              <p className="ui-muted">Prije potpisa izaberi vojsku koja prima opremu.</p>
              <ArmyTargetFields armies={armies} stateId={negotiation.stateId} value={target} onChange={setTarget} />
            </div>
          ) : null}
        </NegotiationOffer>
        {canCounter ? (
          <NegotiationCounterForm negotiation={negotiation} draft={draft} timeline={timeline} isBusy={isBusy} onCounter={onCounter}
            difference={<NegotiationDifference negotiation={negotiation} variant={variant} parameter={draft.parameter} value={draft.value} timeline={timeline} />}>
            <GameButton variant="ghost" disabled={isBusy} onClick={handleCancel}>Odustani od pregovora</GameButton>
          </NegotiationCounterForm>
        ) : null}
      </div>
    </section>
  );
}

export default NegotiationPanel;
