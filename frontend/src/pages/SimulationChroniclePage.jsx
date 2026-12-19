import { useMemo } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import ChronicleArchiveFilters from '../components/chronicle/ChronicleArchiveFilters';
import ChronicleArchiveList from '../components/chronicle/ChronicleArchiveList';
import ChronicleOutsideFilterNote from '../components/chronicle/ChronicleOutsideFilterNote';
import ChronicleEditionView from '../components/chronicle/ChronicleEditionView';
import ChronicleReaderBar from '../components/chronicle/ChronicleReaderBar';
import { EmptyState, ErrorState, GameButton, LoadingState, GamePanel, SectionHeader } from '../components/ui';
import useChronicleArchive from '../hooks/useChronicleArchive';
import {
  EMPTY_FILTERS, adjacentEditions, archiveFilterSearch, describeArchiveCount, editionSearch, readArchiveFilters, resolveEditionTurn
} from '../utils/chronicleArchiveUi';

// Hronika (REQ-SW-242, REQ-SW-591, REQ-SW-1081): arhiva, filteri i traka čitača su u okviru Atlasa, a izdanje ostaje
// novinska strana (namjeran kontrast). Izabrano izdanje (?turn=) i filteri su u adresi, pa Središte i hronika
// poslije poteza otvaraju tačno izdanje.
function SimulationChroniclePage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readArchiveFilters(searchParams);
  const archive = useChronicleArchive(simulationId, filters, resolveEditionTurn(searchParams));
  const { editions, edition, selectedTurn } = archive;
  const sortedStates = useMemo(() => [...archive.states].sort((a, b) => a.name.localeCompare(b.name)), [archive.states]);
  const { newer, older } = adjacentEditions(editions, selectedTurn);
  const isFiltered = Object.values(filters).some((value) => value !== '');
  const selectEdition = (turnNumber) => setSearchParams((current) => editionSearch(current, turnNumber), { replace: true });
  const changeFilters = (next) => setSearchParams((current) => archiveFilterSearch(current, next), { replace: true });

  return (
    <div className="dossier-page chronicle-page" data-tour="page-chronicle">
      <SectionHeader
        as="h1"
        eyebrow={`Arhiva · ${describeArchiveCount(editions)}`}
        title="Hronika"
        description="Novine poslije svakog poteza: ratovi, ekonomija, politika, UN i rekordi. Izaberi izdanje iz arhive (strelice gore i dolje) ili pretraži vijesti."
      />
      <div className="chronicle-archive-layout">
        <GamePanel as="aside" title="Izdanja" className="chronicle-archive" aria-label="Arhiva izdanja" aria-busy={archive.isArchiveRefreshing}>
          <ChronicleArchiveFilters filters={filters} onChange={changeFilters} states={sortedStates} years={archive.years} />
          {archive.archiveError ? (
            <ErrorState compact title="Arhiva nije učitana" message={archive.archiveError} onRetry={archive.retryArchive} />
          ) : null}
          {editions === null && !archive.archiveError ? <LoadingState message="Učitavanje arhive…" /> : null}
          {archive.isArchiveRefreshing ? <LoadingState message="Osvježavanje rezultata za izabrane filtere…" /> : null}
          {editions?.length === 0 ? (
            <EmptyState
              title={isFiltered ? 'Nema izdanja za izabrane filtere' : 'Još nema izdanja'}
              message={isFiltered ? 'Promijeni pretragu ili filtere.' : 'Prvo izdanje izlazi poslije prvog obračunatog poteza.'}
              action={isFiltered ? <GameButton size="small" variant="ghost" onClick={() => changeFilters(EMPTY_FILTERS)}>Prikaži sva izdanja</GameButton> : null}
            />
          ) : null}
          {editions?.length ? <ChronicleArchiveList editions={editions} selectedTurn={selectedTurn} onSelect={selectEdition} /> : null}
        </GamePanel>
        <section className="chronicle-reader" aria-label="Izdanje hronike" aria-busy={selectedTurn !== null && !edition && !archive.editionError}>
          {selectedTurn !== null ? (
            <ChronicleReaderBar edition={edition} selectedTurn={selectedTurn} newer={newer} older={older} onSelect={selectEdition} />
          ) : null}
          {archive.isOutsideFilter ? (
            <ChronicleOutsideFilterNote turnNumber={selectedTurn} firstTurn={editions[0]?.turnNumber ?? null} onSelect={selectEdition} />
          ) : null}
          {archive.editionError ? (
            <ErrorState title="Izdanje nije učitano" message={archive.editionError} onRetry={archive.retryEdition} />
          ) : null}
          {!archive.editionError && edition ? <ChronicleEditionView key={edition.turnNumber} edition={edition} simulationId={simulationId} /> : null}
          {!archive.editionError && !edition && selectedTurn !== null ? <LoadingState message="Učitavanje izdanja…" /> : null}
          {selectedTurn === null && editions !== null ? (
            <EmptyState
              title={isFiltered ? 'Nijedno izdanje ne odgovara filterima' : 'Izaberi izdanje'}
              message={isFiltered ? 'Promijeni pretragu ili filtere u arhivi.' : 'Izdanje hronike izlazi poslije svakog obračunatog poteza.'}
            />
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default SimulationChroniclePage;
