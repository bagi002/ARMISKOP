import { useState } from 'react';
import { GameButton, SectionHeader } from '../components/ui';
import ShowcaseBasics from '../components/ui/showcase/ShowcaseBasics';
import ShowcaseData from '../components/ui/showcase/ShowcaseData';
import ShowcaseForms from '../components/ui/showcase/ShowcaseForms';
import ShowcaseOverlays from '../components/ui/showcase/ShowcaseOverlays';
import ShowcaseStates from '../components/ui/showcase/ShowcaseStates';
import { setUiVariant } from '../utils/uiVariant';
import { applyVisualTheme, getVisualTheme } from '../utils/visualTheme';

// "Pregled komponenti" dizajn sistema igre; ruta /dev/ui postoji samo u dev rezimu (REQ-SW-571, REQ-SW-952).
function UiKitPage() {
  const [theme, setTheme] = useState(getVisualTheme);
  const [variant, setVariant] = useState('atlas');
  const toggleVariant = () => setVariant(setUiVariant(variant === 'stab' ? 'atlas' : 'stab'));
  const toggleTheme = () => setTheme(applyVisualTheme(theme === 'pink' ? 'standard' : 'pink'));

  return (
    <div className="ui-showcase">
      <SectionHeader
        eyebrow="Dizajn sistem igre · UI-01"
        title="Pregled komponenti"
        description="Sve bazne komponente i njihova stanja. Provjeri ih mišem i tastaturom (Tab, Enter, Esc, strelice) u obje varijante i obje teme."
        actions={
          <>
            <GameButton onClick={toggleVariant}>Varijanta: {variant === 'stab' ? 'Štab' : 'Atlas'}</GameButton>
            <GameButton onClick={toggleTheme}>Tema: {theme === 'pink' ? 'Roza' : 'Standardna'}</GameButton>
            <GameButton to="/" variant="ghost">‹ Glavni meni</GameButton>
          </>
        }
      />
      <div className="ui-showcase-stack">
        <ShowcaseBasics />
        <ShowcaseData />
        <ShowcaseForms />
        <ShowcaseStates />
        <ShowcaseOverlays />
      </div>
    </div>
  );
}

export default UiKitPage;
