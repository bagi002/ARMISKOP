import { useTurnReportControls } from '../../context/TurnReportContext';
import { TOUR } from '../../tutorial/tutorialTargets';
import { resolveCurrentMonthName } from '../../utils/simulationDate';
import { chronicleEditionPath } from '../../utils/chronicleArchiveUi';
import { buildDispatchFeed } from '../../utils/headquartersUi';
import { GameButton, GamePanel, ViewState } from '../ui';
import PanelHead from './PanelHead';

const CATEGORY_LABELS = { war: 'Rat', economy: 'Ekonomija', industry: 'Industrija', politics: 'Politika', un: 'UN', record: 'Rekord' };

// "Od proslog poteza" (REQ-SW-584, REQ-SW-954): naslovi posljednjeg izdanja hronike sa njegovim datumom i potezom;
// "Otvori hroniku" otvara bas to izdanje (REQ-SW-1081), a „Izvještaj poteza“ posljednji izvještaj (REQ-SW-1383).
function DispatchFeed({ chronicle, simulationId, limit = 4, featured = false }) {
  const { edition, isLoading, error, reload } = chronicle;
  const report = useTurnReportControls();
  const feed = buildDispatchFeed(edition, limit);
  const [lead, ...other] = feed;
  const date = edition ? `${resolveCurrentMonthName(edition.month)} ${edition.year} · potez ${edition.turnNumber}` : null;
  return (
    <GamePanel className="hq-feed" data-tour={TOUR.hqFeed}>
      <PanelHead title="Od prošlog poteza" note={date} action={(
        <span className="hq-feed-actions">
          {report ? <GameButton size="small" onClick={report.open}>Izvještaj poteza</GameButton> : null}
          <GameButton size="small" to={chronicleEditionPath(simulationId, edition?.turnNumber)}>Otvori hroniku</GameButton>
        </span>
      )} />
      <ViewState isLoading={isLoading} error={error} hasData={edition !== undefined} isEmpty={!feed.length} onRetry={reload}
        errorTitle="Vijesti nisu učitane" loadingMessage="Učitavanje vijesti…"
        empty={{ title: 'Još nema vijesti', message: 'Vijesti stižu poslije prvog obračunatog poteza.' }}>
        {() => featured ? (
          <div className="hq-edition">
            <article className="hq-edition-lead">
              <span className="hq-feed-tag">{CATEGORY_LABELS[lead.category] ?? lead.category}</span>
              <h3>{lead.title}</h3>
              {lead.body ? <p>{lead.body}</p> : null}
            </article>
            {other.length ? (
              <ul className="hq-edition-other" aria-label="Ostale vijesti">
                {other.map((entry) => (
                  <li key={entry.key}>
                    <span className="hq-feed-tag">{CATEGORY_LABELS[entry.category] ?? entry.category}</span>
                    <span>{entry.title}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <ul className="hq-feed-list">
            {feed.map((entry) => (
              <li key={entry.key}>
                <span className={`hq-feed-tag tag-${entry.category}`}>{CATEGORY_LABELS[entry.category] ?? entry.category}</span>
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
