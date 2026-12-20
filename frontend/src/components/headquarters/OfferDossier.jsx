import { mailOfferHref } from '../../utils/diplomacyNavigationUi';
import { GameButton, GameModal } from '../ui';

// Red pošte na Središtu: izbor poruke, bez odgovora. Odgovor je u istom dosijeu kao Pregovori (REQ-SW-1291).
function OfferDossier({ simulationId, items, selectedId, missingId, onSelect, onClose }) {
  const selected = items.find((item) => item.id === selectedId) ?? null;
  return (
    <GameModal
      isOpen
      eyebrow="Pošta"
      title="Dolazne ponude"
      onClose={onClose}
      footer={selected ? (
        <div className="hq-offer-actions">
          <GameButton variant="primary" to={mailOfferHref(simulationId, selected)}>Otvori dosije</GameButton>
        </div>
      ) : null}
    >
      {missingId && !selected ? <p className="dispatch-dossier-consequence">Poruka više nije dostupna. Izaberi drugu ponudu ili zatvori poštu.</p> : null}
      {!items.length && !missingId ? <p className="dispatch-dossier-consequence">Nema dolaznih ponuda. Završeni predmeti su u Odnosima.</p> : null}
      {items.length ? (
        <ul className="hq-mail-list">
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
      ) : null}
      {selected ? (
        <dl className="dispatch-dossier-meta">
          <div><dt>Od</dt><dd>{selected.fromName}</dd></div>
          <div><dt>Za</dt><dd>{selected.toName}</dd></div>
          <div><dt>Rok</dt><dd>potez {selected.deadlineTurn}</dd></div>
        </dl>
      ) : null}
      {selected?.summary ? <p className="dispatch-dossier-consequence">{selected.summary}</p> : null}
      {selected ? <p className="dispatch-dossier-consequence">Uslovi i posljedice vide se u dosijeu prije odgovora.</p> : null}
    </GameModal>
  );
}

export default OfferDossier;
