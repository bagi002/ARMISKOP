import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// REQ-SW-1319: igrač koji vodi KF poslije mirnog raspuštanja ide na pravnog nasljednika i jednom bira drugu bivšu
// republiku bez igrača; bez nasljednika (vodi ga drugi igrač) dobija najveću slobodnu republiku.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-dissolution-choice-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { mergeConfederationIntoMember } = await import('../../src/services/confederation/confederationCollapseService.js');
const { chooseDissolutionState, resolveDissolutionChoice, DISSOLUTION_CHOICE_TURNS } = await import('../../src/services/confederation/dissolutionChoiceService.js');
const { getCommandSummary } = await import('../../src/services/multiplayer/commandSummaryService.js');

await initializeDatabase();

async function balkanika(mode, players, stateControl) {
  const simulation = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode, players, stateControl });
  const simulationId = Number(simulation.id);
  const idOf = (name) => Number(simulation.states.find((state) => state.name === name).id);
  const [player] = await all('SELECT id FROM simulation_players WHERE simulation_id = ? ORDER BY seat_order LIMIT 1;', [simulationId]);
  return { simulationId, idOf, playerId: Number(player.id) };
}

const playerOf = async (simulationId, stateId) => {
  const [row] = await all('SELECT player_id FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  return row.player_id === null ? null : Number(row.player_id);
};

test('mirno raspuštanje: igrač KF ide na nasljednika i jednom prelazi na drugu bivšu republiku', async () => {
  const { simulationId, idOf, playerId } = await balkanika('single_player', [{ name: 'Ana' }], { s0: 0 });
  const kfId = idOf('FNR Jugoslavija');
  const serbia = idOf('NR Srbija');
  const croatia = idOf('NR Hrvatska');
  assert.equal(await playerOf(simulationId, kfId), playerId);

  const result = await mergeConfederationIntoMember(simulationId, kfId, serbia, { negotiated: true });
  assert.equal(result.successorId, serbia);
  assert.equal(await playerOf(simulationId, serbia), playerId, 'zadano: igrač vodi pravnog nasljednika');

  const choice = await resolveDissolutionChoice(simulationId, playerId);
  assert.equal(choice.available, true);
  assert.equal(choice.confederationName, 'FNR Jugoslavija');
  assert.deepEqual(choice.currentStateIds, [serbia]);
  assert.equal(choice.options.length, 5, 'ostalih pet republika bez igrača');
  assert.ok(choice.options.some((option) => option.stateId === croatia));
  assert.equal((await getCommandSummary(simulationId, playerId)).dissolutionChoice.available, true);

  await assert.rejects(() => chooseDissolutionState(simulationId, playerId, kfId), /nije slobodna bivša članica/);
  const chosen = await chooseDissolutionState(simulationId, playerId, croatia);
  assert.equal(chosen.stateId, croatia);
  assert.equal(await playerOf(simulationId, croatia), playerId);
  assert.equal(await playerOf(simulationId, serbia), null, 'ostavljena država prelazi na svoju vladu');
  assert.equal((await resolveDissolutionChoice(simulationId, playerId)).available, false, 'izbor je jednokratan');
  await assert.rejects(() => chooseDissolutionState(simulationId, playerId, serbia), /nije otvoren/);
});

test('„Ostajem“ zatvara izbor, a izbor ističe poslije roka', async () => {
  const { simulationId, idOf, playerId } = await balkanika('single_player', [{ name: 'Ana' }], { s0: 0 });
  const serbia = idOf('NR Srbija');
  await mergeConfederationIntoMember(simulationId, idOf('FNR Jugoslavija'), serbia, { negotiated: true });
  const stay = await chooseDissolutionState(simulationId, playerId, null);
  assert.equal(stay.stateId, serbia);
  assert.equal(await playerOf(simulationId, serbia), playerId);
  assert.equal((await resolveDissolutionChoice(simulationId, playerId)).available, false);

  const other = await balkanika('single_player', [{ name: 'Ana' }], { s0: 0 });
  await mergeConfederationIntoMember(other.simulationId, other.idOf('FNR Jugoslavija'), other.idOf('NR Srbija'), { negotiated: true });
  const { expiresTurn } = await resolveDissolutionChoice(other.simulationId, other.playerId);
  const [{ turn }] = await all('SELECT turn_number AS turn FROM simulations WHERE id = ?;', [other.simulationId]);
  assert.equal(expiresTurn, Number(turn) + DISSOLUTION_CHOICE_TURNS);
  await run('UPDATE simulations SET turn_number = ? WHERE id = ?;', [expiresTurn + 1, other.simulationId]);
  assert.equal((await resolveDissolutionChoice(other.simulationId, other.playerId)).available, false);
});

test('MP: nasljednika vodi drugi igrač, pa igrač KF dobija najveću slobodnu republiku i bira dalje', async () => {
  const { simulationId, idOf, playerId } = await balkanika('multiplayer', [{ name: 'Ana' }, { name: 'Ivo' }], { s0: 0, s1: 1 });
  const serbia = idOf('NR Srbija');
  // Partija ne daje republiku drugom igraču dok neko vodi KF; ovdje se to stanje postavlja direktno.
  const [{ id: ivoId }] = await all('SELECT id FROM simulation_players WHERE simulation_id = ? AND id <> ? LIMIT 1;', [simulationId, playerId]);
  await run('UPDATE simulation_states SET player_id = ? WHERE simulation_id = ? AND id = ?;', [ivoId, simulationId, serbia]);
  const ivo = await playerOf(simulationId, serbia);
  assert.ok(ivo && ivo !== playerId);

  await mergeConfederationIntoMember(simulationId, idOf('FNR Jugoslavija'), serbia, { negotiated: true });
  assert.equal(await playerOf(simulationId, serbia), ivo, 'nasljednik ostaje drugom igraču');
  const choice = await resolveDissolutionChoice(simulationId, playerId);
  assert.equal(choice.currentStateIds.length, 1, 'igrač KF nije ostao bez države');
  const [seat] = choice.currentStateIds;
  const [largest] = await all(
    `SELECT id FROM simulation_states WHERE simulation_id = ? AND id IN (${[seat, ...choice.options.map((option) => option.stateId)].join(',')})
     ORDER BY territories DESC, id ASC LIMIT 1;`,
    [simulationId]
  );
  assert.equal(seat, Number(largest.id), 'zadana je najveća slobodna bivša republika');
  assert.equal(choice.options.some((option) => option.stateId === serbia), false, 'republika drugog igrača nije ponuđena');
  assert.equal(choice.available, true);
});

test('raspad na posljednju članicu (bez pregovora) ne otvara izbor', async () => {
  const { simulationId, idOf, playerId } = await balkanika('single_player', [{ name: 'Ana' }], { s0: 0 });
  await mergeConfederationIntoMember(simulationId, idOf('FNR Jugoslavija'), idOf('NR Srbija'));
  assert.equal(await playerOf(simulationId, idOf('NR Srbija')), playerId);
  assert.equal((await resolveDissolutionChoice(simulationId, playerId)).available, false);
});
