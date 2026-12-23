import { describeView } from '../../utils/newspaper/paperLayout';

// Komande čitača: skok na rubriku, članci o državama igrača i listanje. Vidljive su na svakoj strani.
function PaperToolbar({ sections, view, pageCount, ownPages, ownCount, onPage, onPrevious, onNext, actions }) {
  const lastVisible = Math.max(...view.filter(Boolean), 1);
  const active = sections.filter((section) => section.hasPage && section.page <= lastVisible).at(-1);
  const nextOwn = ownPages.find((page) => page > lastVisible) ?? ownPages[0];
  return (
    <div className="paper-toolbar">
      <nav className="paper-tabs" aria-label="Rubrike hronike">
        {sections.map((section) => (
          <button key={section.key} type="button" aria-current={section.key === active?.key ? 'page' : undefined} onClick={() => onPage(section.page)}>
            {section.title}{section.count ? <small>{section.count}</small> : null}
          </button>
        ))}
        {ownCount ? <button type="button" className="is-own" onClick={() => onPage(nextOwn)}>Moje države<small>{ownCount}</small></button> : null}
      </nav>
      <div className="paper-pager">
        <button type="button" onClick={onPrevious} disabled={!onPrevious}>Nazad</button>
        <output aria-live="polite">{describeView(view, pageCount)}</output>
        <button type="button" onClick={onNext} disabled={!onNext}>Listaj dalje</button>
        {actions}
      </div>
    </div>
  );
}

export default PaperToolbar;
