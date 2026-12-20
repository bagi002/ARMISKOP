import { useEffect } from 'react';
import ChronicleOutsideFilterNote from './ChronicleOutsideFilterNote';
import ChronicleEditionView from './ChronicleEditionView';
import ChronicleReaderBar from './ChronicleReaderBar';
import { EmptyState, ErrorState, LoadingState } from '../ui';
import { adjacentEditions } from '../../utils/chronicleArchiveUi';

function ChronicleReaderPanel({ archive, simulationId, isFiltered, requestedTurn, desk, onSelect, focusArchive, readerRef }) {
  const { editions, edition, selectedTurn, editionError } = archive;
  const { newer, older } = adjacentEditions(editions, selectedTurn);
  useEffect(() => {
    if (readerRef.current) readerRef.current.scrollTop = 0;
  }, [readerRef, selectedTurn]);

  return (
    <section className={`chronicle-reader${desk ? ' ks-plate ks-chronicle-reader' : ''}`} aria-label="Izdanje hronike"
      aria-busy={selectedTurn !== null && !edition && !editionError}>
      {selectedTurn !== null ? (
        <ChronicleReaderBar edition={edition} selectedTurn={selectedTurn} newer={newer} older={older} onSelect={onSelect}
          desk={desk} onRead={edition ? () => readerRef.current?.focus() : undefined}
          onArchive={focusArchive} followFilters={requestedTurn !== null ? () => onSelect(null) : undefined} />
      ) : null}
      {archive.isOutsideFilter ? (
        <ChronicleOutsideFilterNote desk={desk} turnNumber={selectedTurn} firstTurn={editions[0]?.turnNumber ?? null} onSelect={onSelect} />
      ) : null}
      <div ref={readerRef} className={desk ? 'ks-chronicle-paper-scroll' : undefined}
        role={desk ? 'region' : undefined} aria-label={desk ? 'Novinski sadržaj' : undefined} tabIndex={desk ? 0 : undefined}>
        {editionError ? <ErrorState title="Izdanje nije učitano" message={editionError} onRetry={archive.retryEdition} /> : null}
        {!editionError && edition ? <ChronicleEditionView key={edition.turnNumber} edition={edition} simulationId={simulationId} /> : null}
        {!editionError && !edition && selectedTurn !== null ? <LoadingState message="Učitavanje izdanja…" /> : null}
        {selectedTurn === null && editions !== null ? (
          <EmptyState
            title={isFiltered ? 'Nijedno izdanje ne odgovara filterima' : 'Izaberi izdanje'}
            message={isFiltered ? 'Promijeni pretragu ili filtere u arhivi.' : 'Izdanje hronike izlazi poslije svakog obračunatog poteza.'}
          />
        ) : null}
      </div>
    </section>
  );
}

export default ChronicleReaderPanel;
