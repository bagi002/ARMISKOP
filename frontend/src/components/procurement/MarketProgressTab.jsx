import { useSearchParams } from 'react-router-dom';
import useTenderDesk from '../../hooks/useTenderDesk';
import { buildKindTabs, buildScopeTabs, resolveProgress, withProgress } from '../../utils/procurementProgressUi';
import { EmptyState, GameButton, GameTabs, ViewState } from '../ui';
import NegotiationDetail from './NegotiationDetail';
import ProgressRegister from './ProgressRegister';
import TenderAllocationModal from './TenderAllocationModal';
import TenderCard from './TenderCard';
import TenderForm from './TenderForm';

const FORM_ID = 'market-tender-form';

function ProgressWorkspace({ simulationId, buyerStateId, buyerBudget, armies, initialArmyId, timeline, rows, tenderRecord, onChanged }) {
  const { isLoading, loadError, error, failedKey, busyKey, reload } = tenderRecord;
  const [params, setParams] = useSearchParams();
  const { ofKind, scope, visible, selected } = resolveProgress(rows, params);
  const go = (changes) => setParams((current) => withProgress(current, changes), { replace: true });
  const desk = useTenderDesk(tenderRecord, (id) => setParams((current) => {
    const next = withProgress(current, { row: { kind: 'tender', id } });
    if (next.get('tab') === 'negotiations') next.set('tab', 'progress');
    next.delete('newTender');
    return next;
  }, { replace: true }));
  const isFormOpen = desk.isFormOpen && Boolean(buyerStateId);
  // Glavna radnja ekrana je na izabranom predmetu; raspisivanje je glavno samo dok je spisak prazan.
  const renderFormButton = (variant) => (buyerStateId ? (
    <GameButton variant={variant} aria-expanded={isFormOpen} aria-controls={FORM_ID} onClick={isFormOpen ? desk.closeForm : desk.openForm}>
      {isFormOpen ? 'Zatvori formu' : 'Raspiši tender'}
    </GameButton>
  ) : null);
  const choose = (row) => {
    if (isFormOpen) desk.closeForm();
    go({ row });
  };
  // Radnja na pregovoru veže izbor za njega, pa ostaje otvoren i kad pređe među završene.
  const keepNegotiation = (...result) => {
    go({ row: selected });
    return onChanged(...result);
  };

  let detail = isLoading ? null : <EmptyState title="Nijedan predmet nije izabran" message="Izaberi red da vidiš ponudu i radnje." />;
  if (isFormOpen) {
    detail = (
      <section id={FORM_ID} className="market-form-section" aria-label="Novi tender">
        <TenderForm key={desk.formKey} simulationId={simulationId} armies={armies} buyerStateId={buyerStateId} initialArmyId={initialArmyId}
          initialCategory={desk.initialCategory} timeline={timeline} isBusy={busyKey === 'create'}
          error={failedKey === 'create' ? error : ''} onSubmit={desk.submit} onCancel={desk.closeForm} />
      </section>
    );
  } else if (selected?.kind === 'tender') {
    detail = (
      <TenderCard tender={selected.source} timeline={timeline} simulationId={simulationId} busyKey={busyKey} headingRef={desk.detailRef}
        error={failedKey === 'award' || failedKey === 'cancel' ? error : ''} onAward={desk.award} onCancel={desk.cancel} />
    );
  } else if (selected) {
    detail = (
      <NegotiationDetail key={`${selected.key}:${timeline?.turn ?? ''}`} simulationId={simulationId} negotiation={selected.source} armies={armies}
        timeline={timeline} buyerBudget={buyerBudget} onChanged={keepNegotiation} />
    );
  }

  return (
    <section className="ks-progress" aria-labelledby="ks-progress-title">
      <div className="ks-progress-list">
        <div className="ks-progress-head">
          <h2 id="ks-progress-title" className="visually-hidden">Pregovori i tenderi</h2>
          <GameTabs asFilter label="Vrsta predmeta" tabs={buildKindTabs(rows.filter((row) => row.isActive === (scope === 'active')))}
            activeKey={params.get('tab')} onChange={(tab) => go({ tab, scope: scope === 'closed' ? 'closed' : undefined })} />
          {renderFormButton('secondary')}
          <GameTabs asFilter label="Stanje predmeta" tabs={buildScopeTabs(ofKind)} activeKey={scope} onChange={(next) => go({ scope: next })} />
        </div>
        {buyerStateId ? null : <p className="ks-tone-quiet">Izaberi državu kupca u zaglavlju da vidiš njene pregovore i raspišeš tender.</p>}
        <div className="ks-scroll ks-progress-rows">
          <ViewState isLoading={isLoading} error={loadError} hasData={rows.length > 0 || (!isLoading && !loadError)} onRetry={reload}
            loadingMessage="Učitavanje pregovora i tendera…" errorTitle="Tenderi nisu učitani">
            <ProgressRegister rows={visible} timeline={timeline} scope={scope} selectedKey={isFormOpen ? undefined : selected?.key} onSelect={choose}
              emptyAction={isFormOpen ? null : renderFormButton('primary')} />
          </ViewState>
        </div>
      </div>
      <div className="ks-scroll ks-progress-detail" tabIndex={0} role="region" aria-label="Izabrani predmet">{detail}</div>
      <TenderAllocationModal simulationId={simulationId} contract={desk.allocationContract} onClose={desk.closeAllocation} />
    </section>
  );
}

// Kartica „U toku“ (REQ-SW-1458): šta čeka odgovor igrača, poredano po roku, sa detaljem desno. Promjena kupca otvara
// čist prikaz, a radnje tendera su iznad njega, pa ishod za prethodnog kupca ne dira novi prikaz (REQ-SW-1203).
function MarketProgressTab(props) {
  return <ProgressWorkspace key={props.buyerStateId} {...props} />;
}

export default MarketProgressTab;
