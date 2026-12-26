import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { columnClassName, fieldControlProps, resolveViewState } from '../../../frontend/src/utils/uiKit.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-952: dugme, tabela, polje forme, stanja prikaza i glavni panel kao jedan obrazac za Atlas i Štab.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const kit = loadFrontendModule(fileURLToPath(new URL('components/ui/index.js', SRC)));
const styles = (name) => readFileSync(new URL(`styles/${name}`, SRC), 'utf8');
const h = React.createElement;
const render = (type, props, ...children) => renderInRouter(h(type, props, ...children));

test('zauzeto dugme zadržava fokus, najavljuje rad i ne izvršava radnju', () => {
  let clicks = 0;
  let prevented = 0;
  const props = { variant: 'primary', type: 'submit', busy: true, disabled: true, busyLabel: 'Čuvanje...', onClick: () => { clicks += 1; } };
  const html = render(kit.GameButton, props, 'Sačuvaj');
  assert.match(html, /type="submit"/);
  assert.match(html, /aria-busy="true"/);
  assert.match(html, /aria-disabled="true"/);
  assert.doesNotMatch(html, / disabled=""/);
  assert.match(html, /Čuvanje\.\.\./);
  kit.GameButton({ ...props, children: 'Sačuvaj' }).props.onClick({ preventDefault: () => { prevented += 1; } });
  assert.deepEqual([clicks, prevented], [0, 1]);
  assert.match(render(kit.GameButton, { busy: true, to: '/x' }, 'Otvori'), /^<button[^>]*>.*Otvori.*\(u toku\)/);
});

test('obično, isključeno i link dugme rade kao ranije', () => {
  assert.equal(render(kit.GameButton, { disabled: true }, 'A'), '<button type="button" class="ui-button variant-secondary" disabled="">A</button>');
  assert.match(render(kit.GameButton, { to: '/mapa' }, 'A'), /^<a class="ui-button variant-secondary" href="\/mapa"/);
});

const COLUMNS = [
  { key: 'name', label: 'Država', sortable: true, rowHeader: true, longText: true },
  { key: 'budget', label: 'Budžet', sortable: true, numeric: true }
];
const ROWS = [{ id: 1, name: 'Alfa', budget: 5 }, { id: 2, name: 'Beta', budget: 9 }];

test('tabela: smjer sortiranja, izabran red, brojevi, dugo ime i vidljivo zaglavlje', () => {
  const props = { columns: COLUMNS, rows: ROWS, initialSort: { key: 'budget', direction: 'desc' }, selectedKey: 2, onSelect() {}, label: 'Države' };
  const html = render(kit.DataTable, { ...props, stickyHeader: true });
  assert.match(html, /<th scope="col" class="align-right is-number" aria-sort="descending">/);
  assert.equal(html.match(/aria-sort=/g).length, 1);
  assert.equal(html.match(/class="ui-sort-mark"/g).length, 2);
  assert.match(html, /<tr class="is-selectable is-selected" aria-current="true" tabindex="0"><th scope="row" class="is-long">Beta/);
  assert.equal(html.match(/aria-current/g).length, 1);
  assert.match(html, /^<div class="ui-table-wrap is-sticky" role="region" aria-label="Države" tabindex="0">/);
  assert.match(render(kit.DataTable, props), /^<div class="ui-table-wrap"><table/);
  assert.equal(columnClassName({ align: 'right', className: 'x' }), 'align-right x');
});

test('prazan rezultat filtera nudi izlaz i najavljuje se, obična praznina ne', () => {
  const filtered = render(kit.DataTable, { columns: COLUMNS, rows: [], emptyAction: h(kit.GameButton, null, 'Prikaži sve') });
  assert.match(filtered, /class="ui-empty" role="status"/);
  assert.match(filtered, /Prikaži sve/);
  assert.doesNotMatch(render(kit.DataTable, { columns: COLUMNS, rows: [] }), /role=/);
});

test('polje forme povezuje labelu, pomoć i grešku, a čuva svojstva kontrole', () => {
  const html = render(kit.FormField, { label: 'Naziv', help: 'Pomoć', error: 'Kratko', required: true }, h('input', { id: 'naziv', 'aria-describedby': 'van', name: 'n' }));
  assert.match(html, /<label class="ui-field-label" for="naziv">Naziv/);
  const input = html.match(/<input[^>]*>/)[0];
  for (const part of ['id="naziv"', 'name="n"', 'required=""', 'aria-invalid="true"', 'aria-describedby="van naziv-help naziv-error"']) assert.ok(input.includes(part), part);
  assert.match(html, /id="naziv-help"/);
  assert.match(html, /id="naziv-error"[^>]*><svg/);
  assert.deepEqual(fieldControlProps({ id: 'a' }), { id: 'a' });
  const auto = render(kit.FormField, { label: 'Auto' }, h('select'));
  assert.equal(auto.match(/for="([^"]+)"/)[1], auto.match(/<select id="([^"]+)"/)[1]);
});

test('stanje prikaza: već učitani podaci ostaju pri osvježavanju i grešci', () => {
  assert.equal(resolveViewState({ isLoading: true }), 'loading');
  assert.equal(resolveViewState({ isLoading: true, error: 'x' }), 'error');
  assert.equal(resolveViewState({ hasData: true, isLoading: true }), 'ready');
  assert.equal(resolveViewState({ hasData: true, error: 'x' }), 'ready');
  assert.equal(resolveViewState({ hasData: true, isEmpty: true }), 'empty');
});

test('ViewState: uloge za čitač ekrana, ponovni pokušaj i odloženo računanje sadržaja', () => {
  const content = () => 'SADRŽAJ';
  const never = () => { throw new Error('sadržaj se ne smije računati'); };
  const onRetry = () => {};
  assert.match(render(kit.ViewState, { isLoading: true }, never), /class="ui-loading ui-loading-late"[^>]* role="status"/);
  const failed = render(kit.ViewState, { error: 'Nema veze', onRetry }, never);
  assert.match(failed, /class="ui-error" role="alert"/);
  assert.match(failed, /Pokušaj ponovo<\/button>/);
  assert.match(render(kit.ViewState, { error: 'Nema veze', onRetry, isLoading: true }, never), /aria-busy="true"/);
  const stale = render(kit.ViewState, { hasData: true, error: 'Nema veze', onRetry }, content);
  assert.match(stale, /ui-error is-compact.*SADRŽAJ/);
  assert.match(render(kit.ViewState, { hasData: true, isEmpty: true, empty: { title: 'Nema depeša' } }, never), /Nema depeša/);
});

test('glavni panel: ugao i mreža dolaze iz Štaba i ne sijeku sam element', () => {
  assert.match(render(kit.GamePanel, { main: true }, 'x'), /class="ui-panel ui-main-panel"/);
  assert.equal(render(kit.GamePanel, { chamfered: true }, 'x'), '<section class="ui-panel">x</section>');
  assert.match(styles('ui-tokens.css'), /--ui-chamfer: 0px;\s*--ui-map-grid: transparent;/);
  assert.match(styles('ui-variant-stab.css'), /--ui-chamfer: 14px;/);
  const users = readdirSync(new URL('styles/', SRC)).filter((name) => /var\(--ui-(chamfer|map-grid)\)/.test(styles(name)));
  assert.deepEqual(users, ['ui-kit-panel.css']);
  const clipped = [...styles('ui-kit-panel.css').matchAll(/([^{}]+)\{[^}]*clip-path/g)].map((match) => match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim());
  assert.deepEqual(clipped, ['.ui-main-panel::before,\n.ui-main-panel::after']);
});

test('pregled komponenti prikazuje sva stanja i izbor varijante', () => {
  const showcase = (name) => loadFrontendModule(fileURLToPath(new URL(`components/ui/showcase/${name}.jsx`, SRC))).default;
  const html = ['ShowcaseBasics', 'ShowcaseData', 'ShowcaseForms', 'ShowcaseStates', 'ShowcaseOverlays', 'ShowcaseKomanda'].map((name) => render(showcase(name))).join('');
  for (const part of ['ui-main-panel', 'aria-busy="true"', 'disabled=""', 'is-sticky', 'aria-invalid="true"', 'ui-loading']) assert.ok(html.includes(part), part);
  assert.match(readFileSync(new URL('pages/UiKitPage.jsx', SRC), 'utf8'), /Varijanta: \{variant === 'stab' \? 'Štab' : 'Atlas'\}/);
});
