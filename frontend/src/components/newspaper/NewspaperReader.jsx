import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useElementSize from '../../hooks/useElementSize';
import usePaperPages from '../../hooks/usePaperPages';
import usePaperTurning from '../../hooks/usePaperTurning';
import { resolvePaperKey, resolvePaperLayout, viewOfPage } from '../../utils/newspaper/paperLayout';
import { PaperContext } from './PaperContext';
import PaperMeasure from './PaperMeasure';
import PaperStage from './PaperStage';
import PaperToolbar from './PaperToolbar';

const NO_STATES = () => false;

function pageMeasures(layout) {
  if (!layout) return undefined;
  return {
    '--page-width': `${layout.pageWidth}px`, '--page-height': `${layout.pageHeight}px`,
    '--margin': `${layout.margin}px`, '--folio': `${layout.folioHeight}px`
  };
}

// Novine koje se listaju (REQ-SW-1379). Isti čitač je u prozoru poslije poteza i u arhivi; `readerRef` prima fokus tastature.
function NewspaperReader({ edition, simulationId, onNavigate, readerRef, actions, autoFocus = false }) {
  const multiplayer = useMultiplayer();
  const ownsState = multiplayer.usesSeats ? multiplayer.ownsState : NO_STATES;
  const ownRef = useRef(null);
  const stageRef = readerRef ?? ownRef;
  const size = useElementSize(stageRef);
  const layout = useMemo(() => (size ? resolvePaperLayout(size) : null), [size]);
  const paper = usePaperPages({ edition, simulationId, layout, ownsState });
  const { pages, places, views } = paper;
  const turning = usePaperTurning({ viewCount: views.length, resetKey: edition.turnNumber });
  const { goTo, viewIndex, turn } = turning;
  const goToPage = useCallback((page) => goTo(viewOfPage(views, page)), [goTo, views]);
  const shown = turn ? turn.to : viewIndex;
  const previous = shown > 0 ? () => goTo(shown - 1) : null;
  const next = shown < views.length - 1 ? () => goTo(shown + 1) : null;
  const context = useMemo(() => ({
    simulationId, subjects: edition.subjects, ownsState, onNavigate, goToPage, layout, places
  }), [edition.subjects, goToPage, layout, onNavigate, ownsState, places, simulationId]);

  // U prozoru poslije poteza tastatura odmah lista: fokus ide na novine čim su prelomljene.
  const isReady = Boolean(pages);
  useEffect(() => {
    if (autoFocus && isReady) stageRef.current?.focus({ preventScroll: true });
  }, [autoFocus, isReady, stageRef]);

  const onKeyDown = (event) => {
    const command = resolvePaperKey(event);
    if (!command || event.target.closest?.('input, select, textarea, .is-clamped')) return;
    event.preventDefault();
    if (command === 'first') goTo(0);
    else if (command === 'last') goTo(views.length - 1);
    else (command === 'next' ? next : previous)?.();
  };
  const onWheel = (event) => {
    if (turn || Math.abs(event.deltaY) < 20 || event.target.closest?.('.is-clamped')) return;
    (event.deltaY > 0 ? next : previous)?.();
  };

  return (
    <PaperContext.Provider value={context}>
      <div className="paper-reader" onKeyDown={onKeyDown}>
        {pages ? (
          <PaperToolbar sections={paper.sections} view={views[shown] ?? []} pageCount={pages.length} ownPages={places.ownPages} ownCount={paper.ownCount}
            onPage={goToPage} onPrevious={previous} onNext={next} actions={actions} />
        ) : null}
        <div ref={stageRef} className="paper-stage" role="region" aria-label="Novinski sadržaj" tabIndex={0} style={pageMeasures(layout)} onWheel={onWheel}>
          {pages ? (
            <PaperStage pages={pages} views={views} viewIndex={viewIndex} turn={turn} layout={layout} onPrevious={previous} onNext={next} />
          ) : null}
          {paper.measured ? <PaperMeasure blocks={paper.measured} layout={layout} measureRef={paper.measureRef} /> : null}
        </div>
      </div>
    </PaperContext.Provider>
  );
}

export default NewspaperReader;
