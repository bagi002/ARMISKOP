import { useMemo, useState } from 'react';
import { categoryLabelByValue, formatUnEntityOptionLabel, formatUnInGameDate, resolveUnEntityTypeLabel } from '../utils/simulationUnUi';

function formatRestrictionSummary(restrictions) {
  const items = [];

  if (restrictions.marketPurchaseBan) {
    items.push('zabrana kupovine sa marketa');
  }

  if ((restrictions.blockedCategories ?? []).length > 0) {
    const categoryLabels = restrictions.blockedCategories.map((categoryValue) => categoryLabelByValue[categoryValue] ?? categoryValue);
    items.push(`zabrana kategorija: ${categoryLabels.join(', ')}`);
  }

  if (restrictions.unTaxPercent !== null && restrictions.unTaxPercent !== undefined) {
    items.push(`UN procenat: ${Number(restrictions.unTaxPercent).toLocaleString('sr-RS')}%`);
  }

  return items.length > 0 ? items.join(' | ') : 'Nema dodatnih ogranicenja.';
}

function formatCondition(condition) {
  if (!condition?.type) {
    return 'Bez uslova';
  }

  if (condition.type === 'army_points_max') {
    return `Ako poeni vojske predju ${Number(condition.threshold).toLocaleString('sr-RS')}`;
  }

  if (condition.type === 'territory_max') {
    return `Ako teritorija predje ${Number(condition.threshold).toLocaleString('sr-RS')} km^2`;
  }

  if (condition.type === 'category_quantity_max') {
    const categoryLabel = categoryLabelByValue[condition.category] ?? condition.category;
    return `Ako kolicina u kategoriji "${categoryLabel}" predje ${Number(condition.threshold).toLocaleString('sr-RS')}`;
  }

  return 'Uslov nije definisan.';
}

function UnResolutionsPanel({
  resolutions,
  memberStates,
  isSubmittingResolutionAction,
  resolutionError,
  resolutionMessage,
  onVoteResolution
}) {
  const [voterByResolutionId, setVoterByResolutionId] = useState({});
  const pendingResolutions = useMemo(
    () => (resolutions ?? []).filter((resolution) => resolution.status === 'pending'),
    [resolutions]
  );
  const decidedResolutions = useMemo(
    () => (resolutions ?? []).filter((resolution) => resolution.status !== 'pending').slice(0, 12),
    [resolutions]
  );
  const resolveEntityLabel = (stateOption) => formatUnEntityOptionLabel(stateOption) || stateOption.stateName;

  return (
    <section className="panel-card un-resolutions-card">
      <div className="un-panel-header">
        <h2>Glasanje o rezolucijama</h2>
        <p className="muted-text">Rezolucije su obavezujuce za clanice UN kada budu usvojene.</p>
      </div>

      {resolutionError ? <p className="form-message error">{resolutionError}</p> : null}
      {resolutionMessage ? <p className="form-message success">{resolutionMessage}</p> : null}

      <div className="un-resolution-list">
        <h3>Rezolucije na glasanju</h3>
        {pendingResolutions.length > 0 ? (
          pendingResolutions.map((resolution) => (
            <article key={resolution.id} className="un-resolution-item">
              <div className="un-resolution-header">
                <strong>
                  #{resolution.resolutionNumber} - {resolution.title}
                </strong>
                <span className="muted-text">
                  Za: {resolution.yesVotes} | Protiv: {resolution.noVotes}
                </span>
              </div>
              <p>{resolution.description}</p>
              <div className="un-resolution-tags">
                <span className={`un-type-badge ${resolution.proposerIsConfederation ? 'confederation' : 'state'}`}>
                  Predlagac: {resolveUnEntityTypeLabel(resolution.proposerIsConfederation)}
                </span>
                <span className="un-status-badge pending">
                  Opseg: {resolution.targetScope === 'global' ? 'Globalno' : 'Specificna clanica'}
                </span>
              </div>
              <p className="muted-text">Predlagac: {resolution.proposerStateName}</p>
              {resolution.targetScope === 'state' && resolution.targetStateName ? (
                <p className="muted-text">
                  Ciljna clanica: {resolution.targetStateName}{' '}
                  <span className={`un-type-badge ${resolution.targetStateIsConfederation ? 'confederation' : 'state'}`}>
                    {resolveUnEntityTypeLabel(resolution.targetStateIsConfederation)}
                  </span>
                </p>
              ) : null}
              <p className="muted-text">Osnovna pravila: {formatRestrictionSummary(resolution.baseRestrictions)}</p>
              <p className="muted-text">Uslov: {formatCondition(resolution.condition)}</p>
              <p className="muted-text">Dodatna pravila: {formatRestrictionSummary(resolution.conditionalRestrictions)}</p>
              <div className="un-resolution-actions">
                <select
                  value={voterByResolutionId[resolution.id] ?? ''}
                  onChange={(event) =>
                    setVoterByResolutionId((previous) => ({
                      ...previous,
                      [resolution.id]: event.target.value
                    }))
                  }
                >
                  <option value="">Glasaj kao...</option>
                  {memberStates.map((memberState) => (
                    <option key={memberState.stateId} value={memberState.stateId}>
                      {resolveEntityLabel(memberState)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="button secondary"
                  disabled={isSubmittingResolutionAction || !voterByResolutionId[resolution.id]}
                  onClick={() => onVoteResolution(resolution.id, Number(voterByResolutionId[resolution.id]), 'yes')}
                >
                  Glas ZA
                </button>
                <button
                  type="button"
                  className="button ghost"
                  disabled={isSubmittingResolutionAction || !voterByResolutionId[resolution.id]}
                  onClick={() => onVoteResolution(resolution.id, Number(voterByResolutionId[resolution.id]), 'no')}
                >
                  Glas PROTIV
                </button>
              </div>
            </article>
          ))
        ) : (
          <p className="muted-text">Nema aktivnih rezolucija na glasanju.</p>
        )}
      </div>

      <div className="un-resolution-list">
        <h3>Nedavno zavrsene rezolucije</h3>
        {decidedResolutions.length > 0 ? (
          decidedResolutions.map((resolution) => (
            <article key={resolution.id} className="un-resolution-item decided">
              <div className="un-resolution-header">
                <strong>
                  #{resolution.resolutionNumber} - {resolution.title}
                </strong>
                <span className={`un-status-badge ${resolution.status}`}>{resolution.status === 'adopted' ? 'Usvojena' : 'Odbijena'}</span>
              </div>
              <p className="muted-text">Predlagac: {resolution.proposerStateName}</p>
              <p className="muted-text">Razresena: {formatUnInGameDate(resolution.decidedYear, resolution.decidedMonth)}</p>
            </article>
          ))
        ) : (
          <p className="muted-text">Nema zavrsenih rezolucija.</p>
        )}
      </div>
    </section>
  );
}

export default UnResolutionsPanel;
