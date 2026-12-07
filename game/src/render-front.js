// render-front.js — the Dissonance made visible: the static field east
// of the edge, the warning band, the quiet-gap notch, and the jagged
// line the survey is racing.

import { MAP_WIDTH, MAP_HEIGHT } from './world-star-map.js';
import { PALETTE, drawMapLabel } from './palette.js';
import { FRONT } from './dissonance-front.js';

export function drawDissonanceFront(ctx, state) {
  const fx = state.front.x;
  if (fx > MAP_WIDTH + 60) return;
  // Swallowed east: static noise field.
  ctx.fillStyle = 'rgba(120, 30, 50, 0.30)';
  ctx.fillRect(Math.max(0, fx), 0, MAP_WIDTH - Math.max(0, fx), MAP_HEIGHT);
  // Warning band ahead of the edge.
  const band = ctx.createLinearGradient(fx - FRONT.bandWidth, 0, fx, 0);
  band.addColorStop(0, 'rgba(255,107,114,0)');
  band.addColorStop(1, 'rgba(255,107,114,0.34)');
  ctx.fillStyle = band;
  ctx.fillRect(fx - FRONT.bandWidth, 0, FRONT.bandWidth, MAP_HEIGHT);
  // Quiet gap notch.
  if (state.time <= state.quietGap.until) {
    ctx.fillStyle = 'rgba(117, 224, 187, 0.20)';
    ctx.fillRect(fx - FRONT.bandWidth, state.quietGap.y - FRONT.quietGapHalf, FRONT.bandWidth + 26, FRONT.quietGapHalf * 2);
    drawMapLabel(ctx, 'QUIET GAP', fx - FRONT.bandWidth / 2, state.quietGap.y - FRONT.quietGapHalf - 8, 11.5, PALETTE.good, 'center');
  }
  // Jagged edge.
  ctx.strokeStyle = '#ffb3b8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  state.front.jagged.forEach((point, i) => {
    const wobble = Math.sin(state.time * 6 + point.y * 0.05) * 2.5;
    const x = fx + point.offset + wobble;
    if (i === 0) ctx.moveTo(x, point.y); else ctx.lineTo(x, point.y);
  });
  ctx.stroke();
  // Static speckles east of the edge.
  ctx.fillStyle = 'rgba(255, 200, 205, 0.5)';
  for (let i = 0; i < 40; i++) {
    const sx = fx + 6 + ((i * 53 + Math.floor(state.time * 9) * 17) % 90);
    if (sx > MAP_WIDTH) continue;
    const sy = (i * 97 + Math.floor(state.time * 7) * 31) % MAP_HEIGHT;
    ctx.fillRect(sx, sy, 3, 2);
  }
  if (fx > 830) {
    ctx.save();
    ctx.translate(Math.min(MAP_WIDTH - 14, fx + 26), MAP_HEIGHT / 2);
    ctx.rotate(-Math.PI / 2);
    drawMapLabel(ctx, 'NOISE FRONT — THE DISSONANCE', 0, 0, 14, '#ffb3b8', 'center');
    ctx.restore();
  } else {
    // Once the front is mid-map, a horizontal tag at the top keeps planet
    // names clear instead of a vertical label crossing them.
    drawMapLabel(ctx, 'NOISE FRONT', fx - 12, 18, 14, '#ffb3b8', 'right');
  }
}

