import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useUiStyle } from '../../context/UiStyleContext';
import ConfirmDialog from './ConfirmDialog';

const ConfirmContext = createContext(null);

// Potvrda igre umjesto potvrde pregledaca (REQ-SW-588): `await confirm({ title, message, confirmLabel, tone })` vraca true/false.
// Poruka moze imati vise pasusa odvojenih praznim redom.
function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolver = useRef(null);

  const settle = useCallback((answer) => {
    resolver.current?.(answer);
    resolver.current = null;
    setRequest(null);
  }, []);
  const confirm = useCallback((options) => new Promise((resolve) => {
    resolver.current?.(false);
    resolver.current = resolve;
    setRequest(typeof options === 'string' ? { message: options } : options);
  }), []);
  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      <ConfirmDialog
        isOpen={Boolean(request)}
        title={request?.title ?? 'Potvrda'}
        message={String(request?.message ?? '').split(/\n\s*\n/).map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        confirmLabel={request?.confirmLabel ?? 'Potvrdi'}
        cancelLabel={request?.cancelLabel ?? 'Odustani'}
        tone={request?.tone}
        uiStyle={request?.uiStyle}
        onConfirm={() => settle(true)}
        onCancel={() => settle(false)}
      />
    </ConfirmContext.Provider>
  );
}

// Bez providera (npr. u testu) pada na potvrdu pregledaca, da akcija ne ostane bez potvrde.
// Provider je na korijenu igre, pa stil modula koji trazi potvrdu ide uz sam zahtjev (REQ-SW-1284).
function useConfirm() {
  const context = useContext(ConfirmContext);
  const uiStyle = useUiStyle();
  const ask = context?.confirm;
  const styled = useCallback(
    (options) => ask({ ...(typeof options === 'string' ? { message: options } : options), uiStyle }),
    [ask, uiStyle]
  );
  if (ask) return uiStyle ? styled : ask;
  return async (options) => globalThis.confirm?.(typeof options === 'string' ? options : options.message) ?? false;
}

export { ConfirmProvider, useConfirm };
