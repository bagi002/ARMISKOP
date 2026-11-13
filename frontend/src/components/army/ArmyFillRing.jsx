import { resolveFillTone } from '../../utils/armyNodeFormationUi';

// Prsten popunjenosti formacije (0-1); koristi zajednicke stilove prstena sa stranice drzave.
function ArmyFillRing({ fillRatio, size = 'md' }) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(fillRatio ?? 0) * 100)));
  return (
    <svg className={`vital-ring army-fill-ring is-${size} ${resolveFillTone(fillRatio)}`} viewBox="0 0 36 36" aria-hidden="true">
      <circle className="vital-ring-track" cx="18" cy="18" r="15.9155" />
      <circle className="vital-ring-arc" cx="18" cy="18" r="15.9155" strokeDasharray={`${percent} ${100 - percent}`} />
    </svg>
  );
}

export default ArmyFillRing;
