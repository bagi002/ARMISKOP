// Prikaz nacionalnog sastava grada ili drzave (REQ-SW-211): od najbrojnije nacionalnosti, sa procentom i domacim udelom.
function mergeNationalityRows(rowLists) {
  const byState = new Map();
  rowLists.flat().forEach((row) => {
    const existing = byState.get(row.stateId);
    byState.set(row.stateId, existing ? { ...existing, population: existing.population + row.population } : { ...row });
  });
  return [...byState.values()];
}

function presentNationalities(rows, homeStateIds) {
  const homes = new Set(homeStateIds.map(Number));
  const total = rows.reduce((sum, row) => sum + row.population, 0);
  const entries = rows
    .filter((row) => row.population > 0)
    .map((row) => ({
      ...row,
      percent: total > 0 ? (row.population / total) * 100 : 0,
      isHome: homes.has(row.stateId)
    }))
    .sort((left, right) => right.population - left.population || left.stateId - right.stateId);
  const homePopulation = entries.filter((entry) => entry.isHome).reduce((sum, entry) => sum + entry.population, 0);
  return {
    total,
    homePopulation,
    homePercent: total > 0 ? (homePopulation / total) * 100 : 0,
    entries
  };
}

export { mergeNationalityRows, presentNationalities };
