import ContractAllocationLoader from './ContractAllocationLoader';
import GameModal from '../ui/GameModal';

// Raspored ugovora sa tendera na marketu: isti prozor kao raspored posle potpisa ugovora (REQ-SW-301).
function TenderAllocationModal({ simulationId, contract, onClose }) {
  if (!contract) return null;
  return (
    <GameModal isOpen eyebrow="Vojska · nabavka" title="Raspored naoruzanja" subtitle={`Ugovor #${contract.id} · ${contract.productName}`}
      onClose={onClose} className="army-modal-card army-purchase-modal is-allocation">
      <ContractAllocationLoader simulationId={simulationId} contract={contract} variant="modal" onDone={onClose} onLater={onClose} />
    </GameModal>
  );
}

export default TenderAllocationModal;
