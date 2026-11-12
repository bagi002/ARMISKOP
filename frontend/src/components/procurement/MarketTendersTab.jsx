import { useState } from 'react';
import useTenders from '../../hooks/useTenders';
import { tenderContractForAllocation } from '../../utils/tenderAllocationUi';
import TenderAllocationModal from './TenderAllocationModal';
import TenderCard from './TenderCard';
import TenderForm from './TenderForm';

// Kartica „Tenderi“ na vojnom marketu (REQ-SW-292).
function MarketTendersTab({ simulationId, buyerStateId, armies, timeline, onChanged }) {
  const { tenders, error, busyKey, create, award, cancel } = useTenders(simulationId, buyerStateId, onChanged);
  const [allocationContract, setAllocationContract] = useState(null);
  const handleAward = async (tenderId, bidId) => setAllocationContract(tenderContractForAllocation(await award(tenderId, bidId)));

  return (
    <div className="tender-tab">
      <section className="panel-card">
        <h2>Raspisi tender</h2>
        {buyerStateId ? (
          <TenderForm armies={armies} buyerStateId={buyerStateId} timeline={timeline} isBusy={busyKey === 'create'} onSubmit={create} />
        ) : <p className="muted-text">Izaberi drzavu kupca da bi raspisao tender.</p>}
      </section>
      {error ? <p className="form-message error">{error}</p> : null}
      {tenders.length === 0 ? <section className="panel-card"><p className="muted-text">Nema raspisanih tendera.</p></section> : null}
      {tenders.map((tender) => (
        <TenderCard key={tender.id} tender={tender} busyKey={busyKey} onAward={handleAward} onCancel={cancel} />
      ))}
      <TenderAllocationModal simulationId={simulationId} contract={allocationContract} onClose={() => setAllocationContract(null)} />
    </div>
  );
}

export default MarketTendersTab;
