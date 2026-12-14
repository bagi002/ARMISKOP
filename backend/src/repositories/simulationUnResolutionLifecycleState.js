// Stanje rezolucije iz njenih odredbi (REQ-SW-203): vrsta govori samo o odnosu prema ranijim rezolucijama,
// a rezolucija je na snazi dok vazi bar jedna odredba (pravilo, mera u toku ili mandat za aktivan rat).
function resolveResolutionKind(row, supersedes) {
  if ((row.resolution_type ?? 'policy') === 'repeal') return 'repeal';
  return supersedes.length > 0 ? 'amendment' : 'new';
}

function resolveProvisionTypes(rules, measures, hasWarMandate, hasPeacekeeping) {
  return [
    ...(rules.length > 0 ? ['rules'] : []),
    ...new Set(measures.map((measure) => measure.measureType)),
    ...(hasWarMandate ? ['war_mandate'] : []),
    ...(hasPeacekeeping ? ['peacekeeping'] : [])
  ];
}

function resolveUnResolutionLifecycleState(row, rules, measures = [], supersedes = []) {
  const isPolicy = (row.resolution_type ?? 'policy') === 'policy';
  const hasWarMandate = isPolicy && Boolean(row.war_mandate_side);
  const hasPeacekeeping = isPolicy && row.peacekeeping_duration_turns != null;
  const isRevoked = Number(row.is_revoked ?? 0) === 1;
  const hasPermanentEffects = isPolicy && rules.length > 0;
  const isMandateInForce = hasWarMandate && row.mandate_war_status === 'active';
  const isMeasureInForce = measures.some((measure) => measure.isInForce);
  const isPeacekeepingInForce = hasPeacekeeping && !isRevoked
    && (row.peacekeeping_war_id == null || row.peacekeeping_war_status === 'active');

  return {
    resolutionKind: resolveResolutionKind(row, supersedes),
    provisionTypes: resolveProvisionTypes(rules, measures, hasWarMandate, hasPeacekeeping),
    isRevoked,
    hasPermanentEffects,
    isEnforced: row.status === 'adopted' && !isRevoked
      && (hasPermanentEffects || isMandateInForce || isMeasureInForce || isPeacekeepingInForce)
  };
}

export { resolveUnResolutionLifecycleState };
