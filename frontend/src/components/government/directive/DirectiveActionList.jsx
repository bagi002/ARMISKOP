import { formatEur } from '../../../utils/cityEconomyUi';
import { describeAction } from '../../../utils/ministryDirectiveUi';

// Pojedinacna ulaganja ministra sa ciljem, razlogom i troskom.
function DirectiveActionList({ ministry, actions }) {
  return (
    <ul className="ind-actions">
      {actions.map((action, index) => {
        const { title, detail } = describeAction(ministry, action);
        return (
          <li key={`${action.type}-${action.cityId}-${index}`} className={`ind-action ${action.type}`}>
            <span className="ind-action-goal">{action.goalLabel}</span>
            <span className="ind-action-main">
              <strong>{title}</strong>
              <small>{action.reason}</small>
            </span>
            <span className="ind-action-cost">
              <strong>{formatEur(action.cost)}</strong>
              <small>{detail}</small>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default DirectiveActionList;
