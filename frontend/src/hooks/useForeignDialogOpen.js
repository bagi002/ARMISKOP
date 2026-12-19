import { useEffect, useState } from 'react';

const FOREIGN_DIALOG = '[role="dialog"][aria-modal="true"]:not([data-tutorial-layer])';

// Da li je otvoren modalni sloj koji nije tutorijal (REQ-SW-1090): depeša, hronika, prelaz poteza ili potvrda.
// Tutorijal se tada sklanja da ne prekrije prioritetni događaj i vraća se na isti korak kada se sloj zatvori.
function useForeignDialogOpen(isWatching) {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    if (!isWatching || typeof MutationObserver !== 'function') {
      setOpen(false);
      return undefined;
    }
    const check = () => setOpen(Boolean(document.querySelector(FOREIGN_DIALOG)));
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal', 'role'] });
    return () => observer.disconnect();
  }, [isWatching]);

  return isOpen;
}

export default useForeignDialogOpen;
