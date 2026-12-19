import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteSimulationState, fetchSimulationById, updateSimulationState } from '../api/simulationsApi';
import { useConfirm } from '../components/ui';
import { describeStateDelete } from '../utils/destructiveConfirmUi';
import { buildStateDebtSummaries, findStateDebtSummaryByStateId } from '../utils/stateDebtUi';
import { validateStateDraft } from '../utils/simulationStatesUi';

// Uredjivanje i brisanje drzave sa njene stranice; podaci simulacije se ucitavaju tek pri otvaranju modala.
function useStateEditor(simulationId, stateId, onSaved) {
  const navigate = useNavigate();
  const [simulation, setSimulation] = useState(null);
  const [isOpening, setIsOpening] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [openError, setOpenError] = useState('');
  const confirm = useConfirm();

  const editedState = simulation?.states.find((state) => Number(state.id) === Number(stateId)) ?? null;
  const memberOptions = useMemo(() => {
    if (!simulation || !editedState?.isConfederation) return [];
    return simulation.states.filter(
      (state) => !state.isConfederation && (!state.confederationId || state.confederationId === editedState.id)
    );
  }, [simulation, editedState]);
  const debtSummary = useMemo(() => {
    if (!simulation || !editedState) return null;
    const summaries = buildStateDebtSummaries(simulation.states, simulation.stateBudgetTransfers ?? []);
    return findStateDebtSummaryByStateId(summaries, editedState.id);
  }, [simulation, editedState]);

  const open = async () => {
    setIsOpening(true);
    setError('');
    setOpenError('');
    try {
      setSimulation(await fetchSimulationById(simulationId));
    } catch (loadError) {
      setOpenError(loadError.message);
    } finally {
      setIsOpening(false);
    }
  };

  const close = () => {
    setSimulation(null);
    setError('');
  };

  const submit = async (draft) => {
    const validationError = validateStateDraft(draft, { mode: 'edit', editedState });
    if (validationError) {
      setError(validationError);
      return;
    }
    try {
      setIsSaving(true);
      await updateSimulationState(simulationId, editedState.id, draft);
      close();
      onSaved();
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    // Potvrda igre (REQ-SW-1198) iznad modala uređivanja; greška servera ostaje u modalu.
    if (isDeleting || !(await confirm(describeStateDelete(editedState)))) return;
    try {
      setIsDeleting(true);
      setError('');
      await deleteSimulationState(simulationId, editedState.id);
      navigate(`/simulations/${simulationId}/states`);
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    simulation,
    editedState,
    memberOptions,
    debtSummary,
    isOpening,
    isSaving,
    isDeleting,
    error,
    openError,
    open,
    close,
    submit,
    remove
  };
}

export default useStateEditor;
