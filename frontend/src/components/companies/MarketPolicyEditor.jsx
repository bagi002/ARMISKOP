import { useEffect, useState } from 'react';
import { fetchMarketPolicy, updateMarketPolicy } from '../../api/simulationProcurementApi';

// Globalna politika trzista koju podesava GM (REQ-SW-175): granice cena, penali, kredit i ucenje agenata; velicina industrije je samo prikaz.
const PERCENT_FIELDS = [
  { key: 'marketLimit', label: 'Trzisna korekcija cene (±%)', min: 5, max: 15, step: 1 },
  { key: 'contractLimit', label: 'Ugovorni uslovi (±%)', min: 5, max: 10, step: 1 },
  { key: 'totalFloor', label: 'Donja granica cene (%)', min: -19, max: -5, step: 1 },
  { key: 'totalCeiling', label: 'Gornja granica cene (%)', min: 5, max: 30, step: 1 },
  { key: 'stepLimit', label: 'Pomak cene po potezu (%)', min: 1, max: 3, step: 0.5 },
  { key: 'penaltyRate', label: 'Penal kasnjenja po potezu (%)', min: 0, max: 5, step: 0.5 },
  { key: 'penaltyCap', label: 'Najveci penal (%)', min: 0, max: 20, step: 1 }
];

function toForm(policy) {
  const form = Object.fromEntries(PERCENT_FIELDS.map((field) => [field.key, Number((policy[field.key] * 100).toFixed(2))]));
  return { ...form, industryFactor: policy.industryFactor, creditEnabled: policy.creditEnabled, learningEnabled: policy.learningEnabled };
}

function MarketPolicyEditor({ simulationId, onSaved }) {
  const [form, setForm] = useState(null);
  const [status, setStatus] = useState({ isBusy: false, error: '', message: '' });

  useEffect(() => {
    fetchMarketPolicy(simulationId).then((policy) => setForm(toForm(policy))).catch((error) => setStatus({ isBusy: false, error: error.message, message: '' }));
  }, [simulationId]);

  if (!form) return status.error ? <p className="form-message error">{status.error}</p> : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    try {
      setStatus({ isBusy: true, error: '', message: '' });
      const payload = Object.fromEntries(PERCENT_FIELDS.map((field) => [field.key, Number(form[field.key]) / 100]));
      const saved = await updateMarketPolicy(simulationId, { ...payload, creditEnabled: form.creditEnabled, learningEnabled: form.learningEnabled });
      setForm(toForm(saved));
      setStatus({ isBusy: false, error: '', message: 'Politika trzista je sacuvana.' });
      onSaved?.();
    } catch (error) {
      setStatus({ isBusy: false, error: error.message, message: '' });
    }
  };

  return (
    <form className="panel-card simulation-form companies-policy-form" onSubmit={handleSubmit}>
      <h2>Politika trzista (GM)</h2>
      <p className="muted-text">
        Velicina industrije: {Math.round(Number(form.industryFactor) * 100)}% prihoda drzava po potezu. Odredjena je pri prvoj inicijalizaciji
        kompanija; kapacitet posle toga raste i opada samo odlukama firmi.
      </p>
      <div className="form-grid">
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
          Ucenje agenata: parametri se korak po korak pomeraju prema trzistu i eksperimentima (iskljuceno = parametri miruju)
        </label>
      </div>
      {status.error ? <p className="form-message error">{status.error}</p> : null}
      {status.message ? <p className="form-message success">{status.message}</p> : null}
      <div className="form-actions">
        <button type="submit" className="button primary" disabled={status.isBusy}>{status.isBusy ? 'Cuvanje...' : 'Sacuvaj politiku'}</button>
      </div>
    </form>
  );
}

export default MarketPolicyEditor;
