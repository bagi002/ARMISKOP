import { useEffect, useMemo, useState } from 'react';
import { updateCompanyGoals } from '../../api/simulationCompaniesApi';
import { GOAL_HINTS, resolveWeakestGoal } from '../../utils/companyAgentUi';
import { GOAL_KEYS, GOAL_LABELS } from '../../utils/companyUi';
import { formatPercent } from '../../utils/procurementUi';
import { DataTable, GameButton, GamePanel } from '../ui';

const MAX_WEIGHT = 60;

function toForm(goals) {
  return Object.fromEntries(GOAL_KEYS.map((key) => [key, Math.round(Number(goals?.[key] ?? 0) * 100)]));
}

// Isto kao backend normalizeGoalWeights: svaka tezina najvise 60%, zatim zbir 100%.
function normalize(form) {
  const clamped = GOAL_KEYS.map((key) => Math.min(MAX_WEIGHT, Math.max(0, Number(form[key]) || 0)));
  const total = clamped.reduce((sum, value) => sum + value, 0);
  return Object.fromEntries(GOAL_KEYS.map((key, index) => [key, total > 0 ? clamped[index] / total : 0]));
}

function formatLevers(levers) {
  return (levers ?? []).map((lever) => `${lever.label} ${lever.direction > 0 ? '↑' : '↓'}`).join(', ');
}

// Tezine ciljeva misije (REQ-SW-170): jedini deo misije koji GM menja; odmah se vidi koji cilj postaje najslabiji.
function CompanyGoalsEditor({ simulationId, company, mission, editor }) {
  const [form, setForm] = useState(() => toForm(company.goals));
  const goalsKey = JSON.stringify(company.goals);

  useEffect(() => setForm(toForm(company.goals)), [company.id, goalsKey]);

  const normalized = useMemo(() => normalize(form), [form]);
  const total = GOAL_KEYS.reduce((sum, key) => sum + (Number(form[key]) || 0), 0);
  const isDirty = GOAL_KEYS.some((key) => Math.abs(normalized[key] - Number(company.goals?.[key] ?? 0)) > 0.005);
  const weakestNow = mission.weakestGoal;
  const weakestNext = total > 0 ? resolveWeakestGoal(company.kpis, normalized) : weakestNow;
  const update = (key, value) => setForm((previous) => ({ ...previous, [key]: value }));

  const handleSubmit = (event) => {
    event.preventDefault();
    editor.run(() => updateCompanyGoals(simulationId, company.id, normalized), 'Tezine ciljeva su sacuvane.');
  };

  const columns = [
    {
      key: 'goal', label: 'Cilj',
      render: (key) => (
        <>
          <strong>{GOAL_LABELS[key]}</strong>
          <span className="ui-muted procurement-subline">{GOAL_HINTS[key].kpi}</span>
          <span className="ui-muted procurement-subline">{GOAL_HINTS[key].drives}</span>
        </>
      )
    },
    {
      key: 'weight', label: 'Tezina', className: 'companies-weight-cell',
      render: (key) => (
        <span className="co-inline">
          <input type="range" min={0} max={MAX_WEIGHT} step={5} value={form[key]} aria-label={`Tezina: ${GOAL_LABELS[key]}`}
            onChange={(event) => update(key, event.target.value)} />
          <input type="number" min={0} max={MAX_WEIGHT} step={5} value={form[key]} aria-label={`Tezina u procentima: ${GOAL_LABELS[key]}`}
            onChange={(event) => update(key, event.target.value)} />
        </span>
      )
    },
    { key: 'after', label: 'Posle cuvanja', render: (key) => formatPercent(normalized[key], 0) },
    { key: 'kpi', label: 'Ostvarenje', render: (key) => formatPercent(company.kpis?.[key] ?? 0, 0) },
    { key: 'levers', label: 'Poluge eksperimenta', render: (key) => formatLevers(mission.goalLevers?.[key]) }
  ];

  return (
    <GamePanel as="form" eyebrow="GM" title="Ciljevi misije i tezine" chamfered={false} className="co-form companies-goals-form" onSubmit={handleSubmit}>
      <p className="so-note">
        Tezine sabiraju korist opcija na sjednici uprave i daju skor ostvarenja. Najslabiji ponderisani cilj bira polugu za sledeci eksperiment parametra.
      </p>
      <DataTable columns={columns} rows={GOAL_KEYS} rowKey={(key) => key} label="Tezine ciljeva" className="companies-goals-table"
        rowClassName={(key) => (key === weakestNext ? 'companies-row-highlight' : undefined)} />
      <p className={total > 0 ? 'so-note' : 'so-note is-error'} role={total > 0 ? undefined : 'alert'}>
        {total > 0
          ? `Uneto ${total}%; svaki unos se najpre ogranici na ${MAX_WEIGHT}%, pa se zbir normalizuje na 100%. Najslabiji cilj: ${GOAL_LABELS[weakestNow]}${weakestNext !== weakestNow ? ` → posle cuvanja ${GOAL_LABELS[weakestNext]}` : ''}; sledeci eksperiment menja: ${formatLevers(mission.goalLevers?.[weakestNext])}.`
          : 'Bar jedan cilj mora imati tezinu vecu od nule.'}
      </p>
      <div className="co-actions">
        <GameButton variant="ghost" disabled={editor.isBusy || !isDirty} onClick={() => setForm(toForm(company.goals))}>Vrati</GameButton>
        <GameButton variant="primary" type="submit" disabled={editor.isBusy || !isDirty || total <= 0}>Sacuvaj tezine</GameButton>
      </div>
    </GamePanel>
  );
}

export default CompanyGoalsEditor;
