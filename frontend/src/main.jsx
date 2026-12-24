import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AppCrashBoundary } from './components/shell/RenderRecovery';
import { ConfirmProvider, ToastProvider } from './components/ui';
import './styles/global.css';
import { installConsoleRingBuffer } from './utils/consoleRingBuffer';
import { installGameMusic } from './utils/gameMusic';
import { installGameSound } from './utils/gameSoundTriggers';
import { installHistoryExitGuard } from './utils/historyExitGuard';
import { installMultiplayerFetch } from './utils/multiplayerSeat';
import { installScreenPreferences } from './utils/screenPreferences';
import { installShortcutPreference } from './utils/shortcutPreference';
import { installUiModules } from './utils/uiModules';
import { applyUiVariant } from './utils/uiVariant';
import { installVisualTheme } from './utils/visualTheme';

installConsoleRingBuffer();
installMultiplayerFetch();
// Prije rutera, da Nazad pregledača ne odbaci nesačuvanu mapu (REQ-SW-1201).
installHistoryExitGuard();
installVisualTheme();
installScreenPreferences();
installShortcutPreference();
installGameSound();
installGameMusic();
installUiModules();
applyUiVariant(window.location.pathname);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* Greška prikaza izvan partije ne ostavlja praznu stranicu (REQ-SW-1206). */}
    <AppCrashBoundary>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </ToastProvider>
      </BrowserRouter>
    </AppCrashBoundary>
  </React.StrictMode>
);
