import { MAX_BIRTH_SHARE_POINTS_PER_ACTION } from '../../../../shared/economy/index.js';
import { loadCityBirthShares } from '../../repositories/nationality/cityBirthShareRepository.js';
import { listNationalities } from '../../repositories/nationality/nationalityCatalogRepository.js';

// Prikaz sheme rodjenih na stranici grada (REQ-SW-642): udjeli i ko moze uloziti u koju naciju.
async function buildCityBirthScheme(simulationId, city, nationalityByState, confederation) {
  const byId = new Map((await listNationalities(simulationId)).map((entry) => [entry.id, entry]));
  const shares = await loadCityBirthShares(city.id);
  const investor = (stateId) => {
    const nationality = byId.get(nationalityByState.get(Number(stateId)));
    if (!nationality) return null;
    return { stateId: Number(stateId), nationalityId: nationality.id, name: nationality.name, percent: shares.get(nationality.id) ?? 0 };
  };
  return {
    entries: [...shares]
      .map(([nationalityId, percent]) => ({
        nationalityId, percent, name: byId.get(nationalityId)?.name ?? `Nacionalnost #${nationalityId}`, color: byId.get(nationalityId)?.color ?? null
      }))
      .sort((left, right) => right.percent - left.percent || left.nationalityId - right.nationalityId),
    investors: { state: investor(city.stateId), confederation: confederation ? investor(confederation.id) : null },
    maxPointsPerAction: MAX_BIRTH_SHARE_POINTS_PER_ACTION
  };
}

export { buildCityBirthScheme };
