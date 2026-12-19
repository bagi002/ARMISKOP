import { useEffect, useRef, useState } from 'react';
import useTenders from '../../hooks/useTenders';
import { buildTenderFilterTabs, filterTenders, isActiveTender, resolveSelectedTender } from '../../utils/marketScreenUi';
import { tenderContractForAllocation } from '../../utils/tenderAllocationUi';
import { GameButton, GameTabs, ViewState } from '../ui';
import TenderAllocationModal from './TenderAllocationModal';
import TenderCard from './TenderCard';
import TenderForm from './TenderForm';
import TenderList from './TenderList';

const FORM_ID = 'market-tender-form';

// Kartica „Tenderi“ na vojnom marketu (REQ-SW-292) kao lista i detalj (REQ-SW-1050, REQ-SW-1052): filter U toku /
// Završeni sa brojem, lista tendera, izabrani tender ispod liste i forma "Raspiši tender" na zahtjev. Poslije
// raspisivanja, otkaza i rasporeda fokus ide na naslov detalja, jer dugme sa kojeg je radnja krenula nestaje.
function TenderWorkspace({ simulationId, buyerStateId, armies, timeline, tenderRecord }) {
  const { tenders, isLoading, loadError, error, failedKey, busyKey, reload, create, award, cancel } = tenderRecord;
  const [filter, setFilter] = useState('active');
  const [selectedId, setSelectedId] = useState(null);
  const [isFormOpen, setFormOpen] = useState(false);
  const [allocationContract, setAllocationContract] = useState(null);
  const [focusRequest, setFocusRequest] = useState(0);
  const detailRef = useRef(null);
  const visible = filterTenders(tenders, filter);
  const selected = resolveSelectedTender(visible, selectedId);

  useEffect(() => {
    if (focusRequest) detailRef.current?.focus();
  }, [focusRequest]);

  const focusDetail = () => setFocusRequest((count) => count + 1);
  // Tender ostaje izabran i poslije promjene statusa: filter prati njegov novi status.
  const keepSelected = (tenderId, tender) => {
    setFilter(tender && typeof tender === 'object' && isActiveTender(tender) ? 'active' : 'closed');
    setSelectedId(tenderId);
  };
  const handleCreate = async (payload) => {
    const tender = await create(payload);
    if (!tender) return;
    setFormOpen(false);
    setFilter('active');
    if (tender.id) setSelectedId(tender.id);
    focusDetail();
  };
  const handleAward = async (tenderId, bidId) => {
    const result = await award(tenderId, bidId);
    if (!result) return;
    keepSelected(tenderId, result);
    const contract = tenderContractForAllocation(result);
    if (contract) setAllocationContract(contract);
    else focusDetail();
  };
  const handleCancel = async (tenderId) => {
    if (!(await cancel(tenderId))) return;
    keepSelected(tenderId, null);
    focusDetail();
  };
  const closeAllocation = () => {
    setAllocationContract(null);
    focusDetail();
  };
  const openForm = buyerStateId ? (
    <GameButton variant="primary" aria-expanded={isFormOpen} aria-controls={FORM_ID} onClick={() => setFormOpen((open) => !open)}>
      {isFormOpen ? 'Zatvori formu' : 'Raspiši tender'}
    </GameButton>
  ) : null;

  return (
    <section className="market-list tender-tab" aria-labelledby="market-tenders-title">
      <div className="market-list-head">
        <div className="market-list-title">
          <h2 id="market-tenders-title" className="ui-title">Tenderi</h2>
          <p className="ui-muted">
            {buyerStateId ? 'Raspiši tender, uporedi ponude kompanija i izaberi jednu.' : 'Izaberi državu kupca u zaglavlju da bi raspisao tender.'}
          </p>
        </div>
        <div className="market-list-actions">
          <GameTabs asFilter label="Prikaz tendera" tabs={buildTenderFilterTabs(tenders)} activeKey={filter} onChange={setFilter} />
          {openForm}
        </div>
      </div>
      {isFormOpen && buyerStateId ? (
        <section id={FORM_ID} className="market-form-section" aria-label="Novi tender">
          <TenderForm armies={armies} buyerStateId={buyerStateId} timeline={timeline} isBusy={busyKey === 'create'}
            error={failedKey === 'create' ? error : ''} onSubmit={handleCreate} onCancel={() => setFormOpen(false)} />
        </section>
      ) : null}
      <ViewState isLoading={isLoading} error={loadError} hasData={tenders.length > 0 || (!isLoading && !loadError)} onRetry={reload}
        loadingMessage="Učitavanje tendera…" errorTitle="Tenderi nisu učitani">
        <TenderList tenders={visible} timeline={timeline} selectedId={selected?.id} onSelect={setSelectedId}
          emptyTitle={filter === 'active' ? 'Nema tendera u toku' : 'Nema završenih tendera'}
          emptyMessage={filter === 'active' ? 'Raspisani tenderi i ponude kompanija pojavljuju se ovdje.' : 'Ovdje ostaju tenderi sa potpisanim ugovorom, istekli i otkazani.'}
          emptyAction={filter === 'active' && !isFormOpen ? openForm : null} />
      </ViewState>
      {selected ? (
        <TenderCard tender={selected} timeline={timeline} simulationId={simulationId} busyKey={busyKey} headingRef={detailRef}
          error={failedKey === 'award' || failedKey === 'cancel' ? error : ''} onAward={handleAward} onCancel={handleCancel} />
      ) : null}
      <TenderAllocationModal simulationId={simulationId} contract={allocationContract} onClose={closeAllocation} />
    </section>
  );
}

// REQ-SW-1203: forma, nacrt, vojska i izabrani tender važe za jednog kupca, pa promjena kupca otvara čist prikaz. Podaci i
// radnje su iznad njega: ishod radnje započete za prethodnog kupca ne dira novi prikaz, a povratak na njega je vidi.
function MarketTendersTab({ onChanged, ...props }) {
  const tenderRecord = useTenders(props.simulationId, props.buyerStateId, onChanged);
  return <TenderWorkspace key={props.buyerStateId} {...props} tenderRecord={tenderRecord} />;
}

export default MarketTendersTab;
