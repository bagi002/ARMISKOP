import { useCallback, useEffect, useState } from 'react';
import { fetchStateScience, setScienceCenterBranch } from '../../api/simulationScienceApi';
import { useCityLink } from '../../context/ConfederationViewContext';
import useActionToasts from '../../hooks/useActionToasts';
import BranchPicker from '../science/BranchPicker';
import TechnologyBranches from '../science/TechnologyBranches';
import { EmptyState, GameButton, LoadingState } from '../ui';

// Država → Nauka (REQ-SW-1625): grane i centri sa izborom grane. Zajedničku tehnologiju konfederacije vide i članice.
function StateScienceTab({ simulationId, state }) {
  const [science, setScience] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const { cityHref, canOpenCity } = useCityLink();
  useActionToasts({ error });

  const load = useCallback(async () => {
    try {
      setScience(await fetchStateScience(simulationId, state.id));
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, state.id]);
  useEffect(() => { load(); }, [load]);

  const selectBranch = async (center, branch) => {
    setBusyId(center.id);
    setError('');
    try {
      const payer = center.stateId === state.id ? 'state' : 'confederation';
      await setScienceCenterBranch(simulationId, center.cityId, center.id, branch, payer);
      await load();
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!science) return error ? <p className="negative">{error}</p> : <LoadingState message="Učitavanje nauke…" />;
  return (
    <div className="state-science">
      <TechnologyBranches branches={science.branches} />
      <section aria-label="Naučni centri">
        <h3>Naučni centri</h3>
        {science.centers.length === 0 ? (
          <EmptyState title="Nema naučnih centara" message="Centar se gradi na stranici grada, uz univerzitet." />
        ) : (
          <ul className="state-science-centers">
            {science.centers.map((center) => (
              <li key={center.id}>
                <p>
                  {canOpenCity(center.stateId) ? (
                    <GameButton size="small" variant="ghost" to={`${cityHref(simulationId, center.cityId, center.stateId)}${cityHref(simulationId, center.cityId, center.stateId).includes('?') ? '&' : '?'}tab=science&university=centar-${center.id}`}>
                      {center.cityName}
                    </GameButton>
                  ) : <strong>{center.cityName}</strong>}
                  <span>Nv. {center.level} · istraživači {center.researcherCount} / {center.places}{center.isOccupied ? ' · okupiran' : ''}</span>
                </p>
                <BranchPicker center={center} branches={science.branches} isBusy={busyId === center.id}
                  canEdit={Boolean(state.canManage) && !center.isOccupied} onSelect={(branch) => selectBranch(center, branch)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default StateScienceTab;
