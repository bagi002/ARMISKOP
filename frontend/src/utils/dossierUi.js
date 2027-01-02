import { formatEur } from './cityEconomyUi.js';

// Drzava i grad kao dosije (REQ-SW-587, UI-06): plocice zaglavlja, tabovi i tabele gradova i fabrika.

const TONE_BY_KPI = Object.freeze({ accent: 'gold', positive: 'green', negative: 'red', warning: 'gold', warn: 'gold', danger: 'red' });
const TREND_BY_HINT = Object.freeze({ positive: 'up', negative: 'down' });

// KPI zapisi (stari format traka pokazatelja) -> StatTile: ton i trend u bojama dizajn sistema.
function toStatTiles(kpis) {
  return (kpis ?? []).map((kpi) => ({
    key: kpi.key,
    label: kpi.label,
    value: kpi.value,
    hint: kpi.hint ?? null,
    tone: TONE_BY_KPI[kpi.tone] ?? 'neutral',
    trend: TREND_BY_HINT[kpi.hintTone] ?? null
  }));
}

function buildStateHeaderTiles(state) {
  const income = state.turnIncome ?? null;
  const occupied = Number(state.occupiedCityCount ?? 0);
  return [
    {
      key: 'budget',
      label: 'Riznica',
      value: formatEur(state.budget ?? 0),
      hint: income === null ? 'prihod nepoznat' : `+${formatEur(income)} / potez`,
      tone: 'gold',
      trend: income > 0 ? 'up' : null
    },
    {
      key: 'cities',
      label: 'Gradovi',
      value: String(state.cityCount ?? 0),
      hint: occupied > 0 ? `${occupied} okupiranih umanjuje prihod` : (state.capital ? `glavni grad ${state.capital.name}` : 'bez glavnog grada'),
      tone: occupied > 0 ? 'red' : 'neutral',
      trend: occupied > 0 ? 'down' : null
    },
    { key: 'territory', label: 'Teritorija', value: `${Number(state.territoryKm2 ?? 0).toLocaleString('sr-RS')} km²`, hint: null, tone: 'neutral', trend: null },
    { key: 'factories', label: 'Fabrike', value: String(state.factoryCount ?? 0), hint: null, tone: 'neutral', trend: null }
  ];
}

// Tabovi stranice (count + alert) -> GameTabs (badge + alert).
function toGameTabs(tabs) {
  return (tabs ?? []).map((tab) => ({
    key: tab.key,
    label: tab.label,
    badge: tab.count === undefined ? null : tab.count,
    alert: tab.alert || null
  }));
}

// Red tabele: prvi klik (ili Enter) bira red, drugi na izabranom redu otvara grad; tudji red se samo bira.
function resolveRowActivation({ selectedKey, rowKey, canOpen }) {
  return canOpen && selectedKey !== null && selectedKey !== undefined && String(selectedKey) === String(rowKey) ? 'open' : 'select';
}

const CITY_TABLE_COLUMNS = Object.freeze([
  { key: 'name', label: 'Grad', sortable: true },
  { key: 'stateName', label: 'Država', sortable: true },
  { key: 'population', label: 'Stanovnika', sortable: true, align: 'right' },
  { key: 'infrastructure', label: 'Infrastruktura', sortable: true, align: 'right' },
  { key: 'unemploymentPercent', label: 'Nezaposlenost', sortable: true, align: 'right' },
  { key: 'factoryCount', label: 'Fabrike', sortable: true, align: 'right' },
  {
    key: 'universityLevelTotal',
    label: 'Univerzitet',
    sortable: true,
    align: 'right',
    sortValue: (city) => (Number(city.universityLevelTotal ?? 0) * 100) + Number(city.universityCount ?? 0)
  },
  { key: 'projectedIncome', label: 'Prihod / potez', sortable: true, align: 'right', sortValue: (city) => Number(city.projectedTaxIncome ?? 0) + Number(city.projectedFactoryIncome ?? 0) + Number(city.projectedDevelopmentIncome ?? 0) },
  { key: 'lastChange', label: 'Promjena', sortable: true, align: 'right' }
]);

const FACTORY_TABLE_COLUMNS = Object.freeze([
  { key: 'name', label: 'Fabrika', sortable: true },
  { key: 'cityName', label: 'Grad', sortable: true },
  { key: 'stateName', label: 'Država', sortable: true },
  { key: 'xp', label: 'Nivo i XP', sortable: true, align: 'right' },
  { key: 'workers', label: 'Radnici', sortable: true, align: 'right' },
  { key: 'profit', label: 'Profit / potez', sortable: true, align: 'right' },
  { key: 'xpDecay', label: 'Gubitak / potez', sortable: true, align: 'right' }
]);

// Na stranici drzave kolona drzave se skriva (osim za konfederaciju, gdje su redovi clanica).
// Kolona Univerzitet prikazuje se samo tamo gdje backend puni podatke o univerzitetima (REQ-SW-1345, #848).
function selectColumns(columns, { showState = true, showUniversities = false } = {}) {
  return columns.filter((column) => (showState || column.key !== 'stateName') && (showUniversities || column.key !== 'universityLevelTotal'));
}

export {
  CITY_TABLE_COLUMNS,
  FACTORY_TABLE_COLUMNS,
  buildStateHeaderTiles,
  resolveRowActivation,
  selectColumns,
  toGameTabs,
  toStatTiles
};
