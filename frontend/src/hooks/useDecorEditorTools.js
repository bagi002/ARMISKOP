import { useMemo, useState } from 'react';
import { SQRT3, cellCenterX, cellCenterY } from '../utils/mapEngine.js';
import { findDecorFeature, polylineLength, resamplePolyline, simplifyPolyline } from '../utils/decorEditor/decorEditorGeometry.js';
import {
  addManualLake, addManualRiver, addRoad, convertRiverToManual, createManualId, paintForest, removeFeature, updateManualRiver
} from '../utils/decorEditor/decorEditorEdits.js';
import { createDecorEditorOverlay } from '../utils/decorEditor/decorEditorOverlay.js';

const HIT_PX = 10;
const HANDLE_PX = 8;
const EDIT_SPACING = 1.1;
const DRAW_STEP = 0.35;

// Rucke izabrane rijeke: rucna ima svoje tacke, generisana iste tacke koje dobija pri pretvaranju.
function riverHandles(river) {
  if (!river) return [];
  return river.isManual ? river.rawPoints : resamplePolyline(river.points, EDIT_SPACING);
}

function nearestHandle(handles, world) {
  let best = -1;
  let bestDistance = HANDLE_PX / world.scale;
  handles.forEach(([x, y], index) => {
    const distance = Math.hypot(x - world.x, y - world.y);
    if (distance <= bestDistance) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}

// Umetanje tacke na segment izabrane rijeke (klik na liniju izmedju dvije tacke).
function insertOnSegment(handles, world) {
  let bestIndex = -1;
  let bestDistance = HIT_PX / world.scale;
  for (let index = 0; index < handles.length - 1; index += 1) {
    const [ax, ay] = handles[index];
    const [bx, by] = handles[index + 1];
    const lengthSquared = (bx - ax) ** 2 + (by - ay) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((world.x - ax) * (bx - ax) + (world.y - ay) * (by - ay)) / lengthSquared));
    const distance = Math.hypot(world.x - (ax + (bx - ax) * t), world.y - (ay + (by - ay) * t));
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index + 1;
    }
  }
  return bestIndex;
}

// Alati koraka "Detalji mape" (REQ-SW-344). Izmjena se upisuje u istoriju tek na kraju poteza misa.
function useDecorEditorTools({ decor, editor, toolKey, brushSize, lakeSize, landCells, grid, cityMarkers, selectedKey, onSelect }) {
  const [hover, setHover] = useState(null);
  const [drawing, setDrawing] = useState(null);
  const [drag, setDrag] = useState(null);
  const [stroke, setStroke] = useState(null);
  const [pendingCity, setPendingCity] = useState(null);
  const selectedRiver = decor.rivers.find((river) => river.key === selectedKey) ?? null;
  const baseHandles = useMemo(() => riverHandles(selectedRiver), [selectedRiver]);
  const handles = drag ? drag.points : baseHandles;

  const cellsInBrush = (world) => landCells.filter((cell) => Math.hypot(cellCenterX(grid, cell) - world.x, cellCenterY(grid, cell) - world.y) <= brushSize * SQRT3 * 0.9);
  const nearestCity = (world) => cityMarkers.find((city) => Math.hypot(city.x - world.x, city.y - world.y) <= (city.pixelRadius + HIT_PX) / world.scale);

  const handlers = {
    select: {
      onDown(world) {
        const handleIndex = selectedRiver ? nearestHandle(handles, world) : -1;
        if (handleIndex >= 0) return setDrag({ index: handleIndex, points: handles.map((point) => [...point]) });
        const insertIndex = selectedRiver ? insertOnSegment(handles, world) : -1;
        if (insertIndex > 0) {
          const points = [...handles.slice(0, insertIndex), [world.x, world.y], ...handles.slice(insertIndex)];
          return setDrag({ index: insertIndex, points });
        }
        const feature = findDecorFeature(decor, [world.x, world.y], HIT_PX / world.scale, ['river']);
        onSelect(feature?.item.key ?? null);
        return false;
      },
      onMove(world) {
        if (!drag) return;
        const points = drag.points.map((point, index) => (index === drag.index ? [world.x, world.y] : point));
        setDrag({ ...drag, points });
      },
      onUp() {
        if (!drag || !selectedRiver) return setDrag(null);
        const points = drag.points.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
        const id = createManualId('m');
        const river = selectedRiver;
        const nextKey = river.isManual ? river.key : `m:${id}`;
        editor.commit((settings) => {
          const converted = convertRiverToManual(settings, river, id);
          return updateManualRiver(converted.settings, converted.key, { points });
        });
        setDrag(null);
        onSelect(nextKey);
      }
    },
    river: {
      onDown: (world) => setDrawing([[world.x, world.y]]),
      onMove(world) {
        if (!drawing) return;
        const last = drawing[drawing.length - 1];
        if (Math.hypot(world.x - last[0], world.y - last[1]) >= DRAW_STEP) setDrawing([...drawing, [world.x, world.y]]);
      },
      onUp() {
        const points = simplifyPolyline(drawing ?? [], 0.2).map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);
        setDrawing(null);
        if (points.length < 2 || polylineLength(points) < 1.5) return;
        const id = createManualId('m');
        editor.commit((settings) => addManualRiver(settings, points, '', id).settings);
        onSelect(`m:${id}`);
      }
    },
    lake: {
      onDown(world) {
        const id = createManualId('j');
        editor.commit((settings) => addManualLake(settings, [world.x, world.y], lakeSize, id));
      }
    },
    forestAdd: brushTool('add'),
    forestErase: brushTool('erase'),
    road: {
      onDown(world) {
        const city = nearestCity(world);
        if (!city) return setPendingCity(null);
        if (!pendingCity || pendingCity.cell === city.cell) return setPendingCity(city);
        editor.commit((settings) => addRoad(settings, pendingCity.cell, city.cell));
        return setPendingCity(null);
      }
    },
    erase: {
      onDown(world) {
        const feature = findDecorFeature(decor, [world.x, world.y], HIT_PX / world.scale);
        if (!feature) return;
        editor.commit((settings) => removeFeature(settings, feature));
        if (feature.item.key === selectedKey) onSelect(null);
      }
    }
  };

  function brushTool(mode) {
    return {
      onDown: (world) => setStroke({ mode, cells: new Set(cellsInBrush(world)) }),
      onMove: (world) => stroke && setStroke({ mode, cells: new Set([...stroke.cells, ...cellsInBrush(world)]) }),
      onUp() {
        if (stroke?.cells.size) editor.commit((settings) => paintForest(settings, [...stroke.cells], mode));
        setStroke(null);
      }
    };
  }

  const active = handlers[toolKey] ?? null;
  const tool = active ? { ...active, onHover: setHover, onCancel: () => { setDrag(null); setDrawing(null); setStroke(null); } } : null;
  const target = toolKey === 'erase' && hover ? findDecorFeature(decor, [hover.x, hover.y], HIT_PX / hover.scale) : null;
  const overlay = createDecorEditorOverlay({
    handles: toolKey === 'select' ? handles : [],
    drawing,
    target,
    hover,
    pendingCity: toolKey === 'road' ? pendingCity : null,
    brushRadius: toolKey === 'forestAdd' || toolKey === 'forestErase' ? brushSize : 0,
    brushMode: toolKey === 'forestAdd' ? 'add' : 'erase',
    strokeCells: stroke ? [...stroke.cells].map((cell) => [cellCenterX(grid, cell), cellCenterY(grid, cell)]) : null
  });
  return { tool, overlay, selectedRiver, pendingCity };
}

export default useDecorEditorTools;
