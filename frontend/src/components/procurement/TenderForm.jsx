import { useState } from 'react';
import { armyCategoryLabels } from '../../utils/simulationArmyDetailsUi';
import ArmyTargetFields from './ArmyTargetFields';
import { GameButton } from '../ui';


// Raspisivanje tendera: kategorija, kolicina, vojska i opcioni kriterijumi (REQ-SW-287, REQ-SW-292).
const EMPTY_FORM = { category: 'aircraft', quantity: '10', deadlineInTurns: '', minAttack: '', minDefense: '', minHealth: '', minPoints: '' };
const CRITERIA_FIELDS = [
  { key: 'minAttack', label: 'Min. napad' },
  { key: 'minDefense', label: 'Min. odbrana' },
  { key: 'minHealth', label: 'Min. zdravlje' },
  { key: 'minPoints', label: 'Min. poena po jedinici' }
];

function optionalNumber(value) {
  return value === '' ? null : Number(value);
}

function TenderForm({ armies, buyerStateId, initialCategory = '', isBusy, onSubmit }) {
  const [target, setTarget] = useState({ armyId: '' });
  const [form, setForm] = useState(() => ({ ...EMPTY_FORM, category: initialCategory || EMPTY_FORM.category }));
  const update = (key) => (event) => setForm((previous) => ({ ...previous, [key]: event.target.value }));
  const quantity = Number(form.quantity);
  const canSubmit = Boolean(target.armyId) && Number.isInteger(quantity) && quantity > 0;

  const handleSubmit = async (event) => {
    event.preventDefault();
    await onSubmit({
      stateId: Number(buyerStateId), armyId: Number(target.armyId), category: form.category, quantity,
      deadlineInTurns: optionalNumber(form.deadlineInTurns), minAttack: optionalNumber(form.minAttack),
      minDefense: optionalNumber(form.minDefense), minHealth: optionalNumber(form.minHealth),
      minPoints: optionalNumber(form.minPoints)
    });
  };

  return (
    <form className="procurement-form" onSubmit={handleSubmit}>
      <ArmyTargetFields armies={armies} stateId={buyerStateId} value={target} onChange={setTarget} />
      <div className="co-fields">
        <label>
          Kategorija
          <select value={form.category} onChange={update('category')}>
            {armyCategoryLabels.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </select>
        </label>
        <label>
          Kolicina
          <input type="number" min="1" value={form.quantity} onChange={update('quantity')} />
        </label>
        <label>
          Isporuka za najvise (poteza, opciono)
          <input type="number" min="1" value={form.deadlineInTurns} placeholder="npr. 8" onChange={update('deadlineInTurns')} />
        </label>
        {CRITERIA_FIELDS.map((field) => (
          <label key={field.key}>
            {field.label} (opciono)
            <input type="number" min="0" step="any" value={form[field.key]} onChange={update(field.key)} />
          </label>
        ))}
      </div>
      <p className="ui-muted">
        Kompanije odmah salju ponude. Ako nijedna ne proizvodi trazenu kategoriju, firma moze ponuditi razvoj modela i nove linije uz vecu cenu i veci avans.
        Ako ne izaberes ponudu do kraja poteza, automatski se bira najbolje ocenjena.
      </p>
      <div className="co-actions">
        <GameButton variant="primary" type="submit" disabled={isBusy || !canSubmit}>
          {isBusy ? 'Kompanije pripremaju ponude...' : 'Raspisi tender'}
        </GameButton>
      </div>
    </form>
  );
}

export default TenderForm;
