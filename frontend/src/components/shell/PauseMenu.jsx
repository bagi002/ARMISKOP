import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainMenuList from '../home/MainMenuList';
import SettingsScreen from '../home/SettingsScreen';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import PauseFeedbackForm from './PauseFeedbackForm';

const PAUSE_ITEMS = Object.freeze([
  { key: 'resume', label: 'Nastavi', detail: 'Povratak u partiju' },
  { key: 'tutorial', label: 'Tutorijal', detail: 'Vođeni obilazak ekrana partije' },
  { key: 'support', label: 'Podrška', detail: 'Bug, unapređenje ili predlog' },
  { key: 'settings', label: 'Podešavanja', detail: 'Tema i kretanje' },
  { key: 'seat', label: 'Promijeni igrača', detail: 'Napusti mjesto i izaberi drugog igrača' },
  { key: 'load', label: 'Učitaj partiju', detail: 'Sve sačuvane partije', to: '/simulations' },
  { key: 'menu', label: 'Glavni meni', detail: 'Izlazak iz partije', to: '/' }
]);

// Promjena sjedista (REQ-SW-583, REQ-SW-954) postoji samo u partiji sa izborom igraca.
function PauseMain({ onResume, onSettings, onSupport, onTutorial }) {
  const navigate = useNavigate();
  const { player, autoSeat, leaveSeat } = useMultiplayer();
  const canLeaveSeat = Boolean(player) && !autoSeat;
  const items = useMemo(() => PAUSE_ITEMS.filter((item) => item.key !== 'seat' || canLeaveSeat), [canLeaveSeat]);
  const activate = useCallback((item) => {
    if (item.key === 'resume') onResume();
    else if (item.key === 'tutorial') onTutorial();
    else if (item.key === 'support') onSupport();
    else if (item.key === 'settings') onSettings();
    else if (item.key === 'seat') {
      onResume();
      leaveSeat();
    } else if (item.to) navigate(item.to);
  }, [leaveSeat, navigate, onResume, onSettings, onSupport, onTutorial]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate: activate, onBack: onResume });
  return <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={activate} label="Meni pauze" />;
}

// Meni pauze: Esc otvara/zatvara; Podrska pamti stranicu i otvara GitHub Issue (REQ-SW-572, REQ-SW-636/724).
// Tutorijal (REQ-SW-682): ponovni first-play obilazak.
function PauseMenu({ onResume, pageContext, onStartTutorial }) {
  const [screen, setScreen] = useState('main');
  const startTutorial = useCallback(() => {
    onResume();
    onStartTutorial?.();
  }, [onResume, onStartTutorial]);
  return (
    <div className="gs-pause" role="dialog" aria-modal="true" aria-label="Pauza">
      <div className={`gs-pause-panel${screen === 'support' ? ' is-support' : ''}`}>
        <span className="ui-eyebrow">Partija je zaustavljena</span>
        {screen === 'main' ? (
          <>
            <h2 className="gs-pause-title">Pauza</h2>
            <PauseMain
              onResume={onResume}
              onTutorial={startTutorial}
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
