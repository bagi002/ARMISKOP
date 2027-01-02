import { formatEur } from './cityEconomyUi.js';
import { describeGraduateRate, formatShare } from './educationUi.js';

// Inženjeri i univerziteti (REQ-SW-589, REQ-SW-1072): kolone za DataTable sa jedinicama u zaglavlju i pločice sažetka.
// `sortKey` povezuje kolonu sa ?sort= iz URL-a, pa tabela, kartice i padajuća lista dijele isto sortiranje.

const ENGINEER_TABLE_COLUMNS = Object.freeze([
  { key: 'fullName', label: 'Inženjer', sortable: true, sortKey: 'name', longText: true },
  { key: 'skill', label: 'Vještina', sortable: true, sortKey: 'skill' },
  { key: 'profession', label: 'Struka i sklonost', sortable: true, sortKey: 'profession', longText: true },
  { key: 'level', label: 'Nivo i XP', sortable: true, sortKey: 'level', sortValue: (engineer) => Number(engineer.level ?? 0) * 100000 + Number(engineer.xpIntoLevel ?? 0) },
  { key: 'perk', label: 'Perkovi', longText: true },
  { key: 'workStateName', label: 'Država', sortable: true, sortKey: 'state', longText: true },
  { key: 'workplace', label: 'Posao', sortable: true, sortKey: 'workplace', longText: true, sortValue: (engineer) => engineer.factoryName ?? engineer.centerName ?? engineer.governmentPostLabel ?? engineer.embassyHostStateName ?? '' },
  { key: 'remainingTurns', label: 'Do penzije', title: 'Preostala karijera u godinama (4 poteza = 1 godina)', sortable: true, sortKey: 'remaining', numeric: true }
]);

const UNIVERSITY_TABLE_COLUMNS = Object.freeze([
  { key: 'name', label: 'Univerzitet', sortable: true, sortKey: 'name', longText: true },
  { key: 'cityName', label: 'Grad', sortable: true, sortKey: 'city', longText: true },
  { key: 'stateName', label: 'Država', sortable: true, sortKey: 'state', longText: true },
  { key: 'level', label: 'Nivo', sortable: true, sortKey: 'level', sortValue: (university) => Number(university.level ?? 0) * 1000 + Number(university.progressPercent ?? 0) },
  { key: 'profile', label: 'Profil i struke', longText: true },
  { key: 'center', label: 'Naučni centar', longText: true },
  { key: 'expectedGraduates', label: 'Diplomci po potezu', sortable: true, sortKey: 'graduates', numeric: true },
  { key: 'activeGraduates', label: 'Aktivni diplomci', title: 'Inženjeri ovog univerziteta koji su još u karijeri', sortable: true, sortKey: 'active', numeric: true },
  { key: 'upkeep', label: 'Održavanje (€ po potezu)', sortable: true, sortKey: 'upkeep', numeric: true }
]);

// Sortiranje iz URL-a (?sort=&dir=) -> kontrolisano sortiranje tabele; tekst raste, brojevi opadaju.
// Sortiranje bez kolone (npr. perk inženjera) ne označava nijedno zaglavlje.
function resolveTableSort(columns, sort, direction) {
  const column = columns.find((candidate) => candidate.sortKey === sort);
  return column ? { key: column.key, direction } : null;
}

function sortKeyOfColumn(columns, columnKey) {
  return columns.find((column) => column.key === columnKey)?.sortKey ?? null;
}

const TEXT_SORTS = new Set(['name', 'city', 'state']);

function resolveUniversityInitialSort(sort) {
  const known = UNIVERSITY_TABLE_COLUMNS.some((column) => column.sortKey === sort);
  const key = known ? sort : 'level';
  return resolveTableSort(UNIVERSITY_TABLE_COLUMNS, key, TEXT_SORTS.has(key) ? 'asc' : 'desc');
}

function buildUniversityTiles(summary) {
  return [
    {
      key: 'count', label: 'Univerziteti', value: String(summary.count),
      hint: summary.closedCount > 0 ? `${summary.closedCount} zatvoreno (okupacija)` : `najviši nivo ${summary.topLevel}`,
      tone: summary.closedCount > 0 ? 'red' : 'neutral'
    },
    { key: 'graduates', label: 'Diplomci po potezu', value: describeGraduateRate(summary.expectedGraduates), hint: 'očekivano, svi otvoreni univerziteti', tone: 'gold' },
    { key: 'active', label: 'Aktivni diplomci', value: String(summary.activeGraduates), hint: 'inženjeri još u karijeri', tone: 'neutral' },
    { key: 'upkeep', label: 'Održavanje po potezu', value: `−${formatEur(summary.upkeepPerTurn)}`, hint: 'zbir otvorenih univerziteta', tone: 'red' }
  ];
}

function buildEngineerTiles(summary, flows) {
  const employedShare = summary.total > 0 ? summary.employed / summary.total : 0;
  return [
    { key: 'total', label: 'Inženjeri', value: String(summary.total), hint: `${summary.emigrants} radi van domovine`, tone: 'gold' },
    {
      key: 'employed', label: 'Zaposleni', value: String(summary.employed),
      hint: summary.total > 0 ? `${formatShare(employedShare, 0)} · ${summary.unemployed} traži posao` : 'još nema inženjera',
      tone: summary.unemployed > 0 ? 'red' : 'neutral'
    },
    { key: 'level', label: 'Prosječan nivo', value: Number(summary.averageLevel ?? 0).toLocaleString('sr-RS', { maximumFractionDigits: 1 }), hint: 'svi inženjeri u partiji', tone: 'neutral' },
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
  resolveTableSort,
  resolveUniversityInitialSort,
  sortKeyOfColumn
};
