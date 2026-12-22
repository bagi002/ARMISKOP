import { EmptyState, LoadingState } from '../../ui';
import FormationMapCanvas from './FormationMapCanvas';

const MESSAGES = Object.freeze({
  none: { title: 'Partija nema mapu', message: 'Sastav i naoružanje se uređuju i bez nje; položaj i udaljenosti nisu dostupni.' },
  error: { title: 'Karta nije učitana', message: 'Sastav i naoružanje se uređuju i bez nje.' }
});

// Karta vojske uz spisak (REQ-SW-1361) i na Karti (REQ-SW-1375). Greška ili partija bez mape ne zaustavlja rad sa spiskom.
function FormationMap({ formations, ...props }) {
  const { status, record, error, reload } = formations.mapState;
  return (
    <section className="ks-panel ks-formation-map" aria-label="Karta rasporeda">
      {record.map ? <FormationMapCanvas formations={formations} {...props} /> : null}
      {status === 'loading' ? <LoadingState message="Učitavanje karte…" /> : null}
      {MESSAGES[status] ? (
        <EmptyState title={MESSAGES[status].title} message={error ? `${error} ${MESSAGES[status].message}` : MESSAGES[status].message}
          action={status === 'error' ? <button type="button" className="ui-button" onClick={reload}>Pokušaj ponovo</button> : null} />
      ) : null}
    </section>
  );
}

export default FormationMap;
