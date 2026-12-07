// palette.js — the Choir's colours and the two label styles every map
// drawing shares: stroked text that stays readable over stars, and the
// dark pill that prices a course over a planet name.

export const PALETTE = {
  space: '#07111f',
  starDim: '#33506e',
  starBright: '#cfe8ff',
  ink: '#e9f2f3',
  muted: '#91a8b6',
  scan: '#65e6e0',
  route: '#f4c56a',
  lane: '#5fe8c8',
  danger: '#ff6b72',
  good: '#75e0bb',
  shipBody: '#eefaf6',
  shipCore: '#65e6e0',
  plume: '#ffb86b',
};

export function drawMapLabel(ctx, text, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(3, 10, 18, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// A label on a dark pill: route prices stay readable where they cross
// planet names, the way chart annotations sit on top of the chart.
export function drawPillLabel(ctx, text, x, y, size, color) {
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(text).width + 18;
  const h = size + 11;
  ctx.fillStyle = 'rgba(6, 18, 28, 0.88)';
  ctx.fillRect(x - w / 2, y - h / 2, w, h);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
}
