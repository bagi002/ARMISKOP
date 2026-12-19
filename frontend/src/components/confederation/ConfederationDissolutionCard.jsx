import { useEffect, useState } from 'react';
import { changeDissolution, fetchDissolution } from '../../api/simulationDissolutionApi';
import { GameButton, GameModal, useConfirm } from '../ui';
import { timelineFromSimulation } from '../../utils/procurementUi';
import DissolutionRoundReport, { describeDissolutionRound } from './DissolutionRoundReport';
import DissolutionTermsEditor from './DissolutionTermsEditor';
import { initializeDissolutionTerms } from './dissolutionTermsUi';

const TITLE = 'Mirno raspuštanje konfederacije';

function ConfederationDissolutionCard({ simulationId, state, simulation, onDone }) {
  const confirm = useConfirm();
  const [record, setRecord] = useState(null);
  const [isOpen, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchDissolution(simulationId, state.id)
      .then((data) => { if (active) setRecord(data); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [simulationId, state.id]);

  const [round, ...history] = record?.rounds ?? [];
  if (!state.confederation && !record?.membership && !round) return null;
  const voteOpen = Boolean(record?.membership && round?.status === 'voting');
  const timeline = timelineFromSimulation(simulation);
  const summary = round ? describeDissolutionRound(round, timeline) : null;
  const hasVote = Boolean(round?.votes[state.id]);
  const openLabel = voteOpen ? (hasVote ? 'Otvori glasanje' : 'Pregledaj uslove i glasaj') : round ? 'Otvori izvještaj' : 'Otvori pregovore';
  const close = () => setOpen(false);
  const act = async (action) => {
    setBusy(true);
    setError('');
    try {
      const data = action === 'refresh'
        ? await fetchDissolution(simulationId, state.id)
        : await changeDissolution(simulationId, state.id, { action, roundId: action === 'propose' ? edit.roundId : round?.id ?? null, terms: edit?.terms, note: edit?.note });
      setRecord(data);
      if (action === 'propose') setEdit(null);
      if (record?.membership && !data.membership) onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const submitProposal = async () => {
    const title = 'Pošalji uslove na glasanje';
    if (await confirm({ title, message: 'Slanje ponude upisuje glas predlagača za ove uslove. Ako svim drugim članicama upravljaju njihove vlade, ishod se obračunava odmah.', confirmLabel: title })) {
      await act('propose');
    }
  };
  const vote = async (action) => {
    const title = { yes: 'Glasaj za raspuštanje', no: 'Glasaj protiv raspuštanja', veto: 'Podnesi veto' }[action];
    if (await confirm({ title, message: 'Odluka važi za prikazanu verziju. Usvojeni sporazum odmah pokreće raspodjelu.', confirmLabel: title })) {
      await act(action);
    }
  };

  return (
    <div className="form-row">
      <span><strong>{TITLE}</strong>{summary ? <> · {summary}</> : null}</span>
      <GameButton size="small" variant={voteOpen && !hasVote ? 'primary' : 'secondary'} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {openLabel}
      </GameButton>
      <GameModal isOpen={isOpen} title={TITLE} subtitle={summary} onClose={close} size="wide"
        footer={(
          <>
            {record?.membership && !edit ? (
              <>
                <GameButton disabled={busy} onClick={() => setEdit({ roundId: round?.id ?? null, note: '', terms: initializeDissolutionTerms(round?.terms, record.members) })}>
                  {voteOpen ? 'Predloži izmjene' : 'Predloži uslove'}
                </GameButton>
                {voteOpen && !hasVote ? (
                  <>
                    <GameButton disabled={busy} variant="primary" onClick={() => vote('yes')}>Glasaj za</GameButton>
                    <GameButton disabled={busy} onClick={() => vote('no')}>Glasaj protiv</GameButton>
                  </>
                ) : null}
                {voteOpen && record.canVeto ? <GameButton disabled={busy} variant="danger" onClick={() => vote('veto')}>Podnesi veto</GameButton> : null}
              </>
            ) : null}
            {record?.membership || error ? <GameButton disabled={busy} variant="ghost" onClick={() => act('refresh')}>Osvježi pregovore</GameButton> : null}
            <GameButton onClick={close}>Nazad na Odnose</GameButton>
          </>
        )}>
        {round ? <DissolutionRoundReport round={round} /> : null}
        {edit && record?.membership ? (
          <DissolutionTermsEditor members={record.members} inventory={record.inventory} terms={edit.terms} note={edit.note}
            onNoteChange={(note) => setEdit({ ...edit, note })} onChange={(terms) => setEdit({ ...edit, terms })} onSave={submitProposal} onCancel={() => setEdit(null)} busy={busy} />
        ) : null}
        {history.length ? (
          <details>
            <summary>Prethodne ponude</summary>
            {history.map((previous) => (
              <details key={previous.id}>
                <summary>Ponuda #{previous.id} · {describeDissolutionRound(previous, timeline)}</summary>
                <DissolutionRoundReport round={previous} />
              </details>
            ))}
          </details>
        ) : null}
        {error ? <p role="alert" className="form-message error">{error}</p> : null}
      </GameModal>
    </div>
  );
}

export default ConfederationDissolutionCard;
