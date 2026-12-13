// Mapiranje Podrska forme → GitHub Issue type + priority (REQ-SW-724).

const GITHUB_ISSUE_TYPES = Object.freeze(['Task', 'Bug', 'Feature']);
const GITHUB_PRIORITIES = Object.freeze(['Urgent', 'High', 'Medium', 'Small']);

// In-game tipovi → GitHub Issue type (Filter by issue type).
const FEEDBACK_TO_ISSUE_TYPE = Object.freeze({
  bug: 'Bug',
  improvement: 'Feature',
  suggestion: 'Task'
});

const DEFAULT_PRIORITY = 'Medium';

function resolveIssueType(feedbackType) {
  return FEEDBACK_TO_ISSUE_TYPE[String(feedbackType ?? '').trim()] ?? 'Task';
}

function resolvePriority(value) {
  const priority = String(value ?? '').trim();
  if (GITHUB_PRIORITIES.includes(priority)) return priority;
  return DEFAULT_PRIORITY;
}

function labelsForIssue({ priority, extra = [] } = {}) {
  const labels = new Set(['ticket', 'feedback', resolvePriority(priority)]);
  for (const label of extra) {
    if (label) labels.add(String(label));
  }
  return [...labels];
}

export {
  DEFAULT_PRIORITY,
  FEEDBACK_TO_ISSUE_TYPE,
  GITHUB_ISSUE_TYPES,
  GITHUB_PRIORITIES,
  labelsForIssue,
  resolveIssueType,
  resolvePriority
};
