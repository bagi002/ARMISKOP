import { useSyncExternalStore } from 'react';
import { KOMANDA_VIEW, getModuleView, subscribeUiModules } from '../utils/uiModules';

// true kada je za modul izabran Komandni sto; promjena na /dev/ui važi odmah (REQ-SW-1285).
function useUiModule(key) {
  const read = () => getModuleView(key);
  return useSyncExternalStore(subscribeUiModules, read, read) === KOMANDA_VIEW;
}

export default useUiModule;
