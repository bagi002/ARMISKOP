import { useEffect } from 'react';
import useContractNegotiation from '../../hooks/useContractNegotiation';
import ContractRequestForm from './ContractRequestForm';
import NegotiationPanel from './NegotiationPanel';

// Modal: novi zahtev za ponudu ili nastavak postojeceg pregovora (REQ-SW-161, REQ-SW-162).
function ContractRequestModal({ simulationId, offer, existingNegotiation, buyerStateId, armies, timeline, onClose, onChanged }) {
  const flow = useContractNegotiation(simulationId, { onChanged });
  const isOpen = Boolean(offer || existingNegotiation);

  useEffect(() => {
    flow.open(existingNegotiation ?? null);
  }, [existingNegotiation?.id, offer?.id]);

  if (!isOpen) return null;

  const title = flow.negotiation ? 'Pregovor o ugovoru' : `Zahtev za ponudu: ${offer?.name ?? ''}`;

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <section className="panel-card modal-card procurement-modal" role="dialog" aria-modal="true" aria-label={title}
        onClick={(event) => event.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="button ghost" onClick={onClose} disabled={flow.isBusy}>Zatvori</button>
        </div>

        {flow.negotiation ? (
          <NegotiationPanel
            simulationId={simulationId}
            armies={armies}
            negotiation={flow.negotiation}
            signedContract={flow.signedContract}
            timeline={timeline}
            isBusy={flow.isBusy}
            error={flow.error}
            onSign={flow.sign}
            onCounter={flow.counter}
            onCancel={flow.cancel}
          />
        ) : (
          <>
            <ContractRequestForm
              simulationId={simulationId}
              offer={offer}
              buyerStateId={buyerStateId}
              armies={armies}
              timeline={timeline}
              isBusy={flow.isBusy}
              onSubmit={flow.request}
            />
            {flow.error ? <p className="form-message error">{flow.error}</p> : null}
          </>
        )}
      </section>
    </div>
  );
}

export default ContractRequestModal;
