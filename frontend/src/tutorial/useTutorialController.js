import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { resolveNavHref } from '../utils/simulationNavigation';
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
import { queryTourTarget } from './tutorialTargets';

const TARGET_WAIT_MS = 8000;
const TARGET_POLL_MS = 100;

function resolveStepPath(simulationId, step, ownedStates) {
  if (!step) return null;
  if (step.routeKind === 'ownedState') {
    return resolveNavHref(simulationId, { routeKind: 'ownedState', routeSuffix: '/states' }, { ownedStates });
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
  const steps = useMemo(() => resolveTutorialSteps(navProfile), [navProfile]);
  const [phase, setPhase] = useState('idle');
  const [index, setIndex] = useState(0);
  const [targetEl, setTargetEl] = useState(null);
  const [targetReady, setTargetReady] = useState(false);
  const waitToken = useRef(0);

  const step = phase === 'running' ? steps[index] ?? null : null;
  const isActive = phase === 'offer' || phase === 'running';

  const finish = useCallback((status) => {
    if (status === 'completed') completeTutorial(simulationId);
    else if (status === 'skipped') skipTutorial(simulationId);
    else if (status === 'declined') declineTutorial(simulationId);
    setPhase('idle');
    setIndex(0);
    setTargetEl(null);
    setTargetReady(false);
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
    const token = ++waitToken.current;
    setTargetReady(false);
    setTargetEl(null);
    markStep(simulationId, step.id);

    if (step.ensureRail) onEnsureRail?.();

    const targetPath = resolveStepPath(simulationId, step, ownedStates);
    if (targetPath && !pathMatches(pathname, search, targetPath)) {
      navigate(targetPath);
    }

    const started = Date.now();
    const tick = () => {
      if (waitToken.current !== token) return;
      const el = queryTourTarget(step.target);
      if (el) {
        try {
          el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        } catch {
          // scrollIntoView nije kritican.
        }
        setTargetEl(el);
        setTargetReady(true);
        return;
      }
      if (Date.now() - started >= TARGET_WAIT_MS) {
        // Soft-skip nedostajuceg targeta — ne lomi partiju.
        console.warn(`[tutorial] target missing, skip step: ${step.id} (${step.target})`);
        setIndex((value) => {
          if (value >= steps.length - 1) {
            globalThis.setTimeout(() => finish('completed'), 0);
            return value;
          }
          return value + 1;
        });
        return;
      }
      globalThis.setTimeout(tick, TARGET_POLL_MS);
    };
    const timer = globalThis.setTimeout(tick, TARGET_POLL_MS);
    return () => {
      waitToken.current += 1;
      globalThis.clearTimeout(timer);
    };
  }, [finish, navigate, onEnsureRail, ownedStates, pathname, phase, search, simulationId, step, steps.length]);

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
    steps,
    step,
    index,
    total: steps.length,
    targetEl,
    targetReady,
    accept,
    decline,
    next,
    back,
    skipAll,
    restart
  };
}

export default useTutorialController;
