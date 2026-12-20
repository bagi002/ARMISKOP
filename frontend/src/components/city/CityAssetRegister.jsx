import { useState } from 'react';
import { normalizeSearch } from '../../utils/mapEntityList';
import { EmptyState, GameButton } from '../ui';

function CityAssetRegister({ desk, items, label, children }) {
  const [query, setQuery] = useState('');
  const term = desk ? normalizeSearch(query) : '';
  const visible = term ? items.filter(({ name }) => normalizeSearch(name).includes(term)) : items;
  return (
    <div className="asset-master">
      {desk && items.length > 0 ? (
        <div className="ks-city-register-tools">
          <input type="search" aria-label={label} placeholder={label} value={query} onInput={(event) => setQuery(event.currentTarget.value)} />
          {term ? <small role="status">{visible.length} od {items.length}</small> : null}
        </div>
      ) : null}
      {term && !visible.length
        ? <EmptyState title="Nema rezultata" action={<GameButton size="small" onClick={() => setQuery('')}>Očisti pretragu</GameButton>} />
        : children(visible)}
    </div>
  );
}

export default CityAssetRegister;
