import { buildHoldingShortage } from '../../utils/armyUnitShortageUi';
import { formatRoundedNumber } from '../../utils/displayNumber';

// Koliko cega fali u jedinicama ispod izabranog holdinga, po tipu naoruzanja (REQ-SW-477);
// holdingId null prikazuje manjak cijele vojske (REQ-SW-483).
function ArmyHoldingShortage({ index, holdingId }) {
  const rows = buildHoldingShortage(index, holdingId);

  if (rows.length === 0) {
    return <p className="muted-text army-capacity-note">Jedinicama ispod ovog cvora ne nedostaje naoruzanje.</p>;
  }

  return (
    <ul className="army-holding-shortage" aria-label="Manjak naoruzanja ispod cvora">
      {rows.map((row) => (
        <li key={row.key}>
          <span className="army-shortage-name">
            <strong>{row.label}</strong>
            <small>jedinica sa manjkom: {row.unitCount}</small>
          </span>
          <span className="army-shortage-missing">nedostaje <b>{formatRoundedNumber(row.missing)}</b></span>
          <span className="army-shortage-cover">
            {row.inReserve > 0 ? <span className="is-reserve">u Rezervi {formatRoundedNumber(row.inReserve)}</span> : null}
            {row.missing > row.inReserve ? <span className="is-buy">nabaviti {formatRoundedNumber(row.missing - row.inReserve)}</span> : <span className="is-ok">Rezerva pokriva</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default ArmyHoldingShortage;
