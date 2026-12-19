import { GameTabs } from './ui';

// Podnavigacija radnih celina kao segmentirana kontrola u zaglavlju taba (REQ-SW-208).
function UnWorkspaceNav({ label, items, activeItem, onSelect, groupId }) {
  const tabs = items.map((item) => ({ ...item, badge: item.count, alert: item.isAttention ? item.hint : undefined }));
  return <GameTabs tabs={tabs} groupId={groupId} label={label} activeKey={activeItem} onChange={onSelect} />;
}

export default UnWorkspaceNav;
