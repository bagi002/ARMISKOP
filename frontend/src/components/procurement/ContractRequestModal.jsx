import { useEffect } from 'react';
import useContractNegotiation from '../../hooks/useContractNegotiation';
import { GameModal } from '../ui';
import ContractRequestForm from './ContractRequestForm';
import NegotiationPanel from './NegotiationPanel';

// Modal: novi zahtev za ponudu ili nastavak postojeceg pregovora (REQ-SW-161, REQ-SW-162).
// Fokus se pri zatvaranju vraća dugmetu koje ga je otvorilo (useModalFocus); dok radnja traje, modal se ne zatvara.
function ContractRequestModal({ simulationId, offer, existingNegotiation, buyerStateId, armies, timeline, onClose, onChanged }) {
  const flow = useContractNegotiation(simulationId, { onChanged });
  const isOpen = Boolean(offer || existingNegotiation);

  useEffect(() => {
    flow.open(existingNegotiation ?? null);
  }, [existingNegotiation?.id, offer?.id]);

  if (!isOpen) return null;

  const title = flow.negotiation ? 'Pregovor o ugovoru' : 'Zahtjev za ponudu';

  return (
    <GameModal
      isOpen
      eyebrow="Nabavka"
      title={title}
      onClose={flow.isBusy ? undefined : onClose}
      className={`procurement-modal${flow.negotiation ? ' is-negotiation' : ''}`}
    >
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
          focusOnMount={Boolean(offer)}
        />
      ) : (
        <ContractRequestForm
          offer={offer}
          buyerStateId={buyerStateId}
          armies={armies}
          timeline={timeline}
          isBusy={flow.isBusy}
          error={flow.error}
          onSubmit={flow.request}
        />
      )}
    </GameModal>
  );
}

export default ContractRequestModal;
