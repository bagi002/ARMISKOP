import { useMemo } from 'react';
import { buildResponsibilityZone } from '../utils/mapResponsibilityZoneUi';

// Zona odgovornosti izabrane formacije za renderer i panel (REQ-SW-1246); racuna se na klijentu iz
// jedinica i kontrole celija koje mapa vec ima.
function useResponsibilityZone({ map, holderKeys, nodes, selectedNodes, isVisible, states = [] }) {
  const selectedKey = selectedNodes.map((node) => node.id).join(',');
  return useMemo(() => {
    if (!isVisible) return null;
    const zone = buildResponsibilityZone({ map, holderKeys, nodes, selectedNodes, states });
    if (!zone?.path || typeof Path2D === 'undefined') return zone;
    return { ...zone, path2d: new Path2D(zone.path) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, holderKeys, nodes, selectedKey, isVisible, states]);
}

export default useResponsibilityZone;
