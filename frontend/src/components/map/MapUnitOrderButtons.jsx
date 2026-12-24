import { useEffect, useId, useRef } from 'react';
import useShortcutMode from '../../hooks/useShortcutMode';
import { GAME_DRAWER_SELECTOR, MODAL_DIALOG_SELECTOR } from '../../utils/drawerFocusUi';
import { isTypingEvent } from '../../utils/keyboardTargetUi';
import { arrangeUnitOrders } from '../../utils/mapOrderLocks';
import { formatShortcut, resolveCharacterShortcut } from '../../utils/shortcutPreference';
import KomandaSymbol from '../komanda/KomandaSymbol';

// K, N i G pritišću dugme glavne naredbe, pa prečica i klik idu istim putem i poštuju istu zabranu.
function useOrderKeys(root, primary) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.repeat || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || isTypingEvent(event)) return;
      if (document.querySelector(`${MODAL_DIALOG_SELECTOR}, ${GAME_DRAWER_SELECTOR}`)) return;
      const key = resolveCharacterShortcut(event);
      const order = key ? primary.find((entry) => entry.shortcut === key) : null;
      const button = order ? root.current?.querySelector(`[data-order="${order.type}"]`) : null;
      if (!button) return;
      event.preventDefault();
      button.click();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  });
}

// Dugmad naređenja za izabrane jedinice (REQ-SW-351, REQ-SW-1361, REQ-SW-1436); units je stanje iz useMapUnits.
// onStartOrder dobija dugme i vrstu naređenja. Zaključano dugme ostaje dostupno tastaturi, da bi razlog mogao da se pročita.
function MapUnitOrderButtons({ units, disabled = false, onStartOrder, onCancelPending }) {
  const { pending } = units;
  const root = useRef(null);
  const lockId = useId();
  const mode = useShortcutMode();
  const { primary, secondary, cancelLock } = arrangeUnitOrders(units);
  const isBlocked = disabled || units.isBusy;
  const locks = [...new Set(primary.map((order) => order.lock).filter(Boolean))];
  useOrderKeys(root, primary);

  const start = (event, { type, lock }) => {
    if (lock) return;
    onStartOrder?.(event.currentTarget, type);
    units.startOrder(type);
  };
  const props = (order) => ({
    type: 'button',
    'data-order': order.type,
    'aria-pressed': pending?.type === order.type,
    'aria-disabled': order.lock ? true : undefined,
    'aria-describedby': order.lock && locks.includes(order.lock) ? lockId : undefined,
    disabled: isBlocked,
    title: order.lock ?? order.hint,
    onClick: (event) => start(event, order)
  });
  return (
    <div className="map-unit-command" ref={root}>
      <div className="map-unit-orders is-primary">
        {primary.map((order) => {
          const shortcut = formatShortcut(order.shortcut, mode);
          return (
            <button key={order.type} {...props(order)} className={pending?.type === order.type ? 'active' : ''} aria-keyshortcuts={shortcut?.full}>
              <KomandaSymbol name={order.lock ? 'zakljucano' : order.symbol} />
              <span>{order.label}</span>
              {shortcut ? <kbd aria-hidden="true">{shortcut.short}</kbd> : null}
            </button>
          );
        })}
      </div>
      {locks.length ? <p className="map-unit-lock" id={lockId}>{locks.join(' ')}</p> : null}
      <div className="map-unit-orders is-secondary">
        {secondary.map((order) => (
          <button key={order.type} {...props(order)} className={pending?.type === order.type ? 'active' : ''}>{order.label}</button>
        ))}
        {units.isReserveOnly ? null : (
          <button type="button" disabled={isBlocked} aria-disabled={cancelLock ? true : undefined} onClick={() => { if (!cancelLock) units.cancelOrders(); }}
            title={cancelLock ?? 'Otkaži naređenje: jedinica staje i ostaje bez naređenja.'}>Otkaži naređenje</button>
        )}
        {pending ? <button type="button" onClick={onCancelPending ?? units.cancelPending} title="Prekini izbor cilja; naređenje se ne daje.">Odustani od cilja</button> : null}
      </div>
    </div>
  );
}

export default MapUnitOrderButtons;
