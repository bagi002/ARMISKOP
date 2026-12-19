import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import UnResolutionArchiveCard from './UnResolutionArchiveCard';
import UnResolutionArchiveToolbar from './UnResolutionArchiveToolbar';
import { EmptyState, GameButton } from './ui';

import {
  ARCHIVE_GROUPS,
  ARCHIVE_SORT_OPTIONS,
  countArchiveGroups,
  filterArchiveResolutions,
  groupArchiveResolutions,
  listArchiveTypeOptions
} from '../utils/unResolutionArchiveUi';

const DEFAULT_FILTERS = Object.freeze({ group: 'all', query: '', type: '', sort: 'newest' });

function ArchiveCardList({ resolutions }) {
  return (
    <div className="un-disclosure-list">
      {resolutions.map((resolution) => (
        <UnResolutionArchiveCard key={resolution.id} resolution={resolution} />
      ))}
    </div>
  );
}

function ArchiveGroupSection({ group }) {
  return (
    <section className={`un-archive-group group-${group.key}`}>
      <header className="un-archive-group-head">
        <h4>
          {group.label} <span className="un-archive-tab-count">{group.resolutions.length}</span>
        </h4>
        <p className="ui-muted">{group.hint}</p>
      </header>
      <ArchiveCardList resolutions={group.resolutions} />
    </section>
  );
}

function UnResolutionArchive({ resolutions }) {
  const [params, setParams] = useSearchParams();
  const group = params.get('archiveGroup');
  const sort = params.get('archiveSort');
  const filters = {
    group: ARCHIVE_GROUPS.some((entry) => entry.key === group) ? group : DEFAULT_FILTERS.group,
    query: params.get('archiveQuery') ?? DEFAULT_FILTERS.query,
    type: params.get('archiveType') ?? DEFAULT_FILTERS.type,
    sort: ARCHIVE_SORT_OPTIONS.some((entry) => entry.value === sort) ? sort : DEFAULT_FILTERS.sort
  };
  const counts = useMemo(() => countArchiveGroups(resolutions), [resolutions]);
  const typeOptions = useMemo(() => listArchiveTypeOptions(resolutions), [resolutions]);
  const visible = filterArchiveResolutions(resolutions, filters);
  const activeGroup = ARCHIVE_GROUPS.find((group) => group.key === filters.group);
  const isFiltered = filters.query.trim() !== '' || filters.type !== '' || filters.group !== 'all';
  const updateFilters = (patch) => setParams((current) => {
    const next = new URLSearchParams(current);
    for (const [key, value] of Object.entries(patch)) {
      const param = `archive${key[0].toUpperCase()}${key.slice(1)}`;
      if (value === DEFAULT_FILTERS[key]) next.delete(param);
      else next.set(param, value);
    }
    return next;
  }, { replace: true });

  if (resolutions.length === 0) {
    return (
      <section className="un-block">
        <header className="un-block-head">
          <h3>Arhiva rezolucija</h3>
        </header>
        <EmptyState title="Arhiva je prazna" message="Završene rezolucije će se pojaviti ovdje." />
      </section>
    );
  }

  return (
    <section className="un-block un-archive">
      <header className="un-block-head">
        <h3>Arhiva rezolucija</h3>
        <p className="ui-muted">
          Trajne rezolucije su na snazi dok ih druga rezolucija ne zamijeni ili ukine. Zamjena postaje nova aktivna
          rezolucija, dok jednokratno ukidanje ostaje usvojeno ali nije aktivno.
        </p>
      </header>

      <UnResolutionArchiveToolbar
        filters={filters}
        counts={counts}
        total={resolutions.length}
        typeOptions={typeOptions}
        onChange={updateFilters}
      />

      {activeGroup ? <p className="un-archive-group-hint ui-muted">{activeGroup.hint}</p> : null}

      {visible.length === 0 ? (
        <div className="un-empty-state">
          <strong>Nema rezolucija za izabrane filtere</strong>
          {isFiltered ? (
            <p>
              <GameButton variant="ghost" onClick={() => updateFilters(DEFAULT_FILTERS)}>
                Prikaži cijelu arhivu
              </GameButton>
            </p>
          ) : null}
        </div>
      ) : filters.group === 'all' ? (
        <div className="un-archive-groups">
          {groupArchiveResolutions(visible).map((group) => (
            <ArchiveGroupSection key={group.key} group={group} />
          ))}
        </div>
      ) : (
        <ArchiveCardList resolutions={visible} />
      )}
    </section>
  );
}

export default UnResolutionArchive;
