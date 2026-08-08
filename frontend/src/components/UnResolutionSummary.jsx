import UnRuleList from './UnRuleList';

function resolveTargetLabel(resolution) {
  return resolution.targetScope === 'state' ? `Odnosi se na: ${resolution.targetStateName}` : 'Odnosi se na sve clanice';
}

function UnResolutionSummary({ resolution }) {
  return (
    <div className="un-resolution-summary">
      <p className="muted-text">{resolveTargetLabel(resolution)}</p>
      <p>{resolution.description}</p>
      <UnRuleList rules={resolution.rules} emptyText="Rezolucija nema definisane mere." />
    </div>
  );
}

export default UnResolutionSummary;
