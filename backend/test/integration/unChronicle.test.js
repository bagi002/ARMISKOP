import assert from 'node:assert/strict';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';

const { listPoliticsChronicleEvents } = await import('../../src/repositories/simulationChroniclePoliticsEventsRepository.js');
const { MEMBERSHIP_HEADLINE_IMPORTANCE } = await import('../../src/repositories/simulationChronicleUnEventsRepository.js');
const { findSimulationTurn } = await import('../../src/repositories/simulationStatisticsRepository.js');
const { buildChronicleEdition } = await import('../../src/chronicle/chronicleEditionPolicy.js');
const { renderChronicleStory } = await import('../../src/chronicle/chronicleTemplates.js');

async function insertResolution(simulationId, values) {
  const result = await run(
    `INSERT INTO simulation_un_resolutions (simulation_id, resolution_number, title, description, proposer_state_id, status,
       target_scope, target_state_id, created_year, created_month, decided_year, decided_month)
     VALUES (?, ?, ?, 'opis', ?, ?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, values.number, values.title, values.proposer, values.status, values.target ? 'state' : 'global', values.target ?? null,
      values.year, values.month, values.decidedYear ?? null, values.decidedMonth ?? null]
  );
  return Number(result.lastID);
}

test('hronika UN: clanstvo je glavna vest, predlozi, glasanje i MMF krediti su vesti', async () => {
  const simulationId = await createEconomySimulation();
  const severId = await stateIdByName(simulationId, 'Sever');
  const jugId = await stateIdByName(simulationId, 'Jug');
  const turn = await findSimulationTurn(simulationId);
  const { year, month } = turn;

  await run(
    "INSERT INTO simulation_un_membership_events (simulation_id, state_id, event_type, event_year, event_month) VALUES (?, ?, 'joined', ?, ?);",
    [simulationId, jugId, year, month]
  );
  await run(
    "INSERT INTO simulation_un_membership_events (simulation_id, state_id, event_type, event_year, event_month) VALUES (?, ?, 'withdrawal', ?, ?);",
    [simulationId, severId, year - 5, month]
  );
  await insertResolution(simulationId, { number: 2001, title: 'Embargo', proposer: severId, status: 'pending', target: jugId, year, month });
  const adoptedId = await insertResolution(simulationId, {
    number: 2002, title: 'Porez', proposer: jugId, status: 'adopted', year, month, decidedYear: year, decidedMonth: month
  });
  await run("INSERT INTO simulation_un_resolution_votes (simulation_id, resolution_id, voter_state_id, vote) VALUES (?, ?, ?, 'yes');", [simulationId, adoptedId, severId]);
  await run("INSERT INTO simulation_un_resolution_votes (simulation_id, resolution_id, voter_state_id, vote) VALUES (?, ?, ?, 'no');", [simulationId, adoptedId, jugId]);
  await run(
    `INSERT INTO simulation_un_imf_loans (simulation_id, resolution_id, to_state_id, principal_amount, interest_percent, installment_count,
       installment_amount, remaining_amount, status, approved_year, approved_month)
     VALUES (?, ?, ?, 1000, 5, 10, 105, 1050, 'active', ?, ?);`,
    [simulationId, adoptedId, jugId, year, month]
  );

  const events = await listPoliticsChronicleEvents(simulationId, turn);
  const types = events.map((event) => event.type).sort();
  assert.deepEqual(types, ['imf_loan_disbursed', 'resolution_adopted', 'resolution_proposed', 'un_joined']);
  assert.equal(events.find((event) => event.type === 'un_joined').importance, MEMBERSHIP_HEADLINE_IMPORTANCE);
  const adopted = events.find((event) => event.type === 'resolution_adopted');
  assert.deepEqual(adopted.payload.votes, { yes: 1, no: 1 });

  const warEnd = { key: 'war_end:1', type: 'war_end', category: 'war', importance: 85, payload: { warId: 1, warName: 'Rat', sideA: 'A', sideB: 'B', reason: 'side_destroyed' } };
  const edition = buildChronicleEdition({ simulationId, turn, events: [warEnd, ...events], previousSnapshot: null, snapshot: null });
  assert.equal(edition.lead.type, 'un_joined');
  assert.match(edition.headline, /Jug/);

  const proposal = renderChronicleStory(events.find((event) => event.type === 'resolution_proposed'), simulationId, 1);
  assert.match(`${proposal.title} ${proposal.body}`, /2001|Embargo/);
  assert.ok(proposal.details.includes('Odnosi se na: Jug'));
  assert.ok(renderChronicleStory(adopted, simulationId, 1).details.some((detail) => detail.startsWith('Glasanje: 1 glas za')));
  const loan = renderChronicleStory(events.find((event) => event.type === 'imf_loan_disbursed'), simulationId, 1);
  assert.ok(loan.details.includes('Rezolucija 2002'));
  assert.equal(loan.links[0].id, jugId);
});

test('hronika UN: vest o iskljucenju iz UN', () => {
  const left = { key: 'un_membership:9', type: 'un_left', category: 'un', importance: 100, payload: { state: { id: 3, name: 'Istok' }, mode: 'expulsion', memberCount: 4 } };
  const story = renderChronicleStory(left, 1, 2);
  assert.match(`${story.title} ${story.body}`, /Isključenje/);
  assert.match(story.body, /4 članice/);
  assert.deepEqual(story.links[0], { kind: 'state', id: 3, label: 'Istok' });
});
