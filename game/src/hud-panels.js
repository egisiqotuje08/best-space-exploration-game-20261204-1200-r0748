// hud-panels.js — the survey console assembled beside the map.
// Sections live in hud-console/hud-board/hud-screens by job; this file
// composes the panel and re-exports its clickable geometry.

import { PANEL_X, CANVAS_HEIGHT } from './world-star-map.js';
import { drawPanelTitle, drawObjectiveBanner, drawHarmonicsRow, drawResourceBars, drawFrontClock, drawChoirMarket, drawSelectedCourseCard, drawConsoleButtons } from './hud-console.js';
import { drawContractBoard, drawChoirworks, drawShipLog, drawConsoleFooter } from './hud-board.js';

export { PANEL_BUTTONS, BUY_FUEL_BUTTON, contractRowRect, upgradeCellRect } from './hud-shared.js';
export { drawTitleScreen, drawEndScreen } from './hud-screens.js';

export function drawSidePanel(ctx, state) {
  ctx.fillStyle = '#101d2b';
  ctx.fillRect(PANEL_X, 0, 1280 - PANEL_X, CANVAS_HEIGHT);
  ctx.fillStyle = '#2dd4c4';
  ctx.fillRect(PANEL_X, 0, 3, CANVAS_HEIGHT);

  drawPanelTitle(ctx);
  drawObjectiveBanner(ctx, state);
  drawHarmonicsRow(ctx, state);
  drawResourceBars(ctx, state);
  drawFrontClock(ctx, state);
  drawChoirMarket(ctx, state);
  drawSelectedCourseCard(ctx, state);
  drawConsoleButtons(ctx, state);
  drawContractBoard(ctx, state);
  drawChoirworks(ctx, state);
  drawShipLog(ctx, state);
  drawConsoleFooter(ctx);
}
