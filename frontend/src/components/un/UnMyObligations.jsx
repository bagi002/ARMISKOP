import { formatRoundedCurrency } from '../../utils/displayNumber';
import { formatUnLimitLabel } from '../../utils/simulationUnUi';
import { describeLastingMeasures } from '../../utils/unObligationsUi';
import { listRestrictionChips } from '../../utils/unMembersUi';
import { GameButton } from '../ui';

const count = (value) => Math.round(Number(value) || 0).toLocaleString('sr-RS');

function StateRules({ row, organization, showName, onNavigate }) {
  const restrictions = listRestrictionChips(row);
  const measures = describeLastingMeasures(organization, row.stateId);
  const open = (id) => onNavigate('resolutions', 'active', id);
  return (
    <article className="ks-un-rules">
      <h4>{showName ? row.stateName : 'Pravila koja važe za nas'}<span className={row.violationCount ? 'ks-tone-bad' : 'ks-tone-good'}>
        {row.violationCount ? `Kršimo ${row.violationCount} od ${row.limits.length}` : 'Ništa ne kršimo'}</span></h4>
      <dl>
        <div><dt>UN taksa {Number(row.unTaxPercent ?? 0).toLocaleString('sr-RS')}%</dt><dd>{formatRoundedCurrency(row.estimatedTaxAmount)} / potez</dd></div>
        <div><dt>Kupovina oružja</dt><dd className={restrictions.length ? 'ks-tone-bad' : undefined}>{restrictions.length ? row.marketPurchaseBan ? 'zabranjena' : `zabranjeno: ${restrictions.join(', ')}` : 'bez ograničenja'}</dd></div>
        {Number(row.budgetFine) > 0 ? <div><dt>Kazna</dt><dd className="ks-tone-bad">{formatRoundedCurrency(row.budgetFine)} / potez</dd></div> : null}
      </dl>
      <ul>
        {row.limits.map((limit) => (
          <li key={`${limit.resolutionId}-${limit.limitType}-${limit.category ?? ''}`}>
            <span>{formatUnLimitLabel(limit)}<small>imamo {count(limit.currentValue)}</small></span>
            <strong className={limit.isViolated ? 'ks-tone-bad' : 'ks-tone-good'}>{limit.isViolated ? `Prekršaj: ${count(limit.currentValue - limit.threshold)} previše` : 'Ispunjeno'}</strong>
            <GameButton size="small" title={limit.resolutionTitle} onClick={() => open(limit.resolutionId)}>#{limit.resolutionNumber}</GameButton>
          </li>
        ))}
        {measures.map((measure) => (
          <li key={measure.key}>
            <span>{measure.text}</span><strong className="ks-tone-quiet">Na snazi</strong>
            <GameButton size="small" title={measure.resolutionTitle} onClick={() => open(measure.resolutionId)}>#{measure.resolutionNumber}</GameButton>
          </li>
        ))}
      </ul>
    </article>
  );
}

function JoinUn({ candidates, organization, isBusy, onRequest }) {
  const isAutomatic = organization.memberStates.length <= 2;
  const pending = new Set((organization.membershipRequests ?? []).filter(({ status }) => status === 'pending').map(({ stateId }) => Number(stateId)));
  return candidates.map((state) => (
    <article key={state.stateId} className="ks-un-rules">
      <h4>{state.stateName}<span>nije članica</span></h4>
      <p>Pravila UN-a nas ne obavezuju, ali nemamo glas. {isAutomatic
        ? 'UN ima manje od tri članice, pa se zahtjev usvaja odmah.'
        : `Podnesi zahtjev; za prijem treba ${organization.majorityThreshold} glasova ZA.`}</p>
      {state.admissionDenial ? <p className="ks-tone-bad">{state.admissionDenial}</p> : pending.has(Number(state.stateId)) ? <p className="ks-tone-quiet">Zahtjev je podnesen i čeka glasove članica.</p>
        : <GameButton variant="primary" disabled={isBusy} onClick={() => onRequest(Number(state.stateId))}>Podnesi zahtjev za prijem</GameButton>}
    </article>
  ));
}

// Moje obaveze (REQ-SW-1412): šta za moju članicu važi, da li to krši i koja rezolucija traži; nečlanica vidi kako da pristupi.
function UnMyObligations({ organization, states, owns, isBusy, actions, onNavigate }) {
  const rows = (organization.complianceBoard ?? []).filter(({ stateId }) => owns(stateId));
  const candidates = (organization.nonMemberStates ?? []).filter(({ stateId }) => owns(stateId));
  const known = new Set([...organization.memberStates, ...candidates].map(({ stateId }) => Number(stateId)));
  const blocked = (states ?? []).filter((state) => owns(state.id) && !state.isUnEntity && !known.has(Number(state.id)));
  if (!rows.length && !candidates.length && !blocked.length) return <p className="ks-tone-quiet">Nemaš državu na koju se odnose pravila UN-a.</p>;
  return (
    <>
      {rows.map((row) => <StateRules key={row.stateId} row={row} organization={organization} showName={rows.length > 1} onNavigate={onNavigate} />)}
      <JoinUn candidates={candidates} organization={organization} isBusy={isBusy} onRequest={actions.requestMembership} />
      {blocked.map((state) => (
        <article key={state.id} className="ks-un-rules">
          <h4>{state.name}<span>nije članica</span></h4>
          <p>Zahtjev za prijem je moguć tek kad država ima međunarodno priznatu teritoriju.</p>
        </article>
      ))}
    </>
  );
}

export default UnMyObligations;
