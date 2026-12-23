import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { economyViewSearch, resolveEconomyView, resolveLedgerKind } from '../utils/stateEconomyViewUi';
import { gameTabIds } from '../utils/uiKit';

// Kasa iz koje se plaća stavka obračuna, za prelaz sa stavke na raspodjelu.
const ENTRY_POTS = Object.freeze({ university_upkeep: 'education' });
const DUTY_ITEM_VIEWS = new Set(['upkeep', 'un']);

function patchSearch(current, changes) {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value == null) next.delete(key);
    else next.set(key, value);
  }
  return next;
}

// Kretanje kroz Ekonomiju samo preko adrese (REQ-SW-1387; ranije REQ-SW-1193): kartica (`view`), knjiga (`ledger`),
// izabrana obaveza (`duty`) i povratak na stavku Knjige (`ledgerReturn`). `onSelectPot` bira kasu u raspodjeli.
function useEconomyNavigation({ groupId, isConfederation, viewOptions, desk, onSelectPot }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const ledgerParam = searchParams.get('ledger');
  const viewParam = searchParams.get('view');
  const view = resolveEconomyView(viewParam, isConfederation, { ...viewOptions, ledgerParam });
  const ledgerKind = resolveLedgerKind(ledgerParam, viewParam);
  const [destination, setDestination] = useState(null);
  const [isLedgerRequested, setLedgerRequested] = useState(false);
  const clearLedgerRequest = useCallback(() => setLedgerRequested(false), []);
  const edit = (changes, options = { replace: true }) => setSearchParams((current) => patchSearch(current, changes), options);

  useEffect(() => {
    if (!destination || resolveEconomyView(destination, isConfederation, viewOptions) !== view) return;
    document.getElementById(gameTabIds(groupId, view).tabId)?.focus();
    setDestination(null);
  }, [destination, groupId, isConfederation, view, viewOptions]);

  // Stavka „Za ovaj potez“ navodi kasu koju treba rasporediti (?pot=), pa raspodjela odmah otvara nju (REQ-SW-1401).
  const potParam = searchParams.get('pot');
  useEffect(() => { if (potParam) onSelectPot?.(potParam); }, [onSelectPot, potParam]);

  const openView = (key, ledger, duty) => setSearchParams((current) => {
    const next = economyViewSearch(current, key, ledger ?? (desk && key === 'ledger' ? ledgerKind : undefined));
    if (!desk) return next;
    return patchSearch(next, { ledgerReturn: null, duty, ...(ledger && ledger !== ledgerKind ? { entry: null } : {}) });
  }, { replace: true });
  const goTo = (key, entry) => {
    setDestination(key);
    if (key === 'budgets') onSelectPot(ENTRY_POTS[entry] ?? 'foreign');
    return DUTY_ITEM_VIEWS.has(key) ? entry : null;
  };

  return {
    view,
    viewParam,
    ledgerKind,
    dutyId: searchParams.get('duty'),
    ledgerSelection: { period: searchParams.get('period'), entry: searchParams.get('entry') },
    hasLedgerReturn: searchParams.get('ledgerReturn') === '1' && view !== 'ledger',
    isLedgerRequested,
    clearLedgerRequest,
    openView: (key, ledger) => openView(key, ledger),
    openDeskView: (key, entry) => openView(key, undefined, goTo(key, entry)),
    openLedger: (kind) => {
      setLedgerRequested(true);
      openView(desk ? 'ledger' : 'flow', kind);
    },
    editLedger: (selection) => edit({ view: 'ledger', ...selection }),
    editDuty: edit,
    openRelated: (key) => edit({ view: key, ledger: ledgerKind, ledgerReturn: '1', duty: goTo(key, searchParams.get('entry')) }, undefined)
  };
}

export default useEconomyNavigation;
