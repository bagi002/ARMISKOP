import { useState } from 'react';
import ChronicleOutsideFilterNote from './ChronicleOutsideFilterNote';
import ChronicleReaderBar from './ChronicleReaderBar';
import NewspaperReader from '../newspaper/NewspaperReader';
import { EmptyState, ErrorState, GameModal, LoadingState } from '../ui';
import { adjacentEditions } from '../../utils/chronicleArchiveUi';

// Izdanje iz arhive se lista kao i poslije poteza (REQ-SW-1379), u panelu ili preko cijelog ekrana.
function ChronicleReaderPanel({ archive, simulationId, isFiltered, requestedTurn, desk, onSelect, focusArchive, readerRef }) {
  const { editions, edition, selectedTurn, editionError } = archive;
  const { newer, older } = adjacentEditions(editions, selectedTurn);
  const [isFullScreen, setFullScreen] = useState(false);
  const isReadable = Boolean(edition) && !editionError;
  const closeFullScreen = () => setFullScreen(false);

  return (
    <section className={`chronicle-reader${desk ? ' ks-plate is-fill ks-chronicle-reader' : ''}`} aria-label="Izdanje hronike"
      aria-busy={selectedTurn !== null && !edition && !editionError}>
      {selectedTurn !== null ? (
        <ChronicleReaderBar edition={edition} selectedTurn={selectedTurn} newer={newer} older={older} onSelect={onSelect}
          desk={desk} onRead={isReadable ? () => readerRef.current?.focus() : undefined} onFullScreen={isReadable ? () => setFullScreen(true) : undefined}
          onArchive={focusArchive} followFilters={requestedTurn !== null ? () => onSelect(null) : undefined} />
      ) : null}
      {archive.isOutsideFilter ? (
        <ChronicleOutsideFilterNote desk={desk} turnNumber={selectedTurn} firstTurn={editions[0]?.turnNumber ?? null} onSelect={onSelect} />
      ) : null}
      {isReadable ? <NewspaperReader key={edition.turnNumber} edition={edition} simulationId={simulationId} readerRef={readerRef} /> : (
        <div ref={readerRef} className="chronicle-reader-state" role="region" aria-label="Novinski sadržaj" tabIndex={0}>
          {editionError ? <ErrorState title="Izdanje nije učitano" message={editionError} onRetry={archive.retryEdition} /> : null}
          {!editionError && selectedTurn !== null ? <LoadingState message="Učitavanje izdanja…" /> : null}
          {selectedTurn === null && editions !== null ? (
            <EmptyState
              title={isFiltered ? 'Nijedno izdanje ne odgovara filterima' : 'Izaberi izdanje'}
              message={isFiltered ? 'Promijeni pretragu ili filtere u arhivi.' : 'Izdanje hronike izlazi poslije svakog obračunatog poteza.'}
            />
          ) : null}
        </div>
      )}
      {isFullScreen && isReadable ? (
        <GameModal isOpen title={`Hronika, broj ${edition.turnNumber}`} onClose={closeFullScreen} className="chronicle-modal">
          <NewspaperReader edition={edition} simulationId={simulationId} onNavigate={closeFullScreen} autoFocus />
        </GameModal>
      ) : null}
    </section>
  );
}

export default ChronicleReaderPanel;
