import { formatRoundedNumber } from '../../utils/displayNumber';

function formatPercent(value) {
  return `${formatRoundedNumber(value)}%`;
}

function BranchSide({ tone, label, side, isRight = false }) {
  return (
    <div className={`ks-army-branch-side${isRight ? ' is-right' : ''}`}>
      <span className="ks-army-branch-label"><i className={tone} aria-hidden="true" />{label}</span>
      <strong>{formatRoundedNumber(side.points)} BP<small>{formatPercent(side.share)}</small></strong>
      {side.incomingPoints > 0 ? (
        <em className="ks-army-branch-next" title={`Poeni sa naručenim: ${formatRoundedNumber(side.plannedPoints)} BP`}>
          sa nar. +{formatRoundedNumber(side.incomingPoints)} ({formatPercent(side.plannedShare)})
        </em>
      ) : null}
    </div>
  );
}

// Odnos snage KoV i RV i PVO na prvoj strani dosijea vojske (REQ-SW-1339, #834).
function ArmyBranchBalanceBar({ balance }) {
  if (!balance) return null;
  const { ground, air, hasIncoming, ratioLabel, plannedRatioLabel } = balance;
  const total = ground.points + air.points;

  return (
    <section className="ks-army-branch-bar" aria-label="Odnos snage KoV i RV i PVO">
      <BranchSide tone="is-ground" label="KoV" side={ground} />
      <BranchSide isRight tone="is-air" label="RV i PVO" side={air} />
      <div className="ks-army-branch-center">
        <div className="ks-army-branch-meter" role="img"
          aria-label={`KoV ${formatPercent(ground.share)}, RV i PVO ${formatPercent(air.share)}`}>
          {total > 0 ? (
            <>
              <span className="is-ground" style={{ width: `${ground.share}%` }} />
              <span className="is-air" style={{ width: `${air.share}%` }} />
            </>
          ) : <span className="is-empty" />}
        </div>
        <div className="ks-army-branch-ratio">
          <span title="Računa se i oprema u Rezervi">Odnos KoV : RV i PVO, sa Rezervom</span>
          <strong>{ratioLabel}</strong>
          {hasIncoming && plannedRatioLabel !== ratioLabel ? (
            <small>sa nar. <b>{plannedRatioLabel}</b></small>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export default ArmyBranchBalanceBar;
