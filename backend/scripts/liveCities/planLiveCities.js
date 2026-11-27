import { allocateLargestRemainder } from '../../../shared/economy/index.js';
import { cellCenterX, cellCenterY } from '../../../shared/map/index.js';
import { createLearnedProjection } from '../maps/presetCityProjection.js';
import { deriveBirthShares } from '../maps/presetNationalities.js';

// Plan novih gradova za partiju u toku (REQ-SW-712), bez upisa u bazu.
// Drzava grada = ko drzi celiju; stanovnici dolaze samo od nezaposlenih postojecih gradova iste drzave
// (porez nezaposlenog je isti u svakom gradu) i najvise EMPLOYED_SHARE stanovnika preko toga, uglavnom iz
// najblizih gradova. Opcioni 6. element izvora je ime drzave koja zvanicno drzi grad (granicni gradovi).
const DONOR_SHARE = 0.9;
const EMPLOYED_SHARE = 0.05;
const INFRASTRUCTURE_FACTOR = 0.75;
const MIN_INFRASTRUCTURE = 30;
const FALLBACK_NATIONALITY = 'ost';

const median = (values) => {
  const sorted = values.filter((value) => Number.isFinite(value)).sort((left, right) => left - right);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
};

function placeCity(projection, freeLand, lat, lon, accepts) {
  const point = projection.toMap(lat, lon);
  let best = null;
  let bestDistance = Infinity;
  freeLand.forEach((cell) => {
    if (!accepts(cell)) return;
    const distance = Math.hypot(cellCenterX(projection.grid, cell) - point.x, cellCenterY(projection.grid, cell) - point.y);
    if (distance < bestDistance) { bestDistance = distance; best = cell; }
  });
  return best === null ? null : { cell: best, offset: bestDistance };
}

function toIdShares(shares, natIdByKey) {
  const result = new Map();
  Object.entries(shares).forEach(([key, percent]) => {
    const id = natIdByKey.get(key) ?? natIdByKey.get(FALLBACK_NATIONALITY);
    result.set(id, (result.get(id) ?? 0) + percent);
  });
  return result;
}

function splitByShares(total, shares) {
  const entries = [...shares];
  const counts = allocateLargestRemainder(total, entries.map(([, value]) => value));
  return new Map(entries.map(([id], index) => [id, counts[index] ?? 0]).filter(([, count]) => count > 0));
}

// Donor gubi `amount` ljudi srazmjerno svom sastavu.
function takeFromDonor(donor, amount) {
  const removed = splitByShares(amount, donor.composition);
  removed.forEach((count, id) => donor.composition.set(id, Math.max(0, (donor.composition.get(id) ?? 0) - count)));
  donor.population -= amount;
  donor.available -= amount;
}

function drawPopulation(grid, donors, cell, need) {
  let left = need;
  for (let pass = 0; pass < 4 && left > 0; pass += 1) {
    const open = donors.filter((donor) => donor.available > 0);
    const pull = open.map((donor) => donor.available / (1 + Math.hypot(cellCenterX(grid, donor.cell) - cellCenterX(grid, cell), cellCenterY(grid, donor.cell) - cellCenterY(grid, cell)) / 16) ** 2);
    const total = pull.reduce((sum, value) => sum + value, 0);
    if (total <= 0) break;
    let taken = 0;
    open.forEach((donor, index) => {
      const amount = Math.min(donor.available, Math.ceil((left * pull[index]) / total), left - taken);
      if (amount > 0) { takeFromDonor(donor, amount); taken += amount; }
    });
    left -= taken;
  }
  return need - left;
}

// input: { map, cities, compositions, unemployedByCity, usedCells, regularStateIds, stateIdByName, source, natIdByKey, fertility }
function planLiveCities(input) {
  const { map, cities, source, natIdByKey } = input;
  const known = cities.filter((city) => source.existing[city.name])
    .map((city) => ({ lat: source.existing[city.name][0], lon: source.existing[city.name][1], cell: city.cell }));
  const projection = createLearnedProjection(map.cols, map.rows, known);
  const holderByCell = new Map(map.landCells.map((cell, index) => [Number(cell), Number(map.holders[index])]));
  const officialByCell = new Map(map.landCells.map((cell, index) => [Number(cell), Number(map.officials[index])]));
  const taken = new Set([...input.usedCells, ...cities.map((city) => city.cell)]);
  const names = new Set(cities.map((city) => city.name.toLowerCase()));
  const freeLand = new Set(map.landCells.map(Number).filter((cell) => !taken.has(cell) && input.regularStateIds.has(holderByCell.get(cell))));
  const skipped = [];
  const placed = [];
  for (const [name, lat, lon, weight, shares, country] of source.cities) {
    if (names.has(name.toLowerCase())) { skipped.push(`${name}: vec postoji`); continue; }
    const countryId = country ? input.stateIdByName.get(country) : null;
    if (country && !countryId) throw new Error(`Drzava "${country}" za grad "${name}" nije u partiji.`);
    const spot = placeCity(projection, freeLand, lat, lon, (cell) => !countryId || officialByCell.get(cell) === countryId);
    if (!spot) { skipped.push(`${name}: nema slobodne celije`); continue; }
    freeLand.delete(spot.cell);
    names.add(name.toLowerCase());
    placed.push({ name, cell: spot.cell, offset: spot.offset, stateId: holderByCell.get(spot.cell), weight, shares });
  }

  const donors = new Map(cities.map((city) => [city.id, {
    ...city, composition: new Map(input.compositions.get(city.id) ?? []),
    available: Math.floor((input.unemployedByCity.get(city.id) ?? 0) * DONOR_SHARE + city.population * EMPLOYED_SHARE)
  }]));
  const newCities = [];
  for (const stateId of new Set(placed.map((city) => city.stateId))) {
    const own = [...donors.values()].filter((donor) => donor.stateId === stateId);
    const fresh = placed.filter((city) => city.stateId === stateId);
    const knownWeights = own.map((donor) => source.existing[donor.name]?.[2]).filter(Boolean);
    const fallback = median(knownWeights) || median(fresh.map((city) => city.weight));
    const weightE = own.reduce((sum, donor) => sum + (source.existing[donor.name]?.[2] ?? fallback), 0);
    const weightN = fresh.reduce((sum, city) => sum + city.weight, 0);
    const people = own.reduce((sum, donor) => sum + donor.population, 0);
    const available = own.reduce((sum, donor) => sum + donor.available, 0);
    const wanted = fresh.map((city) => Math.round((people * city.weight) / (weightE + weightN)));
    const scale = Math.min(1, available / Math.max(1, wanted.reduce((sum, value) => sum + value, 0)));
    const infrastructure = Math.max(MIN_INFRASTRUCTURE, median(own.map((donor) => donor.infrastructure)) * INFRASTRUCTURE_FACTOR);
    fresh.forEach((city, index) => {
      const before = own.map((donor) => donor.population);
      const population = own.length ? drawPopulation(projection.grid, own, city.cell, Math.floor(wanted[index] * scale)) : 0;
      const given = own.map((donor, position) => before[position] - donor.population);
      const avg = (key) => (population > 0 ? own.reduce((sum, donor, position) => sum + donor[key] * given[position], 0) / population : 0.3);
      newCities.push({
        ...city,
        population,
        infrastructure,
        skilledShare: avg('skilledShare'),
        expertShare: avg('expertShare'),
        composition: splitByShares(population, toIdShares(city.shares, natIdByKey)),
        birthShares: toIdShares(deriveBirthShares(city.shares, input.fertility ?? {}), natIdByKey)
      });
    });
  }
  const donorUpdates = [...donors.values()].filter((donor) => donor.population !== cities.find((city) => city.id === donor.id).population);
  return { newCities, donorUpdates, skipped, residual: projection.residual };
}

export { planLiveCities };
