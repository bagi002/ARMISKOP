function ministryReturnPath(searchParams, simulationId) {
  const value = searchParams.get('ministryFrom');
  if (!value || value.includes('://') || value.startsWith('//')) return null;
  const home = `/simulations/${simulationId}`;
  if (value === home || value.startsWith(`${home}?`)) return value;
  if (value === `${home}/diplomacy` || value.startsWith(`${home}/diplomacy?`)) return value;
  return new RegExp(`^${home}/states/\\d+\\?`).test(value) && /(?:\?|&)tab=relations(?:&|$)/.test(value) ? value : null;
}

function dossierReturnLabel(path) {
  if (!path) return null;
  if (path.includes('/diplomacy')) return 'Nazad na diplomatiju';
  if (path.includes('/states/')) return 'Nazad na registar';
  return 'Nazad na poštu';
}

function ministryStateHref(simulationId, stateId, owned, returnTo) {
  const params = new URLSearchParams({ ministryFrom: returnTo });
  if (owned) params.set('tab', 'relations');
  return `/simulations/${simulationId}/states/${stateId}?${params}`;
}

function stateRelationsHref(simulationId, stateId, { panel = 'talks', offer, unification, returnTo } = {}) {
  const params = new URLSearchParams({ tab: 'relations', panel });
  if (offer != null) params.set('offer', offer);
  if (unification != null) params.set('unification', unification);
  if (returnTo) params.set('ministryFrom', returnTo);
  return `/simulations/${simulationId}/states/${stateId}?${params}`;
}

function mailReturnHref(simulationId, itemId) {
  return itemId ? `/simulations/${simulationId}?posta=${encodeURIComponent(itemId)}` : `/simulations/${simulationId}`;
}

function mailOfferHref(simulationId, item) {
  return stateRelationsHref(simulationId, item.toStateId, {
    ...(item.type === 'unification' ? { unification: item.unificationId } : { offer: item.offerId }),
    returnTo: mailReturnHref(simulationId, item.id)
  });
}

function legacyDiplomacyHref(simulationId, params, access) {
  const tab = params.get('tab');
  if (!['offers', 'events', 'casus'].includes(tab)) return null;
  const stateId = Number(params.get('state') ?? access?.ownedStates?.[0]?.id);
  if (!Number.isSafeInteger(stateId) || stateId <= 0) return null;
  if (!access?.canUseGmTools && !access?.ownsState?.(stateId)) return null;
  return stateRelationsHref(simulationId, stateId, {
    panel: tab === 'offers' ? 'talks' : 'archive',
    offer: params.get('offer'), unification: params.get('unification'),
    returnTo: `/simulations/${simulationId}/diplomacy?tab=matrix`
  });
}

export {
  dossierReturnLabel, legacyDiplomacyHref, mailOfferHref, mailReturnHref, ministryReturnPath, ministryStateHref
};
