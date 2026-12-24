import { useConfirm } from '../components/ui';
import { isCreationStateDraftMeaningful } from '../utils/simulationCreationUi';

// Brisanje države iz nacrta mape (REQ-SW-1061): popunjena država traži potvrdu, prazna ne. Vraća true ako je obrisana.
function useDraftStateRemoval(draft) {
  const confirm = useConfirm();
  return async (index) => {
    const state = draft.states[index];
    if (isCreationStateDraftMeaningful(state)) {
      const name = String(state.name ?? '').trim();
      const approved = await confirm({
        title: name ? `Obrisati državu „${name}“?` : 'Obrisati ovu državu?',
        message: draft.geography
          ? 'Država i njeni gradovi se uklanjaju iz nacrta, a njene ćelije postaju more. Mapa u katalogu se ne mijenja dok ne sačuvaš.'
          : 'Država i njeni gradovi se uklanjaju iz nacrta. Mapa u katalogu se ne mijenja dok ne sačuvaš.',
        confirmLabel: 'Obriši državu', tone: 'red'
      });
      if (!approved) return false;
    }
    draft.deleteState(index);
    return true;
  };
}

export default useDraftStateRemoval;
