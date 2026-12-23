import { useMemo, useState } from 'react';
import { issueUnitOrder } from '../../../api/simulationMovementApi';
import { listCitiesByDistance, planFormationGather } from '../../../utils/armyGatherUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { runForGroups } from '../../../utils/mapOrderUi';
import { describeSelectionOrders } from '../../../utils/mapUnitOrdersUi';
import MapUnitOrderButtons from '../../map/MapUnitOrderButtons';
import { GameButton } from '../../ui';
import FieldUnitsNotice from '../task/FieldUnitsNotice';

const MAX_CITY_NAMES = 4;

function describeCities(cities) {
  if (!cities.length) return 'Položaj nije poznat.';
  const rest = cities.length - MAX_CITY_NAMES;
  return `${cities.slice(0, MAX_CITY_NAMES).join(', ')}${rest > 0 ? ` i još ${rest}` : ''}`;
}

// Kretanje izbora (REQ-SW-1361): ista naređenja kao na mapi, slanje u grad po udaljenosti i okupljanje formacije. Rezervni
// sastav je u „Još“ (REQ-SW-1417). onTargetOrder javlja prikazu bez karte da igrač treba da izabere cilj na njoj.
function SelectionPosition({ formations, simulationId, isSaving, onCenter, onTargetOrder = null }) {
  const { mapState: { record }, mapUnits, positions, stateIds, summary } = formations;
  const [cityId, setCityId] = useState('');
  const cities = useMemo(() => listCitiesByDistance(record.cities, stateIds, summary.center, positions), [record.cities, stateIds, summary.center, positions]);
  const ownCities = useMemo(() => (record.cities ?? []).filter((city) => stateIds.has(Number(city.stateId))), [record.cities, stateIds]);
  const active = useMemo(() => summary.units.filter((unit) => unit.zone === 'active'), [summary.units]);
  const nodeById = useMemo(() => new Map(mapUnits.nodes.map((node) => [node.id, node])), [mapUnits.nodes]);
  // Jedinica koja već ide u predloženi grad ne dobija isto naređenje ponovo.
  const gather = useMemo(() => planFormationGather(active, ownCities, positions)
    .filter(({ unitId, cityId: goal }) => Number(nodeById.get(unitId)?.order?.target?.cityId) !== Number(goal)), [active, ownCities, positions, nodeById]);
  const unitNodes = summary.units.map((unit) => nodeById.get(Number(unit.id))).filter(Boolean);
  const isBusy = isSaving || mapUnits.isBusy;
  const canCommand = mapUnits.commandable.length > 0;

  const gatherUnits = () => {
    const orders = new Map(gather.map((entry) => [entry.unitId, entry]));
    return mapUnits.runTask(() => runForGroups(gather.map(({ unitId }) => nodeById.get(unitId)).filter(Boolean),
      (node) => issueUnitOrder(simulationId, node.armyId, node.id, { type: orders.get(node.id).type, targetCityId: orders.get(node.id).cityId })));
  };
  return (
    <section aria-labelledby="formacije-polozaj">
      <header>
        <h3 id="formacije-polozaj">Kretanje</h3>
        {summary.center ? <GameButton size="small" variant="ghost" onClick={onCenter}>Prikaži na karti</GameButton> : null}
      </header>
      <p>{describeCities(summary.cities)}{unitNodes.length ? <small className="ks-formation-orders">{describeSelectionOrders(unitNodes)}</small> : null}</p>
      {canCommand ? (
        <>
          <FieldUnitsNotice formations={formations} simulationId={simulationId} isSaving={isSaving} onlyIds={new Set(active.map((unit) => Number(unit.id)))} />
          <MapUnitOrderButtons units={mapUnits} disabled={isSaving} onStartOrder={(_button, type) => { if (type !== 'hold') onTargetOrder?.(); }} />
          <form className="ks-formation-create" onSubmit={(event) => { event.preventDefault(); mapUnits.issue({ type: mapUnits.isAirOnly ? 'rebase' : 'garrison', targetCityId: Number(cityId) }); }}>
            <select value={cityId} onChange={(event) => setCityId(event.target.value)} aria-label="Grad u koji izbor ide">
              <option value="">Pošalji u grad…</option>
              {cities.map((city) => <option key={city.id} value={city.id}>{city.name}{city.km === null ? '' : ` · ${formatKm(city.km)}`}</option>)}
            </select>
            <GameButton size="small" type="submit" disabled={isBusy || !cityId}>Pošalji</GameButton>
          </form>
          {gather.length ? (
            <div className="ks-formation-gather">
              <GameButton size="small" disabled={isBusy} title="Udaljene jedinice idu u tvoje gradove najbliže sredini izbora, svaka u drugi grad" onClick={gatherUnits}>Okupi jedinice ({gather.length})</GameButton>
              <small>{describeCities(gather.map((entry) => entry.cityName))}</small>
            </div>
          ) : null}
        </>
      ) : <p className="ui-muted">{record.map ? 'Ovim jedinicama trenutno ne možeš izdati naređenje.' : 'Bez karte nema naređenja za kretanje.'}</p>}
      {mapUnits.notice ? <p className="is-warn" role="status">{mapUnits.notice}</p> : null}
      {mapUnits.message ? <p className="is-short" role="alert">{mapUnits.message}</p> : null}
    </section>
  );
}

export default SelectionPosition;
