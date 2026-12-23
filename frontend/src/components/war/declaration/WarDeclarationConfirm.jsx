import { useState } from 'react';
import { joinNames } from '../../../utils/warDeclarationUi';
import { FormField, GameButton } from '../../ui';
import { ConsequenceList } from './WarDeclarationPreview';

// Potvrda je odvojena od procjene: nazive predlaže server, a igrač ih može promijeniti.
function WarDeclarationConfirm({ preview, isBusy, error, onBack, onConfirm }) {
  const [names, setNames] = useState(preview.suggested);
  const change = (key) => (event) => setNames((current) => ({ ...current, [key]: event.target.value }));
  const field = (key, maxLength) => <input type="text" value={names[key]} maxLength={maxLength} disabled={isBusy} required onChange={change(key)} />;
  return (
    <form className="ks-war-confirm" onSubmit={(event) => {
      event.preventDefault();
      onConfirm(Object.fromEntries(Object.entries(names).map(([key, value]) => [key, value.trim()])));
    }}>
      <p>Objavljujemo rat: <b>{joinNames(preview.opponents.map((profile) => profile.name))}</b>. Objava se ne može povući. Iz rata se izlazi samo mirovnim sporazumom.</p>
      <ConsequenceList preview={preview} />
      <FormField label="Naziv rata">{field('name', 120)}</FormField>
      <details>
        <summary>Nazivi strana</summary>
        <div className="ks-war-picks">
          <FormField label="Naša strana">{field('sideAName', 80)}</FormField>
          <FormField label="Protivnička strana">{field('sideBName', 80)}</FormField>
        </div>
      </details>
      {error ? <p className="ks-war-notice" role="alert">{error}</p> : null}
      <div className="ui-modal-actions">
        <GameButton variant="danger" type="submit" busy={isBusy} busyLabel="Objavljivanje…">Objavi rat</GameButton>
        <GameButton variant="ghost" onClick={onBack} disabled={isBusy}>Nazad na procjenu</GameButton>
      </div>
    </form>
  );
}

export default WarDeclarationConfirm;
