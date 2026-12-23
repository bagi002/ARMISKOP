import { useCallback, useMemo, useRef, useState } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useShortcutMode from '../../hooks/useShortcutMode';
import useSoundVolume from '../../hooks/useSoundVolume';
import { DEFAULT_VOLUME, applySoundVolume } from '../../utils/gameSound';
import { buildSettingsItems } from '../../utils/settingsMenuUi';
import { applyShortcutMode, nextShortcutMode } from '../../utils/shortcutPreference';
import { applyVisualTheme, getVisualTheme } from '../../utils/visualTheme';
import MainMenuList from './MainMenuList';

// Podešavanja iz glavnog menija i menija pauze: paleta boja, prečice i zvuk mijenjaju se odmah i pamte
// (REQ-SW-569, REQ-SW-234, REQ-SW-959, REQ-SW-1091, REQ-SW-1413).
function SettingsScreen({ onBack }) {
  const [theme, setTheme] = useState(getVisualTheme);
  const shortcuts = useShortcutMode();
  const volume = useSoundVolume();
  const lastVolume = useRef(volume || DEFAULT_VOLUME);
  if (volume) lastVolume.current = volume;
  const items = useMemo(() => buildSettingsItems({ theme, shortcuts, volume }), [theme, shortcuts, volume]);

  const onActivate = useCallback((item) => {
    if (item.key === 'theme') setTheme(applyVisualTheme(theme === 'pink' ? 'standard' : 'pink'));
    else if (item.key === 'shortcuts') applyShortcutMode(nextShortcutMode(shortcuts));
    else if (item.key === 'sound') applySoundVolume(volume ? 0 : lastVolume.current);
    else onBack();
  }, [theme, shortcuts, volume, onBack]);
  const onAdjust = useCallback((item, value) => item.key === 'sound' && applySoundVolume(value), []);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack });

  return (
    <section className="mm-screen mm-settings" aria-labelledby="mm-settings-title">
      <header className="mm-screen-head">
        <h2 id="mm-settings-title">Podešavanja</h2>
      </header>
      <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} onAdjust={onAdjust} label="Podešavanja" />
    </section>
  );
}

export default SettingsScreen;
