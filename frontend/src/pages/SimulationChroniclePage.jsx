import { useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import ChronicleArchivePanel from '../components/chronicle/ChronicleArchivePanel';
import ChronicleReaderPanel from '../components/chronicle/ChronicleReaderPanel';
import { StyleScope } from '../components/komanda';
import useChronicleArchive from '../hooks/useChronicleArchive';
import {
  archiveFilterSearch,
  autoEditionSearch,
  editionSearch,
  readArchiveFilters,
  resolveEditionTurn
} from '../utils/chronicleArchiveUi';

function SimulationChroniclePage() {
  const { simulationId } = useParams();
  return <StyleScope className="ks-chronicle-screen">
    <ChronicleWorkspace key={simulationId} simulationId={simulationId} />
  </StyleScope>;
}

// Hronika čita iste adrese iz arhive, Središta i prozora poslije poteza.
function ChronicleWorkspace({ simulationId }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const readerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const filters = readArchiveFilters(searchParams);
  const requestedTurn = resolveEditionTurn(searchParams);
  const rememberedTurn = resolveEditionTurn(searchParams, 'autoTurn');
  const archive = useChronicleArchive(simulationId, filters, requestedTurn, rememberedTurn);
  const { editions, selectedTurn } = archive;
  const sortedStates = useMemo(() => [...archive.states].sort((a, b) => a.name.localeCompare(b.name)), [archive.states]);
  const isFiltered = Object.values(filters).some((value) => value !== '');
  const selectEdition = (turnNumber) => setSearchParams((current) => editionSearch(current, turnNumber), { replace: true });
  const changeFilters = (next) => setSearchParams((current) => archiveFilterSearch(current, next), { replace: true });
  const focusArchive = () => {
    const activeRow = listRef.current?.querySelector('.chronicle-timeline-item[aria-current="true"]');
    (activeRow ?? searchRef.current)?.focus();
  };

  useEffect(() => {
    if (!editions || archive.isArchiveRefreshing || archive.archiveError || requestedTurn !== null || selectedTurn === rememberedTurn) return;
    setSearchParams((current) => autoEditionSearch(current, selectedTurn), { replace: true });
  }, [true, editions, archive.isArchiveRefreshing, archive.archiveError, requestedTurn, selectedTurn, rememberedTurn, setSearchParams]);

  return (
    <div className="dossier-page chronicle-page ks-chronicle-page" data-tour="page-chronicle">
      <h1 className="visually-hidden">Hronika</h1>
      <div className="chronicle-archive-layout">
        <ChronicleArchivePanel archive={archive} filters={filters} isFiltered={isFiltered} states={sortedStates}
          onChange={changeFilters} onSelect={selectEdition} listRef={listRef} searchRef={searchRef} />
        <ChronicleReaderPanel archive={archive} simulationId={simulationId} isFiltered={isFiltered} requestedTurn={requestedTurn}
          onSelect={selectEdition} focusArchive={focusArchive} readerRef={readerRef} />
      </div>
    </div>
  );
}

export default SimulationChroniclePage;
