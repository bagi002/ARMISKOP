import { useEffect, useRef, useState } from 'react';

const COMMIT_DELAY_MS = 350;

// Boja se prikazuje odmah, a u istoriju ulazi kada korisnik zastane.
function MapColorInput({ value, onCommit, label }) {
  const [draft, setDraft] = useState(value);
  const timerRef = useRef(null);

  useEffect(() => setDraft(value), [value]);
  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleChange = (event) => {
    const next = event.target.value;
    setDraft(next);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onCommit(next), COMMIT_DELAY_MS);
  };

  return (
    <label className="map-color-input" title={label}>
      <span className="map-color-swatch" style={{ background: draft }} />
      <input type="color" value={draft} onChange={handleChange} aria-label={label} />
    </label>
  );
}

export default MapColorInput;
