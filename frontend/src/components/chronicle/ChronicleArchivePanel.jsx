import ChronicleArchiveFilters from './ChronicleArchiveFilters';
import ChronicleArchiveList from './ChronicleArchiveList';
import { EmptyState, ErrorState, GameButton, GamePanel, LoadingState } from '../ui';
import { EMPTY_FILTERS, describeArchiveCount } from '../../utils/chronicleArchiveUi';

function ChronicleArchivePanel({ archive, filters, isFiltered, states, onChange, onSelect, desk, searchRef, listRef }) {
  const { editions, selectedTurn, isArchiveRefreshing, archiveError, years } = archive;
  return (
    <GamePanel as="aside" title={desk ? undefined : 'Izdanja'} className={`chronicle-archive${desk ? ' ks-plate ks-chronicle-archive' : ''}`}
      aria-label="Arhiva izdanja" aria-busy={isArchiveRefreshing}>
      {desk ? <header className="ks-chronicle-register-head">
        <div>
          <h2>Arhiva izdanja</h2>
          <p aria-live="polite">{archiveError ? 'Arhiva nije učitana' : describeArchiveCount(editions)}
            {editions?.length ? ' · od novijih ka starijim' : ''}
          </p>
        </div>
      </header> : null}
      <ChronicleArchiveFilters filters={filters} onChange={onChange} states={states} years={years} searchRef={searchRef} />
      {desk && isFiltered ? (
        <div className="ks-chronicle-filters-active"><span>Filteri su aktivni</span>
          <GameButton size="small" variant="ghost" onClick={() => onChange(EMPTY_FILTERS)}>Očisti filtere</GameButton>
        </div>
      ) : null}
      <div ref={listRef} className={desk ? 'ks-chronicle-results' : undefined}>
        {archiveError ? <ErrorState compact title="Arhiva nije učitana" message={archiveError} onRetry={archive.retryArchive} /> : null}
        {editions === null && !archiveError ? <LoadingState message="Učitavanje arhive…" /> : null}
        {isArchiveRefreshing ? <LoadingState message="Osvježavanje rezultata za izabrane filtere…" /> : null}
        {editions?.length === 0 ? (
          <EmptyState
            title={isFiltered ? 'Nema izdanja za izabrane filtere' : 'Još nema izdanja'}
            message={isFiltered ? 'Promijeni pretragu ili filtere.' : 'Prvo izdanje izlazi poslije prvog obračunatog poteza.'}
            action={isFiltered && !desk ? <GameButton size="small" variant="ghost" onClick={() => onChange(EMPTY_FILTERS)}>Prikaži sva izdanja</GameButton> : null}
          />
        ) : null}
        {editions?.length ? <ChronicleArchiveList desk={desk} editions={editions} selectedTurn={selectedTurn} onSelect={onSelect} /> : null}
      </div>
    </GamePanel>
  );
}

export default ChronicleArchivePanel;
