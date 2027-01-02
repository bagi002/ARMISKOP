import { formatEur } from './cityEconomyUi.js';

// Tekstovi tehnologije i naučnih centara (REQ-SW-1624).
// Jedna decimala: učinci po nivou su i 3,5 %.
const percent = (value) => `${Number(value || 0).toLocaleString('sr-RS', { maximumFractionDigits: 1 })} %`;

function describeBranchEffect(branch) {
  if (branch.isIdle) return `Djeluje samo na ${branch.affects}; bez toga ne donosi ništa.`;
  const worth = `sljedeći nivo vrijedi oko ${formatEur(branch.levelValue)} po potezu`
    + (branch.proposedBy ? `, procjenjuje ${branch.proposedBy}` : '');
  return branch.saves
    ? `−${percent(branch.percent)} na ${branch.affects} (sljedeći nivo još −${percent(branch.percentPerLevel)}; ${worth}).`
    : `+${percent(branch.percent)} na ${branch.affects} (+${percent(branch.percentPerLevel)} po nivou, ${worth}).`;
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
