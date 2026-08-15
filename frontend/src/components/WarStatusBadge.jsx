function WarStatusBadge({ status, activeLabel = 'Aktivan', completedLabel = 'Zavrsen', reason = null }) {
  const isActive = status === 'active';

  return (
    <span className={`war-status-badge ${isActive ? 'active' : 'completed'}`} title={reason ?? undefined}>
      <span className="war-status-dot" aria-hidden="true" />
      {isActive ? activeLabel : completedLabel}
    </span>
  );
}

export default WarStatusBadge;
