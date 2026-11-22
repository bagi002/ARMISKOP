import { formatEur } from './cityEconomyUi.js';
import { describeGraduateRate, formatShare } from './educationUi.js';

// Inzenjeri i univerziteti u stilu igre (REQ-SW-589, UI-08): kolone za DataTable i plocice sazetka.

const ENGINEER_TABLE_COLUMNS = Object.freeze([
  { key: 'fullName', label: 'Inzenjer', sortable: true },
  { key: 'skill', label: 'Vjestina', sortable: true },
  { key: 'level', label: 'Nivo', sortable: true, sortValue: (engineer) => Number(engineer.level ?? 0) * 100000 + Number(engineer.xpIntoLevel ?? 0) },
  { key: 'perk', label: 'Perk' },
  { key: 'workStateName', label: 'Drzava', sortable: true },
  { key: 'workplace', label: 'Posao', sortable: true, sortValue: (engineer) => engineer.factoryName ?? engineer.governmentPostLabel ?? engineer.embassyHostStateName ?? '' },
  { key: 'remainingTurns', label: 'Karijera', sortable: true, align: 'right' }
]);

const UNIVERSITY_TABLE_COLUMNS = Object.freeze([
  { key: 'name', label: 'Univerzitet', sortable: true },
  { key: 'cityName', label: 'Grad', sortable: true },
  { key: 'stateName', label: 'Drzava', sortable: true },
  { key: 'level', label: 'Nivo', sortable: true, sortValue: (university) => Number(university.level ?? 0) * 1000 + Number(university.progressPercent ?? 0) },
  { key: 'profile', label: 'Profil' },
  { key: 'expectedGraduates', label: 'Diplomci / potez', sortable: true },
  { key: 'activeGraduates', label: 'Aktivni diplomci', sortable: true, align: 'right' },
  { key: 'upkeep', label: 'Odrzavanje', sortable: true, align: 'right' }
]);

// Sortiranje iz URL-a (?sort=, i za prikaz kartica) -> pocetno sortiranje tabele; tekst raste, brojevi opadaju.
const UNIVERSITY_SORT_TO_COLUMN = Object.freeze({
  name: 'name', city: 'cityName', state: 'stateName', level: 'level', graduates: 'expectedGraduates', active: 'activeGraduates', upkeep: 'upkeep'
});
const TEXT_COLUMNS = new Set(['name', 'cityName', 'stateName']);

function resolveUniversityInitialSort(sort) {
  const key = UNIVERSITY_SORT_TO_COLUMN[sort] ?? 'level';
  return { key, direction: TEXT_COLUMNS.has(key) ? 'asc' : 'desc' };
}

function buildUniversityTiles(summary) {
  return [
    {
      key: 'count', label: 'Univerziteti', value: String(summary.count),
      hint: summary.closedCount > 0 ? `${summary.closedCount} zatvoreno (okupacija)` : `najvisi nivo ${summary.topLevel}`,
      tone: summary.closedCount > 0 ? 'red' : 'neutral'
    },
    { key: 'graduates', label: 'Diplomci / potez', value: describeGraduateRate(summary.expectedGraduates), hint: null, tone: 'gold' },
    { key: 'active', label: 'Aktivni diplomci', value: String(summary.activeGraduates), hint: 'inzenjeri jos u karijeri', tone: 'neutral' },
    { key: 'upkeep', label: 'Odrzavanje / potez', value: `−${formatEur(summary.upkeepPerTurn)}`, hint: null, tone: 'red' }
  ];
}

function buildEngineerTiles(summary, flows) {
  const employedShare = summary.total > 0 ? summary.employed / summary.total : 0;
  return [
    { key: 'total', label: 'Inzenjeri', value: String(summary.total), hint: `${summary.emigrants} radi van domovine`, tone: 'gold' },
    {
      key: 'employed', label: 'Zaposleni', value: String(summary.employed),
      hint: summary.total > 0 ? `${formatShare(employedShare, 0)} · ${summary.unemployed} trazi posao` : 'jos nema inzenjera',
      tone: summary.unemployed > 0 ? 'red' : 'neutral'
    },
    { key: 'level', label: 'Prosjecan nivo', value: Number(summary.averageLevel ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 1 }), hint: null, tone: 'neutral' },
    {
      key: 'flows', label: 'Posljednja godina', value: `+${flows.graduates}`,
      hint: `diplomaca · ${flows.retirements} u penziju · ${flows.migrations} se odselilo`, tone: 'green'
    }
  ];
}

export {
  ENGINEER_TABLE_COLUMNS,
  UNIVERSITY_TABLE_COLUMNS,
  buildEngineerTiles,
  buildUniversityTiles,
  resolveUniversityInitialSort
};
