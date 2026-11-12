import { Link } from 'react-router-dom';
import SidebarIcon from '../SidebarIcon';
import DashCard from './DashCard';

function ActionTile({ icon, label, hint, to, onClick }) {
  const content = (
    <>
      <span className="state-action-icon"><SidebarIcon name={icon} /></span>
      <span className="state-action-text"><strong>{label}</strong><small>{hint}</small></span>
    </>
  );
  return to
    ? <Link to={to} className="state-action-tile">{content}</Link>
    : <button type="button" className="state-action-tile" onClick={onClick}>{content}</button>;
}

// Precice ka upravljanju, vojnom marketu za ovu drzavu, ratovima i UN (REQ-SW-259).
function StateQuickActions({ simulationId, state, canManage, onOpenTab }) {
  const base = `/simulations/${simulationId}`;
  return (
    <DashCard title="Brze akcije" className="state-quick-actions">
      <div className="state-action-grid">
        {canManage ? <ActionTile icon="manage" label="Upravljanje" hint="grupno ulaganje, glavni grad" onClick={() => onOpenTab('manage')} /> : null}
        <ActionTile icon="market" label="Vojni market" hint="naruci naoruzanje" to={`${base}/market?state=${state.id}`} />
        <ActionTile icon="wars" label="Ratovi i bitke" hint="ratovi, bitke i mir" to={`${base}/wars`} />
        <ActionTile icon="un" label="UN" hint="rezolucije, trezor, MMF" to={`${base}/un`} />
      </div>
    </DashCard>
  );
}

export default StateQuickActions;
