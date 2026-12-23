import { TOUR } from '../../tutorial/tutorialTargets';
import { resolveCurrentMonthName } from '../../utils/simulationDate';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { STORY_CATEGORY_LABELS, buildDispatchFeed } from '../../utils/headquartersUi';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

// „Od prošlog poteza“ u GM partiji (REQ-SW-584, REQ-SW-954): naslovi posljednjeg izdanja hronike sa datumom i potezom;
// „Otvori hroniku“ otvara baš to izdanje (REQ-SW-1081). Igrač umjesto toga vidi promjene kod sebe (StateChanges).
function DispatchFeed({ chronicle, simulationId, limit = 6 }) {
  const { edition, isLoading, error, reload } = chronicle;
  const feed = buildDispatchFeed(edition, limit);
  const date = edition ? `${resolveCurrentMonthName(edition.month)} ${edition.year} · potez ${edition.turnNumber}` : null;
  return (
    <GamePanel className="hq-feed" data-tour={TOUR.hqFeed}>
      <PanelHead title="Od prošlog poteza" note={date} action={(
        <span className="hq-feed-actions"><GameButton size="small" to={chronicleEditionPath(simulationId, edition?.turnNumber)}>Otvori hroniku</GameButton></span>
      )} />
      <ViewState isLoading={isLoading} error={error} hasData={edition !== undefined} isEmpty={!feed.length} onRetry={reload}
        errorTitle="Vijesti nisu učitane" loadingMessage="Učitavanje vijesti…"
        empty={{ title: 'Još nema vijesti', message: 'Vijesti stižu poslije prvog obračunatog poteza.' }}>
        {() => (
          <ul className="hq-feed-list">
            {feed.map((entry) => (
              <li key={entry.key}>
                <span className={`hq-feed-tag tag-${entry.category}`}>{STORY_CATEGORY_LABELS[entry.category] ?? entry.category}</span>
                <span className="hq-feed-title" title={entry.title}>{entry.title}</span>
              </li>
            ))}
          </ul>
        )}
      </ViewState>
    </GamePanel>
  );
}

export default DispatchFeed;
