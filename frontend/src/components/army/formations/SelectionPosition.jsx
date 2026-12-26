import { describeSelectionOrders } from '../../../utils/mapUnitOrdersUi';
import { GameButton } from '../../ui';
import FieldUnitsNotice from '../task/FieldUnitsNotice';

const MAX_CITY_NAMES = 4;

function describeCities(cities) {
  if (!cities.length) return 'Položaj nije poznat.';
  const rest = cities.length - MAX_CITY_NAMES;
  return `${cities.slice(0, MAX_CITY_NAMES).join(', ')}${rest > 0 ? ` i još ${rest}` : ''}`;
}

// Položaj izbora uz Stablo i Spisak (REQ-SW-1469): gdje su jedinice i šta rade. Naređenja traže kartu, pa su samo na njoj.
// onShow pomjera malu kartu uz Spisak na izbor.
function SelectionPosition({ formations, simulationId, isSaving, onCenter, onShow = null }) {
  const { mapUnits, summary } = formations;
  const ids = new Set(summary.units.map((unit) => Number(unit.id)));
  const nodes = mapUnits.nodes.filter((node) => ids.has(node.id));
  const activeIds = new Set(summary.units.filter((unit) => unit.zone === 'active').map((unit) => Number(unit.id)));
  return (
    <section aria-labelledby="formacije-polozaj">
      <header>
        <h3 id="formacije-polozaj">Položaj</h3>
        {summary.center && onShow ? <GameButton size="small" variant="ghost" onClick={onShow}>Prikaži</GameButton> : null}
        {summary.center ? <GameButton size="small" variant="ghost" title="Kreni, Napadni, Garnizon i prostor formacije" onClick={onCenter}>Naređenja na karti ›</GameButton> : null}
      </header>
      <p>{describeCities(summary.cities)}{nodes.length ? <small className="ks-formation-orders">{describeSelectionOrders(nodes)}</small> : null}</p>
      {mapUnits.commandable.length ? <FieldUnitsNotice formations={formations} simulationId={simulationId} isSaving={isSaving} onlyIds={activeIds} /> : null}
      {mapUnits.notice ? <p className="is-warn" role="status">{mapUnits.notice}</p> : null}
      {mapUnits.message ? <p className="is-short" role="alert">{mapUnits.message}</p> : null}
    </section>
  );
}

export { describeCities };
export default SelectionPosition;
