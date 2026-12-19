function ministryReturnPath(searchParams, simulationId) {
  const value = searchParams.get('ministryFrom');
  const path = `/simulations/${simulationId}/diplomacy`;
  return value === path || value?.startsWith(`${path}?`) ? value : null;
}

function ministryStateHref(simulationId, stateId, owned, returnTo) {
  const params = new URLSearchParams({ ministryFrom: returnTo });
  if (owned) params.set('tab', 'relations');
  return `/simulations/${simulationId}/states/${stateId}?${params}`;
}

function mailOfferHref(simulationId, item) {
  const type = item.type === 'unification' ? 'unification' : 'offer';
  const id = type === 'unification' ? item.unificationId : item.offerId;
  const params = new URLSearchParams({ tab: 'offers', state: item.toStateId, [type]: id });
  return `/simulations/${simulationId}/diplomacy?${params}`;
}

export { mailOfferHref, ministryReturnPath, ministryStateHref };
