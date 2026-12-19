import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { saveConfederationContributions } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';
import { DataTable, EmptyState, GameButton } from '../ui';

function buildContributionColumns({ simulationId, canEdit, busy, onPercentChange }) {
  return [
    {
      key: 'name',
      label: 'Republika',
      render: (row) => <Link className="state-link" to={`/simulations/${simulationId}/states/${row.stateId}`}>{row.name}</Link>
    },
    { key: 'estimatedGrossIncome', label: 'Bruto prihod', cellClassName: () => 'is-in', render: (row) => formatEur(row.estimatedGrossIncome) },
    {
      key: 'contributionPercent',
      label: CONTRIBUTION_BASIS_LABEL,
      render: (row) => (canEdit ? (
        <label className="confederation-contribution-input">
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={row.contributionPercent}
            disabled={busy}
            aria-label={`Doprinos ${row.name}`}
            onChange={(event) => onPercentChange(row.stateId, event.target.value)}
          />
          <span>%</span>
        </label>
      ) : <span>{row.contributionPercent}%</span>)
    },
    { key: 'estimatedContribution', label: 'Daje konfederaciji', cellClassName: () => 'is-in', render: (row) => <strong>{formatEur(row.estimatedContribution)}</strong> }
  ];
}

function estimateContribution(grossIncome, percent) {
  const income = Number(grossIncome);
  const rate = Number(percent);
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(rate) || rate <= 0) return 0;
  return (income * rate) / 100;
}

// Zasebna kartica Ekonomije: doprinosi clanica, bruto prihod i ocekivani iznos (REQ-SW-533).
// Clanica KF samo cita (REQ-SW-651); izmjene samo vlasnik konfederacije.
function ConfederationContributionsCard({
  simulationId,
  stateId,
  members = [],
  contributionsTotal = 0,
  onChanged,
  rulesCard = null
}) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const [drafts, setDrafts] = useState(() =>
    members.map((member) => ({
      stateId: member.stateId,
      name: member.name,
      contributionPercent: String(member.contributionPercent ?? 0),
      estimatedGrossIncome: Number(member.estimatedGrossIncome ?? 0)
    }))
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDrafts(members.map((member) => ({
      stateId: member.stateId,
      name: member.name,
      contributionPercent: String(member.contributionPercent ?? 0),
      estimatedGrossIncome: Number(member.estimatedGrossIncome ?? 0)
    })));
    setSaved(false);
  }, [members]);

  const rows = useMemo(() => drafts.map((entry) => {
    const percent = Number(entry.contributionPercent);
    const estimatedContribution = estimateContribution(entry.estimatedGrossIncome, percent);
    return { ...entry, percent, estimatedContribution };
  }), [drafts]);

  const draftTotal = useMemo(
    () => rows.reduce((sum, row) => sum + row.estimatedContribution, 0),
    [rows]
  );

  if (!members.length) {
    return (
      <div className="state-economy-view">
        <DashCard title="Doprinosi članica" meta="po potezu">
          <EmptyState title="Nema članica" message="Konfederacija nema članice." />
        </DashCard>
      </div>
    );
  }

  const changePercent = (memberStateId, value) => {
    if (!canEdit) return;
    setDrafts((prev) => prev.map((entry) => (
      entry.stateId === memberStateId ? { ...entry, contributionPercent: value } : entry
    )));
    setSaved(false);
  };

  const save = async () => {
    if (!canEdit) return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      await saveConfederationContributions(simulationId, stateId, {
        contributions: rows.map((entry) => ({
          memberStateId: entry.stateId,
          contributionPercent: Number(entry.contributionPercent)
        }))
      });
      setSaved(true);
      onChanged?.();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="state-economy-view">
      <div className="state-loan-tiles confederation-contribution-tiles">
        <div className="state-loan-tile is-credit">
          <span>Očekivani priliv od članica</span>
          <strong>{formatEur(draftTotal || contributionsTotal)}</strong>
        </div>
        <div className="state-loan-tile">
          <span>Broj članica</span>
          <strong>{rows.length}</strong>
        </div>
      </div>

      <DashCard
        title="Doprinosi članica"
        meta={canEdit ? undefined : 'samo pregled'}
        className="confederation-contributions-card"
      >
        <p className="ui-muted confederation-contributions-note">
          Procjena koristi trenutni bruto prihod republike (teritorija + porez + fabrike).
          Stvarni transfer ide u obračunu sljedećeg poteza.
        </p>
        <DataTable
          className="state-econ-table confederation-contributions-table"
          label="Doprinosi članica"
          columns={buildContributionColumns({ simulationId, canEdit, busy, onPercentChange: changePercent })}
          rows={rows}
          rowKey="stateId"
          footer={(
            <tr>
              <th colSpan={3}>Ukupno od članica</th>
              <th className="is-in">{formatEur(draftTotal)}</th>
            </tr>
          )}
        />
        {canEdit ? (
          <div className="form-actions">
            <GameButton variant="primary" disabled={busy} onClick={save}>
              {busy ? 'Čuvanje...' : 'Sačuvaj doprinose'}
            </GameButton>
          </div>
        ) : null}
        {saved ? <p className="ui-muted">Doprinosi su sačuvani.</p> : null}
        {error ? <p className="form-message error">{error}</p> : null}
      </DashCard>
      {/* Pravila republika (REQ-SW-611): UN, vojska i limit vojski uz doprinos. */}
      {rulesCard}
    </div>
  );
}

export default ConfederationContributionsCard;
