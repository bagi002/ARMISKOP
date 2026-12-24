import { useMemo } from 'react';
import useMapLayoutWorker from '../../hooks/useMapLayoutWorker';
import { buildPreviewRequest } from '../../utils/mapCatalogUi';
import { fieldElementId } from '../../utils/newGameWizardState';
import { findChosenSlot, resolveMapPick } from '../../utils/newGameStateProfile';
import { listPlayableSlots } from '../../utils/newGameWizardUi';
import WizardStateDossier from './WizardStateDossier';
import WizardStateMap from './WizardStateMap';

// Izbor države u samostalnoj igri na Komandnom stolu (REQ-SW-1438, Issue #884): karta scenarija lijevo, dosije desno.
function WizardStateDesk({ wizard, actions }) {
  const { template, control } = wizard;
  const slots = useMemo(() => listPlayableSlots(template), [template]);
  const preview = useMemo(() => buildPreviewRequest(template), [template]);
  const { result, error } = useMapLayoutWorker(preview?.request ?? null);
  const chosen = findChosenSlot(template, control);
  const pick = (key) => key && actions.setControl(key, 0);
  const hasConfederation = slots.some((slot) => slot.kind === 'confederation');
  return (
    <div className="ng-state-desk">
      {wizard.notice ? <p className="ng-notice" role="status">{wizard.notice}</p> : null}
      <section className="ng-state-board" aria-label="Izbor države">
        <WizardStateMap preview={preview} layout={result} failed={!preview || Boolean(error && !result)} slots={slots} chosen={chosen}
          onPick={(key) => pick(resolveMapPick(slots, chosen?.key, key))} />
        <p className="ng-hint">
          Klikni državu na karti ili je izaberi ispod.
          {hasConfederation ? ' Još jedan klik na konfederaciju bira njenu republiku. Jednom u partiji možeš sa konfederacije preći na republiku.' : ''}
        </p>
        <ul id={fieldElementId('states')} className="ng-state-picks" aria-label="Države scenarija">
          {slots.map((slot) => (
            <li key={slot.key} className={slot.kind === 'member' ? 'is-member' : ''}>
              <button type="button" aria-pressed={slot.key === chosen?.key} style={slot.color ? { '--ng-state-color': slot.color } : undefined}
                onClick={() => pick(slot.key)}>{slot.label}</button>
            </li>
          ))}
        </ul>
      </section>
      {chosen ? (
        <WizardStateDossier template={template} slot={chosen} startYear={Number(wizard.startYear)} neighbors={result?.neighbors ?? null}
          onLead={() => actions.next()} onStartNow={actions.startNow} isSaving={wizard.isSaving} />
      ) : null}
    </div>
  );
}

export default WizardStateDesk;
