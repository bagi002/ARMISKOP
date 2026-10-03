import { resolveInitials } from '../utils/unMembersUi';

// Inicijali clanice u krugu; ton oznacava stanje (uskladjena, prekrsaj, kandidat).
function UnAvatar({ name, tone = '', size = 'md' }) {
  return (
    <span className={`un-avatar is-${size}${tone ? ` is-${tone}` : ''}`} aria-hidden="true">
      {resolveInitials(name)}
    </span>
  );
}

export default UnAvatar;
