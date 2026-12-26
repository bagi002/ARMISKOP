import { describeFulfilment } from '../../utils/confederationBudgetRequestUi';
import { FillBar } from '../ui';

// Koliko procenata preporuke KF republika ispunjava (REQ-SW-1498, Issue #1120): broj i traka, uz kase i rok ocjene.
function RecommendationFulfilment({ request, detailed = false }) {
  const { percent, label, tone, note } = describeFulfilment(request);
  return (
    <span className="ks-kf-fulfilment" title={detailed ? undefined : note || undefined}>
      <strong className={tone ? `is-${tone}` : ''}>{label}</strong>
      {percent === null ? null : <FillBar ratio={percent / 100} tone={tone} label="Ispunjenje preporuke" />}
      {detailed && note ? <small>{note}</small> : null}
    </span>
  );
}

export default RecommendationFulfilment;
