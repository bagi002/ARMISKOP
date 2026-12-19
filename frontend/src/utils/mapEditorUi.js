import { START_YEAR_MAX, START_YEAR_MIN, isValidStartYear } from '../../../shared/game/startYear.js';
import { MAP_EDITOR_STEPS } from './mapDraftUi.js';

// Okvir editora mapa u Atlasu (REQ-SW-1060, REQ-SW-1061): grupe alatne trake, status čuvanja, Esc i prepreke.
const MAP_EDITOR_STEP_GROUPS = Object.freeze([
  { key: 'map', label: 'Slojevi mape', steps: ['states', 'layout', 'cities', 'decor'] },
  { key: 'scenario', label: 'Scenario', steps: ['nationalities', 'scenario'] },
  { key: 'check', label: 'Provjera', steps: ['preview'] }
]);

const STEP_TARGETS = new Set(MAP_EDITOR_STEPS.map((step) => step.key));

// Koraci po grupama; dok države nisu ispravne otvoren je samo prvi korak, a razlog je vidljiv uz traku.
function buildToolRail(stepKey, lockedReason = '') {
  return MAP_EDITOR_STEP_GROUPS.map((group) => ({
    ...group,
    steps: group.steps.map((key) => {
      const index = MAP_EDITOR_STEPS.findIndex((step) => step.key === key);
      return { ...MAP_EDITOR_STEPS[index], number: index + 1, isActive: key === stepKey, isLocked: index > 0 && Boolean(lockedReason) };
    })
  }));
}

// Strelice, Home i End pomjeraju fokus po dostupnim koracima; Enter ili razmak bira korak.
function moveToolFocus(currentKey, key, lockedReason = '') {
  const open = MAP_EDITOR_STEPS.filter((_, index) => index === 0 || !lockedReason).map((step) => step.key);
  const at = Math.max(0, open.indexOf(currentKey));
  if (key === 'Home') return open[0];
  if (key === 'End') return open[open.length - 1];
  if (key === 'ArrowDown' || key === 'ArrowRight') return open[(at + 1) % open.length];
  if (key === 'ArrowUp' || key === 'ArrowLeft') return open[(at - 1 + open.length) % open.length];
  return null;
}

// Prazno polje je dozvoljeno: backend tada uzima podrazumijevanu godinu.
function describeStartYearProblem(value) {
  const text = String(value ?? '').trim();
  if (!text || isValidStartYear(Number(text))) return '';
  return `Početna godina mora biti cijeli broj između ${START_YEAR_MIN} i ${START_YEAR_MAX}.`;
}

// Status uz naslov ima tekst i ton; boja nikad nije jedini znak.
function resolveSaveStatus({ isSaving = false, hasError = false, isDirty = false, hasRecord = false }) {
  if (isSaving) return { kind: 'saving', tone: 'neutral', label: 'Čuvanje…' };
  if (hasError) return { kind: 'error', tone: 'red', label: 'Čuvanje nije uspjelo' };
  if (isDirty) return { kind: 'dirty', tone: 'gold', label: 'Nesačuvane izmjene' };
  if (!hasRecord) return { kind: 'new', tone: 'neutral', label: 'Još nije sačuvana' };
  return { kind: 'saved', tone: 'green', label: 'Sačuvano' };
}

// Esc: otvoren dijalog ima prednost, polje prvo gubi fokus, držana tipka ne izlazi, tek onda izlaz iz editora.
function resolveEditorEscape({ isDialogOpen = false, isField = false, isRepeat = false }) {
  if (isDialogOpen) return 'pass';
  if (isRepeat) return 'swallow';
  return isField ? 'blur' : 'exit';
}

// Gdje igrač ispravlja prvu prepreku: korak editora ili polje u panelu svojstava.
function resolveObstacleAction(target) {
  if (target === 'name') return { kind: 'field', key: 'name', label: 'Upiši ime mape' };
  if (target === 'startYear') return { kind: 'field', key: 'startYear', label: 'Ispravi godinu' };
  if (!STEP_TARGETS.has(target)) return null;
  const step = MAP_EDITOR_STEPS.find((entry) => entry.key === target);
  return { kind: 'step', key: target, label: `Otvori korak „${step.label}“` };
}

// Šta igrač gubi ako izađe (REQ-SW-1201).
function describeExitRisk({ isSaving = false, hasRecord = false }) {
  if (isSaving) return 'Čuvanje mape još traje i ne zna se da li će uspjeti. Ako sada izađeš, izmjene mogu ostati nesačuvane.';
  return hasRecord
    ? 'Mapa ima izmjene koje nisu sačuvane. Ako izađeš, te izmjene se gube, a u katalogu ostaje posljednja sačuvana verzija.'
    : 'Nova mapa još nije sačuvana. Ako izađeš, neće se pojaviti u katalogu scenarija.';
}

// Poruka govori o onome što je upisano; unos poslije slanja čeka sljedeće čuvanje (REQ-SW-1202).
function describeSaveSuccess(name, hasLaterEdits = false) {
  const saved = `Mapa „${name}“ je sačuvana.`;
  return hasLaterEdits ? `${saved} Izmjene unesene dok je čuvanje trajalo još nisu sačuvane (Ctrl+S).` : saved;
}

function describeSaveError(message) {
  const reason = String(message ?? '').trim() || 'Server nije odgovorio.';
  return `Mapa nije sačuvana. ${reason} Izmjene su i dalje ovdje; ispravi navedeno ili pokušaj ponovo (Ctrl+S).`;
}

export {
  MAP_EDITOR_STEP_GROUPS,
  buildToolRail,
  describeExitRisk,
  describeSaveError,
  describeSaveSuccess,
  describeStartYearProblem,
  moveToolFocus,
  resolveEditorEscape,
  resolveObstacleAction,
  resolveSaveStatus
};
