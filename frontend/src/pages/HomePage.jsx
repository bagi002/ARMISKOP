import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MenuBackdrop from '../components/home/MenuBackdrop';
import MainMenuList from '../components/home/MainMenuList';
import LoadGameScreen from '../components/home/LoadGameScreen';
import MapsScreen from '../components/home/MapsScreen';
import NewGameScreen from '../components/home/NewGameScreen';
import SettingsScreen from '../components/home/SettingsScreen';
import LastGameBriefing from '../components/home/LastGameBriefing';
import useContinueSimulation from '../hooks/useContinueSimulation';
import useMenuKeyboard from '../hooks/useMenuKeyboard';
import { MENU_SCREENS, buildMainMenuItems } from '../utils/mainMenuUi';
import packageInfo from '../../package.json';

const LIBRARY_SCREENS = new Set([MENU_SCREENS.LOAD, MENU_SCREENS.MAPS]);

function MainScreen({ items, onActivate }) {
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate });
  return (
    <section className="mm-screen mm-main" aria-label="Glavni meni">
      <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} label="Glavni meni" />
    </section>
  );
}

// Pocetna stranica je glavni meni igre preko cijelog ekrana, bez zaglavlja aplikacije (REQ-SW-569).
// /simulations otvara isti meni na ekranu "Učitaj partiju" (REQ-SW-584). Raspored u Atlasu: REQ-SW-959;
// biblioteka i katalog scenarija u rasporedu lista–pregled: REQ-SW-960.
function HomePage({ initialScreen = MENU_SCREENS.MAIN }) {
  const navigate = useNavigate();
  const [screen, setScreen] = useState(initialScreen);
  const continueState = useContinueSimulation();
  const { simulation, isLoading } = continueState;
  const items = useMemo(() => buildMainMenuItems(simulation), [simulation]);
  const backToMain = useCallback(() => setScreen(MENU_SCREENS.MAIN), []);
  const openNewGame = useCallback(() => setScreen(MENU_SCREENS.NEW_GAME), []);
  const openLibrary = useCallback(() => setScreen(MENU_SCREENS.LOAD), []);
  const activate = useCallback((item) => {
    if (item.screen) setScreen(item.screen);
    else if (item.to) navigate(item.to);
  }, [navigate]);

  return (
    <div className="mm-root">
      <MenuBackdrop />
      <div className={`mm-layout is-${screen}`}>
        <div className="mm-column">
          <header className="mm-brand">
            <h1 className="mm-title">ARMISKOP</h1>
            <p className="mm-brand-tagline">Vojno-politička strategija</p>
          </header>
          {screen === MENU_SCREENS.MAIN && !isLoading ? <MainScreen key="main" items={items} onActivate={activate} /> : null}
          {screen === MENU_SCREENS.NEW_GAME ? <NewGameScreen onBack={backToMain} /> : null}
          {screen === MENU_SCREENS.LOAD ? <LoadGameScreen onBack={backToMain} /> : null}
          {screen === MENU_SCREENS.MAPS ? <MapsScreen onBack={backToMain} /> : null}
          {screen === MENU_SCREENS.SETTINGS ? <SettingsScreen onBack={backToMain} /> : null}
        </div>
        {screen === MENU_SCREENS.MAIN ? <LastGameBriefing state={continueState} onNewGame={openNewGame} onOpenLibrary={openLibrary} /> : null}
      </div>
      <footer className="mm-footer">
        <span>v{packageInfo.version}</span>
        <span className="mm-hints">↑ ↓ izbor · Enter {LIBRARY_SCREENS.has(screen) ? 'otvori · Del obriši' : 'potvrdi'} · Esc nazad</span>
      </footer>
    </div>
  );
}

export default HomePage;
