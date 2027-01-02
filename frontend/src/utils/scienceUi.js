import { formatEur } from './cityEconomyUi.js';
import { formatRoundedNumber } from './displayNumber.js';

// Tekstovi tehnologije i naučnih centara (REQ-SW-1624).
const percent = (value) => `${formatRoundedNumber(value)} %`;

function describeBranchEffect(branch) {
  if (branch.isIdle) return `Djeluje samo na ${branch.affects}; bez toga ne donosi ništa.`;
  return `+${percent(branch.percent)} na ${branch.affects} (+${percent(branch.percentPerLevel)} po nivou, sljedeći nivo oko ${formatEur(branch.levelValue)} po potezu).`;
}

function describeKeepers(branch) {
  const next = `${branch.level + 1} traži ${branch.researchersToKeepNext}`;
  const text = branch.level === 0
    ? `Nivo ${next} istraživača nivoa 6 u struci`
    : `Nivo ${branch.level} sam čuva ${branch.researchersToKeep} istraživača nivoa 6 u struci; nivo ${next}`;
  return `${text}. Sada ih je ${branch.researchers}.`;
}

function describePlateau(branch) {
  if (!branch.isNearPlateau) return null;
  return branch.level >= branch.plateauLevel
    ? `Plafon: svaki sljedeći nivo je još 35 % skuplji, pa se istraživanje svodi skoro na održavanje.`
    : `Blizu plafona: od nivoa ${branch.plateauLevel} svaki sljedeći nivo je još 35 % skuplji.`;
}

function describeRank(branch) {
  if (branch.bestLevel <= branch.level) return 'Niko nije ispred.';
  return `Najbolja država je na nivou ${branch.bestLevel}; uči se ${branch.catchUpPercent} % brže.`;
}

export { describeBranchEffect, describeKeepers, describePlateau, describeRank };
