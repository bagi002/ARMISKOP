import useUiModule from '../../hooks/useUiModule';
import { mailOfferHref } from '../../utils/diplomacyNavigationUi';
import { EmptyState, GameButton, GameModal } from '../ui';

// Red pošte na Središtu: izbor poruke, bez odgovora. Odgovor je u istom dosijeu kao Pregovori (REQ-SW-1291).
function OfferDossier({ simulationId, items, selectedId, missingId, onSelect, onClose }) {
  const desk = useUiModule('relations');
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const preview = selected?.type === 'unification'
    ? 'Država koja se pripaja prestaje da postoji.'
    : selected?.summary;

  return (
    <GameModal
      isOpen
      eyebrow="Pošta"
      title="Dolazne ponude"
      size={items.length ? 'wide' : undefined}
      uiStyle={desk ? 'komanda' : undefined}
      onClose={onClose}
      footer={selected ? (
        <GameButton variant="primary" to={mailOfferHref(simulationId, selected)}>Otvori dosije</GameButton>
      ) : null}
    >
      {missingId && !selected ? (
        <EmptyState title="Poruka više nije dostupna"
          message={items.length ? 'Izaberi drugu ponudu.' : 'Završeni predmeti su u Odnosima.'} announce />
      ) : null}
      {!items.length && !missingId ? (
        <EmptyState title="Nema dolaznih ponuda" message="Završeni predmeti su u Odnosima." />
      ) : null}
      {items.length ? (
        <div className="hq-mail-workspace">
          <ul className={desk ? 'hq-mail-list ks-talk-rows' : 'hq-mail-list'}>
            {items.map((item) => (
              <li key={item.id}>
                <button type="button" aria-current={item.id === selectedId ? 'true' : undefined} onClick={() => onSelect(item.id)}>
                  <strong>{item.title}</strong>
                  <span>{item.fromName} → {item.toName}</span>
                  <small>Rok: potez {item.deadlineTurn}</small>
                </button>
              </li>
            ))}
          </ul>
          {preview ? (
            <div className="hq-mail-preview">
              <h3>Sažetak</h3>
              <p>{preview}</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </GameModal>
  );
}

export default OfferDossier;
