const EDITION_MISSING = 'Izdanje Hronike za ovaj potez još nije stiglo.';

// Vijesti iz istog izdanja Hronike: sve što pominje moju državu, pa jedna iz svijeta (REQ-SW-1383).
function ReportNews({ home, world }) {
  return (
    <>
      <section className="tr-plate tr-home" aria-label="Kod nas">
        <h3>Kod nas</h3>
        <div className="tr-scroll">
          {home?.length ? (
            <ul className="tr-list">{home.map((story) => <li key={story.key}><strong>{story.title}</strong><span>{story.body}</span></li>)}</ul>
          ) : <p className="tr-empty">{home ? 'Hronika ovog poteza ne pominje tvoju državu.' : EDITION_MISSING}</p>}
        </div>
      </section>
      <section className="tr-plate" aria-label="Iz svijeta">
        <h3>Iz svijeta</h3>
        {world ? <ul className="tr-list"><li><strong>{world.title}</strong><span>{world.body}</span></li></ul>
          : <p className="tr-empty">{home ? 'U svijetu nije bilo većih događaja.' : EDITION_MISSING}</p>}
      </section>
    </>
  );
}

export default ReportNews;
