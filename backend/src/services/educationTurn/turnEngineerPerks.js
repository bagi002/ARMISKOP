import {
  addWorkPerk,
  appendCareerEntry,
  chooseEngineerPerk,
  findEngineerPerk,
  resolveCenterPerkBenefits,
  resolveCompanyPerkBenefits,
  resolveDuePerkChoices,
  resolveEngineerStartLevelRange,
  resolveExpectedGraduates,
  resolveFactoryPerkBenefits,
  resolveRemainingCareerTurns
} from '../../../../shared/education/index.js';
import { resolveProfessionFactor } from '../../../../shared/education/engineerTraits.js';
import { resolveDevelopmentEngineerIncome } from '../../../../shared/economy/developmentCompanyPolicy.js';
import { resolveResearchPoints } from '../../../../shared/science/scienceCenterPolicy.js';
import { FACTORY_TYPE, compareEngineerPriority, placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { SCIENCE_TYPE } from '../../../../shared/education/workplace/scienceWorkplace.js';
import { DEVELOPMENT_TYPE } from '../../../../shared/education/workplace/developmentWorkplace.js';

const groupBy = (engineers, keyOf) => {
  const groups = new Map();
  engineers.forEach((engineer) => {
    const key = keyOf(engineer);
    if (key === null) return;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(engineer);
  });
  return groups;
};

const groupByFactory = (engineers) => groupBy(engineers, (engineer) => engineer.factoryId);

// Map(universityId -> inženjeri njegovog naučnog centra), za Mentora (REQ-SW-1661).
function groupByUniversity(engineers, centers) {
  const universityOf = new Map(centers.map((center) => [center.id, center.universityId]));
  return groupBy(engineers, (engineer) => (engineer.workplaceType === SCIENCE_TYPE
    ? universityOf.get(Number(engineer.workplaceId)) ?? null : null));
}

// Korist oba perka mjesta za ovog inženjera; svaka vrsta mjesta računa svoju (REQ-SW-1651).
function resolveBenefits({ engineer, place, members, remaining }) {
  const colleagues = members.filter((other) => other.id !== engineer.id)
    .map((other) => ({ id: other.id, level: other.level, workPerks: other.workPerks, remainingTurns: remaining(other) }));
  const remainingTurns = remaining(engineer);
  if (place.type === FACTORY_TYPE) {
    return resolveFactoryPerkBenefits({ engineer, colleagues, factoryLevel: place.level, remainingTurns });
  }
  if (place.type === SCIENCE_TYPE) {
    return resolveCenterPerkBenefits({
      basePoints: resolveResearchPoints(engineer.level, resolveProfessionFactor(place.profession, engineer.profession)),
      colleagues,
      // Univerzitet ima bar nivo svog centra.
      expectedGraduates: resolveExpectedGraduates(place.level),
      startLevel: resolveEngineerStartLevelRange(place.level).average,
      remainingTurns
    });
  }
  const revenueOf = (member) => ({
    id: member.id,
    workPerks: member.workPerks,
    revenue: resolveDevelopmentEngineerIncome({
      typeKey: place.data.typeKey, companyLevel: place.level, engineerLevel: member.level,
      profession: member.profession, computing: place.data.computing, networkShare: place.data.networkShare
    })
  });
  return resolveCompanyPerkBenefits({ engineer: revenueOf(engineer), members: members.map(revenueOf) });
}

// Izbor perkova poslije iskustva (REQ-SW-1651, 1657): bira samo onaj ko je na poslu (ministri, diplomate
// i nezaposleni čekaju). Prvi bira inženjer višeg nivoa, a sljedeći vidi šta je već izabrano.
function applyEngineerPerkChoices({ engineers, places, turnNumber, random }) {
  const placeByKey = new Map(places.map((place) => [place.key, place]));
  const rosters = groupBy(engineers, placeKeyOf);
  const remaining = (engineer) => resolveRemainingCareerTurns(engineer.graduatedTurn, turnNumber);
  const kinds = new Set([FACTORY_TYPE, SCIENCE_TYPE, DEVELOPMENT_TYPE]);
  [...engineers].sort(compareEngineerPriority).forEach((engineer) => {
    const place = placeByKey.get(placeKeyOf(engineer));
    if (!place || !kinds.has(place.type) || (engineer.perkReadyTurn ?? 0) > turnNumber) return;
    for (let due = resolveDuePerkChoices(engineer); due > 0; due -= 1) {
      const benefits = resolveBenefits({ engineer, place, members: rosters.get(place.key), remaining });
      const key = chooseEngineerPerk({ engineer, place: place.type, benefits, random });
      if (!key) return;
      engineer.workPerks = addWorkPerk(engineer, key, turnNumber);
      engineer.career = appendCareerEntry(engineer.career, {
        turn: turnNumber, type: 'perk', text: `Izabran perk ${findEngineerPerk(key).label}`
      });
    }
  });
}

export { applyEngineerPerkChoices, groupByFactory, groupByUniversity };
