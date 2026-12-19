import { PENDING_DECISION_STATUS_LABELS, describeChangeEntry, resolveActorLabel } from './governmentEngine';
import { formatEur } from './cityEconomyUi';

// Tekstovi panela mandata (REQ-SW-380).
function describeLastReport(report) {
  if (!report) return 'Još nije radila ni jednog poteza.';
  const who = report.acting ? ' (v.d.)' : '';
  return `Potez ${report.turnNumber}${who}: ${formatEur(report.spent)} u ${report.actions.length} radnji.`;
}

function describeChangeActor(change) {
  if (change.actor === 'player' && change.playerName) return change.playerName;
  return resolveActorLabel(change.actor);
}

function describeChangeLine(change) {
  return change.changes.map(describeChangeEntry).join('; ');
}

function describeDecisionStatus(status) {
  return PENDING_DECISION_STATUS_LABELS[status] ?? status;
}

export { describeChangeActor, describeChangeLine, describeDecisionStatus, describeLastReport };
