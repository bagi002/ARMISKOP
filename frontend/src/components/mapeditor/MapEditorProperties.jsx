import { formatRoundedNumber } from '../../utils/displayNumber';
import { resolveObstacleAction } from '../../utils/mapEditorUi';
import { FormField, GameButton, GamePanel } from '../ui';
import AlertMark from '../ui/AlertMark';
import { START_YEAR_MAX, START_YEAR_MIN } from '../../../../shared/game/index.js';

const NAME_MAX = 80;
const DESCRIPTION_MAX = 400;

function SaveReadiness({ problem, target, isLayoutReady, onOpenStep }) {
  if (!problem) {
    return <p className="me-ready is-ok"><span className="me-ready-mark" aria-hidden="true" />Mapa je spremna za čuvanje.{isLayoutReady ? '' : ' Raspored se izračuna pri čuvanju.'}</p>;
  }
  const action = resolveObstacleAction(target);
  return (
    <div className="me-ready is-blocked">
      <p><AlertMark /><span><strong>Prije čuvanja:</strong> {problem}</span></p>
      {action?.kind === 'step' ? <GameButton size="small" onClick={() => onOpenStep(action.key)}>{action.label}</GameButton> : null}
    </div>
  );
}

// Desni panel svojstava (REQ-SW-585, REQ-SW-1060, REQ-SW-1061): ime, opis i predložena godina sa labelom, pomoći i
// greškom uz polje, brojke mape i prva prepreka za čuvanje sa putem do koraka gdje se ispravlja.
function MapEditorProperties({ draft, yearProblem, fieldRefs, showNameError, onOpenStep }) {
  const mapped = draft.entries.filter((entry) => entry.km2 > 0);
  const stats = [
    { label: 'Države', value: draft.statesForSubmit.length },
    { label: 'Teritorija', value: `${formatRoundedNumber(mapped.reduce((sum, entry) => sum + entry.km2, 0))} km²` },
    { label: 'Gradovi', value: draft.cityMarkers.length }
  ];
  const nameError = showNameError && !draft.name.trim() ? 'Upiši ime mape; pod njim se mapa vidi u katalogu scenarija.' : '';
  const bindRef = (key) => (node) => { fieldRefs.current[key] = node; };
  return (
    <aside className="me-props" aria-label="Svojstva mape">
      <GamePanel title="Svojstva mape" className="me-props-panel">
        <FormField label="Ime mape" required error={nameError} help={`${draft.name.length}/${NAME_MAX} znakova`}>
          <input ref={bindRef('name')} type="text" name="map-name" autoComplete="off" value={draft.name} maxLength={NAME_MAX}
            onChange={(event) => draft.setName(event.target.value)} placeholder="npr. Arhipelag Sjever…" />
        </FormField>
        <FormField label="Opis" help={`${draft.description.length}/${DESCRIPTION_MAX} znakova; vidi se u katalogu.`}>
          <textarea name="map-description" rows={3} maxLength={DESCRIPTION_MAX} value={draft.description}
            onChange={(event) => draft.setDescription(event.target.value)} />
        </FormField>
        <FormField label="Predložena početna godina" error={yearProblem} help={yearProblem ? '' : 'Nova igra je nudi kao početnu; igrač je može promijeniti.'}>
          <input ref={bindRef('startYear')} type="number" name="map-start-year" inputMode="numeric" autoComplete="off"
            min={START_YEAR_MIN} max={START_YEAR_MAX} value={draft.startYear} onChange={(event) => draft.setStartYear(event.target.value)} />
        </FormField>
        <dl className="me-stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      </GamePanel>
      <SaveReadiness problem={yearProblem || draft.problem} target={yearProblem ? 'startYear' : draft.problemTarget}
        isLayoutReady={draft.layoutStatus === 'ready'} onOpenStep={onOpenStep} />
    </aside>
  );
}

export default MapEditorProperties;
