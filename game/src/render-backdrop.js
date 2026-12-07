// render-backdrop.js — the space behind the chart: nebula washes, the
// twinkling starfield, and charted gravity wells.

import { MAP_WIDTH, MAP_HEIGHT } from './world-star-map.js';
import { PALETTE } from './render-palette.js';

export function drawMapBackdrop(ctx, state) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  drawNebulaWashes(ctx);
  drawStarfield(ctx, state);
  drawComet(ctx, state);
}

function drawNebulaWashes(ctx) {
  const washes = [
    { x: 640, y: 150, r: 230, color: 'rgba(120, 70, 170, 0.16)' },
    { x: 250, y: 520, r: 260, color: 'rgba(30, 110, 140, 0.15)' },
    { x: 760, y: 540, r: 190, color: 'rgba(180, 80, 140, 0.10)' },
    { x: 180, y: 130, r: 180, color: 'rgba(40, 90, 170, 0.12)' },
  ];
  for (const wash of washes) {
    const grad = ctx.createRadialGradient(wash.x, wash.y, 0, wash.x, wash.y, wash.r);
    grad.addColorStop(0, wash.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(wash.x - wash.r, wash.y - wash.r, wash.r * 2, wash.r * 2);
  }
}

export function drawStarfield(ctx, state) {
  for (const star of state.stars) {
    const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
    ctx.globalAlpha = 0.35 + 0.6 * tw;
    ctx.fillStyle = star.warmth > 0.82 ? '#ffe3b3' : PALETTE.starBright;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawGravityWells(ctx, state) {
  for (const well of state.wells) {
    if (!well.charted) continue;
    // The scanned world's well ring would fight the focal pair; the scan
    // rings already say "gravity lives here" while contact is held.
    if (state.scan.active && state.scan.siteId) {
      const scanSite = state.sites.find((s) => s.id === state.scan.siteId);
      if (scanSite && scanSite.x === well.x && scanSite.y === well.y) continue;
    }
    ctx.strokeStyle = 'rgba(150, 130, 220, 0.09)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 10]);
    ctx.beginPath();
    ctx.arc(well.x, well.y, well.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// A slow comet crossing the south-east dark: head, coma and a fading
// tail, drawn with the backdrop so the noise front can swallow it like
// everything else east. The system has weather, not just stations.
function drawComet(ctx, state) {
  const drift = (state.time * 1.6) % 46;
  const hx = 812 - drift;
  const hy = 452 + drift * 0.42;
  const tailX = hx + 74;
  const tailY = hy - 52;
  for (let s = 0; s < 3; s++) {
    const spread = (s - 1) * 7;
    const grad = ctx.createLinearGradient(hx, hy, tailX, tailY + spread);
    grad.addColorStop(0, 'rgba(190, 240, 255, 0.5)');
    grad.addColorStop(1, 'rgba(190, 240, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6 - s * 0.5;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.quadraticCurveTo(hx + 38, hy - 20 + spread * 0.4, tailX, tailY + spread);
    ctx.stroke();
  }
  const coma = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, 13);
  coma.addColorStop(0, 'rgba(230, 250, 255, 0.95)');
  coma.addColorStop(0.4, 'rgba(160, 220, 245, 0.45)');
  coma.addColorStop(1, 'rgba(160, 220, 245, 0)');
  ctx.fillStyle = coma;
  ctx.fillRect(hx - 13, hy - 13, 26, 26);
  ctx.fillStyle = '#f4fcff';
  ctx.beginPath();
  ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
  ctx.fill();
}
