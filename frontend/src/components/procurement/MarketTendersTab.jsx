import { useState } from 'react';
import useTenders from '../../hooks/useTenders';
import { tenderContractForAllocation } from '../../utils/tenderAllocationUi';
import { EmptyState, ErrorState, GamePanel } from '../ui';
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
      <GamePanel title="Raspisi tender">
        {buyerStateId ? (
          <TenderForm armies={armies} buyerStateId={buyerStateId} timeline={timeline} isBusy={busyKey === 'create'} onSubmit={create} />
        ) : <p className="ui-muted">Izaberi drzavu kupca da bi raspisao tender.</p>}
      </GamePanel>
      {error ? <ErrorState title="Tender nije obradjen" message={error} /> : null}
      {tenders.length === 0 ? <EmptyState title="Nema raspisanih tendera" message="Raspisani tenderi i ponude kompanija pojavljuju se ovdje." /> : null}
      {tenders.map((tender) => (
        <TenderCard key={tender.id} tender={tender} busyKey={busyKey} onAward={handleAward} onCancel={cancel} />
      ))}
      <TenderAllocationModal simulationId={simulationId} contract={allocationContract} onClose={() => setAllocationContract(null)} />
    </div>
  );
}

export default MarketTendersTab;
