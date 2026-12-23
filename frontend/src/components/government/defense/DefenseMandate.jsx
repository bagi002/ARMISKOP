import { useState } from 'react';
import { describeCandidateShortage } from '../../../utils/candidateSupplyUi';
import { DEFENSE_POST } from '../../../utils/defenseDeskUi';
import { describePremierPermission } from '../../../utils/defenseMandateDraftUi';
import { ConfirmDialog, ErrorState, GameButton, GameModal, LoadingState } from '../../ui';
import CandidatePicker from '../CandidatePicker';
import DirectiveSwitch from '../directive/DirectiveSwitch';
import MinisterSection from '../MinisterSection';
import DefenseDirectiveEditor from './DefenseDirectiveEditor';

function PremierPermission({ mandate, canEdit, onSaved }) {
  const [pending, setPending] = useState(null);
  const record = mandate.record;
  if (!record?.isMinisterPost) return null;
  const save = async () => {
    if (await mandate.setPremierMayTune(pending)) onSaved();
    setPending(null);
  };
  return (
    <div className="ks-mandate-permission">
      <DirectiveSwitch checked={record.premierMayTune} disabled={mandate.busy || !canEdit} onChange={setPending}
        title="Premijer smije mijenjati mandat" description={describePremierPermission(record)} />
      <ConfirmDialog isOpen={pending !== null} isBusy={mandate.busy} title="Promijeniti dozvolu premijeru?"
        message={pending ? 'Premijer dobija dozvolu da podešava smjernice Odbrane kada mu to njegov mandat dopušta.'
          : 'Premijer gubi dozvolu da podešava smjernice Odbrane.'}
        confirmLabel="Potvrdi dozvolu" onConfirm={save} onCancel={() => setPending(null)} />
    </div>
  );
}

function DefenseMandate({ government, mandate, context, selected, drafts, onSelect, onDraft, picking, onPick, onReport, finance }) {
  const { overview, simulationId, canEdit } = context;
  const post = overview.post;
  const options = mandate.record?.options ?? [];
  const onSaved = () => government.reload();
  const appoint = async (engineer) => {
    if (await government.appoint(DEFENSE_POST, engineer, post.label)) onPick(false);
  };
  return (
    <div className="ks-mandate-desk">
      <aside className="ks-plate ks-mandate-rail">
        <h4>Smjernice Odbrane</h4>
        <div className="ks-scroll ks-mandate-rail-scroll">
          {mandate.record?.acting ? <p className="ks-tone-quiet">Uključene smjernice vodi vršilac dužnosti, bez perka.</p> : null}
          {mandate.record ? options.length ? (
            <ul>
              {options.map((option) => (
                <li key={option.key}>
                  <GameButton aria-pressed={option.key === selected?.key} disabled={mandate.busy} onClick={() => onSelect(option.key)}>
                    <strong>{option.label}</strong>
                    <small>{option.enabled ? 'Uključena' : 'Isključena'}{drafts[option.key] ? ' · Nacrt' : ''}</small>
                  </GameButton>
                </li>
              ))}
            </ul>
          ) : <p>Odbrana nema smjernica.</p> : mandate.error ? <p>Smjernice nisu dostupne.</p> : <LoadingState message="Učitavanje smjernica…" />}
          <PremierPermission mandate={mandate} canEdit={canEdit} onSaved={onSaved} />
          {mandate.error && !selected && mandate.record ? <p className="ks-tone-bad" role="alert">{mandate.error}</p> : null}
          {government.error ? <ErrorState compact message={government.error} onRetry={government.reload} /> : null}
          {post ? (
            <MinisterSection simulationId={simulationId} post={post} busy={government.busy} canEdit={canEdit}
              shortage={describeCandidateShortage(government.record, post)} onAppoint={() => onPick(true)} onDismiss={() => government.dismiss(post.post, post.label)} />
          ) : null}
        </div>
      </aside>
      {selected ? (
        <DefenseDirectiveEditor key={selected.key} option={selected} draft={drafts[selected.key]} onChange={(draft) => onDraft(selected.key, draft)}
          canEdit={canEdit} mandate={mandate} finance={finance} onSaved={onSaved} onReport={onReport} />
      ) : (
        <section className="ks-plate ks-scroll ks-defense-work">
          <p>{canEdit ? 'Izaberi smjernicu za uređivanje ili pregled.' : 'Samo pregled. Smjernice mijenja ovlašćeni igrač.'}</p>
          <GameButton size="small" onClick={() => onReport()}>Otvori izvještaj</GameButton>
        </section>
      )}
      <GameModal isOpen={Boolean(post && canEdit && picking)} title="Imenuj nosioca Odbrane"
        onClose={government.busy ? undefined : () => onPick(false)}>
        {post && picking ? <CandidatePicker record={government.record} post={post} busy={government.busy}
          onPick={appoint} onBack={() => onPick(false)} /> : null}
      </GameModal>
    </div>
  );
}

export default DefenseMandate;
