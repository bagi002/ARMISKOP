// Pravila AI drzave kada igrac od nje trazi pristanak (REQ-SW-574). Ciste funkcije bez baze.
// Sigurno podrazumijevano: nepoznata vrsta predloga se odbija.

function verdict(accept, reason) {
  return { accept, reason };
}

function hasAny(ids, value) {
  return ids.has(Number(value));
}

// Sta mirovni sporazum trazi od AI drzave: teritoriju, novac, razoruzanje ili ogranicenje naoruzanja.
// participantIds su ID-jevi ucesnika rata koji pripadaju AI drzavi, aiStateId je njena drzava na mapi.
function listPeaceBurdens(peace, { aiStateId, participantIds }) {
  const ids = new Set([...participantIds].map(Number));
  const burdens = [];
  for (const clause of peace?.clauses ?? []) {
    if (clause.type === 'territory_transfer' && hasAny(ids, clause.fromParticipantId)) burdens.push('predaja teritorije');
    if (['reparation', 'income_tribute'].includes(clause.type) && hasAny(ids, clause.debtorParticipantId)) burdens.push('placanje reparacija');
    if (clause.type === 'lump_sum_payment' && hasAny(ids, clause.payerParticipantId)) burdens.push('jednokratna isplata');
    if (['disarmament', 'arms_limitation'].includes(clause.type) && hasAny(ids, clause.participantId)) burdens.push('razoruzanje');
  }
  for (const zone of peace?.occupationDecisions ?? []) {
    if (Number(zone.officialStateId) !== Number(aiStateId) || Number(zone.holderStateId) === Number(aiStateId)) continue;
    const keepsPart = zone.decision === 'annex'
      || (zone.returnShare !== undefined && Number(zone.returnShare) < 1)
      || (Array.isArray(zone.keepCells) && zone.keepCells.length > 0);
    if (keepsPart) burdens.push('pripajanje okupirane teritorije');
  }
  return [...new Set(burdens)];
}

// base je odgovor premijera na prekid vatre (decideCeasefireOffer); ustupke AI prihvata samo kada gubi rat.
function decideAiPeace({ base, lost, burdens }) {
  if (!base.accept) return verdict(false, base.reason);
  if (burdens.length > 0 && !lost) return verdict(false, `ne prihvatamo ustupke (${burdens.join(', ')}) dok ne gubimo rat`);
  return verdict(true, burdens.length ? `gubimo rat, prihvatamo uslove (${burdens.join(', ')})` : base.reason);
}

const UNKNOWN_CONSENT = Object.freeze(verdict(false, 'AI drzava ne prihvata ovu vrstu predloga'));

export { UNKNOWN_CONSENT, decideAiPeace, listPeaceBurdens };
