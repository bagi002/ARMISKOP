import AreaTask from './AreaTask';
import ArmyOverviewTask from './ArmyOverviewTask';
import BorderTask from './BorderTask';
import CreateTask from './CreateTask';
import FormationListTask from './FormationListTask';
import MoreTask from './MoreTask';
import MoveTask from './MoveTask';
import ReorganizationTask from './ReorganizationTask';
import SelectionTask from './SelectionTask';
import SupplyTask from './SupplyTask';

const TASKS = Object.freeze({
  army: ArmyOverviewTask, list: FormationListTask, reorganize: ReorganizationTask, selection: SelectionTask,
  move: MoveTask, create: CreateTask, area: AreaTask, borders: BorderTask, more: MoreTask, supply: SupplyTask
});

// Jedina ploča desno (REQ-SW-1417): u svakom trenutku nosi tačno jedan posao, pa se radnje nikad ne slažu jedna ispod druge.
// Posao se bira u useFormationTask, a ključ čuva da unesen naziv ili kvačica ne pređu na drugi izbor.
function ArmyTaskPanel(props) {
  const { task, formations } = props.work;
  const Task = TASKS[task];
  const { roots } = formations.summary;
  return <Task key={['move', 'create'].includes(task) ? `${task}-${roots.join(',')}` : task} {...props} formations={formations} />;
}

export default ArmyTaskPanel;
