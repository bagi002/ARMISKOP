// Ogranicenja sporazuma na formama kartice Odnosi (REQ-SW-910, Issue #393).
// limits = record.diplomacyLimits: { summary, denials: { [drugaDrzava]: { [vrsta]: razlog } }, internalStateIds }.
function offerDenial(limits, toStateId, kind) {
  return limits?.denials?.[String(toStateId)]?.[kind] ?? null;
}

// Clanica i njena konfederacija (REQ-SW-1542): razlog zasto sporazuma izmedju njih nema, ili null za sve ostale drzave.
function confederationTreatyBlock(limits, toStateId) {
  return limits?.internalStateIds?.includes(Number(toStateId)) ? offerDenial(limits, toStateId, 'non_aggression') : null;
}

// Prva vrsta sporazuma koju drzava smije ponuditi izabranoj drzavi (ili prva vrsta kada su sve zabranjene).
function firstAllowedKind(limits, toStateId, kinds) {
  return kinds.find((kind) => !offerDenial(limits, toStateId, kind)) ?? kinds[0];
}

export { confederationTreatyBlock, firstAllowedKind, offerDenial };
