import { memo } from 'react';
import { spanWidth } from '../../utils/newspaper/paperLayout';
import PaperBlock from './PaperBlock';
import { usePaper } from './PaperContext';

const px = (value) => `${Math.round(value)}px`;

function PaperZone({ zone, layout }) {
  const step = layout.columnWidth + layout.columnGap;
  return (
    <section className="paper-zone" style={{ '--top': px(zone.top) }} aria-label={zone.title ?? undefined}>
      {zone.title ? (
        <h2 className="paper-section-title">{zone.title}{zone.isContinued ? <small>nastavak</small> : null}</h2>
      ) : null}
      <div className="paper-zone-body" style={{ '--top': px(zone.headHeight), '--height': px(zone.height) }}>
        {zone.rules.map((rule) => (
          <i key={rule.gutter} className="paper-rule" aria-hidden="true"
            style={{ '--left': px((rule.gutter + 1) * step - layout.columnGap / 2), '--top': px(rule.top), '--height': px(rule.height) }} />
        ))}
        {zone.items.map((item) => (
          <div key={item.block.id} className={`paper-cell${item.y === 0 ? ' is-first' : ''}${item.isClamped ? ' is-clamped' : ''}`}
            tabIndex={item.isClamped ? 0 : undefined}
            style={{ '--left': px(item.column * step), '--top': px(item.y), '--width': px(spanWidth(layout, item.span)), '--height': px(item.height) }}>
            <PaperBlock block={item.block} growth={item.growth ?? 0} />
          </div>
        ))}
      </div>
    </section>
  );
}

// Jedna strana lista: zaglavlje strane, pa zone sa člancima na mjestima koja je odredio prelom.
function PaperPage({ page, side }) {
  const { layout } = usePaper();
  if (!page) return <div className={`paper paper-page is-${side} is-blank`} aria-hidden="true" />;
  return (
    <article className={`paper paper-page is-${side}`} data-page={page.number} aria-label={`Strana ${page.number}`}>
      <p className="paper-folio">
        <b>{page.number}</b>
        {page.number > 1 ? <><span>Hronika svijeta</span><span>{page.section.title}</span></> : null}
      </p>
      <div className="paper-content">
        {page.masthead ? <PaperBlock block={page.masthead.block} /> : null}
        {page.zones.map((zone) => <PaperZone key={`${zone.section}:${zone.top}`} zone={zone} layout={layout} />)}
      </div>
    </article>
  );
}

export default memo(PaperPage);
