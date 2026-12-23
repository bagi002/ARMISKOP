import { useRef, useState } from 'react';
import { GameButton } from '../ui';

// Privremena debug oznaka otvorene stranice u meniju pauze (REQ-SW-1402, #991). Uklanja se kroz #992.
function PausePageLabel({ pagePath }) {
  const inputRef = useRef(null);
  const [feedback, setFeedback] = useState('');

  const copy = async () => {
    try {
      await globalThis.navigator.clipboard.writeText(pagePath);
      setFeedback('Kopirano.');
    } catch {
      // Bez dozvole ili van localhost-a međuspremnik nije dostupan, pa se oznaka samo izabere.
      inputRef.current?.focus();
      inputRef.current?.select();
      setFeedback('Označeno, pritisni Ctrl+C.');
    }
  };

  if (!pagePath) return null;
  return (
    <div className="gs-page-label">
      <label>
        <span>Oznaka stranice</span>
        <input ref={inputRef} type="text" readOnly value={pagePath} title={pagePath} onFocus={(event) => event.target.select()} />
      </label>
      <GameButton size="small" onClick={copy}>Kopiraj</GameButton>
      <span className="gs-page-label-status" role="status">{feedback}</span>
    </div>
  );
}

export default PausePageLabel;
