import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchChronicleArchive, fetchChronicleEdition } from '../api/simulationChronicleApi';
import { fetchSimulationById } from '../api/simulationsApi';
import ChronicleArchiveFilters from '../components/chronicle/ChronicleArchiveFilters';
import ChronicleArchiveList from '../components/chronicle/ChronicleArchiveList';
import ChronicleEditionView from '../components/chronicle/ChronicleEditionView';
import { EmptyState, ErrorState, LoadingState, GamePanel, SectionHeader } from '../components/ui';
import { describeArchiveCount } from '../utils/chronicleArchiveUi';

const EMPTY_FILTERS = { q: '', category: '', stateId: '', year: '' };

// Hronika (REQ-SW-591, UI-10): arhiva i filteri su panel igre, a izdanje zadrzava novinski izgled (namjeran kontrast).
function SimulationChroniclePage() {
  const { simulationId } = useParams();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editions, setEditions] = useState(null);
  const [years, setYears] = useState([]);
  const [states, setStates] = useState([]);
  const [selectedTurn, setSelectedTurn] = useState(null);
  const [edition, setEdition] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchSimulationById(simulationId)
      .then((simulation) => setStates((simulation.states ?? []).filter((state) => !state.isUnEntity)))
      .catch(() => setStates([]));
    fetchChronicleArchive(simulationId)
      .then((record) => setYears([...new Set(record.editions.map((entry) => entry.year))]))
      .catch(() => setYears([]));
  }, [simulationId]);

  useEffect(() => {
    let isActive = true;
    const timer = setTimeout(() => {
      fetchChronicleArchive(simulationId, filters)
        .then((record) => {
          if (!isActive) return;
          setEditions(record.editions);
          setSelectedTurn((current) => current ?? record.editions[0]?.turnNumber ?? null);
        })
        .catch((loadError) => isActive && setError(loadError.message));
    }, 250);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [filters, simulationId]);

  useEffect(() => {
    if (selectedTurn === null) return undefined;
    let isActive = true;
    fetchChronicleEdition(simulationId, selectedTurn)
      .then((record) => isActive && setEdition(record))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [selectedTurn, simulationId]);

  const sortedStates = useMemo(() => [...states].sort((a, b) => a.name.localeCompare(b.name)), [states]);

  return (
    <div className="dossier-page chronicle-page" data-tour="page-chronicle">
      <SectionHeader
        as="h1"
        eyebrow={`Hronika · ${describeArchiveCount(editions)}`}
        title="Hronika"
        description="Vijesti poslije svakog poteza: ratovi, ekonomija, politika, UN i rekordi. Izaberi izdanje iz arhive (strelice gore i dolje) ili pretrazi vijesti."
      />
      {error ? <ErrorState title="Hronika nije ucitana" message={error} /> : null}
      <div className="chronicle-archive-layout">
        <GamePanel as="aside" eyebrow="Arhiva" title="Izdanja" className="chronicle-archive">
          <ChronicleArchiveFilters filters={filters} onChange={setFilters} states={sortedStates} years={years} />
          {editions === null ? <LoadingState message="Ucitavanje arhive..." /> : null}
          {editions?.length === 0 ? <EmptyState title="Nema izdanja" message="Nema izdanja za izabrane filtere." /> : null}
          {editions?.length ? <ChronicleArchiveList editions={editions} selectedTurn={selectedTurn} onSelect={setSelectedTurn} /> : null}
        </GamePanel>
        <section className="chronicle-reader" aria-label="Izdanje hronike">
          {edition ? <ChronicleEditionView key={edition.turnNumber} edition={edition} simulationId={simulationId} /> : (
            <EmptyState title="Izaberi izdanje" message="Izdanje hronike izlazi poslije svakog obracunatog poteza." />
          )}
        </section>
      </div>
    </div>
  );
}

export default SimulationChroniclePage;
