import { useEffect, useState } from 'react';
import { changeDissolution, fetchDissolution } from '../../api/simulationDissolutionApi';
import DashCard from '../state/DashCard';
import { GameButton, useConfirm } from '../ui';
import DissolutionTermsEditor from './DissolutionTermsEditor';
import { ASSIGNMENTS, assignmentKey, describeAssignment, initializeDissolutionTerms } from './dissolutionTermsUi';

const STATUS = {
  voting: 'Glasanje', superseded: 'Zamijenjeno kontra-ponudom', rejected: 'Odbijeno', vetoed: 'Oboreno vetom', applied: 'Primijenjeno'
};

function RoundTerms({ round }) {
  const { terms, inventory, members, tally } = round;
  const nameOf = (id) => members.find(({ stateId }) => stateId === id)?.name ?? `#${id}`;
  return (
    <>
      <p>Predlagač: {nameOf(round.proposerId)} · Pravni nasljednik: {nameOf(terms.successorId)}</p>
      {round.note ? <blockquote>{round.note}</blockquote> : null}
      <p>Za {tally.yes}, protiv {tally.no}, bez glasa {tally.open}. Potrebno {tally.needed} od {tally.total} poslanika.</p>
      <ul>
        {members.map(({ stateId, seats }) => (
          <li key={stateId}>{nameOf(stateId)} ({seats}) · {{ yes: 'za', no: 'protiv' }[round.votes[stateId]] ?? 'čeka se glas'}</li>
        ))}
      </ul>
      {round.outcome?.vetoBy ? <p>Veto je podnijela članica {nameOf(round.outcome.vetoBy)}.</p> : null}
      {terms.treasury.length ? (
        <p>Trezor: {terms.treasury.map(({ memberId, percent }) => `${nameOf(memberId)} ${percent}%`).join(', ')}.</p>
      ) : null}
      {Object.entries(ASSIGNMENTS).map(([key, label]) => {
        if (!terms[key].length) return null;
        const items = new Map(inventory[key].map((item) => [assignmentKey(item), item]));
        return (
          <details key={key}>
            <summary>{label} ({terms[key].length})</summary>
            <ul>
              {terms[key].map((row) => {
                const item = items.get(assignmentKey(row));
                const name = item ? describeAssignment(key, item) : `#${row.id}`;
                const details = key === 'armies' ? ` · novi naziv: ${row.name}` : key === 'weapons' ? ` · ${row.quantity} kom.` : '';
                return <li key={`${assignmentKey(row)}-${row.memberId}`}>{name} → {nameOf(row.memberId)}{details}</li>;
              })}
            </ul>
          </details>
        );
      })}
      {terms.clauses ? <p>Dodatne odredbe: {terms.clauses}</p> : null}
      <p>Stavke bez pojedinačne raspodjele preuzima pravni nasljednik.</p>
    </>
  );
}

function ConfederationDissolutionCard({ simulationId, state, onDone }) {
  const confirm = useConfirm();
  const [record, setRecord] = useState(null);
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
  const voteOpen = round?.status === 'voting';
  const hasVote = Boolean(round?.votes[state.id]);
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
    <DashCard title="Mirno raspuštanje konfederacije" meta={round ? STATUS[round.status] : null}>
      {round ? <RoundTerms round={round} /> : null}
      {edit && record?.membership ? (
        <DissolutionTermsEditor members={record.members} inventory={record.inventory} terms={edit.terms} note={edit.note}
          onNoteChange={(note) => setEdit({ ...edit, note })} onChange={(terms) => setEdit({ ...edit, terms })} onSave={submitProposal} onCancel={() => setEdit(null)} busy={busy} />
      ) : null}
      {record?.membership && !edit ? (
        <div className="form-row">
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
        </div>
      ) : null}
      {history.length ? (
        <details>
          <summary>Prethodne ponude</summary>
          {history.map((previous) => (
            <details key={previous.id}>
              <summary>Ponuda #{previous.id} · {STATUS[previous.status]}</summary>
              <RoundTerms round={previous} />
            </details>
          ))}
        </details>
      ) : null}
      {record?.membership || error ? <GameButton disabled={busy} variant="ghost" onClick={() => act('refresh')}>Osvježi pregovore</GameButton> : null}
      {error ? <p role="alert" className="form-message error">{error}</p> : null}
    </DashCard>
  );
}

export default ConfederationDissolutionCard;
