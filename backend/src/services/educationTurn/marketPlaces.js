import { createFactoryPlaces } from '../../../../shared/education/index.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';

// Radna mjesta za tržište inženjera (REQ-SW-1592): sada samo fabrike, sa državom koja drži grad,
// okupacijom i podacima za procjenu zarade. Nove vrste mjesta se ovdje dodaju u isti spisak.
function buildMarketPlaces({ factories, cityById, map, bonusMap = new Map() }) {
  const known = factories.flatMap((factory) => {
    const city = cityById.get(factory.cityId);
    if (!city) return [];
    return [{
      id: factory.id, name: factory.name, cityId: city.id, stateId: city.stateId, level: factory.level, xp: factory.xp,
      isOccupied: isCityOccupied(map, city)
    }];
  });
  return createFactoryPlaces(known, cityById, bonusMap);
}

export { buildMarketPlaces };
