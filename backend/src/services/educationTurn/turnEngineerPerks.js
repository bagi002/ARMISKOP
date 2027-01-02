import {
  PERK_PLACES,
  addWorkPerk,
  appendCareerEntry,
  chooseEngineerPerk,
  findEngineerPerk,
  resolveDuePerkChoices,
  resolveFactoryPerkBenefits,
  resolveRemainingCareerTurns
} from '../../../../shared/education/index.js';
import { FACTORY_TYPE, compareEngineerPriority } from '../../../../shared/education/workplace/workplaceModel.js';

function groupByFactory(engineers) {
  const rosters = new Map();
  engineers.forEach((engineer) => {
    if (engineer.factoryId === null) return;
    if (!rosters.has(engineer.factoryId)) rosters.set(engineer.factoryId, []);
    rosters.get(engineer.factoryId).push(engineer);
  });
  return rosters;
}

// Izbor perkova poslije iskustva (REQ-SW-1651, 1657): bira samo onaj ko je na poslu (ministri, diplomate
// i nezaposleni čekaju). Prvi bira inženjer višeg nivoa, a sljedeći vidi šta je već izabrano.
function applyEngineerPerkChoices({ engineers, places, turnNumber, random }) {
  // Centri i kompanije dobijaju svoj izbor u nastavku #1182; brojevi mjesta se ponavljaju među vrstama.
  const factoryById = new Map(places.filter((place) => place.type === FACTORY_TYPE).map((place) => [place.id, place]));
  const rosters = groupByFactory(engineers);
  const remaining = (engineer) => resolveRemainingCareerTurns(engineer.graduatedTurn, turnNumber);
  [...engineers].sort(compareEngineerPriority).forEach((engineer) => {
    const factory = factoryById.get(engineer.factoryId);
    if (!factory || (engineer.perkReadyTurn ?? 0) > turnNumber) return;
    for (let due = resolveDuePerkChoices(engineer); due > 0; due -= 1) {
      const colleagues = rosters.get(factory.id)
        .filter((other) => other.id !== engineer.id)
        .map((other) => ({ id: other.id, level: other.level, workPerks: other.workPerks, remainingTurns: remaining(other) }));
      const benefits = resolveFactoryPerkBenefits({
        engineer, colleagues, factoryLevel: factory.level, remainingTurns: remaining(engineer)
      });
      const key = chooseEngineerPerk({ engineer, place: PERK_PLACES.factory, benefits, random });
      if (!key) return;
      engineer.workPerks = addWorkPerk(engineer, key, turnNumber);
      engineer.career = appendCareerEntry(engineer.career, {
        turn: turnNumber, type: 'perk', text: `Izabran perk ${findEngineerPerk(key).label}`
      });
    }
  });
}

export { applyEngineerPerkChoices, groupByFactory };
