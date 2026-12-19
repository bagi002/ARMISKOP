import { useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import ChronicleMasthead from './ChronicleMasthead';
import ChronicleSectionNav from './ChronicleSectionNav';
import ChronicleStatsBar from './ChronicleStatsBar';
import ChronicleStory from './ChronicleStory';
import { CHRONICLE_CATEGORIES, storiesForTab } from '../../utils/chronicleUi';

function ChronicleFrontPage({ edition, simulationId, onNavigate }) {
  if (!edition.lead) {
    return <p className="paper-empty">Ovog poteza nije bilo vijesti vrijednih naslovne strane. Svijet je mirno proveo tri mjeseca.</p>;
  }
  return (
    <div className="paper-front">
      <div className="paper-main">
        {edition.editorial ? <p className="paper-editorial">{edition.editorial}</p> : null}
        <ChronicleStory story={edition.lead} simulationId={simulationId} variant="lead" onNavigate={onNavigate} />
        {edition.stories.length ? (
          <div className="paper-columns">
            {edition.stories.map((story) => (
              <ChronicleStory key={story.key} story={story} simulationId={simulationId} onNavigate={onNavigate} />
            ))}
          </div>
        ) : null}
      </div>
      <aside className="paper-sidebar">
        <h3 className="paper-sidebar-title">Ukratko</h3>
        {edition.briefs.length ? (
          <ul className="paper-briefs">
            {edition.briefs.map((story) => <ChronicleStory key={story.key} story={story} variant="brief" />)}
          </ul>
        ) : <p className="paper-empty small">Nema kratkih vijesti.</p>}
      </aside>
    </div>
  );
}

function ChronicleSection({ title, stories, simulationId, onNavigate }) {
  return (
    <section className="paper-section">
      <h2 className="paper-section-title">{title}</h2>
      {stories.length ? (
        <div className="paper-flow">
          {stories.map((story) => (
            <ChronicleStory key={story.key} story={story} simulationId={simulationId} onNavigate={onNavigate} />
          ))}
        </div>
      ) : <p className="paper-empty">Nema vijesti u ovoj rubrici.</p>}
    </section>
  );
}

// Izdanje hronike kao novinska strana: zaglavlje, berzanska traka, rubrike, naslovna strana i podnozje.
function ChronicleEditionView({ edition, simulationId, onNavigate }) {
  const multiplayer = useMultiplayer();
  const [tab, setTab] = useState('all');
  const sections = [
    ...CHRONICLE_CATEGORIES.map(({ key, label }) => ({ key, label })),
    ...(multiplayer.usesSeats ? [{ key: 'mine', label: 'Moje države' }] : [])
  ].map((section) => ({ ...section, count: storiesForTab(edition, section.key, multiplayer.ownsState).length }));
  const tabs = [{ key: 'all', label: 'Naslovna' }, ...sections];
  const active = sections.find((section) => section.key === tab);

  return (
    <div className="paper">
      <ChronicleMasthead edition={edition} />
      <ChronicleStatsBar stats={edition.stats} />
      <ChronicleSectionNav options={tabs} activeKey={tab} onChange={setTab} />
      {active ? (
        <ChronicleSection
          title={active.label}
          stories={storiesForTab(edition, active.key, multiplayer.ownsState)}
          simulationId={simulationId}
          onNavigate={onNavigate}
        />
      ) : (
        <ChronicleFrontPage edition={edition} simulationId={simulationId} onNavigate={onNavigate} />
      )}
      <footer className="paper-footer">
        <span>Hronika Svijeta</span>
        <span>Izdanje br. {edition.turnNumber}</span>
        <span>Strana 1</span>
      </footer>
    </div>
  );
}

export default ChronicleEditionView;
