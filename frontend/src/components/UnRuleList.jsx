import { describeUnRule } from '../utils/simulationUnUi';

const clauseKindLabels = {
  restriction: 'Vazi odmah',
  limit: 'Obaveza clanice',
  sanction: 'Sankcija pri krsenju'
};

function UnRuleList({ rules, emptyText = 'Rezolucija jos nema definisane mere.' }) {
  const normalizedRules = rules ?? [];

  if (normalizedRules.length === 0) {
    return <p className="muted-text">{emptyText}</p>;
  }

  return (
    <ul className="un-rule-list">
      {normalizedRules.map((rule, ruleIndex) => (
        <li key={`${rule.kind}-${rule.type}-${rule.category ?? 'all'}-${ruleIndex}`} className={`un-rule-item ${rule.kind}`}>
          <span className={`un-rule-kind ${rule.kind}`}>{clauseKindLabels[rule.kind] ?? rule.kind}</span>
          <span>{describeUnRule(rule)}</span>
        </li>
      ))}
    </ul>
  );
}

export default UnRuleList;
