import { editionMonthLabel, formatChronicleDelta, formatChronicleNumber } from '../../utils/chronicleUi';
import { usePaper } from './PaperContext';

const LOWER_IS_BETTER = new Set(['unemploymentPercent', 'activeWars']);

function deltaTone(stat) {
  if (!stat?.delta) return '';
  const isGood = LOWER_IS_BETTER.has(stat.key) ? stat.delta < 0 : stat.delta > 0;
  return isGood ? 'up' : 'down';
}

function PaperTicker({ stats }) {
  if (!stats?.length) return null;
  return (
    <dl className="paper-ticker" aria-label="Svijet u brojkama">
      {stats.map((stat) => {
        const delta = formatChronicleDelta(stat.delta);
        return (
          <div key={stat.key} className="paper-ticker-item">
            <dt>{stat.label}</dt>
            <dd>
              {formatChronicleNumber(stat.value)}
              {delta ? <span className={`paper-delta ${deltaTone(stat)}`}>{stat.delta > 0 ? '▲' : '▼'} {delta}</span> : null}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

// Glava lista: ime preko cijele širine, red sa brojem i datumom i traka svjetske statistike.
function PaperMasthead({ edition }) {
  return (
    <header className="paper-masthead">
      <h1 className="paper-title">Hronika svijeta</h1>
      <p className="paper-dateline">
        <span>Broj {edition.turnNumber}</span>
        <span>{editionMonthLabel(edition)}</span>
        <span>Izlazi poslije svakog poteza</span>
      </p>
      <PaperTicker stats={edition.stats} />
    </header>
  );
}

// Sadržaj: rubrike sa brojevima strana i članci o državama igrača.
function PaperIndex({ block }) {
  const { goToPage, places } = usePaper();
  const { edition, sections, ownCount } = block;
  return (
    <nav className="paper-index" aria-label="Sadržaj izdanja">
      <h3>Sadržaj</h3>
      {edition.editorial ? <p className="paper-editorial">{edition.editorial}</p> : null}
      <ul>
        {sections.map((section) => {
          const page = places.sectionPages.get(section.key) ?? 1;
          return (
            <li key={section.key}>
              <button type="button" onClick={() => goToPage(page)}>
                <span>{section.title}</span><small>{section.count}</small><b>{page}</b>
              </button>
            </li>
          );
        })}
        {places.sectionPages.has('back') || !places.sectionPages.size ? (
          <li>
            <button type="button" onClick={() => goToPage(places.sectionPages.get('back') ?? 1)}>
              <span>Svijet u brojkama</span><b>{places.sectionPages.get('back') ?? 1}</b>
            </button>
          </li>
        ) : null}
      </ul>
      {ownCount ? <p className="paper-index-own">O tvojim državama: {ownCount}. Na stranama {places.ownPages.length ? places.ownPages.join(', ') : '…'}.</p> : null}
    </nav>
  );
}

export { PaperIndex, PaperMasthead, deltaTone };
