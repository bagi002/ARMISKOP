import { run } from '../../config/database.js';
import { createRandom } from '../../../../shared/map/prng.js';
import {
  decayUniversityXp,
  pickEngineerName,
  resolveEngineerLevel,
  resolveMentoredStartXp,
  resolveEngineerLevelThreshold,
  resolveUniversityUpkeep,
  rollEngineerStartLevel,
  rollPreference,
  rollProfessionByWeights,
  rollGraduateCount,
  rollGraduateSkillByWeights
} from '../../../../shared/education/index.js';
import { STATE_EXPENSE } from '../../../../shared/economy/stateExpensePolicy.js';
import { rollEngineerPerk, scaleByBonus } from '../../../../shared/government/index.js';
import { bonusesOf } from '../../repositories/simulationGovernmentBonusRepository.js';
import { boostStartLevel } from './turnGovernment.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { insertEngineer } from '../../repositories/simulationEngineerRepository.js';
import { recordStateExpense } from '../../repositories/simulationStateExpenseRepository.js';
import { updateUniversityXp } from '../../repositories/simulationUniversityRepository.js';

// Odrzavanje se placa po nivou na pocetku poteza (budzet moze otici u minus), pa XP pada 1.5%.
// Univerzitet u okupiranom gradu je zatvoren: ne placa se i ne daje diplomce, a XP i dalje pada.
// Rektor u vladi platioca smanjuje odrzavanje (REQ-SW-308); platilac je upkeepStateId (REQ-SW-737).
async function chargeAndDecayUniversities(universities, cityById, map, stats, bonusMap = new Map()) {
  const operating = [];
  for (const university of universities) {
    const city = cityById.get(university.cityId);
    if (!city) continue;
    if (!isCityOccupied(map, city)) {
      const upkeep = scaleByBonus(resolveUniversityUpkeep(university.level), bonusesOf(bonusMap, university.upkeepStateId), 'universityUpkeep');
      await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [upkeep, university.upkeepStateId]);
      await recordStateExpense(university.upkeepStateId, STATE_EXPENSE.UNIVERSITY_UPKEEP, upkeep);
      stats.add(university.upkeepStateId, 'upkeep', upkeep);
      operating.push({ ...university, stateId: city.stateId });
    }
    await updateUniversityXp(university.id, decayUniversityXp(university.xp));
  }
  return operating;
}

// Diplomci: slucajno ime, vestina po tezinama usmerenja, nivo po nivou univerziteta (Akademik ga podize),
// titularna nacionalnost drzave univerziteta i jedan perk zauvek (nivo 1, sklonost po vestini).
async function graduateEngineers(simulationId, universities, turnNumber, random, stats, bonusMap = new Map(), nationalityByState = new Map(),
  centerEngineersOf = new Map()) {
  // Struka i sklonost imaju svoj deterministički niz, pa ne pomjeraju ostala izvlačenja diplomca (REQ-SW-1590).
  const traitRandom = createRandom(`engineer-traits:${simulationId}:${turnNumber}`);
  const graduates = [];
  for (const university of universities) {
    const count = rollGraduateCount(university.level, random);
    for (let index = 0; index < count; index += 1) {
      const startLevel = boostStartLevel(rollEngineerStartLevel(university.level, random), bonusMap, university.stateId, random);
      const skill = rollGraduateSkillByWeights(university.skillWeights, random);
      // Mentor (REQ-SW-1661): 10 % više početnog iskustva, a nivo se izvodi iz tog iskustva.
      const xp = resolveMentoredStartXp(resolveEngineerLevelThreshold(startLevel), centerEngineersOf.get(university.id));
      const level = resolveEngineerLevel(xp);
      const engineer = {
        ...pickEngineerName(random),
        skill,
        profession: rollProfessionByWeights(university.professionWeights, traitRandom),
        preference: rollPreference(traitRandom),
        perkKey: rollEngineerPerk(skill, random),
        perkXp: 0,
        level,
        xp,
        nationalityId: nationalityByState.get(Number(university.stateId)) ?? null,
        homeStateId: university.stateId,
        workStateId: university.stateId,
        universityId: university.id,
        universityName: university.name,
        graduatedTurn: turnNumber,
        arrivedStateTurn: turnNumber,
        unemployedSince: turnNumber,
        factoryId: null,
        joinedFactoryTurn: null,
        migrations: 0,
        career: [{ turn: turnNumber, type: 'graduated', text: `Diplomirao na ${university.name}` }]
      };
      engineer.id = await insertEngineer(simulationId, engineer);
      graduates.push(engineer);
      stats.add(university.stateId, 'graduates');
      stats.best(university.stateId, level);
    }
  }
  return graduates;
}

export { chargeAndDecayUniversities, graduateEngineers };
