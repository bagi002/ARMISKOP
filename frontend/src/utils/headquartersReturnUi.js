const HQ_DECISION_PARAM = 'odluka';

function headquartersReturnHref({ simulationId, search }, key) {
  const params = new URLSearchParams(search);
  params.delete('posta');
  params.set(HQ_DECISION_PARAM, key);
  return `/simulations/${simulationId}?${params}`;
}

function resolveHeadquartersReturn(searchParams, simulationId) {
  const value = searchParams?.get('from');
  const home = `/simulations/${simulationId}?`;
  return value?.startsWith(home) && new URLSearchParams(value.slice(home.length)).has(HQ_DECISION_PARAM) ? value : null;
}

export { HQ_DECISION_PARAM, headquartersReturnHref, resolveHeadquartersReturn };
