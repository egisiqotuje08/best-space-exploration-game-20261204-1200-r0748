// hud-shared.js — console geometry and text helpers shared by every
// panel section: the panel box, clickable rects, one text voice.

import { PANEL_X } from './world-star-map.js';
import { PALETTE } from './render-palette.js';

export const PANEL = {
  bg: '#101d2b',
  inset: '#17283a',
  edge: '#2a4a5e',
  x: PANEL_X + 18,
  width: 344,
};

export const PANEL_BUTTONS = {
  scan: { x: PANEL_X + 18, y: 402, w: 200, h: 24 },
  next: { x: PANEL_X + 226, y: 402, w: 136, h: 24 },
};

export const BUY_FUEL_BUTTON = { x: PANEL_X + 250, y: 274, w: 112, h: 20 };

export function contractRowRect(i) {
  return { x: PANEL.x, y: 456 + i * 40, w: PANEL.width, h: 36 };
}

export function upgradeCellRect(i) {
  const col = i % 2;
  const row = Math.floor(i / 2);
  return { x: PANEL.x + col * 176, y: 600 + row * 30, w: 168, h: 26 };
}

export function panelText(ctx, text, x, y, size, color, align, bold) {
  ctx.font = (bold ? 'bold ' : '') + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function sectionHeader(ctx, text, y, rightText, rightColor) {
  panelText(ctx, text, PANEL.x, y, 14, PALETTE.ink, 'left', true);
  if (rightText) panelText(ctx, rightText, PANEL.x + PANEL.width, y, 14, rightColor || PALETTE.muted, 'right', true);
  ctx.fillStyle = PANEL.edge;
  ctx.fillRect(PANEL.x, y + 10, PANEL.width, 1.4);
}
