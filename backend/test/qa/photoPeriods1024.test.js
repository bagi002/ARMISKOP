import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// Fotografije Hronike razvrstane po periodu (REQ-SW-1380, Issue #1024).
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/utils/newspaper/${name}`, import.meta.url)));
const { PHOTOS, createPhotoDesk, periodOfYear } = load('photoLibrary.js');
const { LAND_PHOTOS } = load('photosLand.js');
const { STATE_PHOTOS } = load('photosState.js');
const BORDER_YEARS = [1945, 1969, 1970, 1994, 1995, 2019, 2020, 2050];
const TYPES = ['war_start', 'battle_end', 'arms_trade', 'factory_built', 'government_formed', 'university_founded', 'migration_wave', 'city_milestone', 'state_credit', 'peace'];
const stories = Array.from({ length: 60 }, (_, index) => ({ key: `vijest:${index}`, type: TYPES[index % TYPES.length], category: ['war', 'politics', 'economy', 'industry'][index % 4], links: [] }));

test('svaka slika u spisku ima upisan period ili oznaku za sve periode', () => {
  for (const row of [...LAND_PHOTOS, ...STATE_PHOTOS]) assert.ok([0, 1, 2, 3, 4].includes(row[8]), `${row[0]} nije razvrstana`);
  const periodOf = (id) => PHOTOS.find((photo) => photo.id === id).period;
  assert.deepEqual(['viribus-unitis', 'mig15', 'mig21', 'haubica-paljba', 'dubrovnik'].map(periodOf), [1, 1, 2, 3, 0]);
});

test('prva slika teme je iz perioda izdanja, pa za sve periode, pa iz najbližeg', () => {
  const firstTheme = { government_formed: 'vlada', army_formed: 'vojska', factory_built: 'gradnja', peace: 'mir', migration_wave: 'zeljeznica', territory_change: 'karta', units_activated: 'vojska', arsenal_losses: 'front' };
  for (const year of BORDER_YEARS) {
    const period = periodOfYear(year);
    const distance = (photo) => (photo.period === period ? 0 : photo.period === 0 ? 1 : 1 + Math.abs(photo.period - period));
    for (const [type, theme] of Object.entries(firstTheme)) {
      const photo = createPhotoDesk('tema', year).forStory({ key: 'tema', type, category: 'war', links: [] });
      const best = Math.min(...PHOTOS.filter((item) => item.themes.includes(theme)).map(distance));
      assert.ok(photo.themes.includes(theme), `${year} ${type}: ${photo.id}`);
      assert.equal(distance(photo), best, `${year} ${type}: ${photo.id}`);
    }
  }
});

test('granične godine: izdanje sa mnogo vijesti ima sliku uz svaku vijest, uvijek istu i bez ponavljanja', () => {
  for (const year of BORDER_YEARS) {
    const choose = () => {
      const desk = createPhotoDesk(`7:${year}`, year);
      return [...stories.map((story) => desk.forStory(story)), ...desk.fillers('back', 3)].map((photo) => photo?.id ?? null);
    };
    const chosen = choose();
    assert.ok(chosen.slice(0, 30).every(Boolean), `${year}: izdanje je ostalo bez slike`);
    assert.deepEqual(choose(), chosen);
    const used = chosen.filter(Boolean);
    assert.equal(new Set(used).size, used.length, `${year}: slika se ponavlja`);
  }
  assert.notDeepEqual(...[1969, 1970].map((year) => stories.slice(0, 10).map(createPhotoDesk('ista', year).forStory).map((photo) => photo.id)));
});
