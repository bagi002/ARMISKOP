import GamePanel from '../ui/GamePanel';
import { formatRoundedNumber } from '../../utils/displayNumber';

// Lak pregled koliko kog naoruzanja fali jedinicama (REQ-SW-465); klik otvara naoruzanje te kategorije.
function ArmyUnitShortageCard({ rows, unitCount, onOpenCategory }) {
  return (
    <GamePanel className="army-card army-shortage-card">
      <header className="army-card-head">
        <h2>Manjak naoružanja u jedinicama</h2>
        <span className="ui-muted">po formacijskim tablicama {formatRoundedNumber(unitCount)} jedinica</span>
      </header>
      {unitCount === 0 ? <p className="ui-muted">Vojska još nema jedinica.</p> : null}
      {unitCount > 0 && rows.length === 0 ? <p className="ui-muted">Sve jedinice su popunjene.</p> : null}
      {rows.length > 0 ? (
        <ul className="army-shortage-list">
          {rows.map((row) => (
            <li key={row.value}>
              <button type="button" onClick={() => onOpenCategory(row.label)} title="Otvori naoružanje ove kategorije">
                <span className="army-shortage-name">
                  <strong>{row.label}</strong>
                  <small>{formatRoundedNumber(row.unitCount)} jedinica</small>
                </span>
                <span className="army-shortage-missing">fali <b>{formatRoundedNumber(row.missing)}</b></span>
                <span className="army-shortage-cover">
                  {row.fromReserve > 0 ? <span className="is-reserve">Rezerva {formatRoundedNumber(row.fromReserve)}</span> : null}
                  {row.arriving > 0 ? <span className="is-arriving">stize {formatRoundedNumber(row.arriving)}</span> : null}
                  {row.toBuy > 0 ? <span className="is-buy">nabaviti {formatRoundedNumber(row.toBuy)}</span> : <span className="is-ok">pokriveno</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {rows.some((row) => row.value === 'small_arms') ? (
        <p className="ui-muted army-card-note">Mjesto za ostalo naoružanje jedinica otvaraju tek vojnici sa puškom, pa se taj manjak vidi kada puške stignu.</p>
      ) : null}
    </GamePanel>
  );
}

export default ArmyUnitShortageCard;
