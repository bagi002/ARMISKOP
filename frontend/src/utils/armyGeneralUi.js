// Tekstovi kartice General (REQ-SW-401, REQ-SW-474).
const SECTOR_MODE_LABELS = Object.freeze({ defend: 'Odbrana', attack: 'Napad', support: 'Pomoc' });

const GOAL_FIELDS = Object.freeze({
  defend_state: ['reserveSharePercent'],
  defend_border: ['targetStateId', 'cityId', 'radiusKm'],
  attack_state: ['targetStateId', 'maxTerritoryPercent'],
  capture_cities: ['cityIds'],
  help_ally: ['allyStateId', 'sharePercent'],
  strategic_reserve: [],
  liberate: [],
  prepare_attack: ['targetStateId']
});

const GOAL_DEFAULTS = Object.freeze({
  reserveSharePercent: 20, targetStateId: '', cityId: '', radiusKm: 80,
  maxTerritoryPercent: 30, cityIds: [], allyStateId: '', sharePercent: 30
});

function nameById(list, id) {
  return list?.find((entry) => Number(entry.id) === Number(id))?.name ?? `#${id}`;
}

function describeGoal(goal, choices) {
  const params = goal.params ?? {};
  switch (goal.kind) {
    case 'defend_state':
      return `Rezerva ${params.reserveSharePercent ?? 20}% snaga`;
    case 'defend_border':
      return params.cityId
        ? `Zona oko ${nameById(choices?.cities, params.cityId)} (${params.radiusKm} km)`
        : `Granica prema ${nameById(choices?.states, params.targetStateId)}`;
    case 'attack_state':
      return `${nameById(choices?.states, params.targetStateId)}, do ${params.maxTerritoryPercent}% teritorije`;
    case 'capture_cities':
      return (params.cityIds ?? []).map((id) => nameById(choices?.cities, id)).join(', ');
    case 'help_ally':
      return `${nameById(choices?.states, params.allyStateId)}, najvise ${params.sharePercent}% snaga`;
    case 'strategic_reserve':
      return 'Rezerva pokriva najugrozenije gradove';
    case 'liberate':
      return 'Vraca gradove koje drzi neprijatelj';
    case 'prepare_attack':
      return `Okuplja snage na granici prema ${nameById(choices?.states, params.targetStateId)}`;
    default:
      return '';
  }
}

// Pocetni nacrt forme cilja (novi ili postojeci).
function goalDraft(kind, params = {}) {
  const draft = { kind };
  (GOAL_FIELDS[kind] ?? []).forEach((field) => {
    draft[field] = params[field] ?? GOAL_DEFAULTS[field];
  });
  return draft;
}

// Samo polja vrste cilja; prazni izbori postaju null.
function goalParamsFromDraft(draft) {
  const params = {};
  (GOAL_FIELDS[draft.kind] ?? []).forEach((field) => {
    const value = draft[field];
    if (field === 'cityIds') params[field] = (value ?? []).map(Number);
    else params[field] = value === '' || value === null ? null : Number(value);
  });
  return params;
}

function describeReport(report) {
  if (!report) return 'Jos nije radio ni jednog poteza.';
  const spent = report.spent > 0 ? `, potroseno ${Math.round(report.spent).toLocaleString('sr-RS')} EUR` : '';
  return `Potez ${report.turnNumber}: ${report.actions.length} radnji${spent}.`;
}

export { GOAL_FIELDS, SECTOR_MODE_LABELS, describeGoal, describeReport, goalDraft, goalParamsFromDraft };
