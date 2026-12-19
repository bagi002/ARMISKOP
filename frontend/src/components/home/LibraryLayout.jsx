import { GamePanel } from '../ui';

// Zajednički raspored biblioteke partija i kataloga scenarija (REQ-SW-960): zaglavlje sa povratkom,
// spisak lijevo i jedan glavni panel desno sa izabranom stavkom.
function LibraryLayout({ id, title, intro, onBack, headAction = null, list, detail, detailLabel }) {
  return (
    <section className="mm-screen mm-library" aria-labelledby={id}>
      <header className="mm-screen-head mm-library-head">
        <button type="button" className="mm-back" onClick={onBack}>‹ Nazad</button>
        <div className="mm-library-heading">
          <h2 id={id}>{title}</h2>
          {intro ? <p>{intro}</p> : null}
        </div>
        {headAction}
      </header>
      {list || detail ? (
        <div className="mm-library-grid">
          <div className="mm-library-column">{list}</div>
          {detail ? <GamePanel as="aside" main className="mm-library-detail" aria-label={detailLabel} aria-live="polite">{detail}</GamePanel> : null}
        </div>
      ) : null}
    </section>
  );
}

export default LibraryLayout;
