import { useEffect, useMemo, useState } from 'react';
import { fetchMarketOffers } from '../api/simulationProcurementApi';
import useArmyWeaponPurchaseDraft from '../hooks/useArmyWeaponPurchaseDraft';
import useContractNegotiation from '../hooks/useContractNegotiation';
import { resolveSortedOffers } from '../utils/armyWeaponPurchaseCatalogUi';
import { createEmptyTerms, toDesiredTerms } from '../utils/contractTermsUi';
import { marketWeaponCategoryOptions } from '../utils/simulationMarketUi';
import ArmyContractAllocation from './ArmyContractAllocation';
import ArmyPurchaseWorkspace from './ArmyPurchaseWorkspace';
import ArmyPurchaseWeaponStats from './ArmyPurchaseWeaponStats';
import ArmyTenderPanel from './ArmyTenderPanel';
import NegotiationPanel from './procurement/NegotiationPanel';
import { GameButton, GameModal } from './ui';

// Nabavka za vojsku preko ugovora sa kompanijom (REQ-SW-161, REQ-SW-162, REQ-SW-205):
// izbor ponude -> zahtev -> pregovor -> potpis -> raspored u jedinice; tender posle izbora ponude ide u isti raspored (REQ-SW-301).
function ArmyWeaponStackModal({ isOpen, initialDraft, simulation, army, groups, onClose, onSubmit }) {
  const simulationId = simulation?.id;
  const [draft, setDraft] = useState(initialDraft);
  const [terms, setTerms] = useState(() => createEmptyTerms(''));
  const [offersData, setOffersData] = useState({ offers: [], timeline: null });
  const [loadError, setLoadError] = useState('');
  const [isLoadingOffers, setIsLoadingOffers] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(marketWeaponCategoryOptions[0]?.value ?? '');
  const [sortKey, setSortKey] = useState('price_asc');
  const flow = useContractNegotiation(simulationId);
  const [reload, setReload] = useState(0);
  const [mode, setMode] = useState('market');
  const [tenderChanged, setTenderChanged] = useState(false);
  const [tenderContract, setTenderContract] = useState(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => document.querySelector('.army-purchase-modal input[type="search"]')?.focus());
    return () => { cancelAnimationFrame(frame); document.body.style.overflow = previousOverflow; previousFocus?.focus(); };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !army?.stateId) return undefined;
    let isActive = true;
    setDraft(initialDraft);
    setTerms(createEmptyTerms(''));
    setLoadError('');
    setMode('market');
    setTenderChanged(false);
    setTenderContract(null);
    setIsLoadingOffers(true);
    setOffersData({ offers: [], timeline: null });
    flow.reset();
    fetchMarketOffers(simulationId, army.stateId)
      .then((response) => { if (isActive) setOffersData({ offers: response?.offers ?? [], timeline: response?.timeline ?? null }); })
      .catch((error) => { if (isActive) setLoadError(error.message); })
      .finally(() => { if (isActive) setIsLoadingOffers(false); });
    return () => { isActive = false; };
  }, [isOpen, army?.stateId, simulationId, initialDraft.groupId, reload]);

  const visibleOffers = useMemo(() => {
    const filtered = offersData.offers.filter((offer) => !selectedCategory || offer.category === selectedCategory);
    return resolveSortedOffers(filtered, sortKey);
  }, [offersData.offers, selectedCategory, sortKey]);

  const purchase = useArmyWeaponPurchaseDraft(draft, offersData.offers, simulation, army);

  if (!isOpen) return null;

  const allocationContract = flow.signedContract?.allocationPending ? flow.signedContract : tenderContract;
  const needsAllocation = Boolean(allocationContract);
  const handleClose = () => { if (!flow.isBusy) return flow.signedContract || tenderChanged ? onSubmit() : onClose(); };
  const showModeSwitch = !needsAllocation && !flow.negotiation;
  const handleSubmit = (event) => {
    event.preventDefault();
    if (flow.isBusy || !purchase.canSubmit) return;
    flow.request({
      productId: Number(draft.productId), quantity: purchase.normalizedQuantity, stateId: Number(army.stateId), armyId: Number(army.id),
      desired: toDesiredTerms(terms)
    });
  };
  const title = needsAllocation ? 'Raspored naoruzanja' : flow.negotiation ? 'Pregovor o ugovoru' : 'Naruci naoruzanje';

  return (
    <GameModal isOpen eyebrow="Vojska · nabavka" title={title} subtitle={`${army?.name ?? ''} · ${purchase.budgetOwner.name}`}
      onClose={handleClose}
      className={`army-modal-card army-purchase-modal${needsAllocation ? ' is-allocation' : ''}${showModeSwitch ? ' has-mode-switch' : ''}`}
      footer={flow.signedContract || tenderChanged ? <GameButton variant="primary" onClick={handleClose} disabled={flow.isBusy}>Zatvori i osvjezi vojsku</GameButton> : null}>
        {showModeSwitch ? (
          <div className="army-purchase-mode" role="tablist" aria-label="Nacin nabavke">
            <GameButton role="tab" aria-selected={mode === 'market'} variant={mode === 'market' ? 'primary' : 'ghost'} onClick={() => setMode('market')}>
              Ponude marketa
            </GameButton>
            <GameButton role="tab" aria-selected={mode === 'tender'} variant={mode === 'tender' ? 'primary' : 'ghost'} onClick={() => setMode('tender')}>
              Raspisi tender
            </GameButton>
          </div>
        ) : null}

        {needsAllocation ? (
          <ArmyContractAllocation variant="modal" simulationId={simulationId} contract={allocationContract} groups={groups}
            defaultGroupId={initialDraft.groupId} onDone={() => onSubmit()} onLater={() => onSubmit()} />
        ) : flow.negotiation ? (
          <div className="army-purchase-negotiation-body">
          {purchase.selectedMarketWeapon ? <section className="army-purchase-negotiated-model" aria-label="Model u pregovorima">
            <h3>{purchase.selectedMarketWeapon.name}</h3>
            <ArmyPurchaseWeaponStats weapon={purchase.selectedMarketWeapon} />
          </section> : null}
          <NegotiationPanel simulationId={simulationId} armies={simulation?.armies ?? []} negotiation={flow.negotiation}
            signedContract={flow.signedContract} timeline={offersData.timeline} isBusy={flow.isBusy} error={flow.error}
            onSign={flow.sign} onCounter={flow.counter} onCancel={flow.cancel} />
          </div>
        ) : mode === 'tender' ? (
          <ArmyTenderPanel simulationId={simulationId} army={army} timeline={offersData.timeline} initialCategory={selectedCategory}
            onChanged={() => setTenderChanged(true)} onContractSigned={setTenderContract} />
        ) : (
          <ArmyPurchaseWorkspace purchase={purchase} draft={draft} groups={groups} army={army} terms={terms} onTermsChange={setTerms}
            timeline={offersData.timeline} selectedCategory={selectedCategory} onCategoryChange={setSelectedCategory}
            sortKey={sortKey} onSortChange={setSortKey} weapons={visibleOffers} isLoading={isLoadingOffers} loadError={loadError}
            onRetry={() => setReload((value) => value + 1)} onFieldChange={(key, value) => setDraft((previous) => ({ ...previous, [key]: value }))}
            isBusy={flow.isBusy} error={flow.error} onSubmit={handleSubmit} />
        )}
    </GameModal>
  );
}

export default ArmyWeaponStackModal;
