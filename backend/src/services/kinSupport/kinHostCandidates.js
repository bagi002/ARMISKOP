import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listStateNamesById } from '../../repositories/simulationEconomyReadRepository.js';

// Drzave u kojima smijes osnovati vladu u egzilu (REQ-SW-649/657): tudja titularna nacija + tvoji stanovnici.

function buildHostCandidates(foreignCities, titularByState, names, sponsorNationalityId) {
  const byState = new Map();
  for (const city of foreignCities) {
    const stateId = Number(city.stateId);
    if (!(city.share > 0)) continue;
    if (titularByState.get(stateId) === sponsorNationalityId) continue;
    const entry = byState.get(stateId) ?? {
      stateId,
      name: names.get(stateId) ?? `Država ${stateId}`,
      color: city.stateColor ?? null,
      kinPopulation: 0,
      totalPopulation: 0,
      cities: []
    };
    const kin = Math.round(Number(city.population) * Number(city.share));
    entry.kinPopulation += kin;
    entry.totalPopulation += Number(city.population) || 0;
    entry.cities.push({
      id: city.id,
      name: city.name,
      population: Number(city.population) || 0,
      kinPopulation: kin,
      sharePercent: Number(city.share) * 100
    });
    byState.set(stateId, entry);
  }
  return [...byState.values()]
    .map((entry) => ({
      ...entry,
      cities: entry.cities.sort((left, right) => right.kinPopulation - left.kinPopulation || left.name.localeCompare(right.name))
    }))
    .sort((left, right) => right.kinPopulation - left.kinPopulation || left.name.localeCompare(right.name));
}

async function listHostCandidates(simulationId, sponsor, foreignCities) {
  const [titular, names] = await Promise.all([
    loadStateNationalityMap(simulationId),
    listStateNamesById(simulationId)
  ]);
  return buildHostCandidates(foreignCities, titular, names, sponsor.nationalityId);
}

function assertHostCandidate(hosts, hostStateId) {
  return hosts.find((entry) => entry.stateId === Number(hostStateId)) ?? null;
}

export { assertHostCandidate, buildHostCandidates, listHostCandidates };
