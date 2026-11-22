import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainMenuList from '../home/MainMenuList';
import SettingsScreen from '../home/SettingsScreen';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import PauseFeedbackForm from './PauseFeedbackForm';

const PAUSE_ITEMS = Object.freeze([
  { key: 'resume', label: 'Nastavi', detail: 'Povratak u partiju' },
  { key: 'support', label: 'Podrska', detail: 'Bug, unapredjenje ili predlog' },
  { key: 'settings', label: 'Podesavanja', detail: 'Izgled igre' },
  { key: 'load', label: 'Ucitaj partiju', detail: 'Sve sacuvane partije', to: '/simulations' },
  { key: 'menu', label: 'Glavni meni', detail: 'Izlazak iz partije', to: '/' }
]);

function PauseMain({ onResume, onSettings, onSupport }) {
  const navigate = useNavigate();
  const items = useMemo(() => PAUSE_ITEMS, []);
  const activate = useCallback((item) => {
    if (item.key === 'resume') onResume();
    else if (item.key === 'support') onSupport();
    else if (item.key === 'settings') onSettings();
    else if (item.to) navigate(item.to);
  }, [navigate, onResume, onSettings, onSupport]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate: activate, onBack: onResume });
  return <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={activate} label="Meni pauze" />;
}

// Meni pauze: Esc otvara/zatvara; Podrska pamti stranicu i salje MD prijavu (REQ-SW-572, REQ-SW-636).
function PauseMenu({ onResume, pageContext }) {
  const [screen, setScreen] = useState('main');
  return (
    <div className="gs-pause" role="dialog" aria-modal="true" aria-label="Pauza">
      <div className={`gs-pause-panel${screen === 'support' ? ' is-support' : ''}`}>
        <span className="ui-eyebrow">Partija je zaustavljena</span>
        {screen === 'main' ? (
          <>
            <h2 className="gs-pause-title">Pauza</h2>
            <PauseMain
              onResume={onResume}
              onSettings={() => setScreen('settings')}
              onSupport={() => setScreen('support')}
            />
          </>
        ) : null}
        {screen === 'settings' ? <SettingsScreen onBack={() => setScreen('main')} /> : null}
        {screen === 'support' ? (
          <PauseFeedbackForm pageContext={pageContext} onBack={() => setScreen('main')} />
        ) : null}
      </div>
    </div>
  );
}

export default PauseMenu;
