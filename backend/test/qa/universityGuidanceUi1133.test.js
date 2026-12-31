import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINEER_SKILLS } from '../../../shared/education/index.js';
import { resolveGuidanceRows, resolveUniversityFocusLock, sharedGuidance } from '../../../frontend/src/utils/universityControlUi.js';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1505 (Issue #1133): KF vidi da zadaje smjernicu i koji opseg članica ima.
const Fields = loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), 'components/education/SkillWeightFields.jsx')).default;
const Editor = loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), 'components/education/UniversityFocusEditor.jsx')).default;
const all = (value) => Object.fromEntries(ENGINEER_SKILLS.map(({ key }) => [key, value]));
const guidance = { target: all(5), tolerance: 3, targets: { 7: all(8) }, isMinisterSteering: false };

test('konfederacija dobija objašnjenje smjernice, a republika ograničen editor', () => {
  const kf = resolveUniversityFocusLock('guided', true, guidance);
  assert.deepEqual([kf.locked, kf.guidance, kf.reference], [false, null, guidance]);
  assert.match(kf.note, /je smjernica za republiku.*najviše 3/);
  assert.match(resolveUniversityFocusLock('guided', true, { ...guidance, isMinisterSteering: true }).note, /ministar obrazovanja konfederacije/);
  const republic = resolveUniversityFocusLock('guided', false, guidance);
  assert.deepEqual([republic.guidance, republic.reference], [guidance, null]);
});

test('zajednički opseg postoji samo kad izabrani univerziteti imaju istu smjernicu', () => {
  assert.deepEqual(sharedGuidance(guidance, [7]).guidance.target, all(8));
  assert.deepEqual(sharedGuidance(guidance, [1, 2]).guidance.target, all(5));
  assert.deepEqual(sharedGuidance(guidance, [1, 7]), { guidance: null, isMixed: true });
  assert.deepEqual(sharedGuidance(null, [1]), { guidance: null, isMixed: false });
});

test('red poredi smjernicu, stvarno i opseg: KF pomjera smjernicu, republika stvarno', () => {
  const [key] = ENGINEER_SKILLS.map((skill) => skill.key);
  assert.deepEqual(resolveGuidanceRows({ weights: all(8), guideline: { tolerance: 3, actual: all(6) } })[key], { goal: 8, min: 5, max: 10, actual: 6 });
  assert.deepEqual(resolveGuidanceRows({ weights: all(6), guidance: { target: all(4), tolerance: 3 } })[key], { goal: 4, min: 1, max: 7, actual: 6 });
  assert.equal(resolveGuidanceRows({ weights: all(8), guideline: { tolerance: 3, actual: null } })[key].actual, null);
  assert.equal(resolveGuidanceRows({ weights: all(6) }), null);
});

// REQ-SW-1513 (Issue #1145): klizač KF je smjernica, a ne stvarno usmjerenje, pa ga čuvanje ne pretvara u smjernicu.
test('KF čuva smjernicu, a stvarno usmjerenje vidi odvojeno', async (t) => {
  const saved = [];
  const editor = (reference) => React.createElement(Editor, { university: { id: 1, skillWeights: all(6) }, reference, onSave: (weights) => saved.push(weights) });
  const manual = await mount(editor({ target: all(8), tolerance: 3, isManual: true }));
  assert.match(document.body.textContent, /Smjernica i stvarno usmjerenje/);
  assert.match(document.body.textContent, /Ovu smjernicu si zadao ti/);
  assert.equal(document.body.querySelector('input[type="range"]').value, '8');
  assert.match(document.body.querySelector('.university-focus-rows li').textContent, /8\s*25%\s*6\s*25%\s*5–10/);
  assert.notEqual(findButton(document.body, 'Sačuvaj smjernicu').getAttribute('disabled'), null, 'nema izmjene');
  await manual.unmount();
  const automatic = await mount(editor({ target: all(8), tolerance: 3, isManual: false }));
  t.after(() => automatic.unmount());
  assert.match(document.body.textContent, /prati potrebe fabrika/);
  await click(findButton(document.body, 'Sačuvaj smjernicu'));
  assert.deepEqual(saved, [all(8)]);
});

test('KF klizač ide cijelom skalom', async (t) => {
  const view = await mount(React.createElement(Fields, { weights: all(5), guideline: { tolerance: 3, actual: all(5) }, onChange: () => {} }));
  t.after(() => view.unmount());
  const slider = document.body.querySelector('input[type="range"]');
  assert.deepEqual([slider.getAttribute('min'), slider.getAttribute('max')], ['0', '10']);
});
