import { useCallback, useRef, useState } from 'react';
import { readMapCamera, rememberMapCamera, resolveHomeBox } from '../utils/mapHomeView.js';

// Kamera glavne mape (REQ-SW-1447). Povratak iz dosijea ima svoju kameru iz adrese; inače važi posljednja iz ove partije,
// a prvi put okvir moje države. Bez `playerKey` (GM, posmatrač) mapa kreće od cijelog svijeta.
function useMapCamera({ returned, playerKey, scene, states, ownIds }) {
  const cameraRef = useRef(returned);
  const saveCamera = useCallback((camera) => {
    cameraRef.current = camera;
    if (playerKey) rememberMapCamera(playerKey, camera);
  }, [playerKey]);
  const [startCamera] = useState(() => {
    if (returned || !playerKey) return returned;
    const known = readMapCamera(playerKey);
    if (known) return known;
    const box = resolveHomeBox({ scene, states, ownIds });
    return box ? { box } : null;
  });
  const { x, y, width, height } = scene.worldBox;
  const wholeMap = () => ({ key: `cijela-${Date.now()}`, x: x + width / 2, y: y + height / 2, zoomRatio: 1, isExact: true });
  return { cameraRef, saveCamera, startCamera, wholeMap };
}

export default useMapCamera;
