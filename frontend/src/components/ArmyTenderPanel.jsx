import useTenders from '../hooks/useTenders';
import { tenderContractForAllocation } from '../utils/tenderAllocationUi';
import TenderCard from './procurement/TenderCard';
import TenderForm from './procurement/TenderForm';

// Tender iz nabavke vojske (REQ-SW-293): vojska je unapred izabrana, prikazuju se tenderi te vojske;
// posle izbora ponude raspored ide kroz isti prozor kao posle potpisa ugovora (REQ-SW-301).
const RECENT_TENDERS = 5;

function ArmyTenderPanel({ simulationId, army, timeline, initialCategory, onChanged, onContractSigned }) {
  const { tenders, error, busyKey, create, award, cancel } = useTenders(simulationId, army.stateId, onChanged);
  const armyTenders = tenders.filter((tender) => tender.armyId === Number(army.id)).slice(0, RECENT_TENDERS);
  const handleAward = async (tenderId, bidId) => {
    const contract = tenderContractForAllocation(await award(tenderId, bidId));
    if (contract) onContractSigned?.(contract);
  };

  return (
    <div className="army-tender-panel tender-tab">
      <section>
        <h3>Raspisi tender za vojsku {army.name}</h3>
        <TenderForm armies={[army]} buyerStateId={army.stateId} timeline={timeline} initialCategory={initialCategory}
          isBusy={busyKey === 'create'} onSubmit={create} />
      </section>
      {error ? <p className="form-message error">{error}</p> : null}
      {armyTenders.map((tender) => (
        <div key={tender.id} className="army-tender-entry">
          <TenderCard tender={tender} busyKey={busyKey} onAward={handleAward} onCancel={cancel} />
        </div>
      ))}
    </div>
  );
}

export default ArmyTenderPanel;
