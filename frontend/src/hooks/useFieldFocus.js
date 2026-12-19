import { useEffect } from 'react';
import { fieldElementId } from '../utils/newGameWizardState';

const FOCUSABLE = 'input, select, textarea, button';

// Fokus na prvo neispravno polje čarobnjaka (REQ-SW-952, REQ-SW-961): svaki neuspjeli korak daje nov
// focusRequest, pa se fokus vraća i kad je greška ista. Grupa (npr. dodjela država) fokusira prvu kontrolu.
function useFieldFocus(request) {
  useEffect(() => {
    if (!request?.field) return;
    const element = document.getElementById(fieldElementId(request.field));
    const target = element?.matches(FOCUSABLE) ? element : element?.querySelector(FOCUSABLE);
    target?.focus();
  }, [request]);
}

export default useFieldFocus;
