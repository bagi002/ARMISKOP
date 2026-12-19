import { EVENT_KIND_LABELS, PASSAGE_DIRECTIONS, TREATY_KINDS, describeTreaty, formatSigned } from '../../../utils/diplomacyUi';
import { resolveTreatyCancelState } from '../../../utils/diplomacyAccessUi';
import { describeForecast } from '../../../utils/embassyUi';
import { treatySymbol } from '../../../utils/komandaSymbols';
import { signedEffect } from '../../../utils/relationsDeskUi';
import { DossierSection, KomandaSymbol } from '../../komanda';

const VISIBLE_EVENTS = 3;

function treatyNote(treaty, names) {
  if (treaty.kind !== 'passage') return null;
  return treaty.granteeStateId ? `prolaz ima ${names.get(treaty.granteeStateId) ?? treaty.granteeStateId}` : PASSAGE_DIRECTIONS[treaty.terms?.direction] ?? null;
}

// Sporazumi na snazi: vrsta, rok i raskid saveza.
function DossierTreaties({ treaties, names, access, busy, stateId, onCancelAlliance }) {
  return (
    <DossierSection title="Na snazi">
      {treaties.length ? (
        <ul className="ks-list">
          {treaties.map((treaty) => {
            const cancelBy = resolveTreatyCancelState(treaty, access, stateId);
            const hasEnd = treaty.endTurn !== null && treaty.endTurn !== undefined;
            const hasNotice = treaty.noticeTurn !== null && treaty.noticeTurn !== undefined;
            const note = treatyNote(treaty, names);
            return (
              <li key={treaty.id} title={describeTreaty(treaty, names)}>
                <KomandaSymbol name={treatySymbol(treaty.kind)} />
                <span>
                  {TREATY_KINDS[treaty.kind]?.label ?? treaty.kind}{note ? <small>{note}</small> : null}{hasNotice ? <small className="ks-tone-warn">najavljen raskid</small> : null}
                  {cancelBy !== null ? <small><button type="button" className="ks-link" disabled={busy} onClick={() => onCancelAlliance(treaty, cancelBy)}>Najavi raskid</button></small> : null}
                </span>
                <b>{hasEnd ? `do poteza ${treaty.endTurn}` : 'bez roka'}</b>
              </li>
            );
          })}
        </ul>
      ) : <p className="ks-tone-quiet">Nema sporazuma na snazi.</p>}
    </DossierSection>
  );
}

function EventRow({ group, names }) {
  const turns = group.fromTurn === group.toTurn ? `potez ${group.toTurn}` : `potezi ${group.fromTurn}–${group.toTurn}`;
  const label = EVENT_KIND_LABELS[group.kind] ?? group.kind;
  const note = group.count === 1 ? group.note : '';
  // Istek i potpis nemaju krivca; kad je odnos promijenjen, važno je ko je to uradio.
  const actor = group.delta ? [note ? label : '', names.get(group.actorId)].filter(Boolean).join(' · ') : '';
  return (
    <li>
      <span title={`${label} · ${names.get(group.actorId) ?? ''}`}>{note || label}{group.count > 1 ? ` ×${group.count}` : ''}{actor ? <small>{actor}</small> : null}</span>
      {group.delta ? <span className={`ks-tone-${group.delta > 0 ? 'good' : 'bad'}`}>{formatSigned(group.delta).replace('-', '−')}</span> : null}
      <b>{turns}</b>
    </li>
  );
}

// Istorija para: posljednji događaji odmah, a stariji na klik.
function DossierEvents({ history, names }) {
  const recent = history.slice(0, VISIBLE_EVENTS);
  const older = history.slice(VISIBLE_EVENTS);
  return (
    <DossierSection title="Posljednji događaji">
      {recent.length ? <ul className="ks-list">{recent.map((group) => <EventRow key={group.id} group={group} names={names} />)}</ul>
        : <p className="ks-tone-quiet">Još nema zapisa.</p>}
      {older.length ? (
        <details className="ks-older">
          <summary>Stariji događaji ({older.length})</summary>
          <ul className="ks-list">{older.map((group) => <EventRow key={group.id} group={group} names={names} />)}</ul>
        </details>
      ) : null}
    </DossierSection>
  );
}

// Od čega se sastoji promjena odnosa u sljedećem potezu (REQ-SW-654).
function DossierForecast({ forecast }) {
  if (!forecast) return null;
  return (
    <DossierSection title="Zašto se odnos mijenja">
      <ul className="ks-list">
        {describeForecast(forecast).map((part) => <li key={part.key}><span className="ks-capital">{part.label}</span><b>{signedEffect(part.value)}</b></li>)}
        <li><span>Sljedeći potez</span><b className={`ks-tone-${forecast.change < -0.004 ? 'bad' : forecast.change > 0.004 ? 'good' : 'quiet'}`}>{signedEffect(forecast.change)}</b></li>
      </ul>
    </DossierSection>
  );
}

export { DossierEvents, DossierForecast, DossierTreaties };
