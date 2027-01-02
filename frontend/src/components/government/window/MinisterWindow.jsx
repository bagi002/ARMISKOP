import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useDirectiveDrafts from '../../../hooks/useDirectiveDrafts';
import useMandate from '../../../hooks/useMandate';
import { describeCandidateShortage } from '../../../utils/candidateSupplyUi';
import { engineerPath } from '../../../utils/educationUi';
import { postColor } from '../../../utils/governmentUi';
import { groupDirectives } from '../../../utils/mandateBriefUi';
import { ConfirmDialog, ErrorState, GameButton, GameModal, LoadingState } from '../../ui';
import DirectiveSwitch from '../directive/DirectiveSwitch';
import MinistryManagementSection from '../directive/MinistryManagementSection';
import MinistryTimeline from '../mandate/MinistryTimeline';
import MinisterSection from '../MinisterSection';
import PendingDecisionsBar from '../PendingDecisionsBar';
import DirectiveList from './DirectiveList';
import DirectivePanel from './DirectivePanel';
import ScienceBrief from './ScienceBrief';

// Prozor jednog mjesta za stolom (REQ-SW-1422), isti za premijera i svih sedam ministara: ko je, šta čeka odgovor,
// smjernice sa učinkom i planom, istorija. Odbrana uz to ima ulaz u svoj puni ekran.
function MinisterWindow({ post, seat, government, simulationId, stateId, canEdit, historyOpen, onPick, onDefense, onClose }) {
  const navigate = useNavigate();
  const { record } = government;
  const mandate = useMandate(simulationId, stateId, post.post, post.holder?.id);
  const options = mandate.record?.options ?? [];
  const drafts = useDirectiveDrafts(mandate.record?.options);
  const [selectedKey, setSelectedKey] = useState(null);
  const selected = options.find(({ key }) => key === selectedKey) ?? groupDirectives(options)[0]?.items[0] ?? null;
  const investment = options.find(({ directiveMinistry }) => directiveMinistry) ?? null;
  const changed = async (action) => {
    const saved = await action();
    if (saved) government.reload();
    return saved;
  };
  const save = async (params) => {
    if (await changed(() => mandate.saveParams(selected.key, params))) drafts.change(selected.key, null);
  };
  const openPerson = (event) => {
    if (!drafts.unsaved.size || !post.holder) return;
    event.preventDefault();
    drafts.guard(() => navigate(engineerPath(simulationId, post.holder.id)));
  };
  const panelProps = { canEdit, busy: mandate.busy, error: mandate.error };

  return (
    <GameModal isOpen className="ks-minister-window" title={post.label} onClose={() => drafts.guard(onClose)}
      subtitle={!post.holder && mandate.record?.acting ? 'Uključene smjernice vodi vršilac dužnosti, bez perka.' : undefined}>
      <div className="ks-minister" style={{ '--gov-color': postColor(post.post) }}>
        <div className="ks-minister-head">
          <MinisterSection simulationId={simulationId} post={post} canEdit={canEdit} busy={government.busy} onOpenPerson={openPerson}
            shortage={describeCandidateShortage(record, post)} onAppoint={() => onPick(post.post)} onDismiss={() => government.dismiss(post.post, post.label)} />
          {onDefense ? <GameButton onClick={() => drafts.guard(onDefense)}>Otvori Odbranu</GameButton> : null}
        </div>
        {government.error ? <ErrorState compact title="Radnja u resoru nije uspjela" message={government.error} /> : null}
        {seat.decisions.length ? (
          <div className="ks-scroll ks-minister-decisions">
            <PendingDecisionsBar simulationId={simulationId} stateId={stateId} record={{ ...record, pendingDecisions: seat.decisions }}
              canEdit={canEdit} onAnswered={government.reload} />
          </div>
        ) : null}
        {mandate.record ? (
          <div className="ks-minister-work">
            <div className="ks-scroll ks-directive-list">
              {options.length ? null : <p className="ks-tone-quiet">Ova funkcija još nema smjernica.</p>}
              <DirectiveList options={options} selectedKey={selected?.key} drafts={drafts.unsaved} plan={drafts.plan} canEdit={canEdit} busy={mandate.busy}
                onSelect={setSelectedKey} onToggle={(key, enabled) => changed(() => mandate.toggleOption(key, enabled))} />
              {mandate.record.isMinisterPost ? (
                <DirectiveSwitch checked={mandate.record.premierMayTune} disabled={!canEdit || mandate.busy}
                  onChange={(value) => changed(() => mandate.setPremierMayTune(value))} title="Premijer smije mijenjati smjernice"
                  description={mandate.record.premierTuneEnabled ? 'Premijer može podešavati uključene smjernice ovog ministra, ali ih ne uključuje ni isključuje.'
                    : 'Premijeru nije uključena smjernica „Podešava smjernice ministara“, pa ova dozvola miruje.'} />
              ) : null}
              {['premier', 'education'].includes(post.post) ? (
                <ScienceBrief simulationId={simulationId} stateId={stateId}
                  onOpen={() => drafts.guard(() => navigate(`/simulations/${simulationId}/states/${stateId}?tab=science`))} />
              ) : null}
            </div>
            {/* Uređivač ulaganja ostaje otvoren i kad se gleda druga smjernica, da nacrt i plan ostanu. */}
            {investment ? (
              <div className="ks-directive-slot" hidden={selected?.key !== investment.key}>
                <DirectivePanel {...panelProps} option={investment}>
                  <MinistryManagementSection hideSwitch simulationId={simulationId} stateId={stateId} ministry={investment.directiveMinistry} canEdit={canEdit}
                    refreshKey={`${post.holder?.id ?? 'v.d.'}:${investment.enabled}`} onState={drafts.setDirective}
                    onSaved={() => { mandate.reload(); government.reload(); }} />
                </DirectivePanel>
              </div>
            ) : null}
            {selected && selected !== investment ? (
              <div className="ks-directive-slot">
                <DirectivePanel key={selected.key} {...panelProps} option={selected} params={drafts.params[selected.key]}
                  onChange={(params) => drafts.change(selected.key, params)} onSave={save} />
              </div>
            ) : null}
          </div>
        ) : mandate.error ? <ErrorState message={mandate.error} onRetry={mandate.reload} /> : <LoadingState message="Učitavanje smjernica…" />}
        {mandate.record ? (
          <details className="ks-minister-history" open={historyOpen}>
            <summary>Istorija resora</summary>
            <div className="ks-scroll"><MinistryTimeline changes={mandate.record.changes ?? []} decisions={record.recentDecisions ?? []} post={post.post} /></div>
          </details>
        ) : null}
      </div>
      <ConfirmDialog isOpen={drafts.asking} title="Odbaciti izmjene?" confirmLabel="Odbaci izmjene" cancelLabel="Nastavi uređivanje" tone="red"
        message="Izmjene smjernica nisu sačuvane. Ako nastaviš, biće izgubljene." onConfirm={drafts.discard} onCancel={drafts.keep} />
    </GameModal>
  );
}

export default MinisterWindow;
