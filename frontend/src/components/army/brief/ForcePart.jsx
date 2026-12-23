import { formatRoundedNumber } from '../../../utils/displayNumber';
import { LOW_FILL } from '../../../utils/armyReviewUi';
import { pickPlural } from '../../../utils/pluralUi';
import UnitSymbol from '../../units/UnitSymbol';
import { GameButton, SegmentFillBar } from '../../ui';

const typeSymbol = (unitType, color) => ({ unitType: unitType === 'other' ? null : unitType, dominantTypes: [], level: null, color, number: null, isReserveGroup: false, states: {}, fill: null });

// Koga imam (REQ-SW-1418): broj jedinica i ljudi, aktivni i rezervni sastav, pa jedinice po vrsti.
function ForcePart({ force, stateColor, weakUnits, onOpenStructure, onOpenWeakest }) {
  const { unitCount, personnel, active, reserve, moving, types, absent } = force;
  const share = (value) => (personnel > 0 ? (value / personnel) * 100 : 0);
  return (
    <section className="ks-panel ks-army-part" aria-labelledby="pregled-koga">
      <header>
        <h2 id="pregled-koga">Koga imam</h2>
        <GameButton size="small" variant="ghost" onClick={onOpenStructure}>Raspored ›</GameButton>
      </header>
      <dl className="ks-army-sum">
        <div><dd>{formatRoundedNumber(unitCount)}</dd><dt>{pickPlural(unitCount, ['jedinica', 'jedinice', 'jedinica'])}</dt></div>
        <div><dd>{formatRoundedNumber(personnel)}</dd><dt>ljudi</dt></div>
      </dl>
      <div className="ks-army-standing">
        <SegmentFillBar label={`Aktivni sastav ${formatRoundedNumber(active)}, rezervni sastav ${formatRoundedNumber(reserve)} ljudi`}
          segments={[{ key: 'active', width: share(active), className: 'is-active' }, { key: 'reserve', width: share(reserve), className: 'is-reserve' }]} />
        <dl>
          <div className="is-active"><dt>Aktivni sastav</dt><dd>{formatRoundedNumber(active)}</dd></div>
          <div className="is-reserve"><dt>Rezervni sastav{moving > 0 ? <small>u prelazu {formatRoundedNumber(moving)}</small> : null}</dt><dd>{formatRoundedNumber(reserve)}</dd></div>
        </dl>
      </div>
      {types.length ? (
        <table className="ks-army-types">
          <thead><tr><th scope="col">Vrsta</th><th scope="col">Jedinica</th><th scope="col">Ljudi</th></tr></thead>
          <tbody>
            {types.map((type) => (
              <tr key={type.key}>
                <th scope="row"><UnitSymbol spec={typeSymbol(type.key, stateColor)} />{type.label}</th>
                <td><strong>{formatRoundedNumber(type.unitCount)}</strong></td>
                <td>{formatRoundedNumber(type.personnel)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="ks-army-line">Prvu jedinicu praviš na kartici Raspored.</p>}
      {types.length && absent.length ? <p className="ks-army-line"><span>Vojska nema:</span> {absent.join(', ')}</p> : null}
      {weakUnits > 0 ? (
        <footer>
          <p><strong className="is-warn">{formatRoundedNumber(weakUnits)}</strong> {pickPlural(weakUnits, ['jedinica je', 'jedinice su', 'jedinica je'])} ispod {Math.round(LOW_FILL * 100)}% popune.</p>
          <GameButton size="small" onClick={onOpenWeakest}>Pokaži najslabije</GameButton>
        </footer>
      ) : null}
    </section>
  );
}

export default ForcePart;
