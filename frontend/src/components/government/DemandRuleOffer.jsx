import { useState } from 'react';
import { fetchDemandRules } from '../../api/demandRulesApi';
import { draftFromAnswers } from '../../utils/demandRulesUi';
import { GameButton } from '../ui';
import DemandRuleForm from './DemandRuleForm';

// Pravilo iz same odluke (REQ-SW-1444): obrazac se otvara popunjen odgovorom koji je igrač upravo izabrao.
// Sadašnji zahtjevi se i dalje šalju posebno. `readAnswers` se čita tek na klik.
function DemandRuleOffer({ simulationId, stateId, readAnswers, disabled = false }) {
  const [form, setForm] = useState(null);
  const [state, setState] = useState({ busy: false, error: '' });
  const open = async () => {
    setState({ busy: true, error: '' });
    try {
      const { members } = await fetchDemandRules(simulationId, stateId);
      setForm({ members, initial: draftFromAnswers(readAnswers()) });
      setState({ busy: false, error: '' });
    } catch (error) {
      setState({ busy: false, error: error.message });
    }
  };
  const close = () => setForm(null);
  if (form) return <DemandRuleForm simulationId={simulationId} stateId={stateId} members={form.members} initial={form.initial} onSaved={close} onCancel={close} />;
  return (
    <div className="demand-rule-offer">
      <GameButton size="small" disabled={disabled} busy={state.busy} busyLabel="Učitavanje…" onClick={open}>Ubuduće odgovaraj ovako…</GameButton>
      {state.error ? <span className="negative" role="alert">{state.error}</span> : null}
    </div>
  );
}

export default DemandRuleOffer;
