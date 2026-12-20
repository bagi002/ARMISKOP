import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useUiModule from '../hooks/useUiModule';
import { useDeskShell } from '../hooks/useShellStyle';
import { useNavigate } from 'react-router-dom';
import { resolveNavHref } from '../utils/simulationNavigation';
import { scrollToElement } from '../utils/scrollToElement';
import {
  acceptTutorial,
  completeTutorial,
  declineTutorial,
  markStep,
  restartTutorial,
  shouldOfferTutorial,
  skipTutorial
} from './tutorialProgressUi';
import { resolveTutorialSteps } from './tutorialSteps';
import { findTutorialTarget, resolveTutorialPresentation, tutorialModule } from './tutorialPresentation';
import { queryTourTarget, TOUR } from './tutorialTargets';

const TARGET_WAIT_MS = 3500;
// Opcioni cilj poput zatvorene legende dobija objašnjenje poslije kraćeg čekanja.
const OPTIONAL_TARGET_WAIT_MS = 1500;
const TARGET_POLL_MS = 100;

function resolveStepPath(simulationId, step, ownedStates) {
  if (!step) return null;
  if (step.routeKind === 'ownedState') {
    const path = resolveNavHref(simulationId, { routeKind: 'ownedState' }, { ownedStates });
    return step.stateTab ? `${path}?tab=${step.stateTab}` : path;
  }
  if (!('routeSuffix' in step)) return null;
  return resolveNavHref(simulationId, { routeSuffix: step.routeSuffix ?? '' }, { ownedStates });
}

function pathMatches(pathname, search, targetPath) {
  if (!targetPath) return true;
  try {
    const url = new URL(targetPath, globalThis.location?.origin ?? 'http://local');
    if (url.pathname !== pathname) return false;
    if (!url.search) return true;
    const wanted = new URLSearchParams(url.search);
    const current = new URLSearchParams(search);
    for (const [key, value] of wanted.entries()) {
      if (current.get(key) !== value) return false;
    }
    return true;
  } catch {
    return pathname === targetPath;
  }
}

// State machine offer → running → idle (REQ-SW-682, REQ-SW-683).
function useTutorialController({
  simulationId,
  navProfile,
  ownedStates,
  pathname,
  search,
  enabled,
  onEnsureRail
}) {
  const navigate = useNavigate();
  const hasState = ownedStates.length > 0;
  const steps = useMemo(() => resolveTutorialSteps(navProfile, { hasState }), [navProfile, hasState]);
  const [phase, setPhase] = useState('idle');
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(null);
  const baseStep = phase === 'running' ? steps[index] ?? null : null;
  const publishedDesk = useDeskShell();
  const shellDesk = navProfile === 'play' || publishedDesk;
  const moduleDesk = useUiModule(tutorialModule(baseStep));
  const step = useMemo(() => resolveTutorialPresentation(baseStep, { shellDesk, moduleDesk }), [baseStep, shellDesk, moduleDesk]);
  const targetPath = resolveStepPath(simulationId, step, ownedStates);
  const visible = target?.step === step && target.path === pathname && target.search === search ? target : null;
  const isActive = phase === 'offer' || phase === 'running';

  const finish = useCallback((status) => {
    if (status === 'completed') completeTutorial(simulationId);
    else if (status === 'skipped') skipTutorial(simulationId);
    else if (status === 'declined') declineTutorial(simulationId);
    setPhase('idle');
    setIndex(0);
    setTarget(null);
  }, [simulationId]);

  const beginRunning = useCallback((startIndex = 0) => {
    setIndex(startIndex);
    setPhase('running');
    acceptTutorial(simulationId, steps[startIndex]?.id ?? null);
  }, [simulationId, steps]);

  const accept = useCallback(() => beginRunning(0), [beginRunning]);

  const decline = useCallback(() => finish('declined'), [finish]);

  const restart = useCallback(() => {
    restartTutorial(simulationId);
    beginRunning(0);
  }, [beginRunning, simulationId]);

  const skipAll = useCallback(() => finish('skipped'), [finish]);

  // Ponuda samo kad je partija spremna i jos nije rijesena.
  useEffect(() => {
    if (!enabled || !simulationId) return;
    if (phase !== 'idle') return;
    if (shouldOfferTutorial(simulationId)) setPhase('offer');
  }, [enabled, phase, simulationId]);

  // Navigacija + cekanje targeta za trenutni korak.
  useEffect(() => {
    if (phase !== 'running' || !step) return undefined;
    if (targetPath && !pathMatches(pathname, search, targetPath)) {
      navigate(targetPath);
      return undefined;
    }
    markStep(simulationId, step.id);
    if (step.ensureRail && !shellDesk) onEnsureRail?.();

    let timer;
    const started = Date.now();
    const context = { step, path: pathname, search };
    const tick = () => {
      const el = findTutorialTarget(step);
      if (el) {
        scrollToElement(el, { block: 'nearest', inline: 'nearest' });
        setTarget({ ...context, el, missing: false });
      } else if (Date.now() - started >= (step.optional ? OPTIONAL_TARGET_WAIT_MS : TARGET_WAIT_MS)) {
        const fallback = queryTourTarget(step.fallbackTarget ?? step.target) ?? queryTourTarget(TOUR.content);
        setTarget({ ...context, el: fallback, missing: true });
      } else timer = globalThis.setTimeout(tick, TARGET_POLL_MS);
    };
    timer = globalThis.setTimeout(tick, TARGET_POLL_MS);
    return () => globalThis.clearTimeout(timer);
  }, [navigate, onEnsureRail, pathname, phase, search, shellDesk, simulationId, step, targetPath]);

  const next = useCallback(() => {
    if (phase !== 'running') return;
    if (index >= steps.length - 1) {
      finish('completed');
      return;
    }
    setIndex((value) => value + 1);
  }, [finish, index, phase, steps.length]);

  const back = useCallback(() => {
    if (phase !== 'running' || index <= 0) return;
    setIndex((value) => value - 1);
  }, [index, phase]);

  return {
    phase,
    isActive,
    shellDesk,
    steps,
    step,
    index,
    total: steps.length,
    targetEl: visible?.el ?? null,
    targetReady: Boolean(visible?.el),
    targetMissing: Boolean(visible?.missing),
    accept,
    decline,
    next,
    back,
    skipAll,
    restart
  };
}

export default useTutorialController;
