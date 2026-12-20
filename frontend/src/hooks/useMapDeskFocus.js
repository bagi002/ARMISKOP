import { useRef } from 'react';

function useMapDeskFocus(enabled) {
  const mapRoot = useRef(null);
  const inspector = useRef(null);
  const orderOpener = useRef(null);
  const focusInspector = () => {
    if (enabled) inspector.current?.querySelector('.map-detail')?.focus();
  };
  const focusControl = (control) => {
    if (enabled) mapRoot.current?.querySelector(`[data-map-control="${control}"]`)?.focus();
  };
  const focusOrderOpener = () => {
    if (!enabled) return;
    if (orderOpener.current?.isConnected && !orderOpener.current.disabled) orderOpener.current.focus();
    else focusInspector();
  };
  const rememberOrderOpener = (element) => { orderOpener.current = element; };
  return { mapRoot, inspector, focusControl, focusInspector, focusOrderOpener, rememberOrderOpener };
}

export default useMapDeskFocus;
