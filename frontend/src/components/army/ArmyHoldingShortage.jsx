import { buildHoldingShortage } from '../../utils/armyUnitShortageUi';
import { formatRoundedNumber } from '../../utils/displayNumber';

// Koliko cega fali u jedinicama ispod izabranog holdinga, po tipu naoruzanja (REQ-SW-477);
// holdingId null prikazuje manjak cijele vojske (REQ-SW-483).
function ArmyHoldingShortage({ index, holdingId, incomingByNode }) {
  const rows = buildHoldingShortage(index, holdingId, incomingByNode);

  if (rows.length === 0) {
    return <p className="ui-muted army-capacity-note">Jedinicama ispod ovog čvora ne nedostaje naoružanje.</p>;
  }

  return (
    <ul className="army-holding-shortage" aria-label="Manjak naoružanja ispod čvora">
      {rows.map((row) => (
        <li key={row.key}>
          <span className="army-shortage-name">
            <strong>{row.label}</strong>
            <small>jedinica sa manjkom: {row.unitCount}</small>
          </span>
          <span className="army-shortage-missing">nedostaje <b>{formatRoundedNumber(row.missing)}</b></span>
          <span className="army-shortage-cover">
            {row.fromReserve > 0 ? <span className="is-reserve">u Rezervi {formatRoundedNumber(row.fromReserve)}</span> : null}
            {row.arriving > 0 ? <span className="is-arriving">naručeno {formatRoundedNumber(row.arriving)}</span> : null}
            {row.toBuy > 0 ? <span className="is-buy">stvarno fali {formatRoundedNumber(row.toBuy)}</span> : <span className="is-ok">pokriveno</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default ArmyHoldingShortage;
