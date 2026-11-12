import { useState } from 'react';
import { applyVisualTheme, getVisualTheme } from '../utils/visualTheme';

const OPTIONS = [
  { value: 'standard', label: 'Standardna' },
  { value: 'pink', label: 'Roza' }
];

// Prekidac vizuelne teme u zaglavlju aplikacije (REQ-SW-234).
function VisualThemeToggle() {
  const [theme, setTheme] = useState(getVisualTheme);

  return (
    <div className="visual-theme-toggle" role="radiogroup" aria-label="Vizuelna tema">
      {OPTIONS.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={theme === option.value}
          className={theme === option.value ? 'active' : ''}
          onClick={() => setTheme(applyVisualTheme(option.value))}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default VisualThemeToggle;
