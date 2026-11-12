import { allocateTender } from '../api/simulationProcurementApi';
import ArmyContractAllocation from './ArmyContractAllocation';

// Raspored odmah po izboru ponude na tenderu (REQ-SW-295): tender je ugovor drzave i za razvoj modela.
function ArmyTenderAllocation({ simulationId, tender, groups, onDone, onLater, variant = 'inline' }) {
  const bid = tender.bids.find((entry) => entry.id === tender.awardedBidId);
  const isDevelopment = !tender.contractId;
  const contract = {
    id: tender.contractId ?? tender.id,
    productName: bid?.productName ?? `novi model (razvija ${bid?.companyName ?? 'kompanija'})`,
    category: tender.category,
    quantity: tender.quantity
  };
  const lead = isDevelopment
    ? 'Ugovor sa tendera je zakljucen; kompanija razvija model. Izaberi gdje ide naoruzanje, raspored vazi za sve isporuke.'
    : 'Ugovor sa tendera je potpisan. Izaberi gdje ide naoruzanje; bez izbora isporuka ide u Rezervu.';

  return (
    <ArmyContractAllocation simulationId={simulationId} contract={contract} groups={groups} variant={variant} lead={lead}
      referenceLabel={isDevelopment ? `tender #${tender.id}` : `#${tender.contractId}`}
      submitAllocation={(payload) => allocateTender(simulationId, tender.id, payload)} onDone={onDone} onLater={onLater} />
  );
}

export default ArmyTenderAllocation;
