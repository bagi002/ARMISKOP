import { useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import ChronicleArchivePanel from '../components/chronicle/ChronicleArchivePanel';
import ChronicleReaderPanel from '../components/chronicle/ChronicleReaderPanel';
import { StyleScope } from '../components/komanda';
import { SectionHeader } from '../components/ui';
import useChronicleArchive from '../hooks/useChronicleArchive';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import useUiModule from '../hooks/useUiModule';
import {
  archiveFilterSearch, autoEditionSearch, describeArchiveCount, editionSearch, readArchiveFilters, resolveEditionTurn
} from '../utils/chronicleArchiveUi';

function SimulationChroniclePage() {
  const { simulationId } = useParams();
  const desk = useUiModule('chronicle');
  usePublishDeskShell(desk);
  return <StyleScope active={desk} className={desk ? 'ks-chronicle-screen' : ''}>
    <ChronicleWorkspace key={simulationId} simulationId={simulationId} desk={desk} />
  </StyleScope>;
}

// Hronika čita iste adrese iz arhive, Središta i prozora poslije poteza.
function ChronicleWorkspace({ simulationId, desk }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const readerRef = useRef(null);
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const filters = readArchiveFilters(searchParams);
  const requestedTurn = resolveEditionTurn(searchParams);
  const rememberedTurn = desk ? resolveEditionTurn(searchParams, 'autoTurn') : null;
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
    if (!desk || !editions || archive.isArchiveRefreshing || archive.archiveError || requestedTurn !== null || selectedTurn === rememberedTurn) return;
    setSearchParams((current) => autoEditionSearch(current, selectedTurn), { replace: true });
  }, [desk, editions, archive.isArchiveRefreshing, archive.archiveError, requestedTurn, selectedTurn, rememberedTurn, setSearchParams]);

  return (
    <div className={`dossier-page chronicle-page${desk ? ' ks-chronicle-page' : ''}`} data-tour="page-chronicle">
      {desk ? <header className="ks-chronicle-heading ks-plate"><h1>Hronika</h1></header> : (
        <SectionHeader as="h1" eyebrow={`Arhiva · ${describeArchiveCount(editions)}`} title="Hronika"
          description="Novine poslije svakog poteza. Izaberi izdanje iz arhive ili pretraži vijesti." />
      )}
      <div className="chronicle-archive-layout">
        <ChronicleArchivePanel desk={desk} archive={archive} filters={filters} isFiltered={isFiltered} states={sortedStates}
          onChange={changeFilters} onSelect={selectEdition} listRef={listRef} searchRef={searchRef} />
        <ChronicleReaderPanel desk={desk} archive={archive} simulationId={simulationId} isFiltered={isFiltered} requestedTurn={requestedTurn}
          onSelect={selectEdition} focusArchive={focusArchive} readerRef={readerRef} />
      </div>
    </div>
  );
}

export default SimulationChroniclePage;
