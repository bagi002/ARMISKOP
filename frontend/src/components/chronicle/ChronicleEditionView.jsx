import { useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import ChronicleMasthead from './ChronicleMasthead';
import ChronicleSectionNav from './ChronicleSectionNav';
import ChronicleStatsBar from './ChronicleStatsBar';
import ChronicleStory from './ChronicleStory';
import { CHRONICLE_CATEGORIES, storiesForTab } from '../../utils/chronicleUi';

function ChronicleFrontPage({ edition, simulationId, onNavigate }) {
  if (!edition.lead && !edition.stories.length && !edition.briefs.length) {
    return <p className="paper-empty">Za ovo izdanje nema zabilježenih vijesti.</p>;
  }
  return (
    <div className="paper-front">
      {edition.lead ? (
        <ChronicleStory story={edition.lead} simulationId={simulationId} variant="lead" onNavigate={onNavigate} />
      ) : null}
      {edition.briefs.length ? (
        <aside className="paper-sidebar" aria-label="Ukratko">
          <h2 className="paper-sidebar-title">Ukratko</h2>
          <ul className="paper-briefs">
            {edition.briefs.map((story) => (
              <ChronicleStory key={story.key} story={story} simulationId={simulationId} variant="brief" onNavigate={onNavigate} />
            ))}
          </ul>
        </aside>
      ) : null}
      {edition.stories.length ? (
        <section className="paper-support">
          <h2 className="paper-section-title">Ostale vijesti</h2>
          {edition.editorial ? <p className="paper-editorial">{edition.editorial}</p> : null}
          <div className="paper-columns">
            {edition.stories.map((story) => (
              <ChronicleStory key={story.key} story={story} simulationId={simulationId} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      ) : null}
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

// Zajednički novinski list za arhivu i prozor poslije poteza.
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
    </div>
  );
}

export default ChronicleEditionView;
