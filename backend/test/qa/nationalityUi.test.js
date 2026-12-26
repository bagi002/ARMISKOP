import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// GUI nacionalnosti i ujedinjenja (REQ-SW-642..644): komponente se stvarno renderuju.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');
const load = (file) => loadFrontendModule(path.join(SRC, file));
const render = (file, props, location) => renderInRouter(React.createElement(load(file).default, props), location);
const entries = [{ nationalityId: 11, name: 'Srbi', color: '#c8553d', percent: 70 }, { nationalityId: 12, name: 'Hrvati', color: '#2c5aa0', percent: 30 }];
const scheme = {
  entries, maxPointsPerAction: 100,
  investors: { state: { stateId: 1, nationalityId: 11, name: 'Srbi', percent: 70 }, confederation: { stateId: 2, nationalityId: 13, name: 'Jugosloveni', percent: 0 } }
};

test('grad: kartica nacionalnosti, traka rođenih i ulaganje platioca', () => {
  const card = render('components/NationalityCard.jsx', {
    homeLabel: 'domaci', nationalities: { total: 100, homePercent: 70, entries: entries.map((entry) => ({ ...entry, population: entry.percent, isHome: entry.nationalityId === 11 })) }
  });
  assert.match(card, /Srbi/);
  assert.match(card, /#c8553d/);
  const props = { city: { population: 50000 }, scheme, budget: 1e7, onInvest() {} };
  const own = render('components/city/CityBirthSharePanel.jsx', { ...props, payer: 'state' });
  assert.match(own, /Povećaj udio: Srbi/);
  assert.match(own, /kase infrastrukture/);
  assert.match(render('components/city/CityBirthSharePanel.jsx', { ...props, payer: 'confederation' }), /Povećaj udio: Jugosloveni/);
  assert.match(render('components/city/CityBirthSummary.jsx', { scheme, onOpen() {} }), /Uloži u udio rođenih/);
});

test('editor: udjeli pokazuju zbir', () => {
  assert.match(render('components/mapeditor/MapEditorShareEditor.jsx', {
    title: 'Rođeni', shares: { srb: 60 }, catalog: [{ id: 'srb', name: 'Srbi' }], onChange() {}
  }), /Zbir 60%/);
});

test('editor: procenti prate grad kroz preimenovanje, a titularna državu', () => {
  const { citiesToSlots, slotsToCities } = load('utils/mapNationalityDraftUi.js');
  const setup = { birthNationalities: { srb: 100 } };
  const slots = citiesToSlots({ cities: { Titograd: setup } }, { s0: ['Nikšić', 'Titograd'] });
  assert.deepEqual(slotsToCities(slots, [{ key: 's0', cities: [{ index: 1, name: 'Podgorica' }] }]), { Podgorica: setup });
  const { renameScenarioStateKey } = load('utils/mapScenarioDraftUi.js');
  const renamed = renameScenarioStateKey({ nationalities: [{ id: 'cg', name: 'Crnogorci' }], stateNationalities: { CG: 'cg' }, cities: {} }, 'CG', 'Crna Gora');
  assert.deepEqual(renamed.stateNationalities, { 'Crna Gora': 'cg' });
  assert.equal(renamed.nationalities.length, 1);
});

test('forme novih država nude samo postojeće nacionalnosti', () => {
  const html = render('components/StateEditorBasicFields.jsx', { mode: 'create', name: '', type: 'standard', nationalities: [{ id: 4, name: 'Srbi' }] });
  assert.match(html, /Izaberi postojeću/);
  assert.match(html, /Srbi/);
});
