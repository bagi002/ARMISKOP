import { confederationDeskPath } from '../../utils/confederationDeskUi';
import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { saveConfederationContributions } from '../../api/simulationStateFinanceApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';
import { DataTable, EmptyState, GameButton } from '../ui';

function buildContributionColumns({ simulationId, stateId, desk, canEdit, busy, onPercentChange }) {
  return [
    {
      key: 'name',
      label: 'Republika',
      render: (row) => <Link className="state-link" to={desk
        ? confederationDeskPath(simulationId, stateId, 'members', row.stateId)
        : `/simulations/${simulationId}/states/${row.stateId}`}>{row.name}</Link>
    },
    { key: 'estimatedGrossIncome', label: 'Bruto prihod', cellClassName: () => 'is-in', render: (row) => formatEur(row.estimatedGrossIncome) },
    ...(desk && canEdit ? [{ key: 'savedPercent', label: 'Važeća stopa', numeric: true, render: (row) => `${row.savedPercent}%` }] : []),
    {
      key: 'contributionPercent',
      label: desk && canEdit ? 'Stopa u nacrtu' : CONTRIBUTION_BASIS_LABEL,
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
            onInput={(event) => onPercentChange(row.stateId, event.currentTarget.value)}
          />
          <span>%</span>
        </label>
      ) : <span>{row.contributionPercent}%</span>)
    },
    { key: 'estimatedContribution', label: desk && canEdit ? 'Priliv po nacrtu' : 'Daje konfederaciji',
      cellClassName: () => 'is-in', render: (row) => <strong>{row.valid ? formatEur(row.estimatedContribution) : '—'}</strong> }
  ];
}

function estimateContribution(grossIncome, percent) {
  const income = Number(grossIncome);
  const rate = Number(percent);
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(rate) || rate <= 0) return 0;
  return (income * rate) / 100;
}

const EMPTY_MEMBERS = Object.freeze([]);

function contributionDrafts(members) {
  return members.map((member) => ({
    stateId: member.stateId,
    name: member.name,
    savedPercent: Number(member.contributionPercent ?? 0),
    contributionPercent: String(member.contributionPercent ?? 0),
    estimatedGrossIncome: Number(member.estimatedGrossIncome ?? 0)
  }));
}

// Zasebna kartica Ekonomije: doprinosi clanica, bruto prihod i ocekivani iznos (REQ-SW-533).
// Clanica KF samo cita (REQ-SW-651); izmjene samo vlasnik konfederacije.
function ConfederationContributionsCard({
  simulationId,
  stateId,
  members = EMPTY_MEMBERS,
  contributionsTotal = 0,
  onChanged,
  desk = false,
  selectedMemberId = null,
  rulesCard = null
}) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState ? ownsState(Number(stateId)) : true;
  const [drafts, setDrafts] = useState(() => contributionDrafts(members));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setDrafts(contributionDrafts(members));
  }, [members]);

  const rows = useMemo(() => drafts.map((entry) => {
    const percent = Number(entry.contributionPercent);
    const estimatedContribution = estimateContribution(entry.estimatedGrossIncome, percent);
    const valid = entry.contributionPercent.trim() !== '' && Number.isFinite(percent) && percent >= 0 && percent <= 100;
    return { ...entry, percent, valid, estimatedContribution };
  }), [drafts]);

  const draftTotal = useMemo(
    () => rows.reduce((sum, row) => sum + row.estimatedContribution, 0),
    [rows]
  );

  const validDraft = rows.every((row) => row.valid);
  const changed = rows.filter((row) => row.percent !== row.savedPercent);
  const formattedDraft = validDraft ? formatEur(draftTotal) : '—';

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
    if (!canEdit || busy || !validDraft || !changed.length) return;
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const record = await saveConfederationContributions(simulationId, stateId, {
        contributions: changed.map((entry) => ({
          memberStateId: entry.stateId,
          contributionPercent: Number(entry.contributionPercent)
        }))
      });
      if (record?.confederationMembers) setDrafts(contributionDrafts(record.confederationMembers));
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
      {desk ? null : <div className="state-loan-tiles confederation-contribution-tiles">
        <div className="state-loan-tile is-credit">
          <span>Očekivani priliv od članica</span>
          <strong>{validDraft ? formatEur(rows.length ? draftTotal : contributionsTotal) : '—'}</strong>
        </div>
        <div className="state-loan-tile">
          <span>Broj članica</span>
          <strong>{rows.length}</strong>
        </div>
      </div>}

      <DashCard
        title="Doprinosi članica"
        meta={canEdit ? undefined : 'samo pregled'}
        className="confederation-contributions-card"
      >
        <p className="ui-muted confederation-contributions-note">
          Stopa se primjenjuje na bruto prihod republike od teritorije, poreza i fabrika.
          Transfer ulazi u sljedeći obračun.
        </p>
        <DataTable
          className="state-econ-table confederation-contributions-table"
          label="Doprinosi članica"
          columns={buildContributionColumns({ simulationId, stateId, desk, canEdit, busy, onPercentChange: changePercent })}
          rows={rows}
          rowKey="stateId"
          selectedKey={selectedMemberId == null ? undefined : Number(selectedMemberId)}
          footer={(
            <tr>
              <th colSpan={desk && canEdit ? 4 : 3}>{desk && canEdit ? 'Ukupno po nacrtu' : 'Ukupno od članica'}</th>
              <th className="is-in">{formattedDraft}</th>
            </tr>
          )}
        />
        {canEdit ? (
          <div className="form-actions">
            <GameButton variant="primary" disabled={busy || !validDraft || !changed.length} onClick={save}>
              {busy ? 'Čuvanje...' : 'Sačuvaj doprinose'}
            </GameButton>
          </div>
        ) : null}
        {!validDraft ? <p className="negative" role="status">Unesi stopu od 0 do 100% za svaku izmijenjenu članicu.</p> : null}
        {saved ? <p className="ui-muted">Doprinosi su sačuvani.</p> : null}
        {error ? <p className="form-message error">{error}</p> : null}
      </DashCard>
      {/* Pravila republika (REQ-SW-611): UN, vojska i limit vojski uz doprinos. */}
      {rulesCard}
    </div>
  );
}

export default ConfederationContributionsCard;
