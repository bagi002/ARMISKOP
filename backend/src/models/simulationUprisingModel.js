import { isUprisingShare, resolveNationalShare, resolveUprisingRadius } from '../../../shared/economy/index.js';
import { collectUprisingLocals } from '../../../shared/map/index.js';

// Gradovi ciljne drzave u kojima je vise od 35% stanovnika nacionalnosti ustanka (REQ-SW-220, REQ-SW-707);
// prstenovi teritorije rastu sa brojem sunarodnika u gradu (kinPopulation);
// threshold je prag protiv ciljne drzave (Red i mir ga podize, REQ-SW-308).
function selectUprisingCities(cities, compositions, { targetStateId, nationalityId, threshold = undefined }) {
  return cities
    .filter((city) => city.stateId === targetStateId)
    .map((city) => ({ city, share: resolveNationalShare(compositions.get(city.id), nationalityId) }))
    .filter((entry) => isUprisingShare(entry.share, threshold))
    .map(({ city, share }) => {
      const kinPopulation = Math.round((Number(city.population) || 0) * share);
      return {
        id: city.id,
        name: city.name,
        cell: city.cell,
        population: city.population,
        kinPopulation,
        sharePercent: share * 100,
        radius: resolveUprisingRadius(kinPopulation)
      };
    })
    .sort((left, right) => right.population - left.population || left.id - right.id);
}

// Teritorija svih gradova ustanka: bez celija aktivnih bitaka i drugih gradova.
// Grad cija celija nije dozvoljena (npr. u podrucju bitke) ne ustaje.
function planUprisingTerritory({ domain, holders, allCities, uprisingCities, targetStateId, reserved = new Set() }) {
  const uprisingIds = new Set(uprisingCities.map((city) => city.id));
  const blocked = new Set(reserved);
  allCities.forEach((city) => {
    if (uprisingIds.has(city.id)) return;
    const local = domain.localByCell.get(Number(city.cell));
    if (local !== undefined) blocked.add(local);
  });

  const locals = new Set();
  const cityIds = [];
  uprisingCities.forEach((city) => {
    const area = collectUprisingLocals({
      domain,
      holders,
      targetStateId,
      centerLocal: domain.localByCell.get(Number(city.cell)) ?? -1,
      radius: city.radius,
      blocked
    });
    if (area.length === 0) return;
    cityIds.push(city.id);
    area.forEach((local) => locals.add(local));
  });
  return { cityIds, locals: [...locals].sort((left, right) => left - right) };
}

// Razlog zbog kojeg drzava ne moze da pokrene ustanak, ili null.
function resolveUprisingBlocker({ state, isExile, inActiveWar }) {
  if (!state) return 'Drzava nije pronadjena.';
  if (state.isConfederation || state.isUnEntity) return 'Ustanak moze pokrenuti samo drzava (ne konfederacija ni UN).';
  if (!isExile) return 'Ustanak moze pokrenuti samo vlada u egzilu (drzava bez ijedne celije teritorije).';
  if (inActiveWar) return 'Drzava jos ucestvuje u aktivnom ratu; ustanak je moguc tek kada se rat zavrsi.';
  return null;
}

export { planUprisingTerritory, resolveUprisingBlocker, selectUprisingCities };
