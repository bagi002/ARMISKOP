import { Link } from 'react-router-dom';
import useChronicleAutoOpen from '../../hooks/useChronicleAutoOpen';
import ChronicleEditionView from './ChronicleEditionView';

// Izdanje hronike koje iskace posle poteza; zatvaranje ili prelazak na link ga oznacava procitanim.
function ChroniclePopup({ simulationId }) {
  const { edition, close } = useChronicleAutoOpen(simulationId);
  if (!edition) return null;
  return (
    <div className="modal-overlay" role="presentation" onClick={close}>
      <section
        className="panel-card modal-card chronicle-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Hronika sveta"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="chronicle-modal-actions">
          <Link to={`/simulations/${simulationId}/chronicle`} className="button secondary" onClick={close}>
            Arhiva hronike
          </Link>
          <button type="button" className="button ghost" onClick={close}>Zatvori</button>
        </div>
        <ChronicleEditionView edition={edition} simulationId={simulationId} onNavigate={close} />
      </section>
    </div>
  );
}

export default ChroniclePopup;
