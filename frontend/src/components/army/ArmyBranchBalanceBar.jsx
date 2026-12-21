import { formatRoundedNumber } from '../../utils/displayNumber';

function formatPercent(value) {
  return `${formatRoundedNumber(value)}%`;
}

// Odnos snage KoV i RV i PVO na prvoj strani dosijea vojske (REQ-SW-1339, #834).
function ArmyBranchBalanceBar({ balance }) {
  if (!balance) return null;
  const { ground, air, hasIncoming, ratioLabel, plannedRatioLabel } = balance;
  const total = ground.points + air.points;
  const groundWidth = total > 0 ? ground.share : 50;
  const airWidth = total > 0 ? air.share : 50;

  return (
    <section className="ks-army-branch-bar" aria-label="Odnos snage KoV i RV i PVO">
      <div className="ks-army-branch-side">
        <span className="ks-army-branch-label"><i className="is-ground" aria-hidden="true" />KoV</span>
        <strong>{formatRoundedNumber(ground.points)} BP</strong>
        <small>{formatPercent(ground.share)}</small>
        {ground.incomingPoints > 0 ? (
          <em className="ks-army-branch-next" title={`Poeni sa naručenim: ${formatRoundedNumber(ground.plannedPoints)} BP`}>
            sa nar. +{formatRoundedNumber(ground.incomingPoints)} ({formatPercent(ground.plannedShare)})
          </em>
        ) : null}
      </div>

      <div className="ks-army-branch-center">
        <div className="ks-army-branch-meter" role="img"
          aria-label={`KoV ${formatPercent(ground.share)}, RV i PVO ${formatPercent(air.share)}`}>
          {total > 0 ? (
            <>
              <span className="is-ground" style={{ width: `${groundWidth}%` }} />
              <span className="is-air" style={{ width: `${airWidth}%` }} />
            </>
          ) : <span className="is-empty" />}
        </div>
        <div className="ks-army-branch-ratio">
          <span>Odnos KoV : RV i PVO</span>
          <strong>{ratioLabel}</strong>
          {hasIncoming && plannedRatioLabel !== ratioLabel ? (
            <small>sa nar. <b>{plannedRatioLabel}</b></small>
          ) : null}
        </div>
      </div>

      <div className="ks-army-branch-side is-right">
        {air.incomingPoints > 0 ? (
          <em className="ks-army-branch-next" title={`Poeni sa naručenim: ${formatRoundedNumber(air.plannedPoints)} BP`}>
            sa nar. +{formatRoundedNumber(air.incomingPoints)} ({formatPercent(air.plannedShare)})
          </em>
        ) : null}
        <small>{formatPercent(air.share)}</small>
        <strong>{formatRoundedNumber(air.points)} BP</strong>
        <span className="ks-army-branch-label">RV i PVO<i className="is-air" aria-hidden="true" /></span>
      </div>
    </section>
  );
}

export default ArmyBranchBalanceBar;
