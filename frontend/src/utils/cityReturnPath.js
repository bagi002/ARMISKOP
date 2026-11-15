// Povratak sa grada na karticu Gradovi drzave ili konfederacije sa istim filterima (REQ-SW-511).
const RETURN_PARAM = 'from';

function withReturnPath(href, returnTo) {
  if (!returnTo) return href;
  return `${href}${href.includes('?') ? '&' : '?'}${RETURN_PARAM}=${encodeURIComponent(returnTo)}`;
}

// Adresa kartice Gradovi iz trenutnog URL-a stranice drzave, bez istaknutog grada.
function buildCitiesReturnPath(pathname, searchParams) {
  const params = new URLSearchParams(searchParams);
  params.delete('city');
  params.set('tab', 'cities');
  return `${pathname}?${params.toString()}`;
}

// Povratna adresa za drzavu stateId (samo interna adresa te drzave), sa istaknutim gradom; inace null.
function resolveStateReturnPath(searchParams, simulationId, stateId, cityId) {
  const value = searchParams.get(RETURN_PARAM);
  const prefix = `/simulations/${simulationId}/states/${stateId}?`;
  if (!value || !value.startsWith(prefix)) return null;
  const params = new URLSearchParams(value.slice(prefix.length));
  params.set('tab', 'cities');
  params.set('city', String(cityId));
  return `${prefix}${params.toString()}`;
}

export { RETURN_PARAM, buildCitiesReturnPath, resolveStateReturnPath, withReturnPath };
