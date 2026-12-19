import { describeUnRule, describeUnRuleTarget } from '../utils/simulationUnUi';

const clauseKindLabels = {
  restriction: 'Važi odmah',
  limit: 'Obaveza članice',
  sanction: 'Sankcija pri kršenju'
};

function UnRuleList({ rules, emptyText = 'Rezolucija još nema definisane mjere.' }) {
  const normalizedRules = rules ?? [];

  if (normalizedRules.length === 0) {
    return emptyText ? <p className="ui-muted">{emptyText}</p> : null;
  }

  return (
    <ul className="un-rule-list">
      {normalizedRules.map((rule, ruleIndex) => (
        <li key={`${rule.kind}-${rule.type}-${rule.category ?? 'all'}-${rule.targetStateId ?? 'all'}-${ruleIndex}`} className={`un-rule-item ${rule.kind}`}>
          <span className={`un-rule-kind ${rule.kind}`}>{clauseKindLabels[rule.kind] ?? rule.kind}</span>
          <span>{describeUnRule(rule)}</span>
          <span className="un-rule-target-label">{describeUnRuleTarget(rule)}</span>
        </li>
      ))}
    </ul>
  );
}

export default UnRuleList;
