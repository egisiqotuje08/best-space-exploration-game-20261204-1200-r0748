// render-labels.js — chart typography: stroked map labels and pill
// annotations that stay readable where they cross the chart.

// A label on a dark pill: route prices stay readable where they cross
// planet names, the way chart annotations sit on top of the chart.
// Alpha sets the pill's rank in the chart hierarchy.
export function drawPillLabel(ctx, text, x, y, size, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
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
  ctx.restore();
}

export function drawMapLabel(ctx, text, x, y, size, color, align, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 1 : alpha;
  ctx.font = 'bold ' + size + 'px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(3, 10, 18, 0.85)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

// The discovery landing: tone-coloured rings bursting off a world whose
// harmonic was just recorded, so the find reads in a still frame.
