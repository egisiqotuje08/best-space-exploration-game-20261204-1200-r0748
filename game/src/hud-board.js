import { PANEL, panelText, sectionHeader } from './hud-panels.js';
import { PALETTE } from './palette.js';
import {
  contractTitle,
  contractProgress,
  contractRewardText,
  contractDeadlineText,
  contractFailText,
} from './contracts.js';
import { UPGRADE_DEFS, salvageCap } from './upgrades.js';
import { HARMONICS_TO_WIN } from './discoveries.js';
import { formatClock } from './dissonance-front.js';
import { CANVAS_HEIGHT } from './world-star-map.js';

export function contractRowRect(i) {
  return { x: PANEL.x, y: 514 + i * 21, w: PANEL.width, h: 21 };
}

export function upgradeCellRect(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return { x: PANEL.x + col * 176, y: 590 + row * 26, w: 168, h: 24 };
}

export function drawContractBoard(ctx, state) {
  sectionHeader(ctx, 'CONTRACTS', 502, state.contracts.done + ' DONE', PALETTE.good);
  const contracts = state.contracts.items || state.contracts.slots ||
    state.contracts.list || state.contracts.contracts || [];
  contracts.slice(0, 3).forEach((contract, i) => {
    const rect = contractRowRect(i);
    const done = contract.status === 'done';
    const failed = contract.status === 'failed';
    drawContractGlyph(ctx, rect.x + 8, rect.y + 10, done, failed);

    const titleColor = done ? PALETTE.good : failed ? PALETTE.danger : PALETTE.ink;
    panelText(ctx, contractTitle(state, contract), rect.x + 22, rect.y + 6, 12, titleColor, 'left', true);
    panelText(ctx, contractRewardText(contract), rect.x + rect.w, rect.y + 6, 13.5, PALETTE.route, 'right', true);

    const progress = contractProgress(state, contract);
    const deadline = contractDeadlineText(state, contract);
    const fail = contractFailText(contract);
    let sub;
    if (done) sub = 'complete — reward paid';
    else if (failed) sub = 'expired — fine paid';
    else if (contract.kind === 'chart') {
      sub = progress.now + '/' + progress.goal + ' charted · ' + deadline + ' · ' + fail;
    } else if (contract.kind === 'deliver') {
      sub = progress.label + ' · ' + deadline + ' · ' + fail;
    } else {
      sub = deadline + ' · ' + fail;
    }
    panelText(ctx, sub, rect.x + 22, rect.y + 15.5, 10, PALETTE.muted, 'left', false);

    if (contract.kind === 'chart' && !done && !failed) {
      const barW = 54;
      ctx.fillStyle = '#0a1622';
      ctx.fillRect(rect.x + rect.w - barW, rect.y + 12, barW, 4);
      ctx.fillStyle = PALETTE.route;
      const ratio = progress.goal > 0 ? Math.min(1, progress.now / progress.goal) : 0;
      ctx.fillRect(rect.x + rect.w - barW, rect.y + 13, barW * ratio, 4);
    }
  });
}

function drawContractGlyph(ctx, cx, cy, done, failed) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = done ? PALETTE.good : failed ? PALETTE.danger : PALETTE.route;
  ctx.beginPath();
  if (done) {
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx - 1, cy + 4);
    ctx.lineTo(cx + 6, cy - 5);
  } else if (failed) {
    ctx.moveTo(cx - 4, cy - 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.moveTo(cx + 4, cy - 4);
    ctx.lineTo(cx - 4, cy + 4);
  } else {
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
  }
  ctx.stroke();
}

export function drawChoirworks(ctx, state) {
  sectionHeader(ctx, 'CHOIRWORKS · UPGRADES', 578, '◆ ' + state.salvage + '/' + salvageCap(state), PALETTE.route);
  UPGRADE_DEFS.forEach((def, i) => {
    const rect = upgradeCellRect(i);
    const fitted = !!state.upgrades[def.id];
    const affordable = state.salvage >= def.cost;
    ctx.fillStyle = fitted ? '#173d2c' : PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = fitted ? PALETTE.good : affordable ? PALETTE.route : PANEL.edge;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);

    drawUpgradeIcon(ctx, def.id, rect.x + 13, rect.y + 12,
      fitted ? PALETTE.good : affordable ? PALETTE.route : PALETTE.muted);
    panelText(ctx, def.name, rect.x + 26, rect.y + 8, 11.5, PALETTE.ink, 'left', true);
    panelText(ctx, def.benefit, rect.x + 26, rect.y + 18, 9.5, PALETTE.muted, 'left', false);
    if (fitted) {
      panelText(ctx, 'FITTED', rect.x + rect.w - 6, rect.y + 15, 11, PALETTE.good, 'right', true);
    } else {
      panelText(ctx, '◆' + def.cost, rect.x + rect.w - 6, rect.y + 15, 14,
        affordable ? PALETTE.route : PALETTE.muted, 'right', true);
    }
  });

  const rect = upgradeCellRect(5);
  const cargo = state.salvage;
  const capacity = state.upgrades['hold-extension'] ? 110 : 60;
  ctx.fillStyle = PANEL.inset;
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  ctx.strokeStyle = PANEL.edge;
  ctx.lineWidth = 1.3;
  ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
  drawCargoIcon(ctx, rect.x + 13, rect.y + 12, PALETTE.muted);
  panelText(ctx, 'CARGO HOLD', rect.x + 26, rect.y + 8, 11.5, PALETTE.muted, 'left', true);
  panelText(ctx, 'salvage aboard', rect.x + 26, rect.y + 18, 9.5, PALETTE.muted, 'left', false);
  panelText(ctx, '◆' + cargo + ' / ' + capacity, rect.x + rect.w - 6, rect.y + 15, 16, PALETTE.route, 'right', true);
}

function drawUpgradeIcon(ctx, id, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.7;
  if (id === 'cantus-drive') {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx - 5, cy + 6);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'long-ear') {
    [3, 6.5, 10].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx - 4, cy, r, -0.9, 0.9);
      ctx.stroke();
    });
  } else if (id === 'choir-plating') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 7, cy - 4);
    ctx.lineTo(cx + 7, cy + 3);
    ctx.lineTo(cx, cy + 8);
    ctx.lineTo(cx - 7, cy + 3);
    ctx.lineTo(cx - 7, cy - 4);
    ctx.closePath();
    ctx.stroke();
  } else if (id === 'hold-extension') {
    drawCargoIcon(ctx, cx, cy, color);
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 6);
    ctx.lineTo(cx + 6, cy - 6);
    ctx.lineTo(cx + 4, cy + 7);
    ctx.lineTo(cx - 4, cy + 7);
    ctx.closePath();
    ctx.stroke();
  }
}

function drawCargoIcon(ctx, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(cx - 7, cy - 6, 14, 12);
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 1);
  ctx.lineTo(cx + 7, cy - 1);
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx, cy + 6);
  ctx.stroke();
}

const LOG_TAG_COLORS = {
  TONE: '#75e0bb',
  LANE: '#5fe8c8',
  CHART: '#8bc7e8',
  CACHE: '#f4c56a',
  QUIET: '#b9c8cf',
  WARN: '#ff6b72',
  SHIP: '#91a8b6',
  CONTRACT: '#f4c56a',
  UPGRADE: '#75e0bb',
  MARKET: '#e8b36a',
};

export function drawShipLog(ctx, state) {
  const y = 670;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 14, PALETTE.ink, 'left', true);
  panelText(ctx, 'WASD · SPACE · CLICK · TAB', PANEL.x + PANEL.width, y, 10, PALETTE.muted, 'right', false);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 8, PANEL.width, 1.4);
  state.log.slice(-3).reverse().forEach((entry, i) => {
    const ly = 676 + i * 11;
    panelText(ctx, entry.tag, PANEL.x, ly, 11, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, fitLogText(ctx, entry.text), PANEL.x + 58, ly, 12, PALETTE.ink, 'left', false);
    panelText(ctx, formatClock(entry.at || 0), PANEL.x + PANEL.width, ly, 10.5, PALETTE.muted, 'right', false);
  });
}

function fitLogText(ctx, text) {
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  const maxWidth = PANEL.width - 58 - 44;
  let clipped = String(text);
  if (ctx.measureText(clipped).width <= maxWidth) return clipped;
  while (clipped.length > 1 && ctx.measureText(clipped + '…').width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

export function drawTitleScreen(ctx, state) {
  drawDimOverlay(ctx);
  const center = (ctx.canvas?.width || 1280) / 2;
  panelText(ctx, 'THE QUIET CHOIR', center, 190, 52, PALETTE.ink, 'center', true);
  panelText(ctx, 'A survey of silent worlds, flown against the noise.', center, 232, 19, PALETTE.scan, 'center', false);
  const lines = [
    'Ten worlds hold ten tones. Record any 5 harmonics, then dock at the Home Beacon',
    'before the Dissonance front eats the system from the east.',
    '',
    'WASD / arrow keys thrust — thrust burns fuel, drift is free.',
    'Click a world to plot a priced course. Gravity bends you; echo lanes speed you.',
    'Inside the cyan ring, press SPACE to scan. Every tone changes the map:',
    'lanes open, mines are charted, caches appear, the front timetable resolves.',
    '',
    'Discoveries reprice the Choir Market; contracts pay salvage — fail one, pay ◆6.',
    'Spend it in the Choirworks: drive, ears, plating, scoop, cargo hold.',
    '',
    'Hull 0, a swallowed beacon, or empty tanks far from help ends the survey.',
  ];
  lines.forEach((line, i) => {
    panelText(ctx, line, center, 272 + i * 25, 16,
      i === 0 ? PALETTE.ink : PALETTE.muted, 'center', i === 0);
  });
  ctx.globalAlpha = 0.65 + 0.35 * Math.sin(state.time * 3);
  panelText(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', center, 620, 22, PALETTE.route, 'center', true);
  ctx.globalAlpha = 1;
}

export function drawEndScreen(ctx, state) {
  drawDimOverlay(ctx);
  const center = (ctx.canvas?.width || 1280) / 2;
  const won = state.mode === 'win';
  panelText(ctx, won ? 'THE CHOIR IS QUIET AGAIN' : 'THE NOISE TOOK THE SYSTEM',
    center, 220, 44, won ? PALETTE.good : PALETTE.danger, 'center', true);
  panelText(ctx, state.endReason || '', center, 264, 18, PALETTE.ink, 'center', false);

  const fitted = UPGRADE_DEFS.filter((u) => state.upgrades[u.id]).map((u) => u.name);
  const stats = [
    'Harmonics recorded: ' + state.harmonics.length + ' / ' + HARMONICS_TO_WIN,
    'Survey time: ' + formatClock(state.time) + '   Fuel left: ' + Math.round(state.fuel) + '   Hull: ' + Math.round(state.hull),
    'Contracts completed: ' + state.contracts.done + ' · Salvage ◆' + state.salvage + '/' + salvageCap(state),
    'Choirworks fitted: ' + (fitted.length ? fitted.join(' · ') : 'none'),
    'Worlds swallowed by the noise: ' + state.sites.filter((s) => s.swallowed).length + ' of 10',
  ];
  stats.forEach((line, i) => {
    panelText(ctx, line, center, 320 + i * 28, 16.5, PALETTE.muted, 'center', false);
  });
  panelText(ctx, 'PRESS R OR CLICK TO FLY AGAIN', center, 490, 21, PALETTE.route, 'center', true);
}

function drawDimOverlay(ctx) {
  ctx.fillStyle = 'rgba(4, 10, 18, 0.78)';
  ctx.fillRect(0, 0, ctx.canvas?.width || 1280, CANVAS_HEIGHT);
}
