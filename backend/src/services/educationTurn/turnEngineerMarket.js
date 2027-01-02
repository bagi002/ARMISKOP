import {
  appendCareerEntry,
  assignPlace,
  buildJobNote,
  leavePlace,
  placeKeyOf,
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

const PLACE_KINDS = Object.freeze({ factory: 'fabrika', development: 'razvojna kompanija' });
// Ime naučnog centra već kaže šta je.
const describePlace = (place) => {
  if (!place) return 'mjesto koje je zatvoreno';
  return PLACE_KINDS[place.type] ? `${PLACE_KINDS[place.type]} ${place.name}` : place.name;
};

function hire(engineer, place, turnNumber) {
  assignPlace(engineer, place);
  engineer.joinedFactoryTurn = turnNumber;
  engineer.unemployedSince = null;
}

function dismiss(engineer, turnNumber, code, fromName) {
  engineer.jobNote = buildJobNote({ code, turn: turnNumber, fromName });
  leavePlace(engineer);
  engineer.joinedFactoryTurn = null;
  engineer.unemployedSince = turnNumber;
}

// Gubitak posla, krug zapošljavanja i prelasci (5.7), pa seljenje (5.8). Mijenja inženjere u mjestu.
// scopeOf (REQ-SW-512): država -> područje tržišta (konfederacija za članicu); bez njega područje je država.
function applyEngineerMarket({
  engineers, places, states, worldGdpPerCapita, worldKnowledge = null, turnNumber, random, stats, emigrationFactors = null,
  scopeOf = (stateId) => stateId, nationalityOfState = () => null
}) {
  const placeByKey = new Map(places.map((place) => [place.key, place]));
  const byId = new Map(engineers.map((engineer) => [engineer.id, engineer]));
  resolveForcedJobLoss(engineers, placeByKey, scopeOf, nationalityOfState).forEach((result) => {
    const engineer = byId.get(result.id);
    if (result.workStateId !== engineer.workStateId) engineer.workStateId = result.workStateId;
    if (!result.lostJob) return;
    const lost = placeByKey.get(placeKeyOf(engineer));
    note(engineer, turnNumber, 'lost_job', `Izgubio posao: ${describePlace(lost)}`);
    dismiss(engineer, turnNumber, 'lost_job', lost?.name ?? null);
  });

  const round = runJobMarketRound({ engineers, places, turnNumber, random, scopeOf });
  round.excess.forEach(({ engineerId, fromKey }) => {
    const engineer = byId.get(engineerId);
    const from = placeByKey.get(fromKey);
    note(engineer, turnNumber, 'lost_job', `Višak poslije pada nivoa: ${describePlace(from)}`);
    dismiss(engineer, turnNumber, 'excess', from?.name ?? null);
  });
  round.changes.forEach(({ engineerId, fromKey, offer, gain }) => {
    const engineer = byId.get(engineerId);
    const from = placeByKey.get(fromKey);
    note(engineer, turnNumber, fromKey === null ? 'hired' : 'switched',
      fromKey === null ? `Zaposlio se: ${describePlace(offer.place)}` : `Prešao: ${describePlace(offer.place)}`);
    engineer.jobNote = buildJobNote({
      code: fromKey === null ? 'hired' : 'switched', turn: turnNumber, offer, gain, fromName: from?.name ?? null, previous: engineer.jobNote
    });
    hire(engineer, offer.place, turnNumber);
  });

  const migrationInput = { engineers, places, states, worldGdpPerCapita, worldKnowledge, turnNumber, random, emigrationFactors, scopeOf };
  planEngineerMigration(migrationInput).forEach((move) => {
    const engineer = byId.get(move.engineerId);
    const target = states.find((state) => state.id === move.toStateId);
    note(engineer, turnNumber, 'migrated', `Odselio se u državu ${target?.name ?? ''} (${describePlace(move.offer.place)})`.trim());
    engineer.jobNote = buildJobNote({
      code: 'migrated', turn: turnNumber, offer: move.offer, gain: move.gain, fromName: placeByKey.get(move.fromKey)?.name ?? null
    });
    hire(engineer, move.offer.place, turnNumber);
    engineer.arrivedStateTurn = turnNumber;
    engineer.migrations += 1;
    stats.add(move.fromStateId, 'emigrants');
    stats.add(move.toStateId, 'immigrants');
  });
}

// Zaposleni dobijaju XP po nivou svog mjesta (u fabrici uz poslovođu 20 % više, REQ-SW-1653); nezaposleni ne napreduju.
function applyEngineerExperience(engineers, places, turnNumber) {
  const placeByKey = new Map(places.map((place) => [place.key, place]));
  const rosters = groupByFactory(engineers);
  engineers.forEach((engineer) => {
    const place = placeByKey.get(placeKeyOf(engineer));
    if (!place) return;
    engineer.xp += resolveEngineerXpGain(place.level) * resolveForemanXpFactor(engineer, rosters.get(engineer.factoryId));
    const level = resolveEngineerLevel(engineer.xp);
    if (level > engineer.level) note(engineer, turnNumber, 'promoted', `Napredovao na nivo ${level}`);
    engineer.level = level;
  });
}

export { applyEngineerExperience, applyEngineerMarket };
