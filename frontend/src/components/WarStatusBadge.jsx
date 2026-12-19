import { Chip } from './ui';

// Status rata ili bitke kao tekst uz boju (REQ-SW-958): aktivan/u toku crveno, završen neutralno; razlog u opisu.
function WarStatusBadge({ status, activeLabel = 'Aktivan', completedLabel = 'Završen', reason = null }) {
  const isActive = status === 'active';
  return (
    <Chip tone={isActive ? 'red' : 'neutral'} className="war-status-badge" title={reason ?? undefined}>
      {isActive ? activeLabel : completedLabel}
    </Chip>
  );
}

export default WarStatusBadge;
