import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { describeRightsAnswer, describeRightsOutcome } from '../../../shared/confederation/index.js';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1239 (Issue #612): serverske poruke i shared tekst su sa dijakriticima; poređenja u klijentu prihvataju i stari tekst iz baze.
const root = (path) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const { describeLeverageMode: stanceTone } = loadFrontendModule(root('frontend/src/utils/memberStanceUi.js'));

test('shared tekst konfederacije sa dijakriticima', () => {
  assert.match(describeRightsAnswer({ request: { contributionPercent: 15 } }), /^Tražio si/);
  assert.equal(describeRightsOutcome('pending').label, 'Čeka odgovor');
  assert.equal(describeRightsOutcome('confirmed').label, 'Prihvaćen');
});

test('režim KF: novi i stari tekst daju isti ton', () => {
  assert.match(readFileSync(root('shared/confederation/memberLeveragePolicy.js'), 'utf8'), /čvrst stav \(slaba separatistička članica\)/);
  assert.equal(stanceTone('čvrst stav (x)').tone, 'red');
  assert.equal(stanceTone('stroža prava (x)').tone, 'red');
  assert.equal(stanceTone('cvrst stav (x)').tone, 'red');
});

test('serverski izvori nemaju stari tekst bez dijakritika', () => {
  const stale = /Napadacka|Izjednaceno|Trazio si|Glasanje clanica|Drzava nije pronadjena|nisu obradjeni|Budzet vlada|Pomoc u ratovima|nisu odlucili/;
  for (const path of [
    'backend/src/services/aiTurnPhasesService.js', 'backend/src/services/confederation/budgetRequestRecordService.js',
    'backend/src/repositories/simulationBattleCreateRepository.js', 'backend/src/repositories/simulationBattleRepository.js',
    'backend/src/repositories/simulationWarReadRepository.js', 'shared/confederation/rightsAnswerPolicy.js',
    'shared/confederation/independenceVotePolicy.js', 'shared/confederation/rightsAnswerDetail.js'
  ]) assert.doesNotMatch(readFileSync(root(path), 'utf8'), stale, path);
});
