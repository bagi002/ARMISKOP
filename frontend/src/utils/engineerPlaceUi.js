import { ENGINEER_PROFESSIONS, findEngineerPerk } from '../../../shared/education/index.js';

// Vrste radnih mjesta u registru inženjera (REQ-SW-1740). Inženjer mjesto bira sam; igrač ga samo vidi i filtrira.
const WORKPLACE_KINDS = Object.freeze([
  { key: 'factory', label: 'Fabrika' },
  { key: 'science', label: 'Naučni centar' },
  { key: 'development', label: 'Razvojna kompanija' },
  { key: 'government', label: 'Vlada' },
  { key: 'diplomat', label: 'Ambasada' },
  { key: 'unemployed', label: 'Bez posla' }
]);

const workplaceKindOf = (engineer) => engineer.workplaceKind ?? (engineer.status === 'employed' ? 'factory' : engineer.status);

const engineerWorkPerkKeys = (engineer) => (engineer.perkDossier?.entries ?? []).map((perk) => perk.key);

// Naziv filtera po perku sa posla; za vladine perkove vraća null.
function engineerFilterPerkLabel(value) {
  return String(value ?? '').startsWith('work:') ? findEngineerPerk(value.slice('work:'.length))?.label ?? null : null;
}

// Raspored po vrsti mjesta i po struci, za ploču pored registra.
function summarizeEngineerPlaces(engineers) {
  const kinds = WORKPLACE_KINDS.map((kind) => ({
    ...kind, count: engineers.filter((engineer) => workplaceKindOf(engineer) === kind.key).length
  }));
  const professions = ENGINEER_PROFESSIONS.map(({ key, label }) => {
    const own = engineers.filter((engineer) => engineer.profession === key);
    return { key, label, total: own.length, free: own.filter((engineer) => engineer.status === 'unemployed').length };
  });
  return { total: engineers.length, kinds, professions, free: engineers.filter((engineer) => engineer.status === 'unemployed').length };
}

export { WORKPLACE_KINDS, engineerFilterPerkLabel, engineerWorkPerkKeys, summarizeEngineerPlaces, workplaceKindOf };
