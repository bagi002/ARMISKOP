import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGraph } from '../alati/graf.mjs';
import { planChanges, planShards } from '../alati/izbor.mjs';
import { findDuplicateNames, findMisplacedTests } from '../nivoi.mjs';

// Mala zamjena za repozitorijum: putanja → sadržaj.
const SOURCES = {
  'shared/a.js': "export { b } from './b.js';",
  'shared/b.js': 'export const b = 1;',
  'shared/c.js': 'export const c = 1;',
  'backend/src/config/databaseConnection.js': 'export const db = 1;',
  'backend/src/katalog.js': "import './config/databaseConnection.js';\nconst DIR = path.resolve(here, '../presets/mape');\nreaddirSync(DIR);",
  'backend/presets/mape/x.json': '{}',
  'backend/src/presets/mape/x.json': '{}',
  'frontend/src/App.jsx': "import './styles/global.css';",
  'frontend/src/styles/global.css': "@import './ks.css';",
  'frontend/src/styles/ks.css': '',
  'frontend/src/components/Karta.jsx': '',
  'backend/test/helpers/frontendRenderHarness.js': '',
  'backend/test/unit/a.test.js': "import { b } from '../../../shared/a.js';",
  'backend/test/unit/c.test.js': "const { c } = await import(\n  '../../../shared/c.js'\n);",
  'backend/test/integration/katalog.test.js': "import '../../src/katalog.js';",
  'backend/test/qa/karta.test.js': "import '../helpers/frontendRenderHarness.js';\nconst load = (name) => read(new URL(`../../../frontend/src/components/${name}.jsx`, import.meta.url));\nload('Karta');",
  'backend/test/qa/stil.test.js': "import '../helpers/frontendRenderHarness.js';\nread(new URL('../../../frontend/src/styles/global.css', import.meta.url));"
};
SOURCES['backend/src/katalog.js'] = SOURCES['backend/src/katalog.js'].replace('../presets', './presets');

const graphOf = (sources = SOURCES, removed = []) => buildGraph({ files: Object.keys(sources), removed, read: (file) => sources[file] });
const planFor = (file, { deleted = false, sources = SOURCES } = {}) => planChanges([{ file, deleted }], graphOf(sources, deleted ? [file] : []));
const names = (plan) => Object.values(plan.tests).flat().map((file) => file.split('/').at(-1).replace('.test.js', ''));

test('izmjena pokreće samo testove do kojih stiže kroz uvoze', () => {
  assert.deepEqual(names(planFor('shared/b.js')), ['a']);
  assert.deepEqual(names(planFor('shared/c.js')), ['c'], 'uvoz razlomljen u više redova');
  assert.deepEqual(names(planFor('backend/test/unit/a.test.js')), ['a']);
  assert.deepEqual(names(planFor('Docs/stil/novo.md')), []);
});

test('prate se i pročitani fajlovi: šablon putanje, CSS uvoz i pregled foldera', () => {
  assert.deepEqual(names(planFor('frontend/src/components/Karta.jsx')), ['karta']);
  assert.deepEqual(names(planFor('frontend/src/styles/ks.css')), ['stil']);
  assert.deepEqual(names(planFor('backend/src/presets/mape/x.json')), ['katalog']);
  const added = { ...SOURCES, 'backend/src/presets/mape/novo.json': '{}' };
  assert.deepEqual(names(planFor('backend/src/presets/mape/novo.json', { sources: added })), ['katalog']);
});

test('obrisan fajl pokreće testove koji na njega još pokazuju', () => {
  const { 'shared/b.js': _removed, ...rest } = SOURCES;
  assert.deepEqual(names(planFor('shared/b.js', { deleted: true, sources: rest })), ['a']);
});

test('izmjena alata ili zavisnosti pokreće sve testove, build i dokumentaciju', () => {
  for (const file of ['ci/testovi.mjs', '.github/workflows/ci.yml', 'frontend/package-lock.json']) {
    const plan = planFor(file);
    assert.equal(names(plan).length, 5, file);
    assert.ok(plan.all && plan.build && plan.docs, file);
  }
});

test('build ide samo kad se mijenja kod igre, a lint gleda i one koji fajl uvoze', () => {
  assert.equal(planFor('shared/b.js').build, true);
  assert.deepEqual(planFor('shared/b.js').lint, ['shared/a.js', 'shared/b.js']);
  assert.equal(planFor('backend/src/katalog.js').build, true);
  assert.equal(planFor('backend/test/unit/a.test.js').build, false);
});

test('veliki nivo se dijeli, prazan se ne pokreće', () => {
  const tests = { unit: [], integration: Array(217).fill('x'), qa: ['y'] };
  assert.deepEqual(planShards(tests).map(({ level, part, total }) => `${level} ${part}/${total}`), ['integration 1/2', 'integration 2/2', 'qa 1/1']);
});

test('test na pogrešnom nivou se prijavljuje', () => {
  const moved = { ...SOURCES, 'backend/test/unit/baza.test.js': "import '../../src/katalog.js';", 'backend/test/integration/pravilo.test.js': "import '../../../shared/c.js';", 'backend/test/bezNivoa.test.js': '' };
  assert.deepEqual(findMisplacedTests(Object.keys(SOURCES), graphOf()), []);
  assert.deepEqual(findMisplacedTests(Object.keys(moved), graphOf(moved)).map((text) => text.split(':')[0].split('/').at(-1)).sort(),
    ['baza.test.js', 'bezNivoa.test.js', 'pravilo.test.js']);
});

test('isto ime testa u dva foldera se prijavljuje jednom', () => {
  const problems = findDuplicateNames(['backend/test/integration/a.test.js', 'backend/test/unit/a.test.js', 'backend/test/unit/b.test.js']);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /^backend\/test\/unit\/a\.test\.js: isto ime ima i backend\/test\/integration\/a\.test\.js/);
});
