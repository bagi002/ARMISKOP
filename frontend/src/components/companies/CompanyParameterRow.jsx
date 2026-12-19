import { PARAMETER_HINTS, formatParameterValue } from '../../utils/companyAgentUi';
import { PARAMETER_OWNER_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatTurn } from '../../utils/procurementUi';
import { Chip, GameButton } from '../ui';

function describeChange(parameter, timeline) {
  if (parameter.source === 'initial') return 'nije mijenjan';
  const parts = [SOURCE_LABELS[parameter.source] ?? parameter.source, formatTurn(parameter.updatedTurn, timeline)];
  if (parameter.cooldownUntil && parameter.cooldownUntil > (timeline?.turn ?? 0)) parts.push(`pauza do ${formatTurn(parameter.cooldownUntil, timeline)}`);
  return parts.join(' · ');
}

function isInvalid(parameter, draft) {
  if (!draft) return false;
  const value = Number(draft.value);
  return !Number.isFinite(value) || draft.value === '' || value < parameter.min || value > parameter.max;
}

// Kolone DataTable-a za parametre agenta (REQ-SW-170, REQ-SW-633): vrednost, pocetna vrednost (nagib misije), korak,
// logicke granice i poslednja promena; nacrt izmjene (draft) po parametru drzi roditelj.
function buildParameterColumns({ drafts, setDraft, tiltKeys, timeline, isBusy, onSave, readOnly = false }) {
  const columns = [
    {
      key: 'label', label: 'Parametar',
      render: (parameter) => (
        <>
          <strong>{parameter.label}</strong>
          {tiltKeys.has(parameter.key) ? <Chip tone="gold">misija</Chip> : null}
          <span className="ui-muted procurement-subline" title={parameter.key}>{PARAMETER_HINTS[parameter.key] ?? ''}</span>
        </>
      )
    },
    {
      key: 'value', label: 'Vrijednost',
      render: (parameter) => {
        const draft = drafts[parameter.key];
        return draft ? (
          <input type="number" step={parameter.step || 'any'} min={parameter.min} max={parameter.max} value={draft.value}
            aria-label={`Nova vrijednost: ${parameter.label}`} onChange={(event) => setDraft(parameter.key, { ...draft, value: event.target.value })} />
        ) : (
          <>
            <strong>{formatParameterValue(parameter.value)}</strong>
            <span className="ui-muted procurement-subline">početno {formatParameterValue(parameter.initial)}</span>
          </>
        );
      }
    },
    {
      key: 'step', label: 'Korak · granice',
      render: (parameter) => (
        <>
          ±{formatParameterValue(parameter.step)}
          <span className="ui-muted procurement-subline">{formatParameterValue(parameter.min)} do {formatParameterValue(parameter.max)}</span>
        </>
      )
    },
    { key: 'changedBy', label: 'Mijenja', render: (parameter) => PARAMETER_OWNER_LABELS[parameter.changedBy] ?? parameter.changedBy },
    {
      key: 'lastChange', label: 'Posljednja promjena',
      render: (parameter) => {
        const draft = drafts[parameter.key];
        return draft ? (
          <input type="text" placeholder="Razlog (upisuje se u istoriju)" value={draft.reason} maxLength={200} aria-label={`Razlog: ${parameter.label}`}
            onChange={(event) => setDraft(parameter.key, { ...draft, reason: event.target.value })} />
        ) : (
          <>
            {describeChange(parameter, timeline)}
            {parameter.source !== 'initial' && parameter.reason ? <span className="ui-muted procurement-subline">{parameter.reason}</span> : null}
          </>
        );
      }
    }
  ];
  if (readOnly) return columns;
  columns.push({
    key: 'actions', label: 'Radnje', className: 'companies-row-actions',
    render: (parameter) => {
      const draft = drafts[parameter.key];
      if (!draft) {
        return <GameButton variant="ghost" onClick={() => setDraft(parameter.key, { value: parameter.value, reason: '' })} disabled={isBusy}>Postavi</GameButton>;
      }
      return (
        <>
          <GameButton variant="primary" onClick={() => onSave(parameter, { ...draft, value: Number(draft.value) })} disabled={isBusy || isInvalid(parameter, draft)}>Sačuvaj</GameButton>
          <GameButton variant="ghost" onClick={() => setDraft(parameter.key, null)} disabled={isBusy}>Odustani</GameButton>
        </>
      );
    }
  });
  return columns;
}

export default buildParameterColumns;
