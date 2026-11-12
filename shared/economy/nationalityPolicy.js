import { allocateLargestRemainder } from './largestRemainder.js';

// Nacionalni sastav grada je Map(nationalityStateId -> broj stanovnika); zbir je broj stanovnika grada (REQ-SW-209).

function compositionTotal(composition) {
  let total = 0;
  composition.forEach((count) => { total += count; });
  return total;
}

function sortedEntries(composition) {
  return [...composition.entries()].filter(([, count]) => count > 0).sort((left, right) => left[0] - right[0]);
}

// Uzima `count` stanovnika srazmerno sastavu (najveci ostatak); nikad vise nego sto postoji.
function takeFromComposition(composition, count) {
  const entries = sortedEntries(composition);
  const available = entries.reduce((sum, [, value]) => sum + value, 0);
  const total = Math.min(Math.max(0, Math.floor(count)), available);
  const taken = new Map();
  if (total === 0) return taken;
  allocateLargestRemainder(total, entries.map(([, value]) => value)).forEach((part, index) => {
    if (part > 0) taken.set(entries[index][0], part);
  });
  return taken;
}

function addToComposition(target, addition, sign = 1) {
  addition.forEach((count, nationality) => {
    const next = (target.get(nationality) ?? 0) + sign * count;
    if (next > 0) target.set(nationality, next);
    else target.delete(nationality);
  });
}

// Skup selidbe se deli odredistima redom: svako dobija svoj broj srazmerno preostalom sastavu skupa,
// pa su i broj useljenih po gradu i broj po nacionalnosti tacni.
function distributePool(pool, destinationCounts) {
  const remaining = new Map(pool);
  return destinationCounts.map((count) => {
    const share = takeFromComposition(remaining, count);
    addToComposition(remaining, share, -1);
    return share;
  });
}

// Usaglasava sastav sa brojem stanovnika: visak ide domacoj nacionalnosti, manjak se oduzima srazmerno.
function reconcileComposition(composition, population, homeNationality) {
  const next = new Map([...composition].filter(([, count]) => count > 0));
  const difference = Math.max(0, Math.floor(population)) - compositionTotal(next);
  if (difference > 0) next.set(homeNationality, (next.get(homeNationality) ?? 0) + difference);
  if (difference < 0) addToComposition(next, takeFromComposition(next, -difference), -1);
  return next;
}

// Jedan kanal selidbe: grupe { sources: [{ index, count }], destinations: [{ index, weight }] }.
// Odseljeni se uzimaju iz trenutnog sastava izvora, a skup grupe deli odredistima po tezini.
function applyMigrationChannel(working, arrivals, groups) {
  const emigrants = working.map(() => 0);
  const immigrants = working.map(() => 0);
  groups.forEach(({ sources, destinations }) => {
    if (sources.length === 0 || destinations.length === 0) return;
    const pool = new Map();
    sources.forEach(({ index, count }) => {
      const taken = takeFromComposition(working[index], count);
      addToComposition(working[index], taken, -1);
      addToComposition(pool, taken);
      emigrants[index] += compositionTotal(taken);
    });
    const counts = allocateLargestRemainder(compositionTotal(pool), destinations.map(({ weight }) => weight));
    distributePool(pool, counts).forEach((share, position) => {
      const index = destinations[position].index;
      addToComposition(arrivals[index], share);
      immigrants[index] += compositionTotal(share);
    });
  });
  return { emigrants, immigrants };
}

// Potez sastava: umrli srazmerno, zatim kanali selidbe redom (useljeni stizu posle svih odlazaka),
// pa rodjeni kao nacionalnost zvanicnog vlasnika grada. Vraca nove sastave i tokove po kanalu.
function resolveNationalityTurn({ compositions, deaths, births, birthNationalities, channels }) {
  const working = compositions.map((composition) => new Map(composition));
  const arrivals = working.map(() => new Map());
  working.forEach((composition, index) => addToComposition(composition, takeFromComposition(composition, deaths[index]), -1));
  const flows = channels.map((groups) => applyMigrationChannel(working, arrivals, groups));
  working.forEach((composition, index) => {
    addToComposition(composition, arrivals[index]);
    if (births[index] > 0) addToComposition(composition, new Map([[birthNationalities[index], births[index]]]));
  });
  return { compositions: working, flows };
}

export {
  addToComposition,
  compositionTotal,
  distributePool,
  reconcileComposition,
  resolveNationalityTurn,
  takeFromComposition
};
