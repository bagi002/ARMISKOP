// Interni uvid prodavca u varijanti ponude (EV, marža, procjena prihvatanja) vidi samo GM (REQ-SW-1393, #871).
function canViewNegotiationInternal(player) {
  return player === undefined || player?.isGm === true;
}

function stripVariantInternal(variant) {
  if (!variant || typeof variant !== 'object' || !Object.hasOwn(variant, 'internal')) return variant;
  const { internal: _internal, ...publicVariant } = variant;
  return publicVariant;
}

function sanitizeNegotiationForViewer(negotiation, player) {
  if (!negotiation || canViewNegotiationInternal(player)) return negotiation;
  if (!Array.isArray(negotiation.variants)) return negotiation;
  return { ...negotiation, variants: negotiation.variants.map(stripVariantInternal) };
}

function sanitizeNegotiationsForViewer(negotiations, player) {
  if (!Array.isArray(negotiations) || canViewNegotiationInternal(player)) return negotiations;
  return negotiations.map((negotiation) => sanitizeNegotiationForViewer(negotiation, player));
}

export {
  canViewNegotiationInternal,
  sanitizeNegotiationForViewer,
  sanitizeNegotiationsForViewer,
  stripVariantInternal
};
