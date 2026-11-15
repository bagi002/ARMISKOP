import { useEffect } from 'react';
import ArmyNodeHeader from './node/ArmyNodeHeader';

// Iskacuci prozor upravljanja cvorom na kartici Raspored (REQ-SW-502): otvara se desnim klikom na
// karticu u dijagramu i sadrzi zaglavlje cvora sa svim akcijama. Ispod je modala akcija, pa se
// akcija otvara preko njega; zatvara se na ✕, Escape ili klik van prozora.
function ArmyNodePopup({ commandCenter, nodeActions, isSaving, onOpenWeapons, onClose }) {
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div className="army-node-popup-overlay" role="presentation" onClick={onClose}>
      <section className="panel-card army-node-popup" role="dialog" aria-modal="true" aria-label="Upravljanje cvorom"
        onClick={(event) => event.stopPropagation()}>
        <button type="button" className="button ghost army-node-popup-close" onClick={onClose} aria-label="Zatvori">✕</button>
        <ArmyNodeHeader
          commandCenter={commandCenter}
          nodeActions={nodeActions}
          isSaving={isSaving}
          onSelectCategory={(category) => onOpenWeapons({ cat: category })}
          extraAction={(
            <button type="button" className="button ghost" onClick={() => onOpenWeapons()}>Naoruzanje cvora →</button>
          )}
        />
      </section>
    </div>
  );
}

export default ArmyNodePopup;
