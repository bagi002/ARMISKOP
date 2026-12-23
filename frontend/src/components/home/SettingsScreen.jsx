import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import useShortcutMode from '../../hooks/useShortcutMode';
import useSoundVolume from '../../hooks/useSoundVolume';
import { DEFAULT_MUSIC_VOLUME, gameMusic } from '../../utils/gameMusic';
import { DEFAULT_VOLUME, applySoundVolume } from '../../utils/gameSound';
import { buildSettingsItems } from '../../utils/settingsMenuUi';
import { applyShortcutMode, nextShortcutMode } from '../../utils/shortcutPreference';
import { applyVisualTheme, getVisualTheme } from '../../utils/visualTheme';
import MainMenuList from './MainMenuList';

// Podešavanja iz glavnog menija i menija pauze: paleta boja, prečice, zvuk i muzika mijenjaju se odmah i pamte
// (REQ-SW-569, REQ-SW-234, REQ-SW-959, REQ-SW-1091, REQ-SW-1413, REQ-SW-1429).
function SettingsScreen({ onBack, player = gameMusic }) {
  const [theme, setTheme] = useState(getVisualTheme);
  const shortcuts = useShortcutMode();
  const volume = useSoundVolume();
  const lastVolume = useRef(volume || DEFAULT_VOLUME);
  if (volume) lastVolume.current = volume;
  const music = useSyncExternalStore(player.subscribe, player.getSnapshot, player.getSnapshot);
  const lastMusic = useRef(music.volume || DEFAULT_MUSIC_VOLUME);
  if (music.volume) lastMusic.current = music.volume;
  const items = useMemo(() => buildSettingsItems({ theme, shortcuts, volume, music }), [theme, shortcuts, volume, music]);

  const onActivate = useCallback((item) => {
    if (item.key === 'theme') setTheme(applyVisualTheme(theme === 'pink' ? 'standard' : 'pink'));
    else if (item.key === 'shortcuts') applyShortcutMode(nextShortcutMode(shortcuts));
    else if (item.key === 'sound') applySoundVolume(volume ? 0 : lastVolume.current);
    else if (item.key === 'music') player.applyVolume(music.volume ? 0 : lastMusic.current);
    else if (item.key === 'next-track') player.next();
    else onBack();
  }, [theme, shortcuts, volume, music.volume, player, onBack]);
  const onAdjust = useCallback((item, value) => {
    if (item.key === 'sound') applySoundVolume(value);
    else if (item.key === 'music') player.applyVolume(value);
  }, [player]);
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
