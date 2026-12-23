import { useRef, useState } from 'react';
import { HOME, HOME_LABELS, resolveHome, resolveTask } from '../utils/armyTaskUi';
import useEscapeLayer from './useEscapeLayer';

// Posao u ploči Rasporeda (REQ-SW-1417). Običan klik na jedinicu uvijek vodi na izbor, a Ctrl dopunjava izbor i ostavlja
// započetu radnju. Povratak ide korak po korak: radnja, izbor, pa osnovni posao prikaza.
function useFormationTask({ formations, area, borders, isMap, isFull }) {
  const [wantsReorganization, setWantsReorganization] = useState(false);
  const [step, setStep] = useState(null);
  const panelRef = useRef(null);
  const { selection: base, summary } = formations;
  const hasSelection = summary.roots.length > 0;
  const home = resolveHome({ isMap, wantsReorganization });
  const task = resolveTask({ home, step, hasSelection, hasArea: Boolean(area.saved), isAreaActive: Boolean(area.isDrawing || area.plan), isBorderActive: borders.isActive });

  const focusPanel = () => globalThis.requestAnimationFrame?.(() => panelRef.current?.focus({ preventScroll: true }));
  const show = (next) => { setStep(next); focusPanel(); };
  const settle = (options) => { if (!options?.additive || !hasSelection) setStep(null); };
  const selection = {
    ...base,
    choose: (id, options) => { settle(options); base.choose(id, options); },
    chooseFromMap: (ids, additive) => { settle({ additive }); base.chooseFromMap(ids, additive); },
    replace: (ids) => { setStep(null); base.replace(ids); },
    clear: () => { setStep(null); base.clear(); }
  };
  // U spisku formacija Ctrl skuplja više njih, pa spisak ostaje otvoren.
  const chooseInList = (id, options = {}) => { setStep(options.additive ? HOME.list : null); base.choose(id, options); };

  const back = () => {
    if (task === 'borders') {
      borders.cancel();
      return focusPanel();
    }
    if (task === 'area') {
      area.cancel();
      return show(null);
    }
    if (task === 'selection') {
      if (home === HOME.list) return show(HOME.list);
      selection.clear();
      return focusPanel();
    }
    if (task === HOME.reorganize) setWantsReorganization(false);
    return show(null);
  };
  const isStep = hasSelection && !['selection', HOME.list, 'area', 'borders'].includes(task);
  useEscapeLayer(!isFull && (isStep || (task === 'area' && !area.isDrawing && !area.plan) || task === HOME.reorganize), back);

  return {
    formations: { ...formations, selection }, task, home, panelRef, focusPanel, back, chooseInList,
    backLabel: HOME_LABELS[home],
    open: show,
    // Radnja je uspjela: ploča se vraća na izbor, osim ako je igrač u međuvremenu otvorio nešto drugo.
    finish: (done) => setStep((current) => (current === done ? null : current)),
    openReorganization: () => { setWantsReorganization(true); show(null); }
  };
}

export default useFormationTask;
