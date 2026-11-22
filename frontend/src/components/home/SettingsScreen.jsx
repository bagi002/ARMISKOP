import { useCallback, useMemo, useState } from 'react';
import useMenuKeyboard from '../../hooks/useMenuKeyboard';
import { applyVisualTheme, getVisualTheme } from '../../utils/visualTheme';
import MainMenuList from './MainMenuList';

const THEME_LABELS = { standard: 'Standardna', pink: 'Roza' };

// Podesavanja iz glavnog menija: vizuelna tema se mijenja odmah i pamti (REQ-SW-569, REQ-SW-234).
function SettingsScreen({ onBack }) {
  const [theme, setTheme] = useState(getVisualTheme);
  const items = useMemo(() => [
    { key: 'theme', label: `Tema: ${THEME_LABELS[theme] ?? theme}`, detail: 'Enter mijenja temu' },
    { key: 'back', label: 'Nazad', detail: 'Glavni meni' }
  ], [theme]);

  const onActivate = useCallback((item) => {
    if (item.key === 'theme') setTheme(applyVisualTheme(theme === 'pink' ? 'standard' : 'pink'));
    else onBack();
  }, [theme, onBack]);
  const [selectedIndex, setSelectedIndex] = useMenuKeyboard(items, { onActivate, onBack });

  return (
    <section className="mm-screen mm-settings" aria-labelledby="mm-settings-title">
      <header className="mm-screen-head">
        <h2 id="mm-settings-title">Podesavanja</h2>
      </header>
      <MainMenuList items={items} selectedIndex={selectedIndex} onSelect={setSelectedIndex} onActivate={onActivate} label="Podesavanja" />
    </section>
  );
}

export default SettingsScreen;
