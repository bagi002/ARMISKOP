import { useEffect, useState } from 'react';

// Vrijednost koja kasni za brzim promjenama (REQ-SW-960): dok igrač strelicama prelazi preko spiska, skupa karta
// pregleda se ne traži za svaku stavku, nego tek za onu na kojoj se izbor zaustavi. Prvi prikaz je odmah.
function useSettledValue(value, delayMs) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (Object.is(settled, value)) return undefined;
    const timer = setTimeout(() => setSettled(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, settled, delayMs]);
  return settled;
}

export default useSettledValue;
