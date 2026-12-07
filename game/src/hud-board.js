// hud-board.js — the console's lower half: the contract board pulling
// the route off the greedy line, the Choirworks fittings, the two-line
// ship log, and the quiet controls footer.

import { PALETTE } from './render-palette.js';
import { PANEL, contractRowRect, upgradeCellRect, panelText, sectionHeader } from './hud-shared.js';
import { formatClock } from './dissonance-front.js';
import { contractTitle, contractProgress, contractRewardText, contractDeadlineText } from './contracts.js';
import { UPGRADE_DEFS } from './upgrades.js';

// The contract board: three cards, each a reason to fly somewhere the
// greedy line would not. Two lines per card — the offer and its reward,
// then progress against its deadline. Click a card to plot its course.
export function drawContractBoard(ctx, state) {
  sectionHeader(ctx, 'CONTRACTS', 426, state.contracts.done + ' DONE', PALETTE.good);
  state.contracts.slots.forEach((contract, i) => {
    const rect = contractRowRect(i);
    const done = contract.status === 'done';
    const failed = contract.status === 'failed';
    ctx.fillStyle = PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = done ? PALETTE.good : failed ? PALETTE.danger : PANEL.edge;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    drawContractGlyph(ctx, rect.x + 11, rect.y + rect.h / 2, done, failed);
    const titleColor = done ? PALETTE.good : failed ? PALETTE.danger : PALETTE.ink;
    panelText(ctx, contractTitle(state, contract), rect.x + 24, rect.y + 11, 13.5, titleColor, 'left', true);
    panelText(ctx, contractRewardText(contract), rect.x + rect.w - 8, rect.y + 11, 14.5, PALETTE.route, 'right', true);
    const progress = contractProgress(state, contract);
    const sub = done ? 'complete — reward paid'
      : failed ? 'expired'
      : contract.kind === 'chart' ? progress.now + '/' + progress.goal + ' charted · ' + contractDeadlineText(state, contract)
      : contract.kind === 'deliver' ? progress.label + ' · ' + contractDeadlineText(state, contract)
      : contractDeadlineText(state, contract);
    panelText(ctx, sub, rect.x + 24, rect.y + 25, 11, PALETTE.muted, 'left', false);
    if (contract.kind === 'chart' && !done && !failed) {
      const barW = 54;
      ctx.fillStyle = '#0a1622';
      ctx.fillRect(rect.x + rect.w - barW - 8, rect.y + 23, barW, 4);
      ctx.fillStyle = PALETTE.route;
      ctx.fillRect(rect.x + rect.w - barW - 8, rect.y + 23, (barW * Math.min(progress.goal, progress.now)) / progress.goal, 4);
    }
  });
}

function drawContractGlyph(ctx, cx, cy, done, failed) {
  ctx.lineWidth = 2;
  if (done) {
    ctx.strokeStyle = PALETTE.good;
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy);
    ctx.lineTo(cx - 1, cy + 4);
    ctx.lineTo(cx + 6, cy - 5);
    ctx.stroke();
  } else if (failed) {
    ctx.strokeStyle = PALETTE.danger;
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.moveTo(cx + 4, cy - 4);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.stroke();
  } else {
    ctx.strokeStyle = PALETTE.route;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 6, cy);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 6, cy);
    ctx.closePath();
    ctx.stroke();
  }
}

// The Choirworks: four fittings for salvage. Click a cell to fit it.

// The Choirworks: four fittings for salvage. Click a cell to fit it.
export function drawChoirworks(ctx, state) {
  sectionHeader(ctx, 'CHOIRWORKS · UPGRADES', 568, '◆ ' + state.salvage, PALETTE.route);
  UPGRADE_DEFS.forEach((def, i) => {
    const rect = upgradeCellRect(i);
    const fitted = state.upgrades[def.id];
    const afford = state.salvage >= def.cost;
    ctx.fillStyle = fitted ? '#173d2c' : PANEL.inset;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = fitted ? PALETTE.good : afford ? PALETTE.route : PANEL.edge;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    drawUpgradeIcon(ctx, def.id, rect.x + 12, rect.y + rect.h / 2, fitted ? PALETTE.good : afford ? PALETTE.route : PALETTE.muted);
    panelText(ctx, def.name, rect.x + 24, rect.y + 9, 11.5, PALETTE.ink, 'left', true);
    panelText(ctx, def.benefit, rect.x + 24, rect.y + 20, 9.5, PALETTE.muted, 'left', false);
    if (fitted) {
      panelText(ctx, 'FITTED', rect.x + rect.w - 6, rect.y + rect.h / 2, 11, PALETTE.good, 'right', true);
    } else {
      panelText(ctx, '◆' + def.cost, rect.x + rect.w - 6, rect.y + rect.h / 2, 14, afford ? PALETTE.route : PALETTE.muted, 'right', true);
    }
  });
}

function drawUpgradeIcon(ctx, id, cx, cy, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 1.8;
  if (id === 'cantus-drive') {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx - 5, cy + 6);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'long-ear') {
    for (const r of [3, 6.5, 10]) {
      ctx.beginPath();
      ctx.arc(cx - 4, cy, r, -0.9, 0.9);
      ctx.stroke();
    }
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
  const y = 652;
  panelText(ctx, 'SHIP LOG', PANEL.x, y, 13.5, PALETTE.ink, 'left', true);
  panelText(ctx, 'NEWEST FINDS', PANEL.x + PANEL.width, y, 10, PALETTE.muted, 'right', false);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 9, PANEL.width, 1.4);
  const entries = state.log.slice(-2).reverse();
  entries.forEach((entry, i) => {
    const ly = y + 20 + i * 13.5;
    panelText(ctx, entry.tag, PANEL.x, ly, 11, LOG_TAG_COLORS[entry.tag] || PALETTE.muted, 'left', true);
    panelText(ctx, fitLogText(ctx, entry.text), PANEL.x + 64, ly, 12, PALETTE.ink, 'left', false);
    panelText(ctx, formatClock(entry.at || 0), PANEL.x + PANEL.width, ly, 10.5, PALETTE.muted, 'right', false);
  });
}

// One honest line per entry: clip with an ellipsis rather than spilling
// into the timestamp.

// One honest line per entry: clip with an ellipsis rather than spilling
// into the timestamp.
function fitLogText(ctx, text) {
  ctx.font = '12px "Segoe UI", Arial, sans-serif';
  const maxWidth = PANEL.width - 64 - 42;
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 4 && ctx.measureText(clipped + '…').width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return clipped + '…';
}

// ---- Full-screen states -------------------------------------------------

// The console's foot: one quiet line of controls, so the panel ends
// with air instead of another card.
export function drawConsoleFooter(ctx) {
  panelText(ctx, 'WASD THRUST · SPACE SCAN · CLICK PLOT · TAB NEXT · R RESTART', PANEL.x + PANEL.width / 2, 704, 10.5, PALETTE.muted, 'center', false);
}
