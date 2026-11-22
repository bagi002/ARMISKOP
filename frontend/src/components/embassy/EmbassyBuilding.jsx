import { formatEur } from '../../utils/cityEconomyUi';
import { EMBASSY_MAX_LEVEL } from '../../utils/embassyUi';
import { resolveEmbassyMultiplier } from '../../../../shared/diplomacy/index.js';
import { GameButton } from '../ui';

const percentBonus = (multiplier) => `+${Math.round((multiplier - 1) * 100)}%`;

// Zgrada ambasade: nivo, ulaganje i sta donosi sljedeci nivo (REQ-SW-652).
function EmbassyBuilding({ record, busy, onInvest }) {
  const { level, upgradeCost, budget } = record;
  const canAfford = upgradeCost !== null && upgradeCost <= budget;
  return (
    <div className="embassy-section">
      <h4>{level ? `Ambasada nivoa ${level} / ${EMBASSY_MAX_LEVEL}` : 'Ambasada nije izgradjena'}</h4>
      <span className="embassy-levels" aria-hidden="true">
        {Array.from({ length: EMBASSY_MAX_LEVEL }, (_, index) => <i key={index} className={index < level ? 'is-built' : ''} />)}
      </span>
      {level ? (
        <p className="ui-muted">Ucinak svakog diplomate {percentBonus(record.multiplier)} · ulozeno {formatEur(record.invested)}</p>
      ) : null}
      {upgradeCost === null ? <p className="ui-muted">Ambasada je na najvecem nivou.</p> : (
        <>
          <p className="ui-muted">
            Nivo {level + 1}: mjesta za diplomate {level + 1}, ucinak svakog {percentBonus(resolveEmbassyMultiplier(level + 1))}.
          </p>
          <GameButton variant={level ? 'secondary' : 'primary'} disabled={busy || !canAfford || Boolean(record.blocker)} onClick={onInvest}>
            {level ? 'Ulozi u ambasadu' : 'Izgradi ambasadu'} · {formatEur(upgradeCost)}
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
