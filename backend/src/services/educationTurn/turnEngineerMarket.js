import {
  appendCareerEntry,
  planEngineerMigration,
  resolveEngineerLevel,
  resolveEngineerXpGain,
  resolveForcedJobLoss,
  resolveForemanXpFactor,
  runJobMarketRound
} from '../../../../shared/education/index.js';
import { groupByFactory } from './turnEngineerPerks.js';

function note(engineer, turnNumber, type, text) {
  engineer.career = appendCareerEntry(engineer.career, { turn: turnNumber, type, text });
}

function hire(engineer, factory, turnNumber) {
  engineer.factoryId = factory.id;
  engineer.joinedFactoryTurn = turnNumber;
  engineer.unemployedSince = null;
}

// Gubitak posla, krug zaposljavanja i prelasci (5.7), pa seljenje (5.8). Menja inzenjere u mestu.
// scopeOf (REQ-SW-512): drzava -> podrucje trzista (konfederacija za clanicu); bez njega podrucje je drzava.
function applyEngineerMarket({
  engineers, factories, states, worldGdpPerCapita, worldKnowledge = null, turnNumber, random, stats, emigrationFactors = null,
  scopeOf = (stateId) => stateId, nationalityOfState = () => null
}) {
  const factoryById = new Map(factories.map((factory) => [factory.id, factory]));
  const byId = new Map(engineers.map((engineer) => [engineer.id, engineer]));
  resolveForcedJobLoss(engineers, factoryById, scopeOf, nationalityOfState).forEach((result) => {
    const engineer = byId.get(result.id);
    if (result.workStateId !== engineer.workStateId) engineer.workStateId = result.workStateId;
    if (!result.lostJob) return;
    note(engineer, turnNumber, 'lost_job', `Izgubio posao u fabrici ${factoryById.get(engineer.factoryId)?.name ?? 'koja je zatvorena'}`);
    engineer.factoryId = null;
    engineer.joinedFactoryTurn = null;
    engineer.unemployedSince = turnNumber;
  });

  runJobMarketRound({ engineers, factories, turnNumber, random, scopeOf }).changes.forEach((change) => {
    const engineer = byId.get(change.engineerId);
    const factory = factoryById.get(change.toFactoryId);
    note(engineer, turnNumber, change.fromFactoryId === null ? 'hired' : 'switched',
      change.fromFactoryId === null ? `Zaposlen u fabrici ${factory.name}` : `Prešao u fabriku ${factory.name}`);
    hire(engineer, factory, turnNumber);
    engineer.workStateId = change.toStateId ?? engineer.workStateId;
  });

  const migrationInput = { engineers, factories, states, worldGdpPerCapita, worldKnowledge, turnNumber, random, emigrationFactors, scopeOf };
  planEngineerMigration(migrationInput).forEach((move) => {
    const engineer = byId.get(move.engineerId);
    const factory = factoryById.get(move.toFactoryId);
    const target = states.find((state) => state.id === move.toStateId);
    note(engineer, turnNumber, 'migrated', `Odselio se u državu ${target?.name ?? ''} (fabrika ${factory.name})`.trim());
    hire(engineer, factory, turnNumber);
    engineer.workStateId = move.toStateId;
    engineer.arrivedStateTurn = turnNumber;
    engineer.migrations += 1;
    stats.add(move.fromStateId, 'emigrants');
    stats.add(move.toStateId, 'immigrants');
  });
}

// Zaposleni dobijaju XP po nivou svoje fabrike (uz poslovođu 20 % više, REQ-SW-1653); nezaposleni ne napreduju.
function applyEngineerExperience(engineers, factoryById, turnNumber) {
  const rosters = groupByFactory(engineers);
  engineers.forEach((engineer) => {
    const factory = engineer.factoryId === null ? null : factoryById.get(engineer.factoryId);
    if (!factory) return;
    engineer.xp += resolveEngineerXpGain(factory.level) * resolveForemanXpFactor(engineer, rosters.get(factory.id));
    const level = resolveEngineerLevel(engineer.xp);
    if (level > engineer.level) note(engineer, turnNumber, 'promoted', `Napredovao na nivo ${level}`);
    engineer.level = level;
  });
}

export { applyEngineerExperience, applyEngineerMarket };
