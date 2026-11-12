// Glavni grad konfederacije (REQ-SW-459): sacuvani grad ako je i dalje neokupiran grad clanice,
// inace najveci neokupirani glavni grad republike, pa najveci neokupirani grad clanica.
function largestCity(cities) {
  return [...cities].sort((left, right) => right.population - left.population || left.id - right.id)[0] ?? null;
}

function resolveConfederationCapitalId(cities, storedCityId) {
  const free = cities.filter((city) => !city.isOccupied);
  const stored = free.find((city) => city.id === storedCityId);
  if (stored) return stored.id;
  const fallback = largestCity(free.filter((city) => city.isCapital)) ?? largestCity(free) ?? largestCity(cities);
  return fallback?.id ?? null;
}

// Na stranici konfederacije "isCapital" oznacava samo njen glavni grad; glavni grad republike ostaje "isMemberCapital".
function applyConfederationCapital(cities, storedCityId) {
  const capitalId = resolveConfederationCapitalId(cities, storedCityId);
  return cities.map((city) => ({ ...city, isMemberCapital: city.isCapital, isCapital: city.id === capitalId }));
}

export { applyConfederationCapital, resolveConfederationCapitalId };
