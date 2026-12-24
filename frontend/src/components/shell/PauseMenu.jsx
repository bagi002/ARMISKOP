import { useCallback, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MainMenuList from '../home/MainMenuList';
import SettingsScreen from '../home/SettingsScreen';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { useUiStyle } from '../../context/UiStyleContext';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import usePauseFocus from '../../hooks/usePauseFocus';
import { EMPTY_FEEDBACK } from '../../utils/feedbackUi';
import { ExitMotion } from '../ui';
import PauseFeedbackForm from './PauseFeedbackForm';
import PausePageLabel from './PausePageLabel';

const PAUSE_ITEMS = Object.freeze([
  { key: 'resume', label: 'Nastavi', detail: 'Povratak u partiju' },
  { key: 'tutorial', label: 'Tutorijal', detail: 'Obilazak HUD-a, Središta, navigacije i mape' },
  { key: 'support', label: 'Podrška', detail: 'Bug, unapređenje ili predlog' },
  { key: 'settings', label: 'Podešavanja', detail: 'Boje, prečice i zvuk' },
  { key: 'seat', label: 'Promijeni igrača', detail: 'Napusti mjesto i izaberi drugog igrača' },
  { key: 'load', label: 'Učitaj partiju', detail: 'Sve sačuvane partije', to: '/simulations' },
  { key: 'menu', label: 'Glavni meni', detail: 'Izlazak iz partije', to: '/' }
]);

// Promjena sjedista (REQ-SW-583, REQ-SW-954) postoji samo u partiji sa izborom igraca.
// Započet obilazak (REQ-SW-1446) nastavlja se tamo gdje je stao, a zasebna stavka ga vraća na početak.
function withTutorialResume(items, resumeAt) {
  return resumeAt ? items.flatMap((item) => (item.key === 'tutorial'
    ? [{ ...item, detail: resumeAt }, { key: 'tutorial-restart', label: 'Tutorijal ispočetka', detail: 'Obilazak od prvog koraka' }] : [item])) : items;
}

function PauseMain({ onResume, onSettings, onSupport, onTutorial, onTutorialRestart, tutorialResume, initialKey, desk }) {
  const navigate = useNavigate();
  const { player, autoSeat, leaveSeat } = useMultiplayer();
  const canLeaveSeat = Boolean(player) && !autoSeat;
  const items = useMemo(() => withTutorialResume(PAUSE_ITEMS, tutorialResume)
    .filter((item) => item.key !== 'seat' || canLeaveSeat)
    .map((item) => desk && item.to ? { ...item, tier: 'secondary' } : item), [canLeaveSeat, desk, tutorialResume]);
  const activate = useCallback((item) => {
    if (item.key === 'resume') onResume();
    else if (item.key === 'tutorial') onTutorial();
    else if (item.key === 'tutorial-restart') onTutorialRestart();
    else if (item.key === 'support') onSupport();
    else if (item.key === 'settings') onSettings();
    else if (item.key === 'seat') {
      onResume();
      leaveSeat();
    } else if (item.to) navigate(item.to);
  }, [leaveSeat, navigate, onResume, onSettings, onSupport, onTutorial, onTutorialRestart]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate: activate, onBack: onResume, initialKey });
  return <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={activate} label="Meni pauze" />;
}

// Meni pauze: Esc otvara/zatvara; Podrska pamti stranicu i otvara GitHub Issue (REQ-SW-572, REQ-SW-636/724).
// Tutorijal (REQ-SW-682): ponovni first-play obilazak.
// Povratak iz Podešavanja ili Podrške bira istu stavku, nacrt prijave ostaje do zatvaranja pauze, a fokus se po
// zatvaranju vraća na element koji je pauzu otvorio (REQ-SW-1092).
function PauseMenu({ onResume, pageContext, opener, onStartTutorial, onRestartTutorial, tutorialResume = null, initialScreen = 'main' }) {
  const [screen, setScreen] = useState(initialScreen);
  const [returnKey, setReturnKey] = useState(initialScreen === 'main' ? null : initialScreen);
  const [feedbackDraft, setFeedbackDraft] = useState(EMPTY_FEEDBACK);
  const uiStyle = useUiStyle();
  const desk = uiStyle === 'komanda';
  const { usesReadyTurn, autoSeat } = useMultiplayer();
  const isNetworkGame = usesReadyTurn && !autoSeat;
  const panelRef = usePauseFocus(opener);
  const rootRef = useRef(null);
  const startTutorial = useCallback(() => {
    onResume();
    onStartTutorial?.();
  }, [onResume, onStartTutorial]);
  const restartTutorial = useCallback(() => {
    onResume();
    onRestartTutorial?.();
  }, [onResume, onRestartTutorial]);
  const openScreen = useCallback((key) => {
    setReturnKey(key);
    setScreen(key);
  }, []);
  const backToMain = useCallback(() => setScreen('main'), []);
  return (
    <div ref={rootRef} className="gs-pause" data-ui-style={uiStyle ?? undefined} role="dialog" aria-modal="true" aria-label="Pauza">
      <ExitMotion target={rootRef} kind="cover" />
      <div ref={panelRef} className={`gs-pause-panel${screen === 'support' ? ' is-support' : ''}`}>
        {!desk && !isNetworkGame ? <span className="ui-eyebrow">Partija je zaustavljena</span> : null}
        {screen === 'main' ? (
          <>
            <header className="ks-pause-heading">
              <h2 className="gs-pause-title">Pauza</h2>
              {isNetworkGame ? <p>Mrežna partija ostaje aktivna dok je meni otvoren.</p> : null}
            </header>
            <PauseMain
              onResume={onResume}
              onTutorial={startTutorial}
              onTutorialRestart={restartTutorial}
              tutorialResume={tutorialResume}
              onSettings={() => openScreen('settings')}
              onSupport={() => openScreen('support')}
              initialKey={returnKey}
              desk={desk}
            />
            <PausePageLabel pagePath={pageContext?.pagePath} />
          </>
        ) : null}
        {screen === 'settings' ? <SettingsScreen onBack={backToMain} /> : null}
        {screen === 'support' ? (
          <PauseFeedbackForm desk={desk} pageContext={pageContext} draft={feedbackDraft} onDraftChange={setFeedbackDraft} onBack={backToMain} />
        ) : null}
      </div>
    </div>
  );
}

export default PauseMenu;
