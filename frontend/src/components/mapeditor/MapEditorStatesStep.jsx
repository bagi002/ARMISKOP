import StateFieldset from '../StateFieldset';

// Korak "Drzave" editora (REQ-SW-585): isti unos kao u starom carobnjaku, bez igraca (igraci se biraju u novoj igri);
// uz rucnu geografiju (REQ-SW-594) povrsina dolazi iz celija.
function MapEditorStatesStep({ draft }) {
  return (
    <div className="states-section me-states">
      <div className="states-section-header">
        <h3>Drzave</h3>
        <p className="muted-text">Novo polje se pojavljuje automatski nakon popunjavanja prethodne drzave.</p>
      </div>
      {draft.geography ? (
        <p className="geo-note" role="note">
          Mapa ima rucnu geografiju: povrsina svake drzave je broj njenih celija i mijenja se cetkom u koraku Raspored
          (polje povrsine ovdje se ne koristi). Nova drzava nema celija dok joj ih ne dodijelis; obrisana drzava ostavlja more.
        </p>
      ) : null}
      {draft.states.map((stateDraft, index) => (
        <StateFieldset key={`state-${index}`} index={index} stateDraft={stateDraft}
          onChange={draft.changeState} onDelete={draft.deleteState} canDelete={draft.states.length > 1} />
      ))}
    </div>
  );
}

export default MapEditorStatesStep;
