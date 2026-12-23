import { useState } from 'react';
import { remainingLoadingDelay } from '../utils/loadingDelay';

// Stil poruke učitavanja: mjesto je odmah rezervisano, a tekst se otkriva poslije kratkog čekanja (REQ-SW-1420).
function useLoadingDelay() {
  const [style] = useState(() => ({ '--ui-loading-delay': `${remainingLoadingDelay()}ms` }));
  return style;
}

export default useLoadingDelay;
