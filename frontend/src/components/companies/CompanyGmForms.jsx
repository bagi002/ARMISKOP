import { useState } from 'react';
import { adjustCompanyStock, interveneCompanyCash, updateCompanyIdentity } from '../../api/simulationCompaniesApi';
import { NAMING_STYLE_LABELS } from '../../utils/companyUi';
import { GameButton, GamePanel } from '../ui';

// GM forme (REQ-SW-173, REQ-SW-633): identitet, intervencija novca i korekcija slobodne zalihe (REQ-SW-173). Nijedna nije prodaja ni prihod.
function CompanyIdentityForm({ simulationId, company, editor }) {
  const [form, setForm] = useState({ name: company.name, style: company.style });
  const submit = (event) => {
    event.preventDefault();
    editor.run(() => updateCompanyIdentity(simulationId, company.id, form), 'Identitet kompanije je sačuvan.');
  };

  return (
    <GamePanel as="form" eyebrow="GM" title="Identitet" chamfered={false} className="co-form" onSubmit={submit}>
      <div className="co-fields">
        <label>Naziv<input type="text" value={form.name} maxLength={40} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>
          Stil oznaka novih porodica
          <select value={form.style} onChange={(event) => setForm({ ...form, style: event.target.value })}>
            {Object.entries(NAMING_STYLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <div className="co-actions"><GameButton variant="primary" type="submit" disabled={editor.isBusy}>Sačuvaj identitet</GameButton></div>
    </GamePanel>
  );
}

function CompanyCashForm({ simulationId, company, editor }) {
  const [form, setForm] = useState({ amount: '', note: '' });
  const submit = async (event) => {
    event.preventDefault();
    const saved = await editor.run(() => interveneCompanyCash(simulationId, company.id, { amount: Number(form.amount), note: form.note }), 'Intervencija novca je evidentirana.');
    if (saved) setForm({ amount: '', note: '' });
  };

  return (
    <GamePanel as="form" eyebrow="GM" title="Intervencija novca" chamfered={false} className="co-form" onSubmit={submit}>
      <div className="co-fields">
        <label>Iznos (+ uplata, − isplata)<input type="number" step={100} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} /></label>
        <label>Napomena<input type="text" maxLength={200} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
      </div>
      <p className="so-note">Intervencija ulazi u knjigu kao „GM intervencija“ i označava eksperimente agenta kao nepouzdane.</p>
      <div className="co-actions"><GameButton variant="primary" type="submit" disabled={editor.isBusy || !Number(form.amount)}>Izvrši</GameButton></div>
    </GamePanel>
  );
}

function CompanyStockForm({ simulationId, company, products, editor }) {
  const activeProducts = products.filter((product) => product.phase !== 'archived');
  const [form, setForm] = useState({ productId: activeProducts[0]?.id ?? '', delta: '' });
  const submit = async (event) => {
    event.preventDefault();
    const saved = await editor.run(
      () => adjustCompanyStock(simulationId, company.id, { productId: Number(form.productId), delta: Number(form.delta) }),
      'Zaliha je korigovana.'
    );
    if (saved) setForm({ ...form, delta: '' });
  };

  return (
    <GamePanel as="form" eyebrow="GM" title="Korekcija slobodne zalihe" chamfered={false} className="co-form" onSubmit={submit}>
      <div className="co-fields">
        <label>
          Proizvod
          <select value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value })}>
            {activeProducts.map((product) => <option key={product.id} value={product.id}>{product.name} (na stanju {product.freeStock})</option>)}
          </select>
        </label>
        <label>Promjena (kom, + ili −)<input type="number" step={1} value={form.delta} onChange={(event) => setForm({ ...form, delta: event.target.value })} /></label>
      </div>
      <div className="co-actions">
        <GameButton variant="primary" type="submit" disabled={editor.isBusy || !form.productId || !Number.isInteger(Number(form.delta)) || !Number(form.delta)}>Koriguj</GameButton>
      </div>
    </GamePanel>
  );
}

export { CompanyCashForm, CompanyIdentityForm, CompanyStockForm };
