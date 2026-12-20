import { useEffect, useRef } from 'react';
import { GameButton, GamePanel } from '../ui';

// Zajednički raspored biblioteke partija i kataloga scenarija (REQ-SW-960): zaglavlje sa povratkom,
// spisak lijevo i jedan glavni panel desno sa izabranom stavkom.
// `isEmpty` (REQ-SW-1186): kad nestane posljednji red, fokus ide na radnju praznog spiska umjesto da se izgubi.
function LibraryLayout({ id, title, intro, onBack, headAction = null, list, detail, detailLabel, isEmpty = false, desk = false }) {
  const columnRef = useRef(null);
  const Heading = desk ? 'h1' : 'h2';
  useEffect(() => {
    if (isEmpty && document.activeElement === document.body) columnRef.current?.querySelector('a[href], button')?.focus();
  }, [isEmpty]);
  return (
    <section className={`mm-screen mm-library${desk ? ' ks-saved-library' : ''}`} aria-labelledby={id}>
      <header className="mm-screen-head mm-library-head">
        {desk ? <GameButton size="small" onClick={onBack}>Glavni meni</GameButton>
          : <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>}
        <div className="mm-library-heading">
          <Heading id={id}>{title}</Heading>
          {intro ? <p>{intro}</p> : null}
        </div>
        {headAction}
      </header>
      {list || detail ? (
        <div className="mm-library-grid">
          <div ref={columnRef} className="mm-library-column">{list}</div>
          {detail ? <GamePanel as="aside" main className="mm-library-detail" aria-label={detailLabel} aria-live="polite">{detail}</GamePanel> : null}
        </div>
      ) : null}
    </section>
  );
}

export default LibraryLayout;
