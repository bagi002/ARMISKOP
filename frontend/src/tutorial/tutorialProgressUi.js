// Perzistencija first-play tutorijala po partiji (REQ-SW-682). Client-only, kao ModeGuide.
const TUTORIAL_CONTENT_VERSION = 1;
const KEY_PREFIX = 'armiskop:tutorial:v1:';

const STATUS = Object.freeze({
  pending: 'pending',
  offered: 'offered',
  declined: 'declined',
  completed: 'completed',
  skipped: 'skipped',
  inProgress: 'in_progress'
});

function storageKey(simulationId) {
  return `${KEY_PREFIX}${simulationId}`;
}

function readProgress(simulationId) {
  if (!simulationId) return null;
  try {
    const raw = globalThis.localStorage?.getItem(storageKey(simulationId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Oštećen zapis ili nepoznat status iz starije verzije: tutorijal se nudi kao za novu partiju.
    if (!parsed || typeof parsed !== 'object' || !Object.values(STATUS).includes(parsed.status)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeProgress(simulationId, patch) {
  if (!simulationId) return null;
  const previous = readProgress(simulationId) ?? {};
  const next = {
    ...previous,
    ...patch,
    version: TUTORIAL_CONTENT_VERSION,
    updatedAt: Date.now()
  };
  try {
    globalThis.localStorage?.setItem(storageKey(simulationId), JSON.stringify(next));
  } catch {
    // Bez skladista tutorijal radi samo u memoriji sesije.
  }
  return next;
}

// Prikazana ponuda se odmah pamti (REQ-SW-1446): u istoj partiji se više ne otvara sama, ni kad na nju nije odgovoreno.
function markOffered(simulationId) {
  return writeProgress(simulationId, { status: STATUS.offered, stepId: null });
}

// Korak na kojem je započet obilazak stao; null kad nije započet, kad je završen ili kad je tek na početku.
function findResumeIndex(simulationId, steps) {
  const progress = readProgress(simulationId);
  if (![STATUS.inProgress, STATUS.skipped].includes(progress?.status)) return null;
  const index = steps.findIndex(({ id }) => id === progress.stepId);
  return index > 0 ? index : null;
}

function shouldOfferTutorial(simulationId) {
  const progress = readProgress(simulationId);
  if (!progress) return true;
  return progress.status === STATUS.pending;
}

function acceptTutorial(simulationId, stepId = null) {
  return writeProgress(simulationId, { status: STATUS.inProgress, stepId });
}

function declineTutorial(simulationId) {
  return writeProgress(simulationId, { status: STATUS.declined, stepId: null });
}

function completeTutorial(simulationId) {
  return writeProgress(simulationId, { status: STATUS.completed, stepId: null });
}

function skipTutorial(simulationId) {
  return writeProgress(simulationId, { status: STATUS.skipped });
}

function restartTutorial(simulationId) {
  return writeProgress(simulationId, { status: STATUS.inProgress, stepId: null });
}

function markStep(simulationId, stepId) {
  return writeProgress(simulationId, { status: STATUS.inProgress, stepId });
}

export {
  TUTORIAL_CONTENT_VERSION,
  STATUS,
  readProgress,
  findResumeIndex,
  markOffered,
  shouldOfferTutorial,
  acceptTutorial,
  declineTutorial,
  completeTutorial,
  skipTutorial,
  restartTutorial,
  markStep
};
