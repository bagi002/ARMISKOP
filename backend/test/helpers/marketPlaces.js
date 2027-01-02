const education = await import('../../../shared/education/index.js');

// Fabrička radna mjesta za testove tržišta inženjera: svaka fabrika u svom velikom gradu, ako test ne zada drugačije.
function factoryPlaces(factories, { population = 1000000 } = {}) {
  const full = factories.map((factory) => ({
    name: `Fabrika ${factory.id}`, cityId: factory.cityId ?? factory.id, xp: 0, isOccupied: false, ...factory
  }));
  const cityById = new Map(full.map((factory) => [factory.cityId, { id: factory.cityId, population }]));
  return education.createFactoryPlaces(full, cityById);
}

export { factoryPlaces };
