import { useRef, useState } from 'react';
import { saveStateBudgetShares } from '../api/simulationStateFinanceApi';
import { describeBudgetDraft } from '../utils/stateBudgetDeskUi';
import { isDraftDirty, parseShares, sharesFromBudgets } from '../utils/stateBudgetPotsUi';

function useBudgetDeskDraft({ budgets, simulationId, stateId, canEdit, onChanged }) {
  const [draft, setDraft] = useState(null);
  const [selected, setSelected] = useState('military');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const inFlight = useRef(false);
  const saved = sharesFromBudgets(budgets);
  const values = draft ?? saved;
  const dirty = canEdit && (isDraftDirty(values, budgets?.categories ?? []) || Object.values(values).some((value) => !String(value).trim()));
  const preview = describeBudgetDraft(budgets, values);

  const change = (next) => {
    setNotice(null);
    setDraft(next);
  };
  const save = async () => {
    if (!dirty || !preview.valid || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      const result = await saveStateBudgetShares(simulationId, stateId, parseShares(values));
      setDraft(null);
      setNotice({ tone: 'good', text: result.corrected
        ? 'Raspodjela je sačuvana uz primijenjene minimume kasa.'
        : 'Raspodjela je sačuvana.' });
      onChanged(result.budgets);
    } catch (error) {
      setNotice({ tone: 'bad', text: error.message });
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };
  return { values, selected, setSelected, dirty, preview, saving, notice, setNotice, change, save };
}

export default useBudgetDeskDraft;
