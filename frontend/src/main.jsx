import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ConfirmProvider, ToastProvider } from './components/ui';
import './styles/global.css';
import { installConsoleRingBuffer } from './utils/consoleRingBuffer';
import { installMotionPreference } from './utils/motionPreference';
import { installMultiplayerFetch } from './utils/multiplayerSeat';
import { installShortcutPreference } from './utils/shortcutPreference';
import { applyUiVariant } from './utils/uiVariant';
import { installVisualTheme } from './utils/visualTheme';

installConsoleRingBuffer();
installMultiplayerFetch();
installVisualTheme();
installMotionPreference();
installShortcutPreference();
applyUiVariant(window.location.pathname);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <ConfirmProvider>
          <App />
        </ConfirmProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
