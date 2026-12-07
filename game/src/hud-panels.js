// hud-panels.js — the survey console beside the map: resources big enough
// to read at a glance, the objective always in view, the selected course
// priced, and the ship log where every find lands in words.

import { PANEL_X, CANVAS_HEIGHT, distanceBetween } from './world-star-map.js';
import { PALETTE } from './render-map.js';
import { frontEtaSeconds, formatClock } from './dissonance-front.js';
import { HARMONICS_TO_WIN, selectedSite, siteToneIsNamed } from './discoveries.js';
import { SCAN, siteInScanRange, scanProgressPercent } from './scan-pulse.js';
import { shipSpeed } from './ship-flight.js';

const PANEL = {
  bg: '#101d2b',
  inset: '#17283a',
  edge: '#2a4a5e',
  x: PANEL_X + 18,
  width: 344,
};

export function drawSidePanel(ctx, state) {
  ctx.fillStyle = PANEL.bg;
  ctx.fillRect(PANEL_X, 0, 1280 - PANEL_X, CANVAS_HEIGHT);
  ctx.fillStyle = '#2dd4c4';
  ctx.fillRect(PANEL_X, 0, 3, CANVAS_HEIGHT);

  drawPanelTitle(ctx);
  drawObjectiveBanner(ctx, state);
  drawHarmonicsRow(ctx, state);
  drawResourceBars(ctx, state);
  drawFrontClock(ctx, state);
  drawSelectedCourseCard(ctx, state);
  drawShipLog(ctx, state);
  drawControlsFooter(ctx);
}

function panelText(ctx, text, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function drawPanelTitle(ctx) {
  panelText(ctx, 'THE QUIET CHOIR', PANEL.x, 30, 29, PALETTE.ink, 'left', true);
  panelText(ctx, 'SURVEY VESSEL MOTH // SYSTEM 04', PANEL.x, 56, 12.5, PALETTE.muted, 'left', false);
}

export function drawObjectiveBanner(ctx, state) {
  const y = 74;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 58);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 58);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  if (remaining > 0) {
    panelText(ctx, 'RECORD ' + HARMONICS_TO_WIN + ' HARMONICS. RETURN HOME', PANEL.x + 12, y + 19, 15.5, '#ffe9b8', 'left', true);
    panelText(ctx, 'BEFORE THE NOISE TAKES THE SYSTEM.', PANEL.x + 12, y + 41, 15.5, '#ffe9b8', 'left', true);
  } else {
    panelText(ctx, '5 HARMONICS RECORDED —', PANEL.x + 12, y + 19, 17, PALETTE.good, 'left', true);
    panelText(ctx, 'DOCK AT THE HOME BEACON NOW.', PANEL.x + 12, y + 41, 17, PALETTE.good, 'left', true);
  }
}

export function drawHarmonicsRow(ctx, state) {
  const y = 158;
  panelText(ctx, 'HARMONICS', PANEL.x, y, 14, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, PANEL.x + PANEL.width, y, 26, PALETTE.ink, 'right', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = PANEL.x + 16 + i * 40;
    const cy = y + 30;
    const tone = state.harmonics[i];
    const site = tone ? state.sites.find((s) => s.tone === tone) : null;
    ctx.strokeStyle = site ? site.toneColor : '#3d5a6e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.stroke();
    if (site) {
      ctx.fillStyle = site.toneColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.harmonics.length === 0) {
    panelText(ctx, 'none recorded yet', PANEL.x, y + 56, 12.5, PALETTE.muted, 'left', false);
  } else {
    // Tone names wrap onto a second line rather than running off the panel.
    ctx.font = '12px "Segoe UI", Arial, sans-serif';
    const lines = [];
    let current = '';
    for (const tone of state.harmonics) {
      const candidate = current ? current + ' · ' + tone : tone;
      if (ctx.measureText(candidate).width > PANEL.width && current) {
        lines.push(current);
        current = tone;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    lines.slice(0, 2).forEach((line, i) => {
      panelText(ctx, line, PANEL.x, y + 56 + i * 16, 12, PALETTE.muted, 'left', false);
    });
  }
}

export function drawResourceBars(ctx, state) {
  drawOneBar(ctx, 'FUEL', state.fuel, 252, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawOneBar(ctx, 'HULL', state.hull, 306, state.hull <= 30 ? PALETTE.danger : PALETTE.good);
}

function drawOneBar(ctx, label, value, y, color) {
  panelText(ctx, label, PANEL.x, y, 14, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), PANEL.x + PANEL.width, y, 27, color, 'right', true);
  const barY = y + 16;
  ctx.fillStyle = '#0a1622';
  ctx.fillRect(PANEL.x, barY, PANEL.width, 15);
  ctx.fillStyle = color;
  ctx.fillRect(PANEL.x, barY, (PANEL.width * Math.max(0, Math.min(100, value))) / 100, 15);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, barY, PANEL.width, 15);
}

export function drawFrontClock(ctx, state) {
  const y = 366;
  const eta = frontEtaSeconds(state);
  const urgent = eta < 60;
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', PANEL.x, y, 13.5, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), PANEL.x + PANEL.width, y + 2, 31, urgent ? PALETTE.danger : '#ffb3b8', 'right', true);
  panelText(ctx, 'SURVEY TIME ' + formatClock(state.time) + '   SPEED ' + Math.round(shipSpeed(state.ship)) + ' px/s', PANEL.x, y + 26, 12.5, PALETTE.muted, 'left', false);
}

export function drawSelectedCourseCard(ctx, state) {
  const y = 414;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 104);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 104);
  const site = selectedSite(state);
  if (state.scan.active) {
    const scanning = state.sites.find((s) => s.id === state.scan.siteId);
    panelText(ctx, 'SCANNING ' + (scanning ? scanning.name : ''), PANEL.x + 12, y + 20, 16, PALETTE.scan, 'left', true);
    ctx.fillStyle = '#0a1622';
    ctx.fillRect(PANEL.x + 12, y + 36, PANEL.width - 24, 13);
    ctx.fillStyle = PALETTE.scan;
    ctx.fillRect(PANEL.x + 12, y + 36, ((PANEL.width - 24) * state.scan.progress), 13);
    panelText(ctx, scanProgressPercent(state) + '% — hold inside the cyan ring', PANEL.x + 12, y + 64, 13.5, PALETTE.ink, 'left', false);
    panelText(ctx, 'The tone resolves when the arc closes.', PANEL.x + 12, y + 84, 13, PALETTE.muted, 'left', false);
    return;
  }
  if (!site && state.route && state.route.targetId === 'home') {
    panelText(ctx, 'COURSE: HOME BEACON', PANEL.x + 12, y + 20, 16.5, PALETTE.good, 'left', true);
    panelText(ctx, 'Five harmonics aboard. The choir rides with you.', PANEL.x + 12, y + 44, 13.5, PALETTE.ink, 'left', false);
    panelText(ctx, 'Course about ' + state.route.fuelEstimate + ' fuel — tanks hold ' + Math.round(state.fuel) + '.', PANEL.x + 12, y + 64, 13.5, PALETTE.ink, 'left', false);
    panelText(ctx, 'Enter the gold ring to dock and end the survey.', PANEL.x + 12, y + 84, 13.5, PALETTE.good, 'left', true);
    return;
  }
  if (!site) {
    panelText(ctx, 'NO COURSE PLOTTED', PANEL.x + 12, y + 20, 15.5, PALETTE.ink, 'left', true);
    panelText(ctx, 'Click a world (or press TAB) to plot a course.', PANEL.x + 12, y + 44, 13.5, PALETTE.muted, 'left', false);
    panelText(ctx, 'Fly inside its cyan ring, then SPACE to scan.', PANEL.x + 12, y + 64, 13.5, PALETTE.muted, 'left', false);
    return;
  }
  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  const toneText = site.recorded ? 'TONE: ' + site.tone + ' — recorded'
    : siteToneIsNamed(state, site) ? 'TONE: ' + site.tone + ' — unrecorded'
    : 'tone unrecorded';
  panelText(ctx, 'COURSE: ' + site.name, PANEL.x + 12, y + 20, 16.5, PALETTE.route, 'left', true);
  panelText(ctx, toneText, PANEL.x + 12, y + 42, 13.5, site.toneColor, 'left', false);
  const estimate = state.route && state.route.targetId === site.id ? state.route.fuelEstimate : null;
  panelText(ctx, 'Distance ' + dist + ' px' + (estimate !== null ? '  ·  course ≈' + estimate + ' fuel' : ''), PANEL.x + 12, y + 62, 13.5, PALETTE.ink, 'left', false);
  if (site.swallowed) {
    panelText(ctx, 'Swallowed by the noise. Choose another world.', PANEL.x + 12, y + 84, 13.5, PALETTE.danger, 'left', true);
  } else if (site.recorded) {
    panelText(ctx, 'Harmonic already in the log. Pick the next world.', PANEL.x + 12, y + 84, 13.5, PALETTE.muted, 'left', false);
  } else if (siteInScanRange(state, site)) {
    panelText(ctx, 'IN RANGE — press SPACE to scan (' + SCAN.fuelCost + ' fuel)', PANEL.x + 12, y + 84, 13.5, PALETTE.good, 'left', true);
  } else {
    panelText(ctx, 'Burn toward it. Drift is free; thrust is not.', PANEL.x + 12, y + 84, 13.5, PALETTE.muted, 'left', false);
  }
}

const LOG_TAG_COLORS = {
  TONE: '#75e0bb',
  LANE: '#5fe8c8',
  CHART: '#8bc7e8',
  CACHE: '#f4c56a',
  QUIET: '#b9c8cf',
  WARN: '#ff6b72',
  SHIP: '#91a8b6',
};

export function drawShipLog(ctx, state) {
  const y = 534;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 14.5, PALETTE.ink, 'left', true);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 12, PANEL.width, 1.6);
  const entries = state.log.slice(-5).reverse();
  entries.forEach((entry, i) => {
    const ly = y + 30 + i * 23;
    panelText(ctx, entry.tag, PANEL.x, ly, 11.5, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, entry.text, PANEL.x + 52, ly, 13, PALETTE.ink, 'left', false);
  });
}

export function drawControlsFooter(ctx) {
  panelText(ctx, 'WASD / ARROWS thrust · SPACE scan · CLICK plot', PANEL.x, 700, 12, PALETTE.muted, 'left', false);
  panelText(ctx, 'TAB next world · R restart · M mute', PANEL.x, 684, 12, PALETTE.muted, 'left', false);
}

// ---- Full-screen states -------------------------------------------------

export function drawTitleScreen(ctx, state) {
  drawDimOverlay(ctx);
  panelText(ctx, 'THE QUIET CHOIR', 640, 210, 52, PALETTE.ink, 'center', true);
  panelText(ctx, 'A survey of silent worlds, flown against the noise.', 640, 252, 19, PALETTE.scan, 'center', false);
  const lines = [
    'Ten worlds hold ten tones. Record any 5 harmonics, then dock at the Home Beacon',
    'before the Dissonance front eats the system from the east.',
    '',
    'WASD / arrow keys thrust — thrust burns fuel, drift is free.',
    'Click a world to plot a priced course. Gravity bends you; echo lanes speed you.',
    'Inside the cyan ring, press SPACE to scan. Every tone changes the map:',
    'lanes open, mines are charted, caches appear, the front timetable resolves.',
    '',
    'Hull 0, a swallowed beacon, or empty tanks far from help ends the survey.',
  ];
  lines.forEach((line, i) => {
    panelText(ctx, line, 640, 300 + i * 26, 16.5, i === 0 ? PALETTE.ink : PALETTE.muted, 'center', i === 0);
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  ctx.globalAlpha = pulse;
  panelText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', 640, 580, 22, PALETTE.route, 'center', true);
  ctx.globalAlpha = 1;
}

export function drawEndScreen(ctx, state) {
  drawDimOverlay(ctx);
  const won = state.mode === 'win';
  panelText(ctx, won ? 'THE CHOIR IS QUIET AGAIN' : 'THE NOISE TOOK THE SYSTEM', 640, 220, 44, won ? PALETTE.good : PALETTE.danger, 'center', true);
  panelText(ctx, state.endReason || '', 640, 264, 18, PALETTE.ink, 'center', false);
  const stats = [
    'Harmonics recorded: ' + state.harmonics.length + ' / ' + HARMONICS_TO_WIN + (state.harmonics.length ? ' — ' + state.harmonics.join(' · ') : ''),
    'Survey time: ' + formatClock(state.time) + '   Fuel left: ' + Math.round(state.fuel) + '   Hull: ' + Math.round(state.hull),
    'Worlds swallowed by the noise: ' + state.sites.filter((s) => s.swallowed).length + ' of ' + state.sites.length,
  ];
  stats.forEach((line, i) => {
    panelText(ctx, line, 640, 320 + i * 28, 16.5, PALETTE.muted, 'center', false);
  });
  panelText(ctx, 'PRESS R OR CLICK TO FLY AGAIN', 640, 470, 21, PALETTE.route, 'center', true);
}

function drawDimOverlay(ctx) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.78)';
  ctx.fillRect(0, 0, 1280, CANVAS_HEIGHT);
}
