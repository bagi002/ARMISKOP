import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { defaultSkillWeights } from '../../../shared/education/index.js';
import { universityCountLabel } from '../../../frontend/src/utils/universityFocusUi.js';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1479 (Issue #1095): sa ekrana Narod jedno usmjerenje ide na sve ili izabrane univerzitete.
const load = (name) => loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), name));
const Dialog = load('components/education/StateUniversityFocusDialog.jsx').default;
const { ToastProvider } = load('components/ui/index.js');
const university = (id, name, lock = '') => ({ id, name, cityId: id, cityName: `Grad ${id}`, stateId: 1, stateName: 'A', level: 2, profile: 'general', skillWeights: defaultSkillWeights('general'), lock });

test('svi otključani su izabrani, jedan se može izostaviti, a brzo usmjerenje ide na ostale', async (t) => {
  const sent = [];
  let isClosed = false;
  const previous = globalThis.fetch;
  globalThis.fetch = async (_url, request = {}) => {
    if (request.method === 'POST') sent.push(JSON.parse(request.body));
    return new Response(JSON.stringify({ data: { guidance: null, isMinisterSteering: true, updatedCount: 1, universities: [university(1, 'Prvi'), university(2, 'Drugi'), university(3, 'Treći', 'Autonomija republike.')] } }));
  };
  const view = await mount(React.createElement(ToastProvider, null, React.createElement(Dialog, { simulationId: 4, stateId: 1, onClose: () => { isClosed = true; } })));
  t.after(async () => { await view.unmount(); globalThis.fetch = previous; });
  const body = document.body;
  assert.match(body.textContent, /Izabrano 2 od 2/);
  assert.match(body.textContent, /Autonomija republike/);
  assert.match(body.textContent, /Ministar obrazovanja sam usmjerava/);
  await click(findButton(body, 'Nijedan'));
  assert.notEqual(findButton(body, 'Izaberi univerzitet').getAttribute('disabled'), null);
  await click(findButton(body, 'Izaberi sve'));
  await click(findButton(body, 'Razvoj'));
  await click(findButton(body, 'Primijeni na 2 univerziteta'));
  assert.deepEqual(sent, [{ universityIds: [1, 2], skillWeights: defaultSkillWeights('development') }]);
  assert.equal(isClosed, true);
});

test('broj univerziteta', () => {
  assert.deepEqual([1, 2, 5, 11, 21].map(universityCountLabel), ['1 univerzitet', '2 univerziteta', '5 univerziteta', '11 univerziteta', '21 univerzitet']);
});
