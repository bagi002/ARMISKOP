import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { useCallback, useEffect, useState } from 'react';
import {
  admitConfederationMember,
  fetchConfederationMembership
} from '../../api/simulationConfederationMembershipApi';
import DashCard from '../state/DashCard';
import { GameButton } from '../ui';


// Primi postojecu slobodnu drzavu u konfederaciju (umjesto Dodaj u edit modalu, REQ-SW-532).
function AdmitConfederationMemberCard({ simulationId, stateId, onDone }) {
  const [eligible, setEligible] = useState([]);
  const [memberStateId, setMemberStateId] = useState('');
  const [contributionPercent, setContributionPercent] = useState('10');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const record = await fetchConfederationMembership(simulationId, stateId);
      setEligible(record.eligible ?? []);
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async () => {
    if (!memberStateId) return;
    setBusy(true);
    setError('');
    try {
      await admitConfederationMember(simulationId, stateId, {
        memberStateId: Number(memberStateId),
        contributionPercent: Number(contributionPercent)
      });
      setMemberStateId('');
      await load();
      onDone?.();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashCard title="Primi clanicu" meta="postojeća drzava">
      <p className="muted-text">
        Nova republika se formira na mapi; ovdje se prima vec postojeca drzava koja nije clanica.
      </p>
      {eligible.length === 0 ? (
        <p className="muted-text">Nema slobodnih drzava za prijem.</p>
      ) : (
        <div className="admit-member-form">
          <label>
            Drzava
            <select value={memberStateId} disabled={busy} onChange={(event) => setMemberStateId(event.target.value)}>
              <option value="">Izaberi...</option>
              {eligible.map((state) => (
                <option key={state.id} value={state.id}>{state.name}</option>
              ))}
            </select>
          </label>
          <label>
            Doprinos ({CONTRIBUTION_BASIS_LABEL})
            <input
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={contributionPercent}
              disabled={busy}
              onChange={(event) => setContributionPercent(event.target.value)}
            />
          </label>
          <GameButton variant="primary" disabled={busy || !memberStateId} onClick={submit}>
            {busy ? 'Prihvatanje...' : 'Primi clanicu'}
          </GameButton>
        </div>
      )}
      {error ? <p className="form-message error">{error}</p> : null}
    </DashCard>
  );
}

export default AdmitConfederationMemberCard;
