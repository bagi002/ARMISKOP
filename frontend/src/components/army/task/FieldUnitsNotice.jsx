import { issueUnitOrder } from '../../../api/simulationMovementApi';
import { runForGroups } from '../../../utils/mapOrderUi';
import { GameButton } from '../../ui';

const MAX_CITIES = 4;

const countLabel = (count) => (count === 1 ? '1 bataljon je' : `${count} bataljona ${count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 10 || count % 100 > 20) ? 'su' : 'je'}`);

function describeTargets(plan) {
  const cities = [...new Set(plan.map((entry) => entry.cityName))];
  const rest = cities.length - MAX_CITIES;
  return `${cities.length === 1 ? 'Najbliži grad' : 'Najbliži gradovi'}: ${cities.slice(0, MAX_CITIES).join(', ')}${rest > 0 ? ` i još ${rest}` : ''}.`;
}

// Bataljoni van grada u miru (REQ-SW-1433). Samo napomena: igrač smije ostaviti bataljon na terenu, a jedno dugme ga šalje u
// grad. onlyIds ograničava napomenu na izbor.
function FieldUnitsNotice({ formations, simulationId, isSaving, onlyIds = null }) {
  const { fieldReturn, mapUnits, selection } = formations;
  const plan = onlyIds ? fieldReturn.filter((entry) => onlyIds.has(entry.id)) : fieldReturn;
  if (!plan.length) return null;
  const sendToCities = () => {
    const cityById = new Map(plan.map((entry) => [entry.id, entry.cityId]));
    return mapUnits.runTask(() => runForGroups(plan.map((entry) => entry.node), (node) => issueUnitOrder(simulationId, node.armyId, node.id, { type: 'garrison', targetCityId: cityById.get(node.id) })));
  };
  return (
    <section className="ks-field-units" aria-label="Bataljoni van grada">
      <p><strong className="is-warn">Mir: {countLabel(plan.length)} van grada.</strong> {describeTargets(plan)}</p>
      <div className="ks-task-buttons">
        <GameButton size="small" disabled={isSaving || mapUnits.isBusy} title="Kreću na kraju poteza. Naređenje možeš otkazati." onClick={sendToCities}>{plan.length === 1 ? 'Pošalji u grad' : 'Pošalji u gradove'}</GameButton>
        {onlyIds ? null : <GameButton size="small" variant="ghost" onClick={() => selection.replace(plan.map((entry) => entry.id))}>{plan.length === 1 ? 'Izaberi ga' : 'Izaberi ih'}</GameButton>}
      </div>
    </section>
  );
}

export default FieldUnitsNotice;
