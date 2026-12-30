import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINEER_SKILLS } from '../../../shared/education/index.js';
import { resolveUniversityFocusLock, sharedGuidance } from '../../../frontend/src/utils/universityControlUi.js';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1505 (Issue #1133): KF vidi da zadaje smjernicu i koji opseg članica ima.
const Fields = loadFrontendModule(path.join(fileURLToPath(new URL('../../../frontend/src/', import.meta.url)), 'components/education/SkillWeightFields.jsx')).default;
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

test('KF uz klizače vidi važeću smjernicu, ali nije ograničena', async (t) => {
  const view = await mount(React.createElement(Fields, { weights: all(5), reference: { target: all(8), tolerance: 3 }, onChange: () => {} }));
  t.after(() => view.unmount());
  assert.match(document.body.textContent, /KF 8 · 5-10/);
  const slider = document.body.querySelector('input[type="range"]');
  assert.deepEqual([slider.getAttribute('min'), slider.getAttribute('max')], ['0', '10']);
});
