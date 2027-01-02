import { createSciencePlace } from '../../../../shared/education/workplace/scienceWorkplace.js';
import { loadScienceContext } from './scienceContext.js';

// Mjesta u naučnim centrima za tržište rada (REQ-SW-1621); tržište ih uzima uz fabrike.
async function loadSciencePlaces(simulationId) {
  const context = await loadScienceContext(simulationId);
  const bases = new Map();
  const places = [];
  for (const center of context.centers) {
    if (!bases.has(center.ownerId)) bases.set(center.ownerId, await context.loadBases(center.ownerId));
    places.push(createSciencePlace(center, {
      points: context.technology.get(center.ownerId)?.[center.branch]?.points ?? 0,
      population: context.population.get(center.ownerId) ?? 0,
      bestLevel: context.bestLevels[center.branch],
      bases: bases.get(center.ownerId)
    }));
  }
  return places;
}

export { loadSciencePlaces };
