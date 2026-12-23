import { useId } from 'react';
import { nextRegistryIndex } from '../../utils/registryKeysUi';
import { DataTable, GameButton, ViewState } from '../ui';

function RegistrySearch({ search }) {
  return (
    <span className="ks-search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L21 21" /></svg>
      <input type="search" value={search.value} placeholder={search.label} aria-label={search.label}
        onChange={(event) => search.onChange(event.target.value)} />
    </span>
  );
}

// Registar Komandnog stola (REQ-SW-1284): naslov, pretraga i filteri iznad udubljene tabele koja sama ima skrol.
// Sortira se zaglavljem kolone (`sort`: key, direction, onChange), a `extra` je spisak rjeđih izbora u redu filtera.
// Tab ulazi samo na izabrani red, a strelice, Home i End mijenjaju izbor. Redove filtrira i sortira roditelj.
// `groups` (key, title, note, extra) dijeli spisak na dijelove prema `row.group`; redovi već stoje tim redom.
// Stanja: `isLoading`, `error` + `onRetry`, `empty` (registar nema podataka) i `onReset` (prazan rezultat izbora).
function Registry({
  title, label = title, columns, rows, rowKey = 'id', selectedKey, onSelect, search, sort, filters, extra, groups,
  isLoading = false, error, onRetry, hasData = true, isEmpty = false, empty, loadingMessage, noMatch, onReset
}) {
  const titleId = useId();
  const keyOf = (row) => row[rowKey];
  const handleKeyDown = (event) => {
    const current = rows.findIndex((row) => String(keyOf(row)) === event.target.dataset?.rowKey);
    const next = current < 0 ? null : nextRegistryIndex(event.key, current, rows.length);
    if (next === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (next === current) return;
    onSelect(rows[next]);
    event.currentTarget.querySelector(`[data-row-key="${keyOf(rows[next])}"]`)?.focus();
  };

  return (
    <section className="ks-plate ks-registry" aria-labelledby={titleId}>
      <div className="ks-registry-head">
        <h2 id={titleId}>{title}</h2>
        {search ? <RegistrySearch search={search} /> : null}
      </div>
      <div className="ks-registry-filters" role={filters ? 'group' : undefined} aria-label={filters ? filters.label ?? 'Filter' : undefined}>
        {filters?.options.map((option) => (
          <button key={option.key} type="button" aria-pressed={option.key === filters.activeKey} onClick={() => filters.onChange(option.key)}>
            {option.label} <b>{option.count}</b>
          </button>
        ))}
        {extra}
      </div>
      <div className="ks-registry-body" onKeyDown={handleKeyDown}>
        <ViewState isLoading={isLoading} error={error} onRetry={onRetry} hasData={hasData} isEmpty={isEmpty} empty={empty} loadingMessage={loadingMessage}>
          {() => (
            <DataTable label={label} columns={columns} rows={rows} groups={groups} rowKey={rowKey} selectedKey={selectedKey} onSelect={onSelect}
              sort={sort} onSortChange={sort?.onChange}
              rowProps={(row) => ({ 'data-row-key': keyOf(row), tabIndex: keyOf(row) === selectedKey ? 0 : -1, style: row.color ? { '--ks-drzava': row.color } : undefined })}
              emptyTitle={noMatch?.title ?? 'Nema rezultata'} emptyMessage={noMatch?.message ?? 'Promijeni pretragu ili filter.'}
              emptyAction={onReset ? <GameButton size="small" onClick={onReset}>Prikaži sve</GameButton> : undefined} />
          )}
        </ViewState>
      </div>
    </section>
  );
}

export default Registry;
