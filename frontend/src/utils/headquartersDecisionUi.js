import { countLabel } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { TASK_TYPES, describeMailConsequence, resolveTaskTarget } from './turnTaskTargetsUi.js';

// Redovi spiska "Za ovaj potez" (REQ-SW-1401) istim redom kao na serveru. getReturn(key) daje adresu povratka.
function buildTaskRows(groups, { simulationId, turnNumber, getReturn }) {
  return groups.flatMap((group) => group.items.map((item) => {
    const type = TASK_TYPES[item.source];
    return {
      ...item, ...type, group: group.key, info: Boolean(item.info), urgent: item.urgency === 'now', deadline: item.deadlineTurn ?? Infinity,
      label: item.info && item.source === 'decision' ? 'Pročitaj' : type.label,
      consequence: item.offer ? describeMailConsequence(item.offer, turnNumber) : item.consequence ?? type.consequence,
      ...resolveTaskTarget(item, simulationId, getReturn(item.key))
    };
  }));
}

function describeRowDeadline(row) {
  if (row.info && row.source !== 'decision') return '';
  if (row.info) return 'obavještenje';
  if (row.urgent) return 'ističe u ovom potezu';
  return Number.isFinite(row.deadline) ? `rok: potez ${row.deadline}` : '';
}

const describeTaskCount = (count) => countLabel(count, ['stavka', 'stavke', 'stavki']);

export { buildTaskRows, describeRowDeadline, describeTaskCount };
