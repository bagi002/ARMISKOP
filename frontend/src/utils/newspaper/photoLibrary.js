import { LAND_PHOTOS } from './photosLand.js';
import { STATE_PHOTOS } from './photosState.js';

// Arhivske fotografije i ilustracije Hronike (REQ-SW-1380). Slike su dio igre i rade bez interneta; izbor je isti pri svakom otvaranju izdanja.
const PHOTO_LICENSE = { name: 'CC BY 2.0', url: 'https://creativecommons.org/licenses/by/2.0/' };
const SOURCES_PATH = '/novine/izvori.html';

const PHOTOS = [...STATE_PHOTOS, ...LAND_PHOTOS].map(
  ([id, width, height, themes, caption, title, author, source, period = 0, kind = 'archive', license = PHOTO_LICENSE.name, isColor = false]) => ({
    id, width, height, themes: themes.split(' '), caption, title, author, source,
    period: Number(period) || 0, kind, license, isColor: Boolean(isColor), src: `/novine/${id}.webp`
  })
);

// Period izdanja po godini (#1024, #1025): 1 = 1945–1969, 2 = 1970–1994, 3 = 1995–2019, 4 = 2020–2050.
function periodOfYear(year) {
  const numeric = Number(year);
  if (!Number.isFinite(numeric)) return 0;
  if (numeric <= 1969) return 1;
  if (numeric <= 1994) return 2;
  if (numeric <= 2019) return 3;
  return 4;
}

// Grad iz vijesti ima prednost ako postoji njegova fotografija.
const CITY_PHOTOS = {
  mostar: ['stari-most', 'mostar', 'mostar-ulica'], sarajevo: ['sebilj', 'sarajevo', 'nisani'],
  beograd: ['pobjednik', 'kalemegdan', 'beograd-ulica', 'novi-dvor'], zagreb: ['zagreb-trg'], dubrovnik: ['dubrovnik', 'dubrovnik-tvrdava'],
  split: ['split'], ljubljana: ['ljubljana', 'ljubljana-zamak'], sofija: ['skupstina-sofija', 'smjena-straze'],
  budimpesta: ['budimpesta', 'parlament-budimpesta'], bukurest: ['palata-bukurest'], pula: ['pula'], kotor: ['kotor'],
  sibenik: ['sibenik'], ohrid: ['ohrid'], solun: ['solun', 'univerzitet-solun'], temisvar: ['temisvar'], tuzla: ['te-tuzla'], varna: ['spomenik-varna'], bec: ['parlament-bec']
};

const THEMES_BY_TYPE = {
  war_start: 'vojska artiljerija tenk', war_end: 'mir front', peace: 'mir sporazum', ceasefire: 'mir sporazum', ceasefire_end: 'front artiljerija',
  war_joined: 'vojska zastave', war_exit: 'vojska mir', war_anniversary: 'front mir', bloodiest_battle: 'front artiljerija',
  battle_end: 'front tenk artiljerija', battle_report: 'front tenk artiljerija', war_report: 'front artiljerija vojska', uprising: 'narod front',
  city_occupied: 'front grad', city_liberated: 'narod grad', armed_groups_sighted: 'front narod',
  army_growth: 'vojska tenk avion', army_decline: 'vojska front', army_formed: 'vojska', army_disbanded: 'vojska logistika', units_activated: 'vojska',
  arsenal_buildup: 'oruzje avion brod', arsenal_losses: 'front oruzje', category_leader: 'oruzje', modernization_leaders: 'oruzje masine',
  arms_contracts: 'oruzje logistika', arms_trade: 'oruzje logistika luka', product_launch: 'oruzje masine', biggest_delivery: 'logistika luka zeljeznica',
  market_shortage: 'fabrika oruzje', price_surge: 'novac fabrika', market_leader: 'fabrika masine', company_expansion: 'gradnja fabrika',
  company_crisis: 'fabrika novac', company_recovery: 'fabrika masine', company_credit: 'novac', company_credit_repaid: 'novac',
  factory_built: 'gradnja fabrika', factory_closed: 'fabrika', factory_investment_top: 'masine fabrika', factory_investment_leaders: 'fabrika celik',
  factory_record: 'celik masine', infrastructure_investment_leaders: 'gradnja zeljeznica energija', university_investment_leaders: 'univerzitet nauka',
  company_investment_leaders: 'masine nauka', science_investment_leaders: 'nauka univerzitet',
  university_founded: 'univerzitet', university_milestone: 'univerzitet nauka', engineer_best_graduate: 'diploma nauka univerzitet', engineer_record: 'nauka masine',
  brain_drain: 'univerzitet zeljeznica', migration_wave: 'zeljeznica narod', city_milestone: 'grad', largest_city: 'grad narod', capital_moved: 'grad vlada',
  population_milestone: 'narod grad', city_majority: 'grad narod', state_credit: 'novac', state_grant: 'novac knjiga', world_record: 'novac grad',
  un_treasury_empty: 'novac un', imf_loan_disbursed: 'novac un', imf_loan_unfunded: 'novac un', independence_vote: 'glasanje narod',
  government_formed: 'vlada', government_reshuffled: 'vlada', ministers_changed: 'vlada', premier_dismissed: 'vlada', government_exile: 'vlada veze',
  territory_change: 'karta', state_renamed: 'karta zastave', unemployment_high: 'narod fabrika', unemployment_low: 'fabrika narod', unemployment_leader: 'narod fabrika'
};
const THEMES_BY_CATEGORY = {
  war: 'vojska front tenk avion brod', politics: 'sporazum zastave vlada', un: 'un glasanje zastave',
  economy: 'novac selo grad luka', industry: 'fabrika masine celik energija', record: 'grad karta novac'
};
const THEMES_BY_WEAPON = {
  small_arms: 'vojska', armored_vehicles: 'tenk', tanks: 'tenk', artillery: 'artiljerija', aircraft: 'avion', helicopters: 'helikopter', pvo: 'raketa'
};
const FILLER_THEMES = {
  front: 'grad stampa zastave', war: 'vojska front tenk avion brod mir artiljerija', politics: 'un vlada zastave sporazum glasanje',
  economy: 'novac grad selo luka univerzitet narod', industry: 'fabrika celik masine energija rudnik gradnja zeljeznica', record: 'grad karta nauka',
  back: 'karta grad stampa'
};

function hashText(text) {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function plainName(name) {
  return String(name ?? '').toLowerCase().replaceAll('đ', 'dj').normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function storyThemes(story) {
  const weapon = String(story.key ?? '').split(':').map((part) => THEMES_BY_WEAPON[part]).find(Boolean);
  return `${weapon ?? ''} ${THEMES_BY_TYPE[story.type] ?? ''} ${THEMES_BY_CATEGORY[story.category] ?? 'grad'}`.trim().split(/\s+/);
}

// Jedna fotografija se u izdanju pojavljuje najviše jednom; prednost ima period izdanja, pa slike za sve periode, pa najbliži period.
function rankByPeriod(photos, targetPeriod) {
  if (!targetPeriod) return photos;
  const exact = photos.filter((photo) => photo.period === targetPeriod);
  if (exact.length) return exact;
  const any = photos.filter((photo) => photo.period === 0);
  if (any.length) return any;
  const bestDistance = Math.min(...photos.map((photo) => Math.abs(photo.period - targetPeriod)));
  return photos.filter((photo) => Math.abs(photo.period - targetPeriod) === bestDistance);
}

function createPhotoDesk(seed, year = null) {
  const editionPeriod = periodOfYear(year);
  const used = new Set();
  const take = (photo) => {
    if (photo) used.add(photo.id);
    return photo ?? null;
  };
  const pick = (themes, salt) => {
    for (const theme of themes) {
      const free = PHOTOS.filter((photo) => !used.has(photo.id) && photo.themes.includes(theme));
      if (free.length) {
        const pool = rankByPeriod(free, editionPeriod);
        return take(pool[hashText(`${seed}:${salt}:${theme}`) % pool.length]);
      }
    }
    return null;
  };
  return {
    forStory(story) {
      const cities = (story.links ?? []).filter((link) => link.kind === 'city').flatMap((link) => CITY_PHOTOS[plainName(link.label)] ?? []);
      const cityFree = PHOTOS.filter((photo) => cities.includes(photo.id) && !used.has(photo.id));
      const cityPhoto = cityFree.length ? rankByPeriod(cityFree, editionPeriod)[0] : null;
      return cityPhoto ? take(cityPhoto) : pick(storyThemes(story), story.key);
    },
    fillers(section, count) {
      const themes = (FILLER_THEMES[section] ?? FILLER_THEMES.front).split(' ');
      return Array.from({ length: count }, (_, index) => {
        const start = (hashText(`${seed}:${section}`) + index) % themes.length;
        return pick([...themes.slice(start), ...themes.slice(0, start)], `${section}:${index}`);
      }).filter(Boolean);
    }
  };
}

export { PHOTOS, PHOTO_LICENSE, SOURCES_PATH, createPhotoDesk, hashText, periodOfYear };
