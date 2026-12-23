import PaperPage from './PaperPage';

function Side({ pages, number, side, isSpread }) {
  if (!isSpread && side === 'left') return null;
  return <div className={`paper-side is-${side}${number ? '' : ' is-empty'}`}>{number ? <PaperPage page={pages[number - 1]} side={side} /> : null}</div>;
}

// List koji se okreće oko hrpta: naprijed je desna strana ranijeg prizora, na poleđini lijeva strana kasnijeg.
function TurningLeaf({ pages, views, turn, isSpread }) {
  const earlier = views[Math.min(turn.from, turn.to)];
  const later = views[Math.max(turn.from, turn.to)];
  return (
    <div className={`paper-leaf ${turn.to > turn.from ? 'is-forward' : 'is-backward'}`} aria-hidden="true">
      <div className="paper-face is-front"><PaperPage page={pages[(earlier[1] ?? 0) - 1]} side="right" /></div>
      <div className="paper-face is-back"><PaperPage page={isSpread ? pages[(later[0] ?? 0) - 1] : null} side="left" /></div>
    </div>
  );
}

// Otvorene novine: dvije strane, list u pokretu i uglovi za listanje.
function PaperStage({ pages, views, viewIndex, turn, layout, onPrevious, onNext }) {
  const base = turn ? [views[Math.min(turn.from, turn.to)][0], views[Math.max(turn.from, turn.to)][1]] : views[viewIndex];
  const target = views[turn ? turn.to : viewIndex];
  const alignment = !layout.isSpread ? 'single' : !target[0] ? 'cover' : !target[1] ? 'back' : 'open';
  const read = turn ? turn.to : viewIndex;
  return (
    <div className={`paper-book is-${alignment}`} style={{ '--pages-before': read, '--pages-after': views.length - 1 - read }}>
      <Side pages={pages} number={base[0]} side="left" isSpread={layout.isSpread} />
      <Side pages={pages} number={base[1]} side="right" isSpread={layout.isSpread} />
      {turn ? <TurningLeaf key={turn.id} pages={pages} views={views} turn={turn} isSpread={layout.isSpread} /> : null}
      {read > 0 ? <button type="button" className="paper-corner is-previous" onClick={onPrevious} aria-label="Prethodna strana" /> : null}
      {read < views.length - 1 ? <button type="button" className="paper-corner is-next" onClick={onNext} aria-label="Sljedeća strana" /> : null}
    </div>
  );
}

export default PaperStage;
