import { HQ_DECISION_PARAM } from './headquartersReturnUi.js';

const RETURN_ORIGIN = 'https://armiskop.invalid';

function ministryReturnPath(searchParams, simulationId) {
  const value = searchParams.get('ministryFrom');
  if (!value?.startsWith('/')) return null;
  try {
    const target = new URL(value, RETURN_ORIGIN);
    if (target.origin !== RETURN_ORIGIN) return null;
    const segments = target.pathname.split('/');
    const [, root, id, section, stateId] = segments;
    if (root !== 'simulations' || id !== String(simulationId)) return null;
    const publicOrHome = segments.length === 3 || (segments.length === 4 && section === 'diplomacy');
    const registry = segments.length === 5 && section === 'states' && /^\d+$/.test(stateId) && target.searchParams.get('tab') === 'relations';
    return publicOrHome || registry ? target.pathname + target.search + target.hash : null;
  } catch {
    return null;
  }
}

function dossierReturnLabel(path) {
  if (!path) return null;
  const [, , , section] = path.split(/[?#]/, 1)[0].split('/');
  if (section === 'diplomacy') return 'Nazad na diplomatiju';
  if (section === 'states') return 'Nazad na registar';
  return new URL(path, RETURN_ORIGIN).searchParams.has(HQ_DECISION_PARAM) ? 'Nazad u Središte' : 'Nazad na poštu';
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
  dossierReturnLabel, legacyDiplomacyHref, mailOfferHref, mailReturnHref, ministryReturnPath, ministryStateHref, stateRelationsHref
};
