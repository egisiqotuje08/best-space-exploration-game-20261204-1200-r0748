// input-controls.js — keyboard thrust, mouse course-plotting, and the
// few keys that run the survey: SPACE scans, TAB cycles worlds, R restarts.

import { distanceBetween } from './world-star-map.js';

export function createInputState() {
  return {
    keys: new Set(),
    clickedSiteId: null,
    scanPressed: false,
    cyclePressed: false,
    restartPressed: false,
    launchPressed: false,
    mutePressed: false,
  };
}

export function bindKeyboardAndMouse(canvas, input) {
  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(code);
    if (code === 'Space') input.scanPressed = true;
    if (code === 'Tab') input.cyclePressed = true;
    if (code === 'KeyR') input.restartPressed = true;
    if (code === 'KeyM') input.mutePressed = true;
    if (code === 'Enter') input.launchPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('mousedown', (event) => {
    const point = canvasPointFromEvent(canvas, event);
    input.clickedPoint = point;
    input.launchPressed = true;
  });
}

export function canvasPointFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

// Thrust direction from held keys, normalised so diagonals are not faster.
export function readThrustVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.sqrt(2);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

// Which world did the pilot click? A generous pick radius keeps plotting
// forgiving; the nearest world inside it wins.
export function pickSiteAtPoint(state, point) {
  if (!point) return null;
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    const d = distanceBetween(point.x, point.y, site.x, site.y);
    if (d < site.radius + 26 && d < bestDist) {
      best = site;
      bestDist = d;
    }
  }
  return best;
}

// TAB walks the unrecorded, unswallowed worlds in catalogue order.
export function cycleSelectedSite(state) {
  const candidates = state.sites.filter((s) => !s.recorded && !s.swallowed);
  if (candidates.length === 0) return null;
  const index = candidates.findIndex((s) => s.id === state.selectedId);
  return candidates[(index + 1) % candidates.length];
}

export function consumeOneShotInputs(input) {
  const snapshot = {
    clickedPoint: input.clickedPoint || null,
    scanPressed: input.scanPressed,
    cyclePressed: input.cyclePressed,
    restartPressed: input.restartPressed,
    launchPressed: input.launchPressed,
    mutePressed: input.mutePressed,
  };
  input.clickedPoint = null;
  input.scanPressed = false;
  input.cyclePressed = false;
  input.restartPressed = false;
  input.launchPressed = false;
  input.mutePressed = false;
  return snapshot;
}
