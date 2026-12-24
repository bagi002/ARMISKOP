import useDraftStateRemoval from '../../hooks/useDraftStateRemoval';
import StateFieldset from '../StateFieldset';
import MapEditorGeographyNote from './MapEditorGeographyNote';

// Korak "Države" editora (REQ-SW-585): isti unos kao u starom čarobnjaku, bez igrača (igrači se biraju u novoj igri).
// Naslov koraka je u zaglavlju platna.
function MapEditorStatesStep({ draft }) {
  const removeState = useDraftStateRemoval(draft);
  return (
    <div className="states-section me-states">
      <p className="muted-text">Novo polje se pojavljuje automatski nakon popunjavanja prethodne države.</p>
      <MapEditorGeographyNote draft={draft} />
      {draft.states.map((stateDraft, index) => (
        <StateFieldset key={`state-${index}`} index={index} stateDraft={stateDraft}
          onChange={draft.changeState} onDelete={removeState} canDelete={draft.states.length > 1} />
      ))}
    </div>
  );
}

export default MapEditorStatesStep;
