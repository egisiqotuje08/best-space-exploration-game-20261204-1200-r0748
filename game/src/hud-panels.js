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

// Clickable console buttons (the keyboard does the same jobs: SPACE scans,
// TAB cycles worlds). Exported so the input layer can hit-test clicks.
export const PANEL_BUTTONS = {
  scan: { x: PANEL_X + 30, y: 484, w: 196, h: 26 },
  next: { x: PANEL_X + 234, y: 484, w: 128, h: 26 },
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
  panelText(ctx, 'THE QUIET CHOIR', PANEL.x, 30, 32, PALETTE.ink, 'left', true);
  panelText(ctx, 'SURVEY VESSEL MOTH // SYSTEM 04', PANEL.x, 56, 13.5, PALETTE.muted, 'left', false);
}

export function drawObjectiveBanner(ctx, state) {
  const y = 70;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 44);
  ctx.strokeStyle = PALETTE.route;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 44);
  const remaining = HARMONICS_TO_WIN - state.harmonics.length;
  if (remaining > 0) {
    panelText(ctx, 'RECORD 5 HARMONICS — DOCK HOME', PANEL.x + PANEL.width / 2, y + 22, 17.5, '#ffe9b8', 'center', true);
  } else {
    panelText(ctx, '5 HARMONICS — DOCK AT HOME NOW', PANEL.x + PANEL.width / 2, y + 22, 17.5, PALETTE.good, 'center', true);
  }
}

export function drawHarmonicsRow(ctx, state) {
  const y = 138;
  panelText(ctx, 'HARMONICS', PANEL.x, y, 16, PALETTE.muted, 'left', true);
  panelText(ctx, state.harmonics.length + ' / ' + HARMONICS_TO_WIN, PANEL.x + PANEL.width, y, 30, PALETTE.ink, 'right', true);
  for (let i = 0; i < HARMONICS_TO_WIN; i++) {
    const cx = PANEL.x + 16 + i * 40;
    const cy = y + 28;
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
    panelText(ctx, 'none recorded yet', PANEL.x, y + 54, 14, PALETTE.muted, 'left', false);
  } else {
    // Tone names wrap onto a second line rather than running off the panel.
    ctx.font = '14px "Segoe UI", Arial, sans-serif';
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
      panelText(ctx, line, PANEL.x, y + 54 + i * 17, 14, PALETTE.muted, 'left', false);
    });
  }
}

export function drawResourceBars(ctx, state) {
  drawOneBar(ctx, 'FUEL', state.fuel, 226, state.fuel <= 22 ? PALETTE.danger : PALETTE.route);
  drawOneBar(ctx, 'HULL', state.hull, 280, state.hull <= 30 ? PALETTE.danger : PALETTE.good);
}

function drawOneBar(ctx, label, value, y, color) {
  panelText(ctx, label, PANEL.x, y, 16, PALETTE.muted, 'left', true);
  panelText(ctx, String(Math.round(value)), PANEL.x + PANEL.width, y, 32, color, 'right', true);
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
  const y = 332;
  const eta = frontEtaSeconds(state);
  const urgent = eta < 60;
  panelText(ctx, 'NOISE FRONT REACHES HOME IN', PANEL.x, y, 15, PALETTE.muted, 'left', true);
  panelText(ctx, formatClock(eta), PANEL.x + PANEL.width, y + 2, 34, urgent ? PALETTE.danger : '#ffb3b8', 'right', true);
  const charted = state.sites.filter((s) => s.recorded).length;
  const lanesOpen = state.lanes.filter((l) => l.open).length;
  panelText(ctx, 'TIME ' + formatClock(state.time) + ' · SPEED ' + Math.round(shipSpeed(state.ship)) + ' · WORLDS ' + charted + '/10 · LANES ' + lanesOpen + '/3', PANEL.x, y + 27, 14, PALETTE.muted, 'left', false);
}

export function drawSelectedCourseCard(ctx, state) {
  const y = 374;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(PANEL.x, y, PANEL.width, 140);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(PANEL.x, y, PANEL.width, 140);
  const site = selectedSite(state);
  if (state.scan.active) {
    const scanning = state.sites.find((s) => s.id === state.scan.siteId);
    panelText(ctx, 'SCANNING ' + (scanning ? scanning.name : ''), PANEL.x + 12, y + 22, 19, PALETTE.scan, 'left', true);
    ctx.fillStyle = '#0a1622';
    ctx.fillRect(PANEL.x + 12, y + 40, PANEL.width - 24, 15);
    ctx.fillStyle = PALETTE.scan;
    ctx.fillRect(PANEL.x + 12, y + 40, ((PANEL.width - 24) * state.scan.progress), 15);
    panelText(ctx, scanProgressPercent(state) + '% — hold inside the cyan ring', PANEL.x + 12, y + 72, 16, PALETTE.ink, 'left', false);
    panelText(ctx, 'The tone resolves when the arc closes.', PANEL.x + 12, y + 94, 15, PALETTE.muted, 'left', false);
    drawConsoleButtons(ctx, state, 'scanning');
    return;
  }
  if (!site && state.route && state.route.targetId === 'home') {
    panelText(ctx, 'HOME BEACON', PANEL.x + 12, y + 22, 20, PALETTE.good, 'left', true);
    panelText(ctx, 'DOCKING RING · SURVEY COMPLETE', PANEL.x + 12, y + 44, 14, PALETTE.muted, 'left', true);
    panelText(ctx, 'Five harmonics aboard. The choir rides home.', PANEL.x + 12, y + 66, 15.5, PALETTE.ink, 'left', false);
    const was = state.route.wasEstimate ? ' (was ' + state.route.wasEstimate + ')' : '';
    panelText(ctx, 'COURSE ≈' + state.route.fuelEstimate + ' FUEL' + was + ' · TANKS ' + Math.round(state.fuel), PANEL.x + 12, y + 88, 16, PALETTE.route, 'left', true);
    drawConsoleButtons(ctx, state, 'home');
    return;
  }
  if (!site) {
    panelText(ctx, 'NO COURSE PLOTTED', PANEL.x + 12, y + 22, 18, PALETTE.ink, 'left', true);
    panelText(ctx, 'Click a world to plot a priced course.', PANEL.x + 12, y + 50, 15.5, PALETTE.muted, 'left', false);
    panelText(ctx, 'Fly inside its cyan ring, then scan.', PANEL.x + 12, y + 72, 15.5, PALETTE.muted, 'left', false);
    drawConsoleButtons(ctx, state, 'none');
    return;
  }
  const dist = Math.round(distanceBetween(state.ship.x, state.ship.y, site.x, site.y));
  panelText(ctx, site.name, PANEL.x + 12, y + 22, 21, PALETTE.ink, 'left', true);
  panelText(ctx, site.kindLabel + ' · ' + dist + ' PX OUT', PANEL.x + 12, y + 44, 14, PALETTE.muted, 'left', true);
  const toneText = site.recorded ? 'TONE ' + site.tone + ' — RECORDED'
    : siteToneIsNamed(state, site) ? 'TONE ' + site.tone + ' — UNRECORDED'
    : 'TONE UNRECORDED';
  panelText(ctx, toneText, PANEL.x + 12, y + 64, 16, site.toneColor, 'left', true);
  const hazardText = site.recorded ? site.hazard : 'UNSURVEYED';
  panelText(ctx, 'GRAVITY ' + site.gravity + ' · HAZARD ' + hazardText, PANEL.x + 12, y + 84, 15, PALETTE.ink, 'left', false);
  const estimate = state.route && state.route.targetId === site.id ? state.route.fuelEstimate : null;
  const was = state.route && state.route.wasEstimate ? ' (WAS ' + state.route.wasEstimate + ')' : '';
  panelText(ctx, estimate !== null ? 'COURSE ≈' + estimate + ' FUEL' + was : 'COURSE —', PANEL.x + 12, y + 100, 16.5, PALETTE.route, 'left', true);
  drawConsoleButtons(ctx, state, site.swallowed ? 'swallowed' : site.recorded ? 'recorded' : siteInScanRange(state, site) ? 'inrange' : 'far');
}

// Two console buttons under the site card: SCAN (lit when the ship is in
// range) and NEXT WORLD. They mirror SPACE and TAB, and clicks hit them.
export function drawConsoleButtons(ctx, state, mode) {
  const scan = PANEL_BUTTONS.scan;
  const next = PANEL_BUTTONS.next;
  const scanReady = mode === 'inrange';
  ctx.fillStyle = scanReady ? PALETTE.good : '#22384c';
  ctx.fillRect(scan.x, scan.y, scan.w, scan.h);
  ctx.strokeStyle = scanReady ? '#c9ffe4' : PANEL.edge;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(scan.x, scan.y, scan.w, scan.h);
  const scanLabel = mode === 'scanning' ? 'SCANNING…'
    : mode === 'recorded' ? 'RECORDED'
    : mode === 'swallowed' ? 'SWALLOWED'
    : mode === 'home' ? 'DOCK — FLY IN'
    : 'SCAN · SPACE';
  panelText(ctx, scanLabel, scan.x + scan.w / 2, scan.y + scan.h / 2, 16, scanReady ? '#0a2018' : PALETTE.muted, 'center', true);
  ctx.fillStyle = '#22384c';
  ctx.fillRect(next.x, next.y, next.w, next.h);
  ctx.strokeStyle = PANEL.edge;
  ctx.strokeRect(next.x, next.y, next.w, next.h);
  panelText(ctx, 'NEXT · TAB', next.x + next.w / 2, next.y + next.h / 2, 15, PALETTE.ink, 'center', true);
  void state;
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
  const y = 532;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 16, PALETTE.ink, 'left', true);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 13, PANEL.width, 1.6);
  const entries = state.log.slice(-3).reverse();
  let ly = y + 30;
  for (const entry of entries) {
    panelText(ctx, entry.tag, PANEL.x, ly, 14, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, formatClock(entry.at || 0), PANEL.x + PANEL.width, ly, 13, PALETTE.muted, 'right', false);
    const lines = wrapLogText(ctx, entry.text, PANEL.width - 118);
    lines.forEach((line, i) => {
      panelText(ctx, line, PANEL.x + 66, ly + i * 20, 17.5, PALETTE.ink, 'left', false);
    });
    ly += Math.max(1, lines.length) * 20 + 7;
  }
}

// Word-wrap a log line to the console width at log size; two lines max in
// practice, since entries are written short.
export function wrapLogText(ctx, text, maxWidth) {
  ctx.font = '17.5px "Segoe UI", Arial, sans-serif';
  const words = text.split(' ');
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? current + ' ' + word : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 2);
}

export function drawControlsFooter(ctx) {
  panelText(ctx, 'WASD thrust · SPACE scan · CLICK plot · TAB next · R restart', PANEL.x, 705, 13.5, PALETTE.muted, 'left', false);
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
