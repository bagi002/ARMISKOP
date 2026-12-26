import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Povratak iz dosijea na mapu (REQ-SW-1204, #577): link nosi posljednju kameru, iako pomjeranje mape ne iscrtava panel.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const Panel = load('components/map/MapSelectionPanel.jsx').default;
const { mapReturnHref, writeMapContext } = load('utils/mapReturnContext.js');

const RECORD = { states: [{ id: 1, name: 'Alfa', color: '#3987e5' }], cities: [] };
const SELECTION = { kind: 'city', key: 'city-5', city: { id: 5, name: 'Grad', stateId: 1, population: 1000 } };
const VIEW = { mode: 'nationalities', areCitiesVisible: true, areUnitsVisible: false };
const camera = { current: { cx: 10, cy: 20, zoomRatio: 1 } };
const returnTo = () => mapReturnHref(7, writeMapContext(new URLSearchParams(), { selection: SELECTION, view: VIEW, camera: camera.current }));
const returnParams = (path) => new URLSearchParams((new URLSearchParams(path.split('?')[1]).get('from') ?? '').split('?')[1]);

async function open() {
  camera.current = { cx: 10, cy: 20, zoomRatio: 1 };
  const element = React.createElement(Panel, { selection: SELECTION, record: RECORD, legend: [], simulationId: 7, resolveReturnTo: returnTo, onClose: () => {} });
  const view = await mount(element, { path: '/simulations/7/map' });
  return { view, link: findButton(view.container, 'Otvori grad') };
}

test('pomjeranje bez zuma: klik na Otvori grad vodi sa posljednjim centrom, izborom i slojevima', async () => {
  const { view, link } = await open();
  assert.equal(returnParams(link.getAttribute('href')).get('camera'), '10,20,1');
  camera.current = { cx: 55, cy: 66, zoomRatio: 1 };
  await click(link);
  assert.equal(view.location.pathname, '/simulations/7/cities/5');
  const back = returnParams(`${view.location.pathname}${view.location.search}`);
  assert.equal(back.get('camera'), '55,66,1');
  assert.equal(back.get('selection'), 'city-5');
  assert.equal(back.get('mapMode'), 'nationalities');
  assert.equal(back.get('mapUnits'), '0');
  await view.unmount();
});

test('poslije zuma link se osvježava kad fokus dođe na dugme (otvaranje u novoj kartici nosi novu kameru)', async () => {
  const { view, link } = await open();
  camera.current = { cx: 12, cy: 21, zoomRatio: 2.5 };
  // Lažni DOM ne šalje focusin sam, pa ga test šalje kao pregledač pri fokusu tastaturom.
  await React.act(async () => {
    link.focus();
    link.dispatchEvent(new Event('focusin', { bubbles: true }));
  });
  assert.equal(returnParams(link.getAttribute('href')).get('camera'), '12,21,2.5');
  await view.unmount();
});
