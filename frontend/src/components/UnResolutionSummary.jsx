import UnRuleList from './UnRuleList';
import { describeWarMandate } from '../utils/simulationUnUi';
import { describeUnMeasure } from '../utils/simulationUnMeasureUi';

function resolveTargetLabel(resolution) {
  return resolution.targetScope === 'state' ? `Odnosi se na: ${resolution.targetStateName}` : 'Odnosi se na sve clanice';
}

function resolveRepealTargetLabel(resolution) {
  const target = `rezoluciju #${resolution.repealsResolutionNumber} · ${resolution.repealsResolutionTitle}`;

  if (resolution.status === 'adopted') {
    return `Ukinula je ${target}`;
  }

  if (resolution.status === 'rejected') {
    return `Odbijeni predlog za ukidanje: ${target}`;
  }

  return `Predlaze ukidanje: ${target}`;
}

function resolveReplacementTargetLabel(resolution) {
  const target = `rezoluciju #${resolution.replacesResolutionNumber} · ${resolution.replacesResolutionTitle}`;

  if (resolution.status === 'adopted') {
    return `Zamenila je ${target}`;
  }

  if (resolution.status === 'rejected') {
    return `Odbijeni predlog zamene: ${target}`;
  }

  return `Predlaze zamenu: ${target}`;
}

function UnResolutionSummary({ resolution }) {
  const isRepeal = resolution.resolutionType === 'repeal';
  const isReplacement = resolution.resolutionType === 'replacement';
  const isWarMandate = resolution.resolutionType === 'war_mandate';
  const supersededByLabel = resolution.revokedByResolutionType === 'replacement'
    ? 'Zamenjena rezolucijom'
    : 'Stavljena van snage rezolucijom';

  return (
    <div className="un-resolution-summary">
      <p className="muted-text">
        {isRepeal
          ? resolveRepealTargetLabel(resolution)
          : isWarMandate
            ? describeWarMandate(resolution.warMandate)
            : resolution.measure
            ? describeUnMeasure(resolution.measure)
            : isReplacement
            ? resolveReplacementTargetLabel(resolution)
            : resolveTargetLabel(resolution)}
      </p>
      <p>{resolution.description}</p>
      {resolution.revokedByResolutionNumber ? (
        <p className="muted-text">
          {supersededByLabel} #{resolution.revokedByResolutionNumber} · {resolution.revokedByResolutionTitle}
        </p>
      ) : null}
      {!isRepeal && !isWarMandate && !resolution.measure ? (
        <UnRuleList rules={resolution.rules} emptyText="Rezolucija nema trajne mere." />
      ) : null}
    </div>
  );
}

export default UnResolutionSummary;
