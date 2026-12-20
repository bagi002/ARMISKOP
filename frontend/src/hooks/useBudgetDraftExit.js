import { useContext, useEffect, useState } from 'react';
import { UNSAFE_NavigationContext, useLocation } from 'react-router-dom';
import { armHistoryExitGuard } from '../utils/historyExitGuard';

// BrowserRouter ne nudi useBlocker. Njegov navigator koristi isti ulaz za klikove i prečice.
function useBudgetDraftExit(isDirty) {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const location = useLocation();
  const [next, setNext] = useState(null);

  useEffect(() => {
    if (!isDirty) {
      setNext(null);
      return undefined;
    }
    const keepsDraft = (path) => path?.pathname === location.pathname && new URLSearchParams(path.search).get('tab') === 'economy';
    const { push, replace } = navigator;
    const protect = (change) => (to, ...args) => {
      const path = typeof to === 'string' ? new URL(to, `https://armiskop.local${location.pathname}`) : to;
      if (keepsDraft(path)) return change.call(navigator, to, ...args);
      setNext(() => () => change.call(navigator, to, ...args));
    };
    navigator.push = protect(push);
    navigator.replace = protect(replace);
    const browserHistory = globalThis.history;
    const historyGuard = Number.isInteger(browserHistory?.state?.idx) ? armHistoryExitGuard({
      isBlocked: () => !keepsDraft(globalThis.location),
      onBlocked: (delta) => setNext(() => () => historyGuard.leave(delta))
    }) : null;
    const beforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    globalThis.addEventListener('beforeunload', beforeUnload);
    return () => {
      navigator.push = push;
      navigator.replace = replace;
      historyGuard?.dispose();
      globalThis.removeEventListener('beforeunload', beforeUnload);
    };
  }, [isDirty, location.pathname, location.key, navigator]);

  return {
    isOpen: Boolean(next),
    cancel: () => setNext(null),
    confirm: () => {
      setNext(null);
      next?.();
    }
  };
}

export default useBudgetDraftExit;
