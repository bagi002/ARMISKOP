// Dodatni pokazatelji snimka poteza (REQ-SW-510, REQ-SW-1780): nezaposlenost, fabrike, univerziteti, infrastruktura,
// vojnici, razvojne kompanije, naučni centri i inženjeri.
function emptyTotals() {
  return { residents: 0, unemployed: 0, factories: 0, universities: 0, infrastructureWeight: 0, soldiers: 0, developmentCompanies: 0, scienceCenters: 0, engineers: 0 };
}

function addTotals(target, source) {
  Object.keys(target).forEach((key) => { target[key] += source[key]; });
}

function finalize(totals) {
  return {
    unemploymentPercent: totals.residents > 0 ? (totals.unemployed / totals.residents) * 100 : null,
    factoryCount: totals.factories,
    universityCount: totals.universities,
    infrastructureAvg: totals.residents > 0 ? totals.infrastructureWeight / totals.residents : null,
    soldiers: totals.soldiers,
    developmentCompanyCount: totals.developmentCompanies,
    scienceCenterCount: totals.scienceCenters,
    engineerCount: totals.engineers
  };
}

// cities: [{ id, stateId, population, infrastructure }]; employment: [{ employed, unemployed }] istim redom;
// factoryCounts / universityCounts: Map(cityId -> broj); soldiersByState: Map(stateId -> broj);
// memberships: [{ confederation_state_id, member_state_id }]. Vraca Map(stateId -> pokazatelji);
// konfederacija dobija zbir clanica (prosjek infrastrukture po stanovnicima).
function buildStateStatisticsExtras({ stateIds, cities, employment, factoryCounts, universityCounts, soldiersByState, memberships,
  companyCounts = new Map(), centerCounts = new Map(), engineersByState = new Map() }) {
  const totals = new Map(stateIds.map((id) => [Number(id), emptyTotals()]));
  cities.forEach((city, index) => {
    const target = totals.get(Number(city.stateId));
    if (!target) return;
    const residents = (employment[index]?.employed ?? 0) + (employment[index]?.unemployed ?? 0);
    target.residents += residents;
    target.unemployed += employment[index]?.unemployed ?? 0;
    target.factories += factoryCounts.get(city.id) ?? 0;
    target.universities += universityCounts.get(city.id) ?? 0;
    target.developmentCompanies += companyCounts.get(city.id) ?? 0;
    target.scienceCenters += centerCounts.get(city.id) ?? 0;
    target.infrastructureWeight += residents * (Number(city.infrastructure) || 0);
  });
  soldiersByState.forEach((soldiers, stateId) => {
    const target = totals.get(Number(stateId));
    if (target) target.soldiers += soldiers;
  });
  // Inženjeri po državi u kojoj rade, i bez posla.
  engineersByState.forEach((count, stateId) => {
    const target = totals.get(Number(stateId));
    if (target) target.engineers += count;
  });
  const combined = new Map([...totals].map(([id, value]) => [id, { ...value }]));
  memberships.forEach((row) => {
    const confederation = combined.get(Number(row.confederation_state_id));
    const member = totals.get(Number(row.member_state_id));
    if (confederation && member) addTotals(confederation, member);
  });
  return new Map([...combined].map(([id, value]) => [id, finalize(value)]));
}

export { buildStateStatisticsExtras };
