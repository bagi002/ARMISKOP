import { useState } from 'react';
import KomandaSymbol from './KomandaSymbol';

// Jedna stavka raspodjele do 100% (REQ-SW-1419): klizač, broj i brava. Broj se primjenjuje čim je u granicama; dok igrač
// kuca vrijednost van granica polje je čuva, a Enter ili izlazak iz polja je vraća na najbližu dozvoljenu.
function ShareSlider({ label, pot, value, limits, isLocked, isDisabled, onMove, onToggleLock, onFocus, inputLabel = `Nacrt za ${label}` }) {
  const [text, setText] = useState(null);
  const isFixed = isDisabled || isLocked;
  const type = (next) => {
    const number = Number(next);
    const isInside = next.trim() !== '' && Number.isInteger(number) && number >= limits.min && number <= limits.max;
    setText(isInside ? null : next);
    if (isInside) onMove(number);
  };
  const settle = () => {
    if (text === null) return;
    setText(null);
    if (text.trim() !== '' && Number.isFinite(Number(text))) onMove(Math.round(Number(text)));
  };
  return (
    <span className="ks-share" data-pot={pot}>
      <input type="range" min="0" max="100" step="1" value={Number(value) || 0} disabled={isFixed} aria-label={`Klizač za ${label}`}
        aria-valuetext={`${value}%`} onFocus={onFocus} onChange={(event) => onMove(Number(event.target.value))} />
      <input type="number" min={limits.min} max={limits.max} step="1" value={text ?? value} disabled={isFixed} aria-label={inputLabel}
        onFocus={onFocus} onChange={(event) => type(event.target.value)} onBlur={settle}
        onKeyDown={(event) => { if (event.key === 'Enter') settle(); }} />
      <button type="button" className="ks-share-lock" aria-pressed={isLocked} disabled={isDisabled} onClick={onToggleLock}
        aria-label={`Zaključaj ${label}`} title={isLocked ? `${label}: zaključano, poravnavanje ga ne dira` : `Zaključaj ${label}, da ga poravnavanje ne dira`}>
        <KomandaSymbol name={isLocked ? 'zakljucano' : 'otkljucano'} />
      </button>
    </span>
  );
}

export default ShareSlider;
