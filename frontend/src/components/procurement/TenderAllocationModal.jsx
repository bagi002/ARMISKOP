import ContractAllocationLoader from './ContractAllocationLoader';

// Raspored ugovora sa tendera na marketu: isti prozor kao raspored posle potpisa ugovora (REQ-SW-301).
function TenderAllocationModal({ simulationId, contract, onClose }) {
  if (!contract) return null;
  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section className="panel-card modal-card army-modal-card army-purchase-modal is-allocation" role="dialog" aria-modal="true"
        aria-label="Raspored naoruzanja" onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <div><h2>Raspored naoruzanja</h2><p>Ugovor #{contract.id} · {contract.productName}</p></div>
          <button type="button" className="button ghost" onClick={onClose}>Zatvori</button>
        </div>
        <ContractAllocationLoader simulationId={simulationId} contract={contract} variant="modal" onDone={onClose} onLater={onClose} />
      </section>
    </div>
  );
}

export default TenderAllocationModal;
