import { useState } from 'react';
import useMandate from '../../../hooks/useMandate';
import { ErrorState, GamePanel, LoadingState } from '../../ui';
import DirectiveSwitch from '../directive/DirectiveSwitch';
import MinistryManagementSection from '../directive/MinistryManagementSection';
import MandateOptionCard from './MandateOptionCard';
import MandateOptionDetails from './MandateOptionDetails';
import MinistryTimeline from './MinistryTimeline';

function premierHint(record) {
  return record.premierTuneEnabled
    ? 'Premijer može uključivati, isključivati i podešavati smjernice ovog ministra.'
    : 'Premijeru trenutno nije uključena opcija "Podešava mandate ministara", pa ova dozvola miruje.';
}

// Smjernice i istorija resora (REQ-SW-624; ranije REQ-SW-380): lista smjernica sa stanjem i uredjivacem,
// dozvola premijeru, v.d. i vremenska linija izmjena i odluka.
function MandateOptions({ mandate, simulationId, stateId, canEdit, refreshKey, onChanged }) {
  const [expanded, setExpanded] = useState(null);
  const { record } = mandate;
  if (!record) return mandate.error ? <ErrorState message={mandate.error} /> : <LoadingState message="Učitavanje smjernica…" />;
  const changed = async (action) => {
    if (await action()) onChanged?.();
  };
  const directiveSaved = () => {
    mandate.reload();
    onChanged?.();
  };

  return (
    <GamePanel className="gov-directives" eyebrow="Smjernice → stanje → izmijeni" title="Kako resor radi sam" chamfered={false}>
      {record.acting ? <p className="gov-note">Funkcija je prazna: uključene smjernice vodi vršilac dužnosti, bez perka.</p> : null}
      {record.isMinisterPost ? (
        <DirectiveSwitch checked={record.premierMayTune} disabled={!canEdit || mandate.busy}
          onChange={(value) => changed(() => mandate.setPremierMayTune(value))}
          title="Premijer smije mijenjati" description={premierHint(record)} />
      ) : null}
      {record.options.length === 0 ? <p className="so-note">Ova funkcija još nema smjernica.</p> : (
        <ul className="gov-directive-list">
          {record.options.map((option) => (
            <MandateOptionCard key={option.key} option={option} canEdit={canEdit} busy={mandate.busy} expanded={expanded === option.key}
              onExpand={() => setExpanded((current) => (current === option.key ? null : option.key))}
              onToggle={(enabled) => changed(() => mandate.toggleOption(option.key, enabled))}>
              {option.directiveMinistry ? (
                <MinistryManagementSection simulationId={simulationId} stateId={stateId} ministry={option.directiveMinistry}
                  canEdit={canEdit} refreshKey={refreshKey} onSaved={directiveSaved} />
              ) : null}
              {!option.directiveMinistry && option.paramSpecs?.length ? (
                <MandateOptionDetails option={option} canEdit={canEdit} busy={mandate.busy}
                  onSaveParams={(params) => changed(() => mandate.saveParams(option.key, params))} />
              ) : null}
            </MandateOptionCard>
          ))}
        </ul>
      )}
      {mandate.error ? <p className="so-note is-error" role="alert">{mandate.error}</p> : null}
    </GamePanel>
  );
}

function MandateSection({ simulationId, stateId, post, canEdit, decisions = [], refreshKey, onChanged }) {
  const mandate = useMandate(simulationId, stateId, post, refreshKey);
  return (
    <>
      <MandateOptions mandate={mandate} simulationId={simulationId} stateId={stateId} canEdit={canEdit}
        refreshKey={refreshKey} onChanged={onChanged} />
      {mandate.record ? (
        <GamePanel className="gov-history" eyebrow="Istorija resora" title="Vremenska linija" chamfered={false}>
          <MinistryTimeline changes={mandate.record.changes} decisions={decisions} post={post} />
        </GamePanel>
      ) : null}
    </>
  );
}

export { MandateOptions };
export default MandateSection;
