// Posljedica otvorene rezolucije po članici (REQ-SW-1412): isto pravilo koje se sprovodi poslije usvajanja, primijenjeno
// na „važi sada“ i „ako se usvoji“. Rezolucija dodaje svoje odredbe i gasi one koje mijenja ili ukida.
const limitKey = (limit) => [limit.resolutionId, limit.limitType, limit.category ?? ''].join('|');

function diffPolicies(before, after) {
  const blocked = (row) => new Set(row.blockedCategories);
  const known = new Set(before.limits.map(limitKey));
  const next = new Set(after.limits.map(limitKey));
  return {
    stateId: before.stateId,
    tax: before.unTaxPercent === after.unTaxPercent ? null
      : { from: before.unTaxPercent, to: after.unTaxPercent, amountFrom: before.estimatedTaxAmount, amountTo: after.estimatedTaxAmount },
    fine: before.budgetFine === after.budgetFine ? null : { from: before.budgetFine, to: after.budgetFine },
    purchaseBan: before.marketPurchaseBan === after.marketPurchaseBan ? null : after.marketPurchaseBan,
    blockedCategories: after.blockedCategories.filter((category) => !blocked(before).has(category)),
    unblockedCategories: before.blockedCategories.filter((category) => !blocked(after).has(category)),
    newLimits: after.limits.filter((limit) => !known.has(limitKey(limit))),
    endedLimits: before.limits.filter((limit) => !next.has(limitKey(limit)))
  };
}

function rowsAfterAdoption(resolution, enforceableRows) {
  const superseded = new Set((resolution.supersedes ?? []).map((target) => Number(target.resolutionId)));
  const kept = enforceableRows.filter((row) => !superseded.has(Number(row.id)));
  return resolution.rules.length && resolution.resolutionKind !== 'repeal'
    ? [...kept, { id: resolution.id, resolution_number: resolution.resolutionNumber, title: resolution.title }]
    : kept;
}

// buildRows(rows) računa tablu nadzora za zadati skup važećih rezolucija.
function attachMemberImpacts(resolutions, { board, enforceableRows, buildRows }) {
  return resolutions.map((resolution) => {
    if (resolution.status !== 'pending') return resolution;
    const after = new Map(buildRows(rowsAfterAdoption(resolution, enforceableRows)).map((row) => [row.stateId, row]));
    return { ...resolution, memberImpacts: board.map((row) => diffPolicies(row, after.get(row.stateId))) };
  });
}

export { attachMemberImpacts };
