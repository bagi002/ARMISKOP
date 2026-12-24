import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import useUiModule from '../hooks/useUiModule';
import { useDeskShell } from '../hooks/useShellStyle';
import { useNavigate } from 'react-router-dom';
import { scrollToElement } from '../utils/scrollToElement';
import {
  acceptTutorial,
  completeTutorial,
  declineTutorial,
  findResumeIndex,
  markOffered,
  markStep,
  restartTutorial,
  shouldOfferTutorial,
  skipTutorial
} from './tutorialProgressUi';
import { resolveScreenHelp } from './screenHelp';
import { pathMatches, resolveStepPath } from './tutorialRoute';
import { resolveTutorialSteps } from './tutorialSteps';
import { findTutorialTarget, resolveTutorialPresentation, tutorialModule } from './tutorialPresentation';
import { queryTourTarget, TOUR } from './tutorialTargets';

const TARGET_WAIT_MS = 3500;
// Opcioni cilj poput zatvorene legende dobija objašnjenje poslije kraćeg čekanja.
const OPTIONAL_TARGET_WAIT_MS = 1500;
const TARGET_POLL_MS = 100;

// State machine offer → running → idle (REQ-SW-682, REQ-SW-683). `screen` drži korake jednog ekrana (REQ-SW-1446): tada se
// ne mijenja ekran, ne pamti napredak i nema potvrde pri zatvaranju.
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
  const tour = useMemo(() => resolveTutorialSteps(navProfile, { hasState }), [navProfile, hasState]);
  const screenSteps = useMemo(() => (enabled ? resolveScreenHelp({ simulationId, pathname, search, navProfile, ownedStates }) : []),
    [enabled, navProfile, ownedStates, pathname, search, simulationId]);
  const [screen, setScreen] = useState(null);
  const steps = screen?.steps ?? tour;
  const [phase, setPhase] = useState('idle');
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(null);
  const baseStep = phase === 'running' ? steps[index] ?? null : null;
  const publishedDesk = useDeskShell();
  const shellDesk = navProfile === 'play' || publishedDesk;
  const moduleDesk = useUiModule(tutorialModule(baseStep));
  const step = useMemo(() => resolveTutorialPresentation(baseStep, { shellDesk, moduleDesk }), [baseStep, shellDesk, moduleDesk]);
  const targetPath = screen ? null : resolveStepPath(simulationId, step, ownedStates);
  const visible = target?.step === step && target.path === pathname && target.search === search ? target : null;
  const isActive = phase === 'offer' || phase === 'running';

  const finish = useCallback((status) => {
    if (status === 'completed') completeTutorial(simulationId);
    else if (status === 'skipped') skipTutorial(simulationId);
    else if (status === 'declined') declineTutorial(simulationId);
    setPhase('idle');
    setIndex(0);
    setTarget(null);
    setScreen(null);
  }, [simulationId]);

  const beginRunning = useCallback((startIndex = 0) => {
    setIndex(startIndex);
    setPhase('running');
    acceptTutorial(simulationId, tour[startIndex]?.id ?? null);
  }, [simulationId, tour]);

  const accept = useCallback(() => beginRunning(0), [beginRunning]);

  const decline = useCallback(() => finish('declined'), [finish]);

  const restart = useCallback(() => {
    restartTutorial(simulationId);
    beginRunning(0);
  }, [beginRunning, simulationId]);

  const resumeIndex = useCallback(() => findResumeIndex(simulationId, tour), [simulationId, tour]);
  const resume = useCallback(() => {
    const saved = resumeIndex();
    if (saved === null) restart();
    else beginRunning(saved);
  }, [beginRunning, restart, resumeIndex]);

  const explainScreen = useCallback(() => {
    if (isActive || !screenSteps.length) return;
    setScreen({ steps: screenSteps, pathname, search });
    setIndex(0);
    setPhase('running');
  }, [isActive, pathname, screenSteps, search]);

  const skipAll = useCallback(() => finish(screen ? 'closed' : 'skipped'), [finish, screen]);

  // Objašnjenje pripada ekranu na kojem je otvoreno.
  useEffect(() => {
    if (screen && (screen.pathname !== pathname || screen.search !== search)) finish('closed');
  }, [finish, pathname, screen, search]);

  // Ponuda samo kad je partija spremna i jos nije rijesena.
  useEffect(() => {
    if (!enabled || !simulationId) return;
    if (phase !== 'idle') return;
    if (!shouldOfferTutorial(simulationId)) return;
    markOffered(simulationId);
    setPhase('offer');
  }, [enabled, phase, simulationId]);

  // Navigacija + cekanje targeta za trenutni korak.
  useEffect(() => {
    if (phase !== 'running' || !step) return undefined;
    if (targetPath && !pathMatches(pathname, search, targetPath)) {
      navigate(targetPath);
      return undefined;
    }
    if (!screen) markStep(simulationId, step.id);
    if (!screen && step.ensureRail && !shellDesk) onEnsureRail?.();

    let timer;
    const started = Date.now();
    const context = { step, path: pathname, search };
    const tick = () => {
      const el = findTutorialTarget(step) ?? (screen ? queryTourTarget(step.target) : null);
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
  }, [navigate, onEnsureRail, pathname, phase, screen, search, shellDesk, simulationId, step, targetPath]);

  const next = useCallback(() => {
    if (phase !== 'running') return;
    if (index >= steps.length - 1) {
      finish(screen ? 'closed' : 'completed');
      return;
    }
    setIndex((value) => value + 1);
  }, [finish, index, phase, screen, steps.length]);

  const back = useCallback(() => {
    if (phase !== 'running' || index <= 0) return;
    setIndex((value) => value - 1);
  }, [index, phase]);

  return {
    phase,
    isActive,
    shellDesk,
    navProfile,
    isScreenHelp: Boolean(screen),
    hasScreenHelp: screenSteps.length > 0,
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
    restart,
    resume,
    resumeIndex,
    tourLength: tour.length,
    explainScreen
  };
}

export default useTutorialController;
