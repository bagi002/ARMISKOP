import { useEffect, useMemo, useState } from 'react';
import { previewUnitOrder } from '../api/simulationMovementApi';
import { describeOrderPreview, resolveOwnForce, resolveTargetForce } from '../utils/orderPreviewUi';

const PREVIEW_DELAY_MS = 160;
// Svaka grupa traži svoj put; veliki izbor bi pri svakom pomjeranju pokazivača opteretio server.
const MAX_PREVIEW_GROUPS = 8;

// Trajanje puta i odnos snaga za cilj pod pokazivačem (REQ-SW-1436). Vraća tekst za isti cilj, inače null.
function useOrderPreview({ simulationId, mapUnits, target, ownStateIds }) {
  const [result, setResult] = useState(null);
  const type = mapUnits.pending?.type ?? null;
  const request = useMemo(() => (type && target ? mapUnits.previewTarget?.(target) ?? null : null),
    // Cilj, vrsta naredbe i prva tačka patrole određuju zahtjev; sama selekcija se ne mijenja dok se bira cilj.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [type, target, mapUnits.pending]);
  const key = request?.payload ? `${type}:${JSON.stringify(request.payload)}` : null;

  useEffect(() => {
    if (!key || !simulationId || !request.roots.length || request.roots.length > MAX_PREVIEW_GROUPS) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      Promise.allSettled(request.roots.map((node) => previewUnitOrder(simulationId, node.armyId, node.id, request.payload, { signal: controller.signal })))
        .then((settled) => {
          if (controller.signal.aborted) return;
          const done = settled.filter((entry) => entry.status === 'fulfilled').map((entry) => entry.value);
          const turns = done.map((entry) => entry.turns).filter((value) => value !== null);
          setResult({
            key,
            preview: { turns: turns.length ? Math.max(...turns) : null, noPath: done.reduce((sum, entry) => sum + entry.noPath, 0) },
            error: done.length ? null : settled[0].reason?.message ?? null
          });
        });
    }, PREVIEW_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, simulationId]);

  if (!key) return null;
  const isKnown = result?.key === key;
  return describeOrderPreview({
    type,
    preview: isKnown ? result.preview : null,
    error: isKnown ? result.error : null,
    isLoading: !isKnown && request.roots.length <= MAX_PREVIEW_GROUPS,
    own: resolveOwnForce(mapUnits.allNodes, mapUnits.highlightIds, mapUnits.commandable),
    enemy: type === 'attack' ? resolveTargetForce(mapUnits.allNodes, target, ownStateIds) : null
  });
}

export default useOrderPreview;
