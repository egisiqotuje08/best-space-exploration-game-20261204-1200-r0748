// render-surfaces.js — what makes each world read as a place: the ring,
// the nebula glow, and the surface marks (waves, bands, craters, shards)
// clipped to the disc.

export function drawPlanetRing(ctx, site, colors) {
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 1.85, site.radius * 0.52, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(243, 205, 138, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(site.x, site.y + 3, site.radius * 2.2, site.radius * 0.66, -0.32, 0, Math.PI * 2);
  ctx.stroke();
  void colors;
}

export function drawNebulaBody(ctx, site, colors) {
  const grad = ctx.createRadialGradient(site.x, site.y, 0, site.x, site.y, site.radius * 2.4);
  grad.addColorStop(0, 'rgba(224, 143, 214, 0.35)');
  grad.addColorStop(1, 'rgba(224,143,214,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(site.x - site.radius * 2.4, site.y - site.radius * 2.4, site.radius * 4.8, site.radius * 4.8);
  void colors;
}

export function drawWorldSurface(ctx, site) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.radius, 0, Math.PI * 2);
  ctx.clip();
  if (site.kind === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(site.x + i * 6, site.y + i * 8, site.radius * 0.7, 0.4, 2.2);
      ctx.stroke();
    }
  } else if (site.kind === 'gasgiant') {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(site.x - site.radius, site.y - 9, site.radius * 2, 6);
    ctx.fillStyle = 'rgba(70,130,175,0.4)';
    ctx.fillRect(site.x - site.radius, site.y + 1, site.radius * 2, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(site.x - site.radius, site.y + 12, site.radius * 2, 5);
  } else if (site.kind === 'volcanic') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(site.x - 10, site.y + 8);
    ctx.lineTo(site.x - 2, site.y - 2);
    ctx.lineTo(site.x + 6, site.y + 3);
    ctx.lineTo(site.x + 12, site.y - 8);
    ctx.stroke();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(site.x + 4, site.y - 6, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'ice') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(site.x, site.y - site.radius * 0.62, site.radius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,180,215,0.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(site.x - 8, site.y + 2);
    ctx.lineTo(site.x + 2, site.y + 9);
    ctx.lineTo(site.x + 9, site.y + 4);
    ctx.stroke();
  } else if (site.kind === 'shard' || site.kind === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.moveTo(site.x, site.y);
      ctx.lineTo(site.x + Math.cos(a) * site.radius * 0.92, site.y + Math.sin(a) * site.radius * 0.92);
      ctx.stroke();
    }
  } else if (site.kind === 'barren') {
    ctx.fillStyle = 'rgba(80,95,105,0.55)';
    for (const crater of [[-6, -4, 4.4], [6, 5, 3.4], [2, -8, 2.8]]) {
      ctx.beginPath();
      ctx.arc(site.x + crater[0], site.y + crater[1], crater[2], 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'dark') {
    ctx.fillStyle = 'rgba(10,6,24,0.55)';
    ctx.beginPath();
    ctx.arc(site.x + site.radius * 0.42, site.y - site.radius * 0.2, site.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

