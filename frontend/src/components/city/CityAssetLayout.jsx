import { useState } from 'react';
import { NEW_ITEM } from '../../hooks/useCityPageSelection';
import { GameButton, GamePanel, GameTabs } from '../ui';
import CityAssetRegister from './CityAssetRegister';

const itemsOfKind = (items, kind) => (kind === 'all' ? items : items.filter((item) => item.kind === kind));

// Zajednički raspored Privrede i Nauke (REQ-SW-1581): uzak spisak i široki detalj. Spisak postoji samo kad ima više od
// jedne stavke. `kinds` su vrste stavki [{ key, label }]; filter se vidi tek kad su u spisku bar dvije vrste, pa razvojne
// kompanije i naučni centri kasnije samo dopune isti spisak.
function CityAssetLayout({ title, summary, actions, note, items, kinds = [], searchLabel, renderList, selected, detailLabel, children }) {
  const [kind, setKind] = useState('all');
  const present = kinds.filter((option) => items.some((item) => item.kind === option.key));
  const withList = items.length > 1;
  const withFilter = withList && present.length > 1;
  const visibleItems = withFilter ? itemsOfKind(items, kind) : items;

  return (
    <GamePanel className="ks-city-asset">
      <div className="ks-city-asset-head">
        <h2>{title}</h2>
        {withList && summary ? summary : null}
        <div className="ks-city-asset-actions">
          {selected.isNew && items.length === 1 ? (
            <GameButton variant="ghost" onClick={() => selected.onSelect(String(items[0].id))}>Nazad na: {items[0].name}</GameButton>
          ) : null}
          {actions}
        </div>
      </div>
      {note}
      <div className={`ks-city-asset-body${withList ? ' has-list' : ''}`}>
        {withList ? (
          <div className="ks-city-asset-list">
            {withFilter ? (
              <GameTabs asFilter label="Vrsta" activeKey={kind} onChange={setKind}
                tabs={[{ key: 'all', label: 'Sve' }, ...present]} />
            ) : null}
            <CityAssetRegister items={visibleItems} label={searchLabel}>{renderList}</CityAssetRegister>
          </div>
        ) : null}
        <div className="asset-detail-slot ks-city-asset-detail" key={selected.item?.id ?? NEW_ITEM} tabIndex={0} role="region" aria-label={detailLabel}>
          {children}
        </div>
      </div>
    </GamePanel>
  );
}

export default CityAssetLayout;
