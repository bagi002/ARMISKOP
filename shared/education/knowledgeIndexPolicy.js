// Indeks znanja drzave (REQ-SW-261): univerziteti koji rade (broj i nivo) i inzenjeri koji rade u drzavi (broj i nivo).
const KNOWLEDGE_UNIVERSITY_BASE = 10;
const KNOWLEDGE_UNIVERSITY_PER_LEVEL = 5;
// Inzenjer vrijedi srazmjerno nivou, bez fiksne osnove (Issue #350): nivo 2 = 2.5, nivo 12 = 15 bodova.
// 1.25 po nivou cuva ukupan doprinos inzenjera kao ranije (2 + nivo) pri prosjecnom nivou oko 8.
const KNOWLEDGE_ENGINEER_BASE = 0;
const KNOWLEDGE_ENGINEER_PER_LEVEL = 1.25;
// Seljenje: ispod 50% svetskog proseka indeksa inzenjeri traze bolju sredinu; ponuda u drzavi se mnozi sa 0,75-1,5.
const KNOWLEDGE_DRAIN_THRESHOLD = 0.5;
const KNOWLEDGE_PULL_BASE = 0.75;
const KNOWLEDGE_PULL_PER_RATIO = 0.25;
const KNOWLEDGE_PULL_MAX_RATIO = 3;

function level(value) {
  return Math.max(1, Math.floor(Number(value) || 1));
}

const round2 = (value) => Math.round(value * 100) / 100;

// Bodovi jednog inzenjera u indeksu znanja.
function resolveEngineerKnowledgePoints(engineerLevel) {
  return round2(KNOWLEDGE_ENGINEER_BASE + KNOWLEDGE_ENGINEER_PER_LEVEL * level(engineerLevel));
}

function emptyEntry() {
  return { index: 0, universityCount: 0, universityLevels: 0, engineerCount: 0, engineerLevels: 0 };
}

// universities: [{ stateId, level }] (samo univerziteti koji rade); engineers: [{ workStateId, level }].
function buildKnowledgeByState(universities, engineers) {
  const byState = new Map();
  const entry = (stateId) => {
    if (!byState.has(stateId)) byState.set(stateId, emptyEntry());
    return byState.get(stateId);
  };
  universities.forEach((university) => {
    const target = entry(university.stateId);
    target.universityCount += 1;
    target.universityLevels += level(university.level);
    target.index += KNOWLEDGE_UNIVERSITY_BASE + KNOWLEDGE_UNIVERSITY_PER_LEVEL * level(university.level);
  });
  engineers.forEach((engineer) => {
    const target = entry(engineer.workStateId);
    target.engineerCount += 1;
    target.engineerLevels += level(engineer.level);
    target.index = round2(target.index + resolveEngineerKnowledgePoints(engineer.level));
  });
  return byState;
}

function sumKnowledge(entries) {
  return entries.reduce((sum, item) => ({
    index: round2(sum.index + item.index),
    universityCount: sum.universityCount + item.universityCount,
    universityLevels: sum.universityLevels + item.universityLevels,
    engineerCount: sum.engineerCount + item.engineerCount,
    engineerLevels: sum.engineerLevels + item.engineerLevels
  }), emptyEntry());
}

// Svetski prosek: prosecan indeks drzava koje ucestvuju (i one sa indeksom 0); null kad nijedna drzava nema znanja.
function resolveWorldKnowledgeAverage(stateIndexes) {
  const values = stateIndexes.map((value) => Math.max(0, Number(value) || 0));
  const total = values.reduce((sum, value) => sum + value, 0);
  return values.length > 0 && total > 0 ? total / values.length : null;
}

function resolveKnowledgeRatio(index, worldAverage) {
  if (worldAverage === null || worldAverage === undefined || !(worldAverage > 0)) return 1;
  return Math.max(0, Number(index) || 0) / worldAverage;
}

function isKnowledgeDrainRisk(index, worldAverage) {
  return resolveKnowledgeRatio(index, worldAverage) < KNOWLEDGE_DRAIN_THRESHOLD;
}

// Mnozilac ponude posla u drzavi: 0,75 bez znanja, 1 na svetskom proseku, najvise 1,5 (3 x prosek).
function resolveKnowledgePull(index, worldAverage) {
  const ratio = Math.min(KNOWLEDGE_PULL_MAX_RATIO, resolveKnowledgeRatio(index, worldAverage));
  return KNOWLEDGE_PULL_BASE + KNOWLEDGE_PULL_PER_RATIO * ratio;
}

export {
  KNOWLEDGE_DRAIN_THRESHOLD,
  KNOWLEDGE_ENGINEER_BASE,
  KNOWLEDGE_ENGINEER_PER_LEVEL,
  KNOWLEDGE_PULL_BASE,
  KNOWLEDGE_PULL_MAX_RATIO,
  KNOWLEDGE_PULL_PER_RATIO,
  KNOWLEDGE_UNIVERSITY_BASE,
  KNOWLEDGE_UNIVERSITY_PER_LEVEL,
  buildKnowledgeByState,
  isKnowledgeDrainRisk,
  resolveEngineerKnowledgePoints,
  resolveKnowledgePull,
  resolveKnowledgeRatio,
  resolveWorldKnowledgeAverage,
  sumKnowledge
};
