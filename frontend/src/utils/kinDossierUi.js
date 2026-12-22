// Sunarodnici iz ugla jedne države (REQ-SW-1364): isti zapis panela, izdvojen za dosije i registar. Čiste funkcije.
const sameState = (left, right) => left !== null && left !== undefined && Number(left) === Number(right);

function kinForState(record, stateId) {
  const cities = (record.cities ?? []).filter((city) => sameState(city.stateId, stateId));
  const host = (record.hosts ?? []).find((entry) => sameState(entry.stateId, stateId)) ?? null;
  const movements = record.movements ?? [];
  const requests = record.requests ?? {};
  return {
    cities,
    host,
    // Država iste titularne nacije nije domaćin dijaspore, ali u njoj žive sunarodnici.
    population: host ? host.kinPopulation
      : cities.reduce((sum, city) => sum + Math.round((Number(city.population) || 0) * (Number(city.sharePercent) || 0) / 100), 0),
    target: (record.targets ?? []).find((entry) => sameState(entry.stateId, stateId)) ?? null,
    // Vlade sa jurisdikcijom nad ovom državom i sama ova država ako ju je igrač stvorio.
    movements: movements.filter((entry) => sameState(entry.hostStateId, stateId) || sameState(entry.id, stateId)),
    created: movements.find((entry) => sameState(entry.id, stateId)) ?? null,
    request: (requests.movements ?? []).find((entry) => sameState(entry.movementStateId, stateId)) ?? null,
    history: (requests.history ?? []).filter((entry) => sameState(entry.movementStateId, stateId))
  };
}

// Sažetak za red registra: null kada ta država nema veze sa našom nacijom.
function summarizeKin(record, stateId) {
  if (!record) return null;
  const { population, movements, created, target } = kinForState(record, stateId);
  if (!(population > 0) && !movements.length && !target) return null;
  return {
    population,
    isCreated: Boolean(created),
    governmentName: movements.find((entry) => !sameState(entry.id, stateId))?.name ?? null,
    canRise: Boolean(target)
  };
}

const KIN_TASKS = Object.freeze({
  requests: { key: 'requests', label: 'Zahtjevi' },
  movement: { key: 'movement', label: 'Vlada u egzilu' },
  uprising: { key: 'uprising', label: 'Ustanak' },
  birth: { key: 'birth', label: 'Rast nacije' }
});

// Zahtjevi postoje samo za stvorenu državu; prvi posao je onaj koji u toj državi ima šta da pokaže.
function buildKinTasks(kin) {
  const tasks = [
    kin.created || kin.request || kin.history.length ? KIN_TASKS.requests : null,
    KIN_TASKS.movement, KIN_TASKS.uprising, KIN_TASKS.birth
  ].filter(Boolean);
  const first = tasks[0] === KIN_TASKS.requests ? 'requests' : kin.host || kin.movements.length ? 'movement' : 'birth';
  return { tasks, first };
}

export { buildKinTasks, kinForState, summarizeKin };
