import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { saveConfederationContributions } from '../../api/simulationStateFinanceApi';
import { formatEur } from '../../utils/cityEconomyUi';
import DashCard from './DashCard';

function estimateContribution(grossIncome, percent) {
  const income = Number(grossIncome);
  const rate = Number(percent);
  if (!Number.isFinite(income) || income <= 0 || !Number.isFinite(rate) || rate <= 0) return 0;
  return (income * rate) / 100;
}

// Zasebna kartica Ekonomije: doprinosi clanica, bruto prihod i ocekivani iznos (REQ-SW-533).
function ConfederationContributionsCard({
  simulationId,
  stateId,
  members = [],
  contributionsTotal = 0,
  onChanged
}) {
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
        <DashCard title="Doprinosi clanica" meta="po potezu">
          <p className="muted-text">Konfederacija nema clanice.</p>
        </DashCard>
      </div>
    );
  }

  const save = async () => {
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
          <span>Ocekivani priliv od clanica</span>
          <strong>{formatEur(draftTotal || contributionsTotal)}</strong>
        </div>
        <div className="state-loan-tile">
          <span>Broj clanica</span>
          <strong>{rows.length}</strong>
        </div>
      </div>

      <DashCard
        title="Doprinosi clanica"
        meta="% bruto prihoda poteza → iznos"
        className="confederation-contributions-card"
      >
        <p className="muted-text confederation-contributions-note">
          Procena koristi trenutni bruto prihod republike (teritorija + porez + fabrike).
          Stvarni transfer ide u obracunu sledeceg poteza.
        </p>
        <table className="state-econ-table confederation-contributions-table">
          <thead>
            <tr>
              <th>Republika</th>
              <th>Bruto prihod</th>
              <th>Doprinos (%)</th>
              <th>Daje konfederaciji</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={row.stateId}>
                <td>
                  <Link className="state-link" to={`/simulations/${simulationId}/states/${row.stateId}`}>
                    {row.name}
                  </Link>
                </td>
                <td className="is-in">{formatEur(row.estimatedGrossIncome)}</td>
                <td>
                  <label className="confederation-contribution-input">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={row.contributionPercent}
                      disabled={busy}
                      aria-label={`Doprinos ${row.name}`}
                      onChange={(event) => {
                        const value = event.target.value;
                        setDrafts((prev) => prev.map((entry, rowIndex) => (
                          rowIndex === index ? { ...entry, contributionPercent: value } : entry
                        )));
                        setSaved(false);
                      }}
                    />
                    <span>%</span>
                  </label>
                </td>
                <td className="is-in"><strong>{formatEur(row.estimatedContribution)}</strong></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan={3}>Ukupno od clanica</th>
              <th className="is-in">{formatEur(draftTotal)}</th>
            </tr>
          </tfoot>
        </table>
        <div className="form-actions">
          <button type="button" className="button primary" disabled={busy} onClick={save}>
            {busy ? 'Cuvanje...' : 'Sacuvaj doprinose'}
          </button>
        </div>
        {saved ? <p className="muted-text">Doprinosi su sacuvani.</p> : null}
        {error ? <p className="form-message error">{error}</p> : null}
      </DashCard>
    </div>
  );
}

export default ConfederationContributionsCard;
