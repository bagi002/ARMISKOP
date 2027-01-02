import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolveOfferDenial, describeDiplomacyStanding } from '../../../shared/diplomacy/index.js';
import { foreignAutonomyAllows, normalizeMemberRules } from '../../../shared/confederation/index.js';

// Issue #393: vlada van scene sklapa sporazume samo sa maticnom drzavom; clanica KF u granici autonomije (REQ-SW-908..911).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-dipl-limits-')), 'dl.sqlite');

const { initializeDatabase, all, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { createDiplomacyOffer } = await import('../../src/services/diplomacy/diplomacyOfferService.js');
const { loadStateDiplomacyLimits } = await import('../../src/services/diplomacy/diplomacyRestrictionService.js');
const { findMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { planAnswers } = await import('../../src/services/foreign/foreignTreatyHandler.js');

await initializeDatabase();

const member = { stateId: 2, name: 'Republika', confederationId: 1, confederationName: 'KF', foreignAutonomy: 'limited', patronIds: [] };
const foreign = { stateId: 9, name: 'Strana', patronIds: [] };

test('autonomija clanice: limited dozvoljava trgovinu i nenapadanje, ne savez i ultimatum', () => {
  assert.equal(resolveOfferDenial('trade', member, foreign), null);
  assert.equal(resolveOfferDenial('non_aggression', foreign, member), null);
  assert.match(resolveOfferDenial('alliance', member, foreign), /KF ne dozvoljava republici Republika/);
  assert.match(resolveOfferDenial('alliance', foreign, member), /autonomija u spoljnim poslovima/);
  assert.match(resolveOfferDenial('ultimatum', member, foreign), /ultimatum/);
  // Ultimatum ogranicava samo posiljaoca.
  assert.equal(resolveOfferDenial('ultimatum', foreign, member), null);
  // Sa clanicama iste KF uvijek dozvoljeno, sa samom KF nikad (REQ-SW-1540).
  assert.match(resolveOfferDenial('alliance', member, { stateId: 1, name: 'KF', patronIds: [] }), /prava i obaveze/);
  assert.equal(resolveOfferDenial('alliance', member, { ...member, stateId: 3, name: 'Druga' }), null);
  assert.ok(resolveOfferDenial('trade', { ...member, foreignAutonomy: 'none' }, foreign));
  assert.equal(resolveOfferDenial('alliance', { ...member, foreignAutonomy: 'full' }, foreign), null);
  assert.equal(foreignAutonomyAllows(undefined, 'trade'), true);
  assert.equal(foreignAutonomyAllows(undefined, 'alliance'), false);
  assert.match(describeDiplomacyStanding(member), /KF odobrava autonomiju/);
  assert.equal(normalizeMemberRules({ foreignAutonomy: 'full' }).rules.foreignAutonomy, 'full');
  assert.ok(normalizeMemberRules({ foreignAutonomy: 'x' }).error);
  assert.equal(normalizeMemberRules({}).rules.foreignAutonomy, undefined);
});

test('vlada van scene: samo maticna drzava (i njena KF)', () => {
  const exile = { stateId: 5, name: 'Vlada', notYetEmerged: true, patronIds: [7, 1], patronName: 'Matica' };
  assert.equal(resolveOfferDenial('alliance', exile, { stateId: 7, name: 'Matica', patronIds: [] }), null);
  assert.equal(resolveOfferDenial('trade', { stateId: 1, name: 'KF', patronIds: [] }, exile), null);
  assert.match(resolveOfferDenial('trade', exile, foreign), /još nije stupila na scenu.*Matica/);
  assert.match(resolveOfferDenial('non_aggression', foreign, exile), /još nije stupila na scenu/);
  assert.match(resolveOfferDenial('trade', { ...exile, patronIds: [], patronName: null }, foreign), /nema je/);
  assert.match(describeDiplomacyStanding(exile), /Vlada bez teritorije/);
});

async function createGame() {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s0: 0 }
  });
  const id = Number(simulation.id);
  const stateId = (name) => Number(simulation.states.find((state) => state.name === name).id);
  return { id, serbia: stateId('NR Srbija'), croatia: stateId('NR Hrvatska'), bulgaria: stateId('NR Bugarska'), greece: stateId('Kraljevina Grčka') };
}

test('clanica KF: podrazumijevano limited, KF mijenja nivo, backend blokira savez', async () => {
  const game = await createGame();
  assert.equal((await findMemberRules(game.id, game.serbia)).foreignAutonomy, 'limited');
  await assert.rejects(
    createDiplomacyOffer(game.id, { fromStateId: game.serbia, toStateId: game.bulgaria, kind: 'alliance', terms: {} }),
    (error) => error.code === 'diplomacy_restricted' || /ne dozvoljava/.test(error.message)
  );
  assert.ok(await createDiplomacyOffer(game.id, { fromStateId: game.serbia, toStateId: game.bulgaria, kind: 'trade', terms: { durationTurns: 8 } }));
  assert.ok(await createDiplomacyOffer(game.id, { fromStateId: game.serbia, toStateId: game.croatia, kind: 'alliance', terms: {} }));
  const limits = await loadStateDiplomacyLimits(game.id, game.serbia);
  assert.match(limits.summary, /Ograničena/);
  assert.ok(limits.denials[game.bulgaria].alliance);
  assert.equal(limits.denials[game.croatia], undefined);

  await run('UPDATE simulation_confederation_members SET foreign_autonomy = ? WHERE member_state_id = ?;', ['full', game.serbia]);
  assert.ok(await createDiplomacyOffer(game.id, { fromStateId: game.serbia, toStateId: game.bulgaria, kind: 'alliance', terms: {} }));
});

test('vlada van scene: ponuda stranoj drzavi odbijena, maticnoj prolazi; AI odbija zabranjenu ponudu', async () => {
  const game = await createGame();
  await run('INSERT INTO simulation_states (simulation_id, name, starting_budget, territories) VALUES (?, ?, 0, 0);', [game.id, 'Vlada u egzilu']);
  const [{ id: exileId }] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND name = ?;', [game.id, 'Vlada u egzilu']);
  await run('INSERT INTO simulation_kin_movements (movement_state_id, simulation_id, sponsor_state_id, created_turn) VALUES (?, ?, ?, 0);',
    [exileId, game.id, game.bulgaria]);
  await assert.rejects(
    createDiplomacyOffer(game.id, { fromStateId: exileId, toStateId: game.greece, kind: 'trade', terms: { durationTurns: 8 } }),
    /još nije stupila na scenu/
  );
  assert.ok(await createDiplomacyOffer(game.id, { fromStateId: exileId, toStateId: game.bulgaria, kind: 'non_aggression', terms: { durationTurns: 8 } }));

  const pending = [{ id: 1, kind: 'trade', fromStateId: game.greece, toStateId: exileId, terms: { durationTurns: 8 } }];
  const world = { simulationId: game.id, stateId: exileId, stateNames: new Map(), enemies: new Set(), allies: new Set(), relationOf: () => 90 };
  const [action] = await planAnswers(world, {}, pending);
  assert.equal(action.answer, 'reject');
  assert.match(action.reason, /još nije stupila na scenu/);
});
