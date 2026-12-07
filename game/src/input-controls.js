// input-controls.js — hands on the survey.
//
// WASD and the arrows thrust, SPACE starts a scan (and launches from
// the title), TAB cycles the plotted target, R restarts, M mutes, and
// a click either launches, plots a course to the world under the
// cursor, or presses a console button. Held keys are tracked as a set
// the flight model reads every tick; one-shot presses are queued and
// consumed once per frame so a tap can never fire twice.

import { distanceBetween } from './world-star-map.js';

const THRUST_CODES = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
];

export function createInputState() {
  return {
    keys: new Set(),
    pending: { launch: false, scan: false, cycle: false, mute: false, restart: false },
    click: null,
  };
}

export function bindKeyboardAndMouse(canvas, input) {
  window.addEventListener('keydown', (event) => {
    if (THRUST_CODES.includes(event.code)) {
      input.keys.add(event.code);
      if (event.code.startsWith('Arrow')) event.preventDefault();
    }
    if (event.repeat) return;
    if (event.code === 'Space') {
      input.pending.scan = true;
      input.pending.launch = true;
      event.preventDefault();
    } else if (event.code === 'Enter') {
      input.pending.launch = true;
    } else if (event.code === 'Tab') {
      input.pending.cycle = true;
      event.preventDefault();
    } else if (event.code === 'KeyM') {
      input.pending.mute = true;
    } else if (event.code === 'KeyR') {
      input.pending.restart = true;
    }
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.code);
  });
  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    input.click = {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  });
}

// Drain the one-shot queue for this frame.
export function consumeOneShotInputs(input) {
  const shots = {
    launchPressed: input.pending.launch,
    clickedPoint: input.click,
    scanPressed: input.pending.scan,
    cyclePressed: input.pending.cycle,
    mutePressed: input.pending.mute,
    restartPressed: input.pending.restart,
  };
  input.pending.launch = false;
  input.pending.scan = false;
  input.pending.cycle = false;
  input.pending.mute = false;
  input.pending.restart = false;
  input.click = null;
  return shots;
}

// The thrust the pilot is asking for right now, diagonals normalised
// so a corner burn is no stronger than a straight one.
export function readThrustVector(input) {
  const keys = input.keys;
  let x = 0;
  let y = 0;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  const len = Math.sqrt(x * x + y * y);
  if (len > 1) {
    x /= len;
    y /= len;
  }
  return { x, y };
}

// TAB walks the unrecorded, unswallowed worlds in catalogue order.
export function cycleSelectedSite(state) {
  const candidates = state.sites.filter((site) => !site.recorded && !site.swallowed);
  if (!candidates.length) return null;
  const index = candidates.findIndex((site) => site.id === state.selectedId);
  return candidates[(index + 1) % candidates.length];
}

// The world under a click: the nearest disc whose rim (plus a pilot's
// margin of forgiveness) contains the point.
export function pickSiteAtPoint(state, point) {
  let best = null;
  let bestDist = Infinity;
  for (const site of state.sites) {
    const dist = distanceBetween(point.x, point.y, site.x, site.y);
    if (dist <= site.radius + 18 && dist < bestDist) {
      best = site;
      bestDist = dist;
    }
  }
  return best;
}
