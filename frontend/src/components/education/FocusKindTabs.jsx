import { GameTabs } from '../ui';

const FOCUS_KINDS = Object.freeze([{ key: 'skills', label: 'Vještine' }, { key: 'professions', label: 'Struke' }]);

// Dva usmjerenja univerziteta na istom mjestu, bez dodatne visine ekrana (REQ-SW-1591).
function FocusKindTabs({ kind, onChange }) {
  return <GameTabs asFilter tabs={FOCUS_KINDS} activeKey={kind} onChange={onChange} label="Šta usmjeravaš" />;
}

export default FocusKindTabs;
