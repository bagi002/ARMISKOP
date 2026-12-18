// Ogranicenja sporazuma na formama kartice Odnosi (REQ-SW-910, Issue #393).
// limits = record.diplomacyLimits: { summary, denials: { [drugaDrzava]: { [vrsta]: razlog } } }.
function offerDenial(limits, toStateId, kind) {
  return limits?.denials?.[String(toStateId)]?.[kind] ?? null;
}

// Prva vrsta sporazuma koju drzava smije ponuditi izabranoj drzavi (ili prva vrsta kada su sve zabranjene).
function firstAllowedKind(limits, toStateId, kinds) {
  return kinds.find((kind) => !offerDenial(limits, toStateId, kind)) ?? kinds[0];
}

export { firstAllowedKind, offerDenial };
