import useContractNegotiation from '../../hooks/useContractNegotiation';
import NegotiationPanel from './NegotiationPanel';

// Pregovor otvoren pored spiska (REQ-SW-1458): isti tok i isti prikaz kao u prozoru naručivanja.
function NegotiationDetail({ simulationId, negotiation, armies, timeline, buyerBudget, onChanged }) {
  const flow = useContractNegotiation(simulationId, { onChanged, initialNegotiation: negotiation });
  return (
    <NegotiationPanel desk simulationId={simulationId} buyerBudget={buyerBudget} armies={armies} negotiation={flow.negotiation}
      signedContract={flow.signedContract} timeline={timeline} isBusy={flow.isBusy} error={flow.error}
      onSign={flow.sign} onCounter={flow.counter} onCancel={flow.cancel} />
  );
}

export default NegotiationDetail;
