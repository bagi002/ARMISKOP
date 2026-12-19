import { buildContextMenuItems } from '../../utils/mapContextMenuUi';

// Desni klik sa izabranim jedinicama (REQ-SW-351, REQ-SW-540): kopnene "Kreni ovdje" / "Napadni" /
// "Pridruzi se bici"; avijacija (i formacija samo od avijacije) nema "Kreni ovdje" — na svom gradu ili bazi
// "Rebaziraj ovdje"; mjesovita formacija dobija i "Rebaziraj avijaciju ovdje" (REQ-SW-1001).
function MapUnitContextMenu({ menu, ownStateIds, onAction, onClose, airborneOnly = false, hasAir = airborneOnly }) {
  if (!menu) return null;
  const { target, x, y } = menu;
  const items = buildContextMenuItems({ target, ownStateIds, airborneOnly, hasAir });
  if (!items.length) return null;

  return (
    <ul className="map-context-menu" data-ui-variant="stab" style={{ left: x, top: y }} role="menu" onPointerDown={(event) => event.stopPropagation()}>
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" role="menuitem" title={item.hint} onClick={() => { onAction(item.payload); onClose(); }}>{item.label}</button>
        </li>
      ))}
    </ul>
  );
}

export default MapUnitContextMenu;
