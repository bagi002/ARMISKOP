import { formatEur } from '../../utils/cityEconomyUi';
import { EMBASSY_MAX_LEVEL, describeEmbassyBenefit } from '../../utils/embassyUi';
import { GameButton } from '../ui';

// Zgrada ambasade: nivo, ulaganje i sta donosi sljedeci nivo (REQ-SW-652). Korist racuna server (REQ-SW-1391).
function EmbassyBuilding({ record, busy, onInvest }) {
  const { level, upgradeCost, budget } = record;
  const canAfford = upgradeCost !== null && upgradeCost <= budget;
  return (
    <div className="embassy-section">
      <h4>{level ? `Ambasada nivoa ${level} / ${EMBASSY_MAX_LEVEL}` : 'Ambasada nije izgrađena'}</h4>
      <span className="embassy-levels" aria-hidden="true">
        {Array.from({ length: EMBASSY_MAX_LEVEL }, (_, index) => <i key={index} className={index < level ? 'is-built' : ''} />)}
      </span>
      {level ? (
        <p className="ui-muted">Uloženo {formatEur(record.invested)}</p>
      ) : null}
      {describeEmbassyBenefit(record).map((line) => <p key={line} className="embassy-benefit">{line}</p>)}
      {upgradeCost === null ? <p className="ui-muted">Ambasada je na najvećem nivou.</p> : (
        <>
          <GameButton variant={level ? 'secondary' : 'primary'} disabled={busy || !canAfford || Boolean(record.blocker)} onClick={onInvest}>
            {level ? 'Uloži u ambasadu' : 'Izgradi ambasadu'} · {formatEur(upgradeCost)}
          </GameButton>
          <p className={canAfford ? 'ui-muted' : 'embassy-shortage'}>
            Kasa Spoljne obaveze: {formatEur(budget)}{canAfford ? '' : ' (nije dovoljno)'}
          </p>
        </>
      )}
    </div>
  );
}

export default EmbassyBuilding;
