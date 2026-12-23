// Odluke koje igrac rjesava zajedno (REQ-SW-1403): isti primalac, ista vrsta i isti potez nastanka daju jednu depesu.
// U bazi svaka republika i dalje ima svoju odluku; ovdje se samo grupisu za prikaz i brojanje.
const RIGHTS_DEMAND_KIND = 'confederation_rights_demand';

function jointDecisionKey(decision) {
  return decision?.kind === RIGHTS_DEMAND_KIND ? `${decision.kind}:${decision.stateId}:${decision.createdTurn}` : null;
}

// Grupe zadrzavaju redoslijed prvog clana; odluka koja se ne spaja je grupa od jednog.
function groupJointDecisions(decisions) {
  const groups = new Map();
  for (const decision of decisions ?? []) {
    const key = jointDecisionKey(decision) ?? `decision:${decision.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(decision);
  }
  return [...groups.values()];
}

const countJointDecisions = (decisions) => groupJointDecisions(decisions).length;

export { RIGHTS_DEMAND_KIND, countJointDecisions, groupJointDecisions, jointDecisionKey };
