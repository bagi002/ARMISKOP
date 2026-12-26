import useTenders from '../hooks/useTenders';
import { tenderContractForAllocation } from '../utils/tenderAllocationUi';
import TenderCard from './procurement/TenderCard';
import TenderForm from './procurement/TenderForm';
import { ErrorState } from './ui';

// Tender iz nabavke vojske (REQ-SW-293): vojska je unapred izabrana, prikazuju se tenderi te vojske;
// posle izbora ponude raspored ide kroz isti prozor kao posle potpisa ugovora (REQ-SW-301).
// Forma i detalj tendera su isti kao na marketu (REQ-SW-1051, REQ-SW-1052).
const RECENT_TENDERS = 5;

function ArmyTenderPanel({ simulationId, army, timeline, initialCategory, onChanged, onContractSigned }) {
  const { tenders, loadError, error, failedKey, busyKey, reload, create, award, cancel } = useTenders(simulationId, army.stateId, onChanged);
  const armyTenders = tenders.filter((tender) => tender.armyId === Number(army.id)).slice(0, RECENT_TENDERS);
  const handleAward = async (tenderId, bidId) => {
    const contract = tenderContractForAllocation(await award(tenderId, bidId));
    if (contract) onContractSigned?.(contract);
  };

  return (
    <div className="army-tender-panel tender-tab">
      <section>
        <h3>Raspiši tender za vojsku {army.name}</h3>
        <TenderForm simulationId={simulationId} armies={[army]} buyerStateId={army.stateId} timeline={timeline} initialCategory={initialCategory}
          isBusy={busyKey === 'create'} error={failedKey === 'create' ? error : ''} onSubmit={create} />
      </section>
      {loadError ? <ErrorState compact title="Tenderi nisu učitani" message={loadError} onRetry={reload} /> : null}
      {error && failedKey !== 'create' ? <ErrorState compact title="Radnja na tenderu nije izvršena" message={error} /> : null}
      {armyTenders.map((tender) => (
        <div key={tender.id} className="army-tender-entry">
          <TenderCard tender={tender} timeline={timeline} busyKey={busyKey} onAward={handleAward} onCancel={cancel} />
        </div>
      ))}
    </div>
  );
}

export default ArmyTenderPanel;
