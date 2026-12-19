import { isCreationStateDraftMeaningful } from '../../utils/simulationCreationUi';
import StateFieldset from '../StateFieldset';
import { useConfirm } from '../ui';

// Korak "Države" editora (REQ-SW-585): isti unos kao u starom čarobnjaku, bez igrača (igrači se biraju u novoj igri);
// uz ručnu geografiju (REQ-SW-594) površina dolazi iz ćelija. Naslov koraka je u zaglavlju platna, a brisanje
// popunjene države traži potvrdu (REQ-SW-1061).
function MapEditorStatesStep({ draft }) {
  const confirm = useConfirm();
  const removeState = async (index) => {
    const state = draft.states[index];
    if (isCreationStateDraftMeaningful(state)) {
      const name = String(state.name ?? '').trim();
      const approved = await confirm({
        title: name ? `Obrisati državu „${name}“?` : 'Obrisati ovu državu?',
        message: draft.geography
          ? 'Država i njeni gradovi se uklanjaju iz nacrta, a njene ćelije postaju more. Mapa u katalogu se ne mijenja dok ne sačuvaš.'
          : 'Država i njeni gradovi se uklanjaju iz nacrta. Mapa u katalogu se ne mijenja dok ne sačuvaš.',
        confirmLabel: 'Obriši državu', tone: 'red'
      });
      if (!approved) return;
    }
    draft.deleteState(index);
  };
  return (
    <div className="states-section me-states">
      <p className="muted-text">Novo polje se pojavljuje automatski nakon popunjavanja prethodne države.</p>
      {draft.geography ? (
        <p className="geo-note" role="note">
          Mapa ima ručnu geografiju: površina svake države je broj njenih ćelija i mijenja se četkom u koraku Raspored
          (polje površine ovdje se ne koristi). Nova država nema ćelija dok joj ih ne dodijeliš; obrisana država ostavlja more.
        </p>
      ) : null}
      {draft.states.map((stateDraft, index) => (
        <StateFieldset key={`state-${index}`} index={index} stateDraft={stateDraft}
          onChange={draft.changeState} onDelete={removeState} canDelete={draft.states.length > 1} />
      ))}
    </div>
  );
}

export default MapEditorStatesStep;
