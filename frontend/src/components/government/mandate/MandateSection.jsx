import { useState } from 'react';
import useMandate from '../../../hooks/useMandate';
import DirectiveSwitch from '../directive/DirectiveSwitch';
import MinistryManagementSection from '../directive/MinistryManagementSection';
import MandateHistory from './MandateHistory';
import MandateOptionCard from './MandateOptionCard';
import MandateOptionDetails from './MandateOptionDetails';

function premierHint(record) {
  return record.premierTuneEnabled
    ? 'Premijer moze ukljucivati, iskljucivati i podesavati opcije ovog ministra.'
    : 'Premijeru trenutno nije ukljucena opcija "Podesava mandate ministara", pa ova dozvola miruje.';
}

// Kartica "Upravljanje" u panelu funkcije (REQ-SW-380): opcije mandata, dozvola premijeru, v.d. i istorija.
function MandateSection({ simulationId, stateId, post, canEdit, refreshKey, onChanged }) {
  const mandate = useMandate(simulationId, stateId, post, refreshKey);
  const [expanded, setExpanded] = useState(null);
  const { record } = mandate;
  if (!record) {
    return <section className="gov-drawer-card">{mandate.error ? <p className="form-message error">{mandate.error}</p> : <p className="muted-text">Ucitavanje...</p>}</section>;
  }
  const changed = async (action) => {
    if (await action()) onChanged?.();
  };
  const directiveSaved = () => {
    mandate.reload();
    onChanged?.();
  };

  return (
    <section className="gov-drawer-card mandate-card">
      <h4 className="gov-drawer-label">Upravljanje</h4>
      {record.acting ? <p className="ind-note">Funkcija je prazna: ukljucene opcije vodi vrsilac duznosti, bez perka.</p> : null}
      {record.isMinisterPost ? (
        <DirectiveSwitch checked={record.premierMayTune} disabled={!canEdit || mandate.busy}
          onChange={(value) => changed(() => mandate.setPremierMayTune(value))}
          title="Premijer smije mijenjati" description={premierHint(record)} />
      ) : null}
      {record.options.length === 0 ? (
        <p className="dir-hint">Ova funkcija jos nema opcija; stizu sa narednim paketima (budzet, finansije, spoljni poslovi).</p>
      ) : (
        <div className="mandate-options">
          {record.options.map((option) => (
            <MandateOptionCard key={option.key} option={option} canEdit={canEdit} busy={mandate.busy}
              expanded={expanded === option.key}
              onExpand={() => setExpanded((current) => (current === option.key ? null : option.key))}
              onToggle={(enabled) => changed(() => mandate.toggleOption(option.key, enabled))}>
              {option.directiveMinistry ? (
                <MinistryManagementSection simulationId={simulationId} stateId={stateId} ministry={option.directiveMinistry}
                  canEdit={canEdit} embedded refreshKey={refreshKey} onSaved={directiveSaved} />
              ) : null}
              {!option.directiveMinistry && option.paramSpecs?.length ? (
                <MandateOptionDetails option={option} canEdit={canEdit} busy={mandate.busy}
                  onSaveParams={(params) => changed(() => mandate.saveParams(option.key, params))} />
              ) : null}
            </MandateOptionCard>
          ))}
        </div>
      )}
      {mandate.error ? <p className="form-message error">{mandate.error}</p> : null}
      <details className="mandate-history-wrap">
        <summary>Istorija izmjena ({record.changes.length})</summary>
        <MandateHistory changes={record.changes} />
      </details>
    </section>
  );
}

export default MandateSection;
