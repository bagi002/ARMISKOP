import { useState } from 'react';
import { FormField, GameButton, GamePanel } from '..';

// Pregled komponenti: polja forme sa pomoći, greškom i isključenim stanjem (REQ-SW-952, samo dev).
function ShowcaseForms() {
  const [name, setName] = useState('');
  const [isChecked, setChecked] = useState(false);
  const error = isChecked && name.trim().length < 3 ? 'Naziv mora imati najmanje 3 slova.' : undefined;
  const submit = (event) => {
    event.preventDefault();
    setChecked(true);
    if (name.trim().length < 3) event.currentTarget.querySelector('input')?.focus();
  };
  return (
    <GamePanel as="form" noValidate eyebrow="FormField" title="Forma" onSubmit={submit}>
      <div className="ui-showcase-grid">
        <FormField label="Naziv partije" help="Vidi se u spisku sačuvanih partija." error={error} required>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="npr. Balkan 1960" />
        </FormField>
        <FormField label="Scenario">
          <select defaultValue="1950"><option value="1950">Balkan 1950</option><option value="1997">Balkan 1997</option></select>
        </FormField>
        <FormField label="Početna godina" error="Godina mora biti između 1 i 2500.">
          <input type="number" defaultValue={9999} />
        </FormField>
        <FormField label="Mod igre" help="Mod se ne mijenja poslije početka partije.">
          <input value="Samostalna igra" disabled readOnly />
        </FormField>
        <FormField label="Napomena">
          <textarea rows={2} />
        </FormField>
      </div>
      <div className="ui-showcase-row"><GameButton variant="primary" type="submit">Provjeri</GameButton></div>
    </GamePanel>
  );
}

export default ShowcaseForms;
