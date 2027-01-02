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
  if (params.get('tab') === 'people') return null;
  params.set('tab', 'cities');
  params.set('city', String(cityId));
  return `${prefix}${params.toString()}`;
}

// Registar iz iste partije. Zadrzava cijeli upit s filterima i sortiranjem.
function resolveDirectoryReturnPath(searchParams, simulationId, directory) {
  const value = searchParams.get(RETURN_PARAM);
  const path = `/simulations/${simulationId}/${directory}`;
  return value === path || value?.startsWith(`${path}?`) ? value : null;
}

const DIRECTORY_BACK_LABELS = {
  universities: 'Nazad na univerzitete', 'development-companies': 'Nazad na razvojne kompanije', factories: 'Nazad na fabrike', cities: 'Nazad na gradove',
  states: 'Nazad na države', engineers: 'Nazad na inženjere', wars: 'Nazad na ratove'
};

// Registar iz kojeg je grad otvoren, sa istim filterima: { directory, to, label } ili null (REQ-SW-1194).
function resolveDirectoryBackLink(searchParams, simulationId) {
  for (const [directory, label] of Object.entries(DIRECTORY_BACK_LABELS)) {
    const to = resolveDirectoryReturnPath(searchParams, simulationId, directory);
    if (to) return { directory, to, label };
  }
  return null;
}

function resolvePeopleReturnPath(searchParams, simulationId, stateId) {
  const value = searchParams.get(RETURN_PARAM);
  const prefix = `/simulations/${simulationId}/states/${stateId}?`;
  return value?.startsWith(prefix) && new URLSearchParams(value.slice(prefix.length)).get('tab') === 'people' ? value : null;
}

export { resolvePeopleReturnPath, resolveDirectoryBackLink, resolveDirectoryReturnPath, RETURN_PARAM, buildCitiesReturnPath, resolveStateReturnPath, withReturnPath };
