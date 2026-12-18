import { useCallback, useMemo, useState } from 'react';

// Nacrt rekonstrukcije vlade (REQ-SW-917): izmjene po resorima se skupljaju lokalno, a salju tek jednom potvrdom.
function useCabinetReshuffleDraft({ record, government }) {
  const [active, setActive] = useState(false);
  const [draft, setDraft] = useState({});
  const minimum = record?.reshuffle?.minimum ?? 2;
  const entries = useMemo(() => Object.entries(draft).map(([post, candidate]) => ({ post, candidate })), [draft]);

  const start = useCallback(() => { setDraft({}); setActive(true); }, []);
  const reset = useCallback(() => setDraft({}), []);
  const cancel = useCallback(() => { setDraft({}); setActive(false); }, []);
  const pick = useCallback((post, candidate) => setDraft((previous) => ({ ...previous, [post]: candidate })), []);
  const remove = useCallback((post) => setDraft((previous) => {
    const { [post]: ignored, ...rest } = previous;
    return rest;
  }), []);
  const confirm = useCallback(async () => {
    const assignments = entries.map(({ post, candidate }) => ({ post, engineerId: candidate.id }));
    if (await government.reshuffle(assignments)) cancel();
  }, [entries, government, cancel]);

  return { active, draft, entries, minimum, canConfirm: entries.length >= minimum, start, reset, cancel, pick, remove, confirm };
}

export default useCabinetReshuffleDraft;
