import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { fetchChronicleArchive, fetchChronicleEdition } from '../api/simulationChronicleApi';
import { fetchSimulationById } from '../api/simulationsApi';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import ChronicleArchiveFilters from '../components/chronicle/ChronicleArchiveFilters';
import ChronicleEditionView from '../components/chronicle/ChronicleEditionView';
import { editionDateLabel } from '../utils/chronicleUi';

const EMPTY_FILTERS = { q: '', category: '', stateId: '', year: '' };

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
      .then((simulation) => setStates((simulation.states ?? []).filter((state) => !state.isUnEntity && !state.isConfederation)))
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
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="chronicle" />
      <div className="simulation-main-content chronicle-page">
        <PageHero
          title="Hronika"
          description="Vesti posle svakog poteza: ratovi, ekonomija, politika, UN i rekordi. Izaberi izdanje iz arhive ili pretrazi vesti."
        />
        {error ? <p className="form-message error">{error}</p> : null}
        <div className="chronicle-archive-layout">
          <aside className="panel-card chronicle-archive">
            <ChronicleArchiveFilters filters={filters} onChange={setFilters} states={sortedStates} years={years} />
            {editions === null ? <p className="muted-text">Ucitavanje arhive...</p> : null}
            {editions?.length === 0 ? <p className="muted-text">Nema izdanja za izabrane filtere.</p> : null}
            <ul className="chronicle-archive-list">
              {(editions ?? []).map((entry) => (
                <li key={entry.turnNumber}>
                  <button
                    type="button"
                    className={`chronicle-archive-item ${entry.turnNumber === selectedTurn ? 'active' : ''}`}
                    onClick={() => setSelectedTurn(entry.turnNumber)}
                  >
                    <span className="chronicle-date">{editionDateLabel(entry)}</span>
                    <strong>{entry.headline}</strong>
                    {entry.matchingTitles.map((title) => <span key={title} className="muted-text">{title}</span>)}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <section className="panel-card chronicle-reader">
            {edition ? <ChronicleEditionView key={edition.turnNumber} edition={edition} simulationId={simulationId} /> : (
              <p className="muted-text">Izaberi izdanje iz arhive.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default SimulationChroniclePage;
