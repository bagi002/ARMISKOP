// Perzistencija first-play tutorijala po partiji (REQ-SW-682). Client-only, kao ModeGuide.
const TUTORIAL_CONTENT_VERSION = 1;
const KEY_PREFIX = 'armiskop:tutorial:v1:';

const STATUS = Object.freeze({
  pending: 'pending',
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
  return writeProgress(simulationId, { status: STATUS.skipped, stepId: null });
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
  shouldOfferTutorial,
  acceptTutorial,
  declineTutorial,
  completeTutorial,
  skipTutorial,
  restartTutorial,
  markStep
};
