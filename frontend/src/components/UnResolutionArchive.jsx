import { useMemo, useState } from 'react';
import UnResolutionArchiveCard from './UnResolutionArchiveCard';
import UnResolutionArchiveToolbar from './UnResolutionArchiveToolbar';
import { GameButton } from './ui';

import {
  ARCHIVE_GROUPS,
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
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const counts = useMemo(() => countArchiveGroups(resolutions), [resolutions]);
  const typeOptions = useMemo(() => listArchiveTypeOptions(resolutions), [resolutions]);
  const visible = useMemo(() => filterArchiveResolutions(resolutions, filters), [resolutions, filters]);
  const activeGroup = ARCHIVE_GROUPS.find((group) => group.key === filters.group);
  const isFiltered = filters.query.trim() !== '' || filters.type !== '' || filters.group !== 'all';
  const updateFilters = (patch) => setFilters((current) => ({ ...current, ...patch }));

  if (resolutions.length === 0) {
    return (
      <section className="un-block">
        <header className="un-block-head">
          <h3>Arhiva rezolucija</h3>
        </header>
        <div className="un-empty-state">
          <strong>Arhiva je prazna</strong>
          <p className="ui-muted">Zavrsene rezolucije ce se pojaviti ovde.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="un-block un-archive">
      <header className="un-block-head">
        <h3>Arhiva rezolucija</h3>
        <p className="ui-muted">
          Trajne rezolucije su na snazi dok ih druga rezolucija ne zameni ili ukine. Zamena postaje nova aktivna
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

      {activeGroup ? <p className="un-archive-group-hint muted-text">{activeGroup.hint}</p> : null}

      {visible.length === 0 ? (
        <div className="un-empty-state">
          <strong>Nema rezolucija za izabrane filtere</strong>
          {isFiltered ? (
            <p>
              <GameButton variant="ghost" onClick={() => setFilters(DEFAULT_FILTERS)}>
                Prikazi celu arhivu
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
