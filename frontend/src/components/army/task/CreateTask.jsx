import { useId, useState } from 'react';
import { describeSelection } from '../../../utils/armyFormationBoardUi';
import { GameButton } from '../../ui';
import TaskPanel from './TaskPanel';

// Nova formacija od izbora (REQ-SW-1361, REQ-SW-1417). Poslije potvrde izabrana je nova formacija, pa se odmah nastavlja sa njom.
function CreateTask({ work, isSaving, onCreateFormation }) {
  const { index, summary } = work.formations;
  const { roots, units } = summary;
  const formId = useId();
  const [name, setName] = useState('');
  const [removeEmptied, setRemoveEmptied] = useState(false);
  const create = async (event) => {
    event.preventDefault();
    if (await onCreateFormation({ name: name.trim(), removeEmptied })) work.finish('create');
  };
  return (
    <TaskPanel ref={work.panelRef} task="create" title="Nova formacija" note={`U nju odmah prelazi ${describeSelection(index, roots)}.`} backLabel="Izbor" onBack={work.back}
      footer={<GameButton type="submit" form={formId} variant="primary" disabled={isSaving}>Napravi formaciju ({units.length} jed.)</GameButton>}>
      <form id={formId} className="ks-task-form" onSubmit={create}>
        <label>Naziv
          <input value={name} maxLength={80} autoFocus onChange={(event) => setName(event.target.value)} placeholder="Prazno: automatski" />
        </label>
        <label className="ks-formation-check">
          <input type="checkbox" checked={removeEmptied} onChange={(event) => setRemoveEmptied(event.target.checked)} />
          Ukloni formaciju koja ostane prazna
        </label>
      </form>
    </TaskPanel>
  );
}

export default CreateTask;
