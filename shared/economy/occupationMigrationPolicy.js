import { allocateLargestRemainder } from './largestRemainder.js';

const OCCUPATION_EXODUS_RATE = 0.02;

// Iz okupiranog grada svaki potez odlazi 2% stanovnika u neokupirane gradove maticne drzave
// (zvanicni vlasnik celije), srazmerno njihovom broju stanovnika. Ako maticna drzava vise nema
// nijedan svoj grad, niko ne odlazi. Posle mira grad nije okupiran i iseljavanje prestaje.
// cities: [{ stateId, population, isOccupied, homeStateId }]; vraca [{ emigrants, immigrants }] istim redosledom.
function allocateOccupationExodus(cities) {
  const exodus = cities.map(() => ({ emigrants: 0, immigrants: 0 }));
  const leavingByHome = new Map();
  cities.forEach((city, index) => {
    if (!city.isOccupied || city.homeStateId === null || city.homeStateId === undefined) return;
    const home = Number(city.homeStateId);
    const hasHomeCity = cities.some((other) => !other.isOccupied && Number(other.stateId) === home);
    if (!hasHomeCity) return;
    const leaving = Math.floor(Math.max(0, Number(city.population) || 0) * OCCUPATION_EXODUS_RATE);
    exodus[index].emigrants = leaving;
    leavingByHome.set(home, (leavingByHome.get(home) ?? 0) + leaving);
  });

  leavingByHome.forEach((total, home) => {
    const destinations = cities
      .map((city, index) => ({ city, index }))
      .filter(({ city }) => !city.isOccupied && Number(city.stateId) === home);
    const weights = destinations.map(({ city }) => Math.max(1, Number(city.population) || 0));
    allocateLargestRemainder(total, weights).forEach((arriving, position) => {
      exodus[destinations[position].index].immigrants += arriving;
    });
  });
  return exodus;
}

export { OCCUPATION_EXODUS_RATE, allocateOccupationExodus };
