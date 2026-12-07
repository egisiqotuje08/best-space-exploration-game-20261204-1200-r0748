// hud-screens.js — full-screen states: the launch briefing and the
// survey's verdict, win or lose, with its settled economics.

import { CANVAS_HEIGHT } from './world-star-map.js';
import { PALETTE } from './render-palette.js';
import { panelText } from './hud-shared.js';
import { formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN } from './discoveries.js';
import { UPGRADE_DEFS } from './upgrades.js';

export function drawTitleScreen(ctx, state) {
  drawDimOverlay(ctx);
  panelText(ctx, 'THE QUIET CHOIR', 640, 190, 52, PALETTE.ink, 'center', true);
  panelText(ctx, 'A survey of silent worlds, flown against the noise.', 640, 232, 19, PALETTE.scan, 'center', false);
  const lines = [
    'Ten worlds hold ten tones. Record any 5 harmonics, then dock at the Home Beacon',
    'before the Dissonance front eats the system from the east.',
    '',
    'WASD / arrow keys thrust — thrust burns fuel, drift is free.',
    'Click a world to plot a priced course. Gravity bends you; echo lanes speed you.',
    'Inside the cyan ring, press SPACE to scan. Every tone changes the map:',
    'lanes open, mines are charted, caches appear, the front timetable resolves.',
    '',
    'The Choir Market moves cache yields and lane tolls every half minute.',
    'Contracts pay salvage for deliveries, charting and races against the noise;',
    'spend it in the Choirworks on drive, ears, plating and scoops.',
    '',
    'Hull 0, a swallowed beacon, or empty tanks far from help ends the survey.',
  ];
  lines.forEach((line, i) => {
    panelText(ctx, line, 640, 272 + i * 25, 16, i === 0 ? PALETTE.ink : PALETTE.muted, 'center', i === 0);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  panelText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', 640, 620, 22, PALETTE.route, 'center', true);
  ctx.globalAlpha = 1;
}

export function drawEndScreen(ctx, state) {
  drawDimOverlay(ctx);
  const won = state.mode === 'win';
  panelText(ctx, won ? 'THE CHOIR IS QUIET AGAIN' : 'THE NOISE TOOK THE SYSTEM', 640, 220, 44, won ? PALETTE.good : PALETTE.danger, 'center', true);
  panelText(ctx, state.endReason || '', 640, 264, 18, PALETTE.ink, 'center', false);
  const fitted = UPGRADE_DEFS.filter((u) => state.upgrades[u.id]).map((u) => u.name);
  const stats = [
    'Harmonics recorded: ' + state.harmonics.length + ' / ' + HARMONICS_TO_WIN + (state.harmonics.length ? ' — ' + state.harmonics.join(' · ') : ''),
    'Survey time: ' + formatClock(state.time) + '   Fuel left: ' + Math.round(state.fuel) + '   Hull: ' + Math.round(state.hull),
    'Contracts completed: ' + state.contracts.done + '   Salvage held: ◆' + state.salvage,
    'Choirworks fitted: ' + (fitted.length ? fitted.join(' · ') : 'none'),
    'Worlds swallowed by the noise: ' + state.sites.filter((s) => s.swallowed).length + ' of ' + state.sites.length,
  ];
  stats.forEach((line, i) => {
    panelText(ctx, line, 640, 320 + i * 28, 16.5, PALETTE.muted, 'center', false);
  });
  panelText(ctx, 'PRESS R OR CLICK TO FLY AGAIN', 640, 490, 21, PALETTE.route, 'center', true);
}

function drawDimOverlay(ctx) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.78)';
  ctx.fillRect(0, 0, 1280, CANVAS_HEIGHT);
}
