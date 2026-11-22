import StateEditorModal from './StateEditorModal';
import { createEditStateDraft } from '../utils/simulationStatesUi';

function StateEditorDialog({ simulationId, editor }) {
  if (!editor.editedState) return null;
  return (
    <StateEditorModal
      key={editor.editedState.id}
      simulationId={editor.simulation.hasMap ? simulationId : null}
      isOpen
      mode="edit"
      initialDraft={createEditStateDraft(editor.editedState)}
      availableMemberStates={editor.memberOptions}
      nationalities={editor.simulation.nationalities}
      isSaving={editor.isSaving}
      isDeleting={editor.isDeleting}
      debtSummary={editor.debtSummary}
      errorMessage={editor.error}
      onClose={editor.close}
      onSubmit={editor.submit}
      onDelete={editor.remove}
    />
  );
}

export default StateEditorDialog;
