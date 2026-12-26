import { useMemo, useState } from 'react';
import { issueUnitOrder } from '../../../api/simulationMovementApi';
import { listCitiesByDistance, planFormationGather } from '../../../utils/armyGatherUi';
import { formatKm } from '../../../utils/armyFormationPositionsUi';
import { runForGroups } from '../../../utils/mapOrderUi';
import { describeSelectionOrders } from '../../../utils/mapUnitOrdersUi';
import MapUnitOrderButtons from '../../map/MapUnitOrderButtons';
import { GameButton } from '../../ui';
import FieldUnitsNotice from '../task/FieldUnitsNotice';
import { describeCities } from './SelectionPosition';

const CITY_ORDERS = new Set(['garrison', 'rebase']);

// Šta igrač sada treba da uradi: izabere naređenje, pa njegov cilj na karti ili grad u spisku.
function describeStep({ hint, pending }) {
  if (!pending) return 'Izaberi naređenje, pa klikni cilj na karti.';
  return CITY_ORDERS.has(pending.type) ? `${hint} Možeš ga izabrati i u spisku ispod.` : hint;
}

// Naređenja izbora na Karti (REQ-SW-1361, REQ-SW-1470): ista kao na mapi, na vrhu ploče i sa uputstvom za sljedeći korak, pa
// slanje u grad po udaljenosti i okupljanje formacije.
function SelectionOrders({ formations, simulationId, isSaving, onCenter }) {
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
  const isCityStep = CITY_ORDERS.has(mapUnits.pending?.type);

  const gatherUnits = () => {
    const orders = new Map(gather.map((entry) => [entry.unitId, entry]));
    return mapUnits.runTask(() => runForGroups(gather.map(({ unitId }) => nodeById.get(unitId)).filter(Boolean),
      (node) => issueUnitOrder(simulationId, node.armyId, node.id, { type: orders.get(node.id).type, targetCityId: orders.get(node.id).cityId })));
  };
  return (
    <section aria-labelledby="formacije-naredjenja">
      <header>
        <h3 id="formacije-naredjenja">Naređenja</h3>
        {summary.center ? <GameButton size="small" variant="ghost" onClick={onCenter}>Prikaži na karti</GameButton> : null}
      </header>
      <p>{describeCities(summary.cities)}{unitNodes.length ? <small className="ks-formation-orders">{describeSelectionOrders(unitNodes)}</small> : null}</p>
      {canCommand ? (
        <>
          <FieldUnitsNotice formations={formations} simulationId={simulationId} isSaving={isSaving} onlyIds={new Set(active.map((unit) => Number(unit.id)))} />
          <MapUnitOrderButtons units={mapUnits} disabled={isSaving} />
          <p className={`ks-order-step${mapUnits.pending ? ' is-active' : ''}`} role="status">{describeStep(mapUnits)}</p>
          <form className={`ks-formation-create${isCityStep ? ' is-active' : ''}`} onSubmit={(event) => { event.preventDefault(); mapUnits.issue({ type: mapUnits.isAirOnly ? 'rebase' : 'garrison', targetCityId: Number(cityId) }); }}>
            <select value={cityId} onChange={(event) => setCityId(event.target.value)} aria-label="Grad u koji izbor ide">
              <option value="">{mapUnits.isAirOnly ? 'Baza u gradu…' : 'Garnizon u gradu…'}</option>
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

export default SelectionOrders;
