import { formatRoundedNumber } from '../utils/displayNumber';
import { resolveCategoryUnPurchaseStatus } from '../utils/armyUnPurchaseLimitUi';

function ArmyUnPurchaseLimitNotice({ policy, category, categoryLabel, quantity, stateName }) {
  const status = resolveCategoryUnPurchaseStatus(policy, category, quantity);

  if (status.kind === 'none') {
    return null;
  }

  if (status.kind === 'embargo') {
    return (
      <div className="army-un-limit-notice is-blocked" role="alert">
        <strong>UN embargo</strong>
        <p>
          {status.isMarketBan
            ? `Rezolucije UN zabranjuju državi ${stateName} svaku kupovinu naoružanja sa marketa.`
            : `Rezolucije UN zabranjuju državi ${stateName} kupovinu kategorije ${categoryLabel}.`}
        </p>
      </div>
    );
  }

  const { limit, afterPurchase, willExceed } = status;
  const toneClass = limit.isViolated || willExceed ? 'is-exceeded' : 'is-within';

  return (
    <div className={`army-un-limit-notice ${toneClass}`} role={willExceed ? 'alert' : 'status'}>
      <strong>
        UN limit za kategoriju {categoryLabel}: najviše {formatRoundedNumber(limit.threshold)} kom.
      </strong>
      <dl className="army-un-limit-figures">
        <div><dt>Država sada ima</dt><dd>{formatRoundedNumber(limit.currentValue)}</dd></div>
        <div><dt>Preostalo do limita</dt><dd>{formatRoundedNumber(limit.remaining)}</dd></div>
        <div><dt>Poslije kupovine</dt><dd>{formatRoundedNumber(afterPurchase)}</dd></div>
      </dl>
      <p className="army-un-limit-source">
        {limit.resolutions
          .map((resolution) => `Rezolucija #${resolution.resolutionNumber} "${resolution.resolutionTitle}" (max ${formatRoundedNumber(resolution.threshold)})`)
          .join('; ')}
      </p>
      {willExceed ? (
        <p className="army-un-limit-warning">
          Ova kupovina prelazi limit. Kupovina je dozvoljena, ali prekršen limit aktivira sankcije rezolucije.
        </p>
      ) : null}
      <p className="army-un-limit-hint">Limit se računa zbirno za sve vojske države {stateName}.</p>
    </div>
  );
}

export default ArmyUnPurchaseLimitNotice;
