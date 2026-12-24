import { useState } from 'react';
import ContractVariantCard from './ContractVariantCard';
import NegotiationVariants from './NegotiationVariants';

// Poruka se čita samo kad nešto dodaje: odgovor na kontraponudu, ponuda na inicijativu kompanije ili kraj pregovora.
// Prvi odgovor na zahtjev samo ponavlja broj varijanti (REQ-SW-1463).
function hasNews({ message, origin, round, status, lastCounter }) {
  if (!message) return false;
  if (origin === 'proactive' || status !== 'offered') return true;
  return round > 1 && lastCounter?.accepted !== false;
}

// Ponuda kompanije: izbor varijante i izabrana varijanta sa potpisom na dnu (REQ-SW-1386, REQ-SW-1463).
function NegotiationOffer({ negotiation, variant, onSelect, children, ...card }) {
  const [showBatches, setShowBatches] = useState(false);
  const isChoice = card.canSign && negotiation.variants.length > 1;
  return (
    <section className="negotiation-side negotiation-offer" aria-label="Ponuda kompanije">
      <h4>{isChoice ? 'Izaberi varijantu' : 'Ponuda kompanije'}</h4>
      {hasNews(negotiation) ? (
        <p className="negotiation-message">{negotiation.origin === 'proactive' ? <strong>Na inicijativu kompanije. </strong> : null}{negotiation.message}</p>
      ) : null}
      <NegotiationVariants variants={negotiation.variants} selectedId={variant?.id} onSelect={onSelect} timeline={card.timeline} />
      {children}
      {variant ? <ContractVariantCard key={variant.id} variant={variant} showBatches={showBatches} onToggleBatches={setShowBatches} {...card} /> : null}
    </section>
  );
}

export default NegotiationOffer;
