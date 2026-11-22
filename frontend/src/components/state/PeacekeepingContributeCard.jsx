import { useEffect, useState } from 'react';
import { contributePeacekeepingBattalion } from '../../api/simulationUnPeacekeepingApi';
import { fetchSimulationArmyById, fetchSimulationById } from '../../api/simulationsApi';
import DashCard from './DashCard';
import { GameButton } from '../ui';


// Slanje bataljona pod UN komandu dok vazi rezolucija o mirovnoj misiji (REQ-SW-554).
function PeacekeepingContributeCard({ simulationId, stateId, armies = [], canManage, onDone }) {
  const [auth, setAuth] = useState(null);
  const [armyId, setArmyId] = useState(armies[0] ? String(armies[0].id) : '');
  const [groupId, setGroupId] = useState('');
  const [units, setUnits] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!canManage) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const simulation = await fetchSimulationById(simulationId);
        if (cancelled) return;
        setAuth(simulation?.unOrganization?.peacekeeping?.authorization ?? null);
      } catch {
        if (!cancelled) setAuth(null);
      }
    })();
    return () => { cancelled = true; };
  }, [canManage, simulationId, message]);

  useEffect(() => {
    if (!armyId) {
      setUnits([]);
      setGroupId('');
      return undefined;
    }
    let cancelled = false;
    (async () => {
      try {
        const army = await fetchSimulationArmyById(simulationId, armyId);
        if (cancelled) return;
        const battalions = (army?.groups ?? [])
          .filter((group) => (group.groupType ?? group.type) === 'unit')
          .filter((group) => !group.isDefault)
          .map((group) => ({ id: group.id, name: group.name ?? `Bataljon ${group.id}` }));
        setUnits(battalions);
        setGroupId(battalions[0] ? String(battalions[0].id) : '');
      } catch {
        if (!cancelled) {
          setUnits([]);
          setGroupId('');
        }
      }
    })();
    return () => { cancelled = true; };
  }, [armyId, simulationId]);

  if (!canManage || !auth) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await contributePeacekeepingBattalion(simulationId, {
        contributorStateId: stateId,
        armyId,
        groupId
      });
      const contribution = result.peacekeepingContribution ?? result;
      setMessage(`Bataljon poslat u UN do poteza ${contribution.returnTurn}.`);
      onDone?.();
    } catch (err) {
      setError(err.message ?? 'Slanje nije uspjelo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashCard title="Mirovna misija UN" meta={`rezolucija #${auth.resolutionNumber} · ${auth.durationTurns} poteza`}>
      <p className="ui-muted">
        Posalji bataljon pod komandu UN. UN ga moze drzati bilo gdje na mapi; u borbu ulazi samo uz mandat.
      </p>
      <form className="state-form-stack" onSubmit={handleSubmit}>
        <label>
          Vojska
          <select value={armyId} onChange={(event) => setArmyId(event.target.value)} required>
            <option value="">Izaberi vojsku</option>
            {armies.map((army) => (
              <option key={army.id} value={army.id}>{army.name}</option>
            ))}
          </select>
        </label>
        <label>
          Bataljon
          <select value={groupId} onChange={(event) => setGroupId(event.target.value)} required>
            <option value="">Izaberi bataljon</option>
            {units.map((unit) => (
              <option key={unit.id} value={unit.id}>{unit.name}</option>
            ))}
          </select>
        </label>
        {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
        {message ? <p className="ui-muted">{message}</p> : null}
        <GameButton type="submit" disabled={busy || !armyId || !groupId}>
          {busy ? 'Saljem...' : 'Posalji u UN'}
        </GameButton>
      </form>
    </DashCard>
  );
}

export default PeacekeepingContributeCard;
