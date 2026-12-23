import { useEffect, useRef } from 'react';
import { isFreshChange, recallShown, rememberShown } from '../utils/dataMotion';
import { isMotionReduced } from '../utils/motionPreference';

// Prikazani brojevi reda, onako zaokruženi kako ih igrač vidi.
function readNumbers(row) {
  return Array.from(row?.children ?? [])
    .filter((cell) => (cell.getAttribute('class') ?? '').includes('align-right'))
    .map((cell) => cell.textContent);
}

// Red tabele kratko zasvijetli kad se poslije radnje ili poteza promijeni neki njegov prikazan broj (REQ-SW-1414).
// Poredi se tekst, pa promjena koja se ne vidi u zaokruženom broju ne označava red. memoryKey čuva stanje preko poteza.
function useRowFlash(memoryKey) {
  const ref = useRef(null);
  const shown = useRef(undefined);

  useEffect(() => {
    const row = ref.current;
    const numbers = readNumbers(row);
    if (!numbers.length) return;
    const before = shown.current ?? recallShown(memoryKey);
    shown.current = numbers;
    if (before?.length !== numbers.length || numbers.every((text, index) => text === before[index])) return;
    if (!isFreshChange() || isMotionReduced()) return;
    row.removeAttribute('data-changed');
    void row.offsetWidth; // ponovo pokreće animaciju kad se red promijeni dvaput zaredom
    row.setAttribute('data-changed', '');
  });
  useEffect(() => () => rememberShown(memoryKey, shown.current), [memoryKey]);

  return ref;
}

export { readNumbers };
export default useRowFlash;
