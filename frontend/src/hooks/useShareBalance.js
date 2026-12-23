import { useRef, useState } from 'react';
import { balanceShares, describeShareLimit, shareLimits } from '../utils/shareBalanceUi';

// Klizači raspodjele (REQ-SW-1419): zaključane stavke i razlog zbog kojeg je klizač stao. Polazna raspodjela se pamti dok se
// pomjera ista stavka, pa pomjeranje gore pa nazad vraća početno stanje.
function useShareBalance({ values, onChange, minimums = {}, labels = {}, noun = 'kase', hasPool = false }) {
  const [locked, setLocked] = useState(() => new Set());
  const [limit, setLimit] = useState('');
  const anchor = useRef(null);

  const optionsFor = (key) => {
    const isSame = anchor.current?.key === key && anchor.current.result === values;
    return { base: isSame ? anchor.current.base : values, key, minimums, locked, hasPool };
  };
  const move = (key, target) => {
    const options = optionsFor(key);
    const { shares, isLimited } = balanceShares({ ...options, target });
    const next = Object.fromEntries(Object.entries(shares).map(([entry, value]) => [entry, String(value)]));
    anchor.current = { key, base: options.base, result: next };
    const others = Object.keys(values).filter((entry) => entry !== key);
    setLimit(isLimited ? describeShareLimit({ label: labels[key] ?? key, target, ...shareLimits(options), minimum: minimums[key], noun,
      allLocked: !hasPool && others.length > 0 && others.every((entry) => locked.has(entry)) }) : '');
    onChange(next);
  };
  const toggleLock = (key) => {
    anchor.current = null;
    setLimit('');
    setLocked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  return { move, toggleLock, isLocked: (key) => locked.has(key), limitsOf: (key) => shareLimits(optionsFor(key)), limit, clearLimit: () => setLimit('') };
}

export default useShareBalance;
