import { useTutorial } from '../../tutorial/TutorialContext';

// Znak „?“ uz naziv ekrana (REQ-SW-1446). Igrač ga ima uz otvoreno odredište, a GM u gornjoj traci, jer njegovi ekrani
// nemaju drugu traku. Ekran bez svog objašnjenja nema ni znak.
function ScreenHelp({ profile = 'play' }) {
  const tutorial = useTutorial();
  if (!tutorial.hasScreenHelp || tutorial.navProfile !== profile) return null;
  return (
    <button type="button" className="screen-help" onClick={tutorial.explainScreen} aria-label="Objasni ovaj ekran" title="Objasni ovaj ekran" aria-haspopup="dialog">?</button>
  );
}

export default ScreenHelp;
