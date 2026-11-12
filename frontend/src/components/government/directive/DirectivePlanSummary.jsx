import { formatEur } from '../../../utils/cityEconomyUi';
import { summarizePlan } from '../../../utils/ministryDirectiveUi';
import DirectiveActionList from './DirectiveActionList';

// Plan ili izvestaj ministra sazet po ciljevima; pojedinacne akcije su na klik.
function DirectivePlanSummary({ ministry, plan, emptyText }) {
  const groups = summarizePlan(ministry, plan);
  const actions = plan?.actions ?? [];
  const skipped = plan?.skipped ?? [];
  return (
    <div className="ind-summary">
      {groups.length === 0 ? <p className="muted-text ind-empty">{emptyText}</p> : (
        <ul className="ind-summary-groups">
          {groups.map((group) => (
            <li key={group.goal}>
              <span>{group.text}</span>
              <strong>{formatEur(group.cost)}</strong>
            </li>
          ))}
          <li className="ind-summary-total">
            <span>Ukupno od {formatEur(plan.available)} dozvoljenih</span>
            <strong>{formatEur(plan.spent)}</strong>
          </li>
        </ul>
      )}
      {skipped.length > 0 ? (
        <ul className="ind-skipped">{skipped.map((entry, index) => <li key={`${entry.goal}-${index}`}>{entry.text}</li>)}</ul>
      ) : null}
      {actions.length > 0 ? (
        <details className="ind-details">
          <summary>Pojedinacna ulaganja ({actions.length})</summary>
          <DirectiveActionList ministry={ministry} actions={actions} />
        </details>
      ) : null}
    </div>
  );
}

export default DirectivePlanSummary;
