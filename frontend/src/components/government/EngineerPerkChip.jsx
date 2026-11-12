import { ministryColor } from '../../utils/governmentUi';

// Perk inzenjera (REQ-SW-308): naziv, nivo i ministarstvo; opis efekta u tooltipu.
function EngineerPerkChip({ engineer, showMinistry = false }) {
  if (!engineer.perkLabel) return <span className="muted-text">-</span>;
  return (
    <span
      className="gov-perk-badge"
      style={{ '--gov-color': ministryColor(engineer.perkMinistry) }}
      title={`${engineer.perkMinistryLabel}: ${engineer.perkDescription} (na punoj snazi)`}
    >
      {engineer.perkLabel} · {engineer.perkLevel}{showMinistry ? ` · ${engineer.perkMinistryLabel}` : ''}
    </span>
  );
}

export default EngineerPerkChip;
