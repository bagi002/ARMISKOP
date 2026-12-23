import { useRef } from 'react';
import { balanceShares } from '../../utils/shareBalanceUi';
import { GameButton } from '../ui';

const STEP = 0.01;

// Procenti po nacionalnosti (REQ-SW-644); bez unosa vazi 100% titularna vlasnika grada. Kad se jedna promijeni, ostale se
// poravnaju do 100% istim pravilom kao kase (REQ-SW-1419).
function MapEditorShareEditor({ title, shares, catalog, titularId, onChange }) {
  const anchor = useRef(null);
  if (!shares) {
    return (
      <div className="me-shares">
        <strong>{title}</strong>
        <span className="muted-text">100% titularna vlasnika</span>
        <GameButton size="small" disabled={!catalog.length}
          onClick={() => onChange({ [titularId ?? catalog[0].id]: 100 })}>Zadaj procente</GameButton>
      </div>
    );
  }
  const total = Object.values(shares).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const isValid = Math.abs(total - 100) <= 0.01;
  const unused = catalog.filter((entry) => !Object.hasOwn(shares, entry.id));
  const move = (id, target) => {
    const isSame = anchor.current?.id === id && anchor.current.result === shares;
    const base = isSame ? anchor.current.base : shares;
    const result = target === '' ? { ...shares, [id]: '' } : balanceShares({ base, key: id, target: Number(target), step: STEP }).shares;
    anchor.current = { id, base, result };
    onChange(result);
  };
  // Udio uklonjene nacionalnosti prelazi na ostale.
  const without = (id) => Object.fromEntries(Object.entries(balanceShares({ base: shares, key: id, target: 0, step: STEP }).shares).filter(([key]) => key !== id));
  return (
    <div className="me-shares">
      <strong>{title}</strong>
      {Object.entries(shares).map(([id, value]) => {
        const name = catalog.find((entry) => entry.id === id)?.name ?? id;
        return (
          <label key={id} className="me-share-row">
            <span>{name}</span>
            <input type="number" min="0" max="100" step="0.1" value={value}
              onChange={(event) => move(id, event.target.value)} />
            <GameButton size="small" variant="ghost" aria-label={`Ukloni: ${name}`} disabled={Object.keys(shares).length === 1}
              onClick={() => onChange(without(id))}>×</GameButton>
          </label>
        );
      })}
      {unused.length ? (
        <select className="me-nation-select" value="" aria-label={`Dodaj nacionalnost: ${title}`}
          onChange={(event) => event.target.value && onChange({ ...shares, [event.target.value]: 0 })}>
          <option value="">+ Dodaj nacionalnost</option>
          {unused.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      ) : null}
      <span className={`me-share-total${isValid ? '' : ' is-invalid'}`}>Zbir {Math.round(total * 100) / 100}%</span>
      <GameButton size="small" variant="ghost" onClick={() => onChange(null)}>Vrati na 100% titularnu</GameButton>
    </div>
  );
}

export default MapEditorShareEditor;
