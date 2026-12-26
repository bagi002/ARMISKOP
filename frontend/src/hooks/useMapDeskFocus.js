import { useRef } from 'react';

function useMapDeskFocus() {
  const mapRoot = useRef(null);
  const inspector = useRef(null);
  const orderOpener = useRef(null);
  const focusInspector = () => {
    inspector.current?.querySelector('.map-detail')?.focus();
  };
  const focusControl = (control) => {
    mapRoot.current?.querySelector(`[data-map-control="${control}"]`)?.focus();
  };
  const focusOrderOpener = () => {
    if (orderOpener.current?.isConnected && !orderOpener.current.disabled) orderOpener.current.focus();
    else focusInspector();
  };
  const rememberOrderOpener = (element) => { orderOpener.current = element; };
  return { mapRoot, inspector, focusControl, focusInspector, focusOrderOpener, rememberOrderOpener };
}

export default useMapDeskFocus;
