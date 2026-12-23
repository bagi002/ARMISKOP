import { listUnitOrders } from '../../utils/mapUnitOrdersUi';

// Dugmad naređenja za izabrane jedinice (REQ-SW-351, REQ-SW-1361); units je stanje iz useMapUnits. onStartOrder dobija dugme i vrstu naređenja.
function MapUnitOrderButtons({ units, disabled = false, onStartOrder, onCancelPending }) {
  const { pending } = units;
  const isBlocked = disabled || units.isBusy;
  return (
    <div className="map-unit-orders">
      {listUnitOrders(units).map(({ type, label, hint }) => (
        <button key={type} type="button" className={pending?.type === type ? 'active' : ''} aria-pressed={pending?.type === type}
          disabled={isBlocked} onClick={(event) => { onStartOrder?.(event.currentTarget, type); units.startOrder(type); }} title={hint}>
          {label}
        </button>
      ))}
      {units.isReserveOnly ? null : (
        <button type="button" disabled={isBlocked} onClick={units.cancelOrders}
          title="Otkaži naređenje: jedinica staje i ostaje bez naređenja.">Otkaži naređenje</button>
      )}
      {pending ? <button type="button" onClick={onCancelPending ?? units.cancelPending} title="Prekini izbor cilja; naređenje se ne daje.">Odustani od cilja</button> : null}
    </div>
  );
}

export default MapUnitOrderButtons;
