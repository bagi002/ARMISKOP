import { useEffect } from 'react';

// Poslije neuspjelog slanja forme fokus ide na prvo neispravno polje (REQ-SW-1051). `attempt` raste sa svakim
// neuspjelim pokušajem, pa se fokus pomjera samo tada, ne pri kucanju.
function useInvalidFocus(formRef, attempt) {
  useEffect(() => {
    if (!attempt) return;
    formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
  }, [attempt]);
}

export default useInvalidFocus;
