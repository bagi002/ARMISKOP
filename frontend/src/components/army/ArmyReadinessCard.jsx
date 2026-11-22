import GamePanel from '../ui/GamePanel';
import { formatUpkeepRateLabel } from '../../utils/armyReadinessUi';
import { formatRoundedNumber } from '../../utils/displayNumber';

const SEGMENTS = [
  { key: 'active', label: 'Aktivno', tone: 'is-active', rule: 'puno odrzavanje, ide u bitke' },
  { key: 'reserve', label: 'Rezerva', tone: 'is-reserve', rule: '5x manje odrzavanje, stari 50% brze; u rezervu 1 potez, iz rezerve 2 poteza' },
  { key: 'formation', label: 'Rezervni sastav', tone: 'is-formation', rule: '3x manje odrzavanje, stari 10% brze, ne ide u bitke; ulazak i aktivacija po 2 poteza' },
  { key: 'transit', label: 'U prebacivanju', tone: 'is-transit', rule: 'odrzava se kao aktivno, ne premesta se i ne ide u bitke' }
];

// Spremnost i odrzavanje: traka po kolicini i tabela grupa sa vidljivim pravilima (REQ-SW-266..268, REQ-SW-271).
function ArmyReadinessCard({ upkeep }) {
  const buckets = SEGMENTS.map((segment) => ({ ...segment, ...(upkeep?.[segment.key] ?? { quantity: 0, upkeep: 0 }) }));
  const total = buckets.reduce((sum, bucket) => sum + Number(bucket.quantity ?? 0), 0);

  return (
    <GamePanel chamfered={false} className="army-card">
      <header className="army-card-head">
        <h2>Spremnost i odrzavanje</h2>
        <strong className="army-card-head-value negative">−{formatRoundedNumber(upkeep?.perTurn ?? 0)} EUR / potez</strong>
      </header>
      <p className="ui-muted army-card-note">Odrzavanje: {formatUpkeepRateLabel()}</p>
      {total > 0 ? (
        <svg className="army-readiness-bar" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="Podela naoruzanja po spremnosti">
          {buckets.map((bucket, index) => <rect key={bucket.key} className={bucket.tone} height="10"
            x={buckets.slice(0, index).reduce((sum, entry) => sum + entry.quantity, 0) / total * 100}
            width={bucket.quantity / total * 100} />)}
        </svg>
      ) : null}
      <ul className="army-readiness-list">
        {buckets.map((bucket) => (
          <li key={bucket.key} className={`${bucket.tone}${bucket.quantity > 0 ? '' : ' is-zero'}`}>
            <i aria-hidden="true" />
            <span className="army-readiness-name">
              <strong>{bucket.label}</strong>
              <small>{bucket.rule}</small>
            </span>
            <span className="army-readiness-qty">{formatRoundedNumber(bucket.quantity)} kom</span>
            <span className="army-readiness-cost">{formatRoundedNumber(bucket.upkeep)} EUR</span>
          </li>
        ))}
      </ul>
    </GamePanel>
  );
}

export default ArmyReadinessCard;
