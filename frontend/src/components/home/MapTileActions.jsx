import { GameButton } from '../ui';
import { resolveMapActions } from '../../utils/mapCatalogUi';

// Akcije plocice mape (REQ-SW-585, REQ-SW-605): primarno Nova igra, sekundarno Uredi / Dupliraj / Obrisi.
function MapTileActions({ map, isBusy, onDuplicate, onDelete }) {
  const actions = resolveMapActions(map);
  return (
    <span className="mm-map-actions">
      {actions.newGamePath ? (
        <GameButton size="small" variant="primary" to={actions.newGamePath} tabIndex={-1}>{actions.newGameLabel}</GameButton>
      ) : null}
      {actions.canEdit ? (
        <GameButton size="small" variant="ghost" to={actions.editPath} tabIndex={-1}>{actions.editLabel}</GameButton>
      ) : null}
      {actions.canDuplicate ? (
        <GameButton size="small" onClick={() => onDuplicate(map)} disabled={isBusy} tabIndex={-1}>Dupliraj</GameButton>
      ) : null}
      {actions.canDelete ? (
        <GameButton size="small" variant="danger" onClick={() => onDelete(map)} disabled={isBusy} tabIndex={-1}>Obrisi</GameButton>
      ) : null}
    </span>
  );
}

export default MapTileActions;
