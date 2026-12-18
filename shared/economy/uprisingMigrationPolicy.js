// Selidba u ratu iz ustanka (REQ-SW-884, Issue #356): dok rat traje, narod ustanika iz gradova koje drzi
// napadnuta drzava seli se u gradove ustanika, a ostali narodi iz gradova ustanika u neokupirane gradove
// napadnute drzave. Odredista dobijaju srazmerno broju stanovnika. Iz gradova ustanika zato ne ide obican
// egzodus iz okupacije (exodusFactor 0), koji bi odvodio i sam narod ustanika.
const UPRISING_MIGRATION_RATES = Object.freeze({ kinToRebels: 0.03, othersFromRebels: 0.03 });

function indicesOf(cities, predicate) {
  return cities.map((city, index) => (predicate(city) ? index : -1)).filter((index) => index >= 0);
}

function weightsOf(cities, indices) {
  return indices.map((index) => ({ index, weight: Math.max(1, Number(cities[index].population) || 0) }));
}

function countOf(composition, nationalityId, { except = false } = {}) {
  let total = 0;
  (composition ?? new Map()).forEach((count, nationality) => {
    if ((Number(nationality) === Number(nationalityId)) !== except) total += count;
  });
  return total;
}

// cities: [{ stateId, population, isOccupied }]; compositions: [Map(nacionalnost -> broj)] istim redosledom;
// insurgencies: [{ stateId, targetStateId, nationalityId }]. Vraca grupe kanala sa filterom nacionalnosti.
function planUprisingMigration(cities, compositions, insurgencies = [], rates = UPRISING_MIGRATION_RATES) {
  return insurgencies.flatMap(({ stateId, targetStateId, nationalityId }) => {
    const rebel = indicesOf(cities, (city) => Number(city.stateId) === Number(stateId));
    const target = indicesOf(cities, (city) => Number(city.stateId) === Number(targetStateId));
    const targetFree = target.filter((index) => !cities[index].isOccupied);
    if (!rebel.length || !target.length) return [];
    const kin = target.map((index) => ({ index, count: Math.floor(countOf(compositions[index], nationalityId) * rates.kinToRebels) }));
    const others = rebel.map((index) => ({
      index, count: Math.floor(countOf(compositions[index], nationalityId, { except: true }) * rates.othersFromRebels)
    }));
    return [
      { sources: kin.filter(({ count }) => count > 0), destinations: weightsOf(cities, rebel), nationality: { only: nationalityId } },
      {
        sources: others.filter(({ count }) => count > 0),
        destinations: weightsOf(cities, targetFree.length ? targetFree : target),
        nationality: { except: nationalityId }
      }
    ].filter((group) => group.sources.length > 0);
  });
}

// Drzave ustanika u aktivnom ratu iz ustanka: iz njihovih gradova nema obicnog egzodusa iz okupacije.
function rebelStateIdsOf(insurgencies = []) {
  return new Set(insurgencies.map((entry) => Number(entry.stateId)));
}

export { UPRISING_MIGRATION_RATES, planUprisingMigration, rebelStateIdsOf };
