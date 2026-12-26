import { AREA_LEVELS } from '../../../utils/armyTerritoryUi';
import { GameTabs } from '../../ui';

// Čiji se prostor vidi na karti (REQ-SW-1432, REQ-SW-1497): brigade, divizije ili armije, a za RV i PVO i koji rod, sa brojem
// prostora. Nude se samo nivoi i rodovi koje vojska ima. Bataljoni koji nemaju formaciju tog nivoa se biraju jednim klikom.
function FormationLevelTools({ formations, territory, isLocked }) {
  const { selection, territoryView } = formations;
  if (!territory?.levels.length && !(territory?.domains.length > 1)) return null;
  const { domain, domains, level, levels, loose } = territory;
  const looseLabel = AREA_LEVELS.find(({ key }) => key === level)?.loose ?? 'Van formacija';
  return (
    <div className="ks-formation-levels" inert={isLocked ? '' : undefined}>
      <span>Prostor</span>
      {levels.length ? (
        <GameTabs asFilter label="Nivo formacija čiji je prostor prikazan" activeKey={level} onChange={territoryView.setLevel}
          tabs={levels.map(({ key, label }) => ({ key, label, hint: `Pokaži stvarni prostor: ${label.toLowerCase()}` }))} />
      ) : null}
      {domains.length > 1 ? (
        <GameTabs asFilter label="Rod čiji je prostor prikazan" activeKey={domain} onChange={territoryView.setDomain}
          tabs={domains.map(({ key, label, count }) => ({ key, label, badge: count, hint: `${label}: koliko formacija i jedinica drži svoj prostor` }))} />
      ) : null}
      {loose.length ? (
        <button type="button" className="ks-formation-loose" title="Bataljoni bez formacije ovog nivoa; na karti imaju isprekidanu traku. Klik ih bira." onClick={() => selection.replace(loose)}>
          <span aria-hidden="true" />{looseLabel} <strong>{loose.length}</strong>
        </button>
      ) : null}
    </div>
  );
}

export default FormationLevelTools;
