// Mali DOM za test ponašanja ekrana sa pravim react-dom-om (vidi frontendFakeDom.js). Fake DOM se mora uvesti
// prije react-dom-a; radnje su u frontendDomActions.js, a ovdje se sve ponovo izvozi za postojeće testove.
import { FakeElement, fakeDocument } from './frontendFakeDom.js';
import { assertSameNode, click, findButton, holdFetch, press } from './frontendDomActions.js';

const { React, loadFrontendModule, requireFrontend } = await import('./frontendRenderHarness.js');
const { createRoot } = requireFrontend('react-dom/client');
const { MemoryRouter, useLocation } = requireFrontend('react-router-dom');

// Iscrtava element i vraća container, trenutnu putanju i unmount(). Promjene idu kroz act, pa su efekti gotovi.
async function mount(element, { path = '/' } = {}) {
  const container = fakeDocument.body.appendChild(new FakeElement('div'));
  const root = createRoot(container);
  const view = { container, location: null };
  const Location = () => { view.location = useLocation(); return null; };
  await React.act(async () => root.render(React.createElement(MemoryRouter, { initialEntries: [path] }, element, React.createElement(Location))));
  view.unmount = async () => {
    await React.act(async () => root.unmount());
    container.parentNode.removeChild(container);
  };
  return view;
}

export { React, assertSameNode, click, findButton, holdFetch, loadFrontendModule, mount, press, requireFrontend };
