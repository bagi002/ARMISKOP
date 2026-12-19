import { useCallback, useMemo, useState } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { buildSettingsItems } from '../../utils/settingsMenuUi';
import { applyMotionPreference, getMotionPreference } from '../../utils/motionPreference';
import { applyVisualTheme, getVisualTheme } from '../../utils/visualTheme';
import MainMenuList from './MainMenuList';

// Podešavanja iz glavnog menija i menija pauze: tema i smanjeno kretanje mijenjaju se odmah i pamte
// (REQ-SW-569, REQ-SW-234, REQ-SW-959).
function SettingsScreen({ onBack }) {
  const [theme, setTheme] = useState(getVisualTheme);
  const [motion, setMotion] = useState(getMotionPreference);
  const items = useMemo(() => buildSettingsItems({ theme, motion }), [theme, motion]);

  const onActivate = useCallback((item) => {
    if (item.key === 'theme') setTheme(applyVisualTheme(theme === 'pink' ? 'standard' : 'pink'));
    else if (item.key === 'motion') setMotion(applyMotionPreference(motion === 'reduced' ? 'full' : 'reduced'));
    else onBack();
  }, [theme, motion, onBack]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack });

  return (
    <section className="mm-screen mm-settings" aria-labelledby="mm-settings-title">
      <header className="mm-screen-head">
        <h2 id="mm-settings-title">Podešavanja</h2>
      </header>
      <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} label="Podešavanja" />
    </section>
  );
}

export default SettingsScreen;
