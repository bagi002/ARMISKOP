import { useCallback, useEffect, useState } from 'react';

const SUCCESS_NOTICE_MS = 6000;

// Obavjestenje o ishodu akcije na stranici vojske: uspjeh nestaje sam, greska ostaje do zatvaranja (REQ-SW-485).
function useArmyNotice() {
  const [notice, setNotice] = useState(null);

  const showNotice = useCallback((tone, text) => {
    setNotice(text ? { id: Date.now(), tone, text } : null);
  }, []);
  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    if (!notice || notice.tone !== 'success') return undefined;
    const timer = setTimeout(() => setNotice((current) => (current?.id === notice.id ? null : current)), SUCCESS_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return { clearNotice, notice, showNotice };
}

export default useArmyNotice;
