import { useEffect, useState } from 'react';
import { fetchMarketPolicy, updateMarketPolicy } from '../../api/simulationProcurementApi';
import useActionToasts from '../../hooks/useActionToasts';
import { ErrorState, GameButton, GamePanel } from '../ui';

// Globalna politika trzista koju podesava GM (REQ-SW-175): granice cena, penali, kredit i ucenje agenata; velicina industrije je samo prikaz.
const PERCENT_FIELDS = [
  { key: 'marketLimit', label: 'Tržišna korekcija cijene (±%)', min: 5, max: 15, step: 1 },
  { key: 'contractLimit', label: 'Ugovorni uslovi (±%)', min: 5, max: 10, step: 1 },
  { key: 'totalFloor', label: 'Donja granica cijene (%)', min: -19, max: -5, step: 1 },
  { key: 'totalCeiling', label: 'Gornja granica cijene (%)', min: 5, max: 30, step: 1 },
  { key: 'stepLimit', label: 'Pomak cijene po potezu (%)', min: 1, max: 3, step: 0.5 },
  { key: 'penaltyRate', label: 'Penal kasnjenja po potezu (%)', min: 0, max: 5, step: 0.5 },
  { key: 'penaltyCap', label: 'Najveći penal (%)', min: 0, max: 20, step: 1 }
];

function toForm(policy) {
  const form = Object.fromEntries(PERCENT_FIELDS.map((field) => [field.key, Number((policy[field.key] * 100).toFixed(2))]));
  return { ...form, industryFactor: policy.industryFactor, creditEnabled: policy.creditEnabled, learningEnabled: policy.learningEnabled };
}

function MarketPolicyEditor({ simulationId, onSaved }) {
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState({ isBusy: false, error: '', message: '' });
  useActionToasts({ notice: status.message });

  useEffect(() => {
    fetchMarketPolicy(simulationId).then((policy) => setForm(toForm(policy))).catch((error) => setStatus({ isBusy: false, error: error.message, message: '' }));
  }, [simulationId]);

  if (!form) return status.error ? <ErrorState message={status.error} /> : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setStatus({ isBusy: true, error: '', message: '' });
      const payload = Object.fromEntries(PERCENT_FIELDS.map((field) => [field.key, Number(form[field.key]) / 100]));
      const saved = await updateMarketPolicy(simulationId, { ...payload, creditEnabled: form.creditEnabled, learningEnabled: form.learningEnabled });
      setForm(toForm(saved));
      setStatus({ isBusy: false, error: '', message: 'Politika tržišta je sačuvana.' });
      onSaved?.();
    } catch (error) {
      setStatus({ isBusy: false, error: error.message, message: '' });
    }
  };

  return (
    <GamePanel as="form" eyebrow="GM" title="Politika tržišta" chamfered={false} className="co-form companies-policy-form" onSubmit={handleSubmit}>
      <p className="so-note">
        Veličina industrije: {Math.round(Number(form.industryFactor) * 100)}% prihoda država po potezu. Određena je pri prvoj inicijalizaciji
        kompanija; kapacitet poslije toga raste i opada samo odlukama firmi.
      </p>
      <div className="co-fields">
        {PERCENT_FIELDS.map((field) => (
          <label key={field.key}>
            {field.label}
            <input type="number" min={field.min} max={field.max} step={field.step} value={form[field.key]}
              onChange={(event) => setForm({ ...form, [field.key]: event.target.value })} />
          </label>
        ))}
      </div>
      <div className="companies-policy-toggles">
        <label className="procurement-checkbox">
          <input type="checkbox" checked={form.creditEnabled} onChange={(event) => setForm({ ...form, creditEnabled: event.target.checked })} />
          Kompanije mogu koristiti kredit
        </label>
        <label className="procurement-checkbox">
          <input type="checkbox" checked={form.learningEnabled} onChange={(event) => setForm({ ...form, learningEnabled: event.target.checked })} />
          Učenje agenata: parametri se korak po korak pomjeraju prema tržištu i eksperimentima (isključeno = parametri miruju)
        </label>
      </div>
      {status.error ? <p className="so-note is-error" role="alert">{status.error}</p> : null}
      <div className="co-actions">
        <GameButton variant="primary" type="submit" disabled={status.isBusy}>{status.isBusy ? 'Čuvanje...' : 'Sačuvaj politiku'}</GameButton>
      </div>
    </GamePanel>
  );
}

export default MarketPolicyEditor;
