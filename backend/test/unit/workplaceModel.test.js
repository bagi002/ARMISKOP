import assert from 'node:assert/strict';
import test from 'node:test';

const model = await import('../../../shared/education/workplace/workplaceModel.js');
const traits = await import('../../../shared/education/engineerTraits.js');
const { WORKPLACE_TYPES, resolveWorkplaceType } = await import('../../../shared/education/workplace/workplaceTypes.js');

// Model radnog mjesta (REQ-SW-1592) i struka sa sklonošću (REQ-SW-1590).
test('mjesto ima ključ po vrsti i ID-u, a bez zadatog ograničenja i struke prima svakoga', () => {
  const place = model.createPlace({ type: 'factory', id: 4, stateId: 1, level: 3 });
  assert.equal(place.key, 'factory:4');
  assert.equal(place.capacity, null);
  assert.equal(place.profession, null);
  assert.equal(resolveWorkplaceType('factory').preference, 'practice');
  assert.equal(typeof WORKPLACE_TYPES.get('factory').estimateEarnings, 'function');
});

test('jedno mjesto po inženjeru: fabrika u factoryId, druge vrste u workplaceType i workplaceId', () => {
  const engineer = { factoryId: null, workStateId: 1 };
  assert.equal(model.placeKeyOf(engineer), null);
  model.assignPlace(engineer, model.createPlace({ type: 'factory', id: 7, stateId: 2 }));
  assert.deepEqual([engineer.factoryId, engineer.workplaceType, engineer.workStateId], [7, null, 2]);
  model.assignPlace(engineer, model.createPlace({ type: 'other', id: 3, stateId: 1 }));
  assert.deepEqual([engineer.factoryId, model.placeKeyOf(engineer)], [null, 'other:3']);
  model.leavePlace(engineer);
  assert.equal(model.placeKeyOf(engineer), null);
});

test('višak preko broja mjesta su inženjeri najnižeg nivoa; okupirano mjesto se ne dira', () => {
  const staff = [4, 9, 2].map((level, index) => ({ id: index + 1, level, graduatedTurn: 1, factoryId: 1 }));
  const place = (extra) => model.createPlace({ type: 'factory', id: 1, stateId: 1, capacity: 1, ...extra });
  assert.deepEqual(model.resolveExcessEngineers([place()], [...staff]).map((entry) => entry.level), [4, 2]);
  assert.deepEqual(model.resolveExcessEngineers([place({ isOccupied: true })], [...staff]), []);
  assert.deepEqual(model.resolveExcessEngineers([place({ capacity: null })], [...staff]), []);
});

test('struke i sklonosti, faktor van struke 60%', () => {
  assert.deepEqual(traits.PROFESSION_KEYS, ['industry', 'construction', 'energy', 'medicine', 'computing', 'military']);
  assert.deepEqual(traits.PREFERENCE_KEYS, ['practice', 'science', 'development']);
  assert.equal(traits.resolveProfessionFactor(null, 'energy'), 1);
  assert.equal(traits.resolveProfessionFactor('medicine', 'energy'), 0.6);
});
