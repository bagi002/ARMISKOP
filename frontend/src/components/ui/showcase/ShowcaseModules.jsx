import { GameButton, GamePanel } from '..';
import useUiModule from '../../../hooks/useUiModule';
import { UI_MODULES, toggleModuleView } from '../../../utils/uiModules';

function ModuleSwitch({ module }) {
  const isDesk = useUiModule(module.key);
  return (
    <GameButton aria-pressed={isDesk} onClick={() => toggleModuleView(module.key)}>
      {module.label}: {isDesk ? 'Komandni sto' : 'Postojeći prikaz'}
    </GameButton>
  );
}

// Razvojni povratak na postojeći prikaz po ekranu (REQ-SW-1285): važi odmah, na istoj adresi i nad istim podacima.
function ShowcaseModules() {
  return (
    <GamePanel eyebrow="Samo u ovom pregledaču" title="Ekrani na Komandnom stolu">
      <div className="ui-showcase-row">{UI_MODULES.map((module) => <ModuleSwitch key={module.key} module={module} />)}</div>
    </GamePanel>
  );
}

export default ShowcaseModules;
