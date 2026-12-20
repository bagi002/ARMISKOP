import useContractNegotiation from '../../hooks/useContractNegotiation';
import { GameModal } from '../ui';
import ContractRequestForm from './ContractRequestForm';
import NegotiationPanel from './NegotiationPanel';

// Modal: novi zahtev za ponudu ili nastavak postojeceg pregovora (REQ-SW-161, REQ-SW-162).
// Fokus se pri zatvaranju vraća dugmetu koje ga je otvorilo (useModalFocus); dok radnja traje, modal se ne zatvara.
function ContractRequestDialog({ simulationId, offer, existingNegotiation, buyerStateId, armies, initialArmyId, timeline, onClose, onChanged, buyerBudget, desk = false }) {
  const flow = useContractNegotiation(simulationId, { onChanged, initialNegotiation: existingNegotiation });
  const title = flow.negotiation ? 'Pregovor o ugovoru' : 'Zahtjev za ponudu';

  return (
    <GameModal
      isOpen
      eyebrow="Nabavka"
      title={title}
      size={desk ? 'wide' : undefined}
      onClose={flow.isBusy ? undefined : onClose}
      className={`procurement-modal${flow.negotiation ? ' is-negotiation' : ''}${desk ? ' ks-market-contract-dialog' : ''}`}
    >
      {flow.negotiation ? (
        <NegotiationPanel
          simulationId={simulationId} desk={desk} buyerBudget={buyerBudget}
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
          desk={desk}
          buyerBudget={buyerBudget}
          initialArmyId={initialArmyId}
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

function ContractRequestModal(props) {
  const { simulationId, buyerStateId, offer, existingNegotiation } = props;
  if (!offer && !existingNegotiation) return null;
  const subject = existingNegotiation ? `negotiation:${existingNegotiation.id}` : `offer:${offer.id}`;
  return <ContractRequestDialog key={`${simulationId}:${buyerStateId}:${subject}`} {...props} />;
}

export default ContractRequestModal;
