import UnRuleList from './UnRuleList';
import { describeWarMandate } from '../utils/simulationUnUi';
import { describeUnMeasure } from '../utils/simulationUnMeasureUi';
import { describePeacekeepingMission } from '../utils/simulationUnPeacekeepingUi';

function describeSupersedes(resolution) {
  const targets = (resolution.supersedes ?? []).map((target) => `#${target.resolutionNumber} · ${target.title}`).join('; ');
  if (!targets) return '';
  const verb = resolution.resolutionKind === 'repeal' ? 'ukida' : 'mijenja';
  if (resolution.status === 'adopted') return resolution.resolutionKind === 'repeal' ? `Ukinula je: ${targets}` : `Izmijenila je: ${targets}`;
  if (resolution.status === 'rejected') return `Odbijeni predlog (${verb}): ${targets}`;
  return `Predlog ${verb}: ${targets}`;
}

// Rezolucija = vrsta i veze ka ranijim rezolucijama + lista odredbi (REQ-SW-203).
function UnResolutionSummary({ resolution }) {
  const supersededByLabel = resolution.revokedByResolutionKind === 'amendment' ? 'Izmijenjena rezolucijom' : 'Stavljena van snage rezolucijom';
  const supersedesText = describeSupersedes(resolution);
  const hasRules = resolution.rules.length > 0;

  return (
    <div className="un-resolution-summary">
      {supersedesText ? <p className="ui-muted">{supersedesText}</p> : null}
      <p>{resolution.description}</p>
      {resolution.revokedByResolutionNumber ? (
        <p className="ui-muted">
          {supersededByLabel} #{resolution.revokedByResolutionNumber} · {resolution.revokedByResolutionTitle}
        </p>
      ) : null}
      {hasRules ? <h5 className="un-summary-heading">Trajna pravila</h5> : null}
      <UnRuleList rules={resolution.rules} emptyText="" />
      {resolution.measures?.length ? <h5 className="un-summary-heading">Mjere</h5> : null}
      {(resolution.measures ?? []).map((measure) => (
        <p key={measure.id} className="un-summary-line">{describeUnMeasure(measure)}</p>
      ))}
      {resolution.warMandate ? <h5 className="un-summary-heading">Mandat UN vojske</h5> : null}
      {resolution.warMandate ? <p className="un-summary-line">{describeWarMandate(resolution.warMandate)}</p> : null}
      {resolution.peacekeepingMission ? <h5 className="un-summary-heading">Mirovna misija</h5> : null}
      {resolution.peacekeepingMission ? (
        <p className="un-summary-line">{describePeacekeepingMission(resolution.peacekeepingMission)}</p>
      ) : null}
      {resolution.resolutionKind !== 'repeal' && !hasRules && !resolution.measures?.length
        && !resolution.warMandate && !resolution.peacekeepingMission ? (
        <p className="ui-muted">Rezolucija nema odredbi.</p>
      ) : null}
    </div>
  );
}

export default UnResolutionSummary;
