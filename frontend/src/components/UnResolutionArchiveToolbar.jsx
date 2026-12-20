import { ARCHIVE_GROUPS, ARCHIVE_SORT_OPTIONS } from '../utils/unResolutionArchiveUi';

function UnResolutionArchiveToolbar({ filters, counts, total, typeOptions, onChange, groups = ARCHIVE_GROUPS }) {
  const groupTabs = [{ key: 'all', label: 'Sve', count: total }, ...groups.map((group) => ({
    key: group.key,
    label: group.label,
    count: counts[group.key]
  }))];

  return (
    <div className="un-archive-toolbar">
      <div className="un-archive-tabs" role="group" aria-label="Status rezolucija">
        {groupTabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={filters.group === tab.key}
            className={`un-archive-tab tab-${tab.key}${filters.group === tab.key ? ' is-active' : ''}`}
            disabled={tab.count === 0 && tab.key !== 'all'}
            onClick={() => onChange({ group: tab.key })}
          >
            <span>{tab.label}</span>
            <span className="un-archive-tab-count">{tab.count}</span>
          </button>
        ))}
      </div>

      <div className="un-archive-controls">
        <input
          type="search"
          className="un-archive-search"
          aria-label="Pretraga rezolucija"
          placeholder="Pretraga: broj, naslov, država…"
          value={filters.query}
          onChange={(event) => onChange({ query: event.target.value })}
        />
        <select
          value={filters.type}
          onChange={(event) => onChange({ type: event.target.value })}
          aria-label="Vrsta rezolucije"
        >
          <option value="">Sve vrste</option>
          {typeOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select value={filters.sort} onChange={(event) => onChange({ sort: event.target.value })} aria-label="Redoslijed">
          {ARCHIVE_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default UnResolutionArchiveToolbar;
