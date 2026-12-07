// render-surfaces.js — what each world's face says: a signature per
// kind (continents and aurora, bands and storm ovals, lava cracks,
// crater rims, facets and sparkles), plus the one north-west light
// whose terminator shades every south-east limb.

// The disc outline: a smooth circle for every world but THORN, whose
// shard rim is a jagged polygon — the silhouette itself says "shard".
export function traceWorldDisc(ctx, site, grow) {
  const r = site.radius + (grow || 0);
  ctx.beginPath();
  if (site.kind === 'shard') {
    const points = 11;
    for (let i = 0; i <= points; i++) {
      const a = (i / points) * Math.PI * 2 + 0.35;
      const rr = r * (i % 2 === 0 ? 1.02 : 0.84);
      const px = site.x + Math.cos(a) * rr;
      const py = site.y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.arc(site.x, site.y, r, 0, Math.PI * 2);
  }
}

export function drawWorldSurface(ctx, site) {
  const r = site.radius;
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (site.kind) {
    case 'ocean': {
      ctx.fillStyle = 'rgba(137,230,210,0.78)';
      [[-0.34,-0.2,0.35,0.22], [0.28,-0.29,0.24,0.16], [0.12,0.34,0.31,0.13]].forEach(([x,y,w,h]) => {
        ctx.beginPath(); ctx.ellipse(site.x+x*r, site.y+y*r, w*r, h*r, -0.3, 0, Math.PI*2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(245,255,249,0.8)'; ctx.lineWidth = Math.max(1, r*0.035);
      [-0.48,-0.25,0.1,0.38].forEach((y,i) => {
        ctx.beginPath(); ctx.ellipse(site.x+(i%2 ? 0.1 : -0.12)*r, site.y+y*r, r*0.62, r*0.13, 0.08, 0.12, Math.PI-0.12); ctx.stroke();
      });
      for (const [fx, fy, fs] of [[-0.05, 0.42, 0.3], [0.42, -0.38, 0.22], [-0.55, 0.15, 0.18]]) {
        ctx.fillStyle = 'rgba(235, 248, 252, 0.92)';
        ctx.beginPath();
        ctx.moveTo(site.x + (fx - fs) * r, site.y + fy * r);
        ctx.lineTo(site.x + fx * r, site.y + (fy - fs * 0.7) * r);
        ctx.lineTo(site.x + (fx + fs) * r, site.y + (fy - fs * 0.2) * r);
        ctx.lineTo(site.x + (fx + fs * 0.4) * r, site.y + (fy + fs * 0.6) * r);
        ctx.lineTo(site.x + (fx - fs * 0.5) * r, site.y + (fy + fs * 0.5) * r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(110, 175, 205, 0.85)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(site.x + (fx - fs * 0.6) * r, site.y + fy * r);
        ctx.lineTo(site.x + fx * r, site.y + (fy + fs * 0.25) * r);
        ctx.lineTo(site.x + (fx + fs * 0.55) * r, site.y + (fy - fs * 0.1) * r);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(95,232,200,0.85)'; ctx.lineWidth = Math.max(1.5, r*0.055);
      ctx.beginPath(); ctx.ellipse(site.x, site.y+r*0.02, r*0.88, r*0.65, 0, Math.PI*1.12, Math.PI*1.88); ctx.stroke();
      break;
    }
    case 'ringed': {
      for (let i=0; i<5; i++) {
        ctx.fillStyle = 'rgba(90, 55, 20, 0.28)';
        ctx.beginPath();
        ctx.ellipse(site.x, site.y-r*0.72+i*r*0.3+r*0.16, r*1.02, r*0.1, 0, 0, Math.PI*2);
        ctx.fill();
        ctx.fillStyle = i%2 ? 'rgba(236,216,165,0.8)' : 'rgba(172,130,76,0.72)';
        ctx.fillRect(site.x-r, site.y-r*0.72+i*r*0.3, r*2, r*0.19);
      }
      ctx.fillStyle = 'rgba(112,76,53,0.95)'; ctx.strokeStyle = 'rgba(246,224,178,0.9)'; ctx.lineWidth = Math.max(1, r*0.045);
      ctx.beginPath(); ctx.ellipse(site.x+r*0.27, site.y-r*0.12, r*0.29, r*0.17, -0.2, 0, Math.PI*2); ctx.fill(); ctx.stroke();
      break;
    }
    case 'gasgiant': {
      const bands = ['rgba(179,225,236,0.88)','rgba(71,143,184,0.92)','rgba(224,239,230,0.84)','rgba(52,111,157,0.92)'];
      for (let i=0; i<4; i++) { ctx.fillStyle=bands[i]; ctx.fillRect(site.x-r,site.y-r*0.72+i*r*0.39,r*2,r*0.25); }
      ctx.fillStyle = 'rgba(31,84,125,0.95)'; ctx.strokeStyle = 'rgba(205,238,239,0.9)'; ctx.lineWidth = Math.max(1, r*0.04);
      ctx.beginPath(); ctx.ellipse(site.x-r*0.24,site.y+r*0.12,r*0.34,r*0.2,0.18,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(site.x, site.y, r*0.68, Math.PI*1.12, Math.PI*1.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.arc(site.x+r*0.15, site.y+r*0.05, r*0.55, Math.PI*1.2, Math.PI*1.55); ctx.stroke();
      break;
    }
    case 'volcanic': {
      const lavaGlow = ctx.createRadialGradient(site.x+r*0.04, site.y-r*0.25, 1, site.x+r*0.04, site.y-r*0.25, r*0.85);
      lavaGlow.addColorStop(0, 'rgba(255, 150, 60, 0.5)');
      lavaGlow.addColorStop(1, 'rgba(255, 150, 60, 0)');
      ctx.fillStyle = lavaGlow;
      ctx.fillRect(site.x-r, site.y-r, r*2, r*2);
      ctx.fillStyle = 'rgba(44,39,48,0.95)';
      [[-0.35,-0.27,0.48,0.38],[0.36,-0.23,0.43,0.34],[-0.15,0.38,0.6,0.32],[0.52,0.35,0.25,0.25]].forEach(([x,y,w,h]) => {
        ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,w*r,h*r,-0.2,0,Math.PI*2); ctx.fill();
      });
      ctx.shadowColor = '#ff6b36'; ctx.shadowBlur = r*0.4; ctx.strokeStyle = '#ff743c'; ctx.lineWidth = Math.max(1.5,r*0.07);
      [[-0.15,-0.82,0.04,-0.25],[0.04,-0.25,-0.3,0.04],[0.04,-0.25,0.34,0.14],[-0.3,0.04,-0.14,0.62],[0.34,0.14,0.17,0.72]].forEach(([x1,y1,x2,y2]) => {
        ctx.beginPath(); ctx.moveTo(site.x+x1*r,site.y+y1*r); ctx.lineTo(site.x+x2*r,site.y+y2*r); ctx.stroke();
      });
      ctx.fillStyle = '#fff0a5'; ctx.beginPath(); ctx.arc(site.x+r*0.04,site.y-r*0.25,r*0.11,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'ice': {
      ctx.fillStyle = 'rgba(239,251,255,0.95)'; ctx.beginPath(); ctx.ellipse(site.x,site.y-r*0.58,r*0.73,r*0.38,0,Math.PI,Math.PI*2); ctx.fill();
      ctx.strokeStyle = 'rgba(119,209,242,0.9)'; ctx.lineWidth = Math.max(1,r*0.05);
      [[-0.65,0.05,-0.18,0.42],[-0.18,0.42,0.12,0.08],[0.12,0.08,0.55,0.48],[0.1,0.1,-0.04,0.7]].forEach(([x1,y1,x2,y2]) => {
        ctx.beginPath(); ctx.moveTo(site.x+x1*r,site.y+y1*r); ctx.lineTo(site.x+x2*r,site.y+y2*r); ctx.stroke();
      });
      ctx.strokeStyle = 'rgba(115,255,215,0.8)'; ctx.lineWidth = Math.max(1.5,r*0.06);
      ctx.beginPath(); ctx.ellipse(site.x,site.y+r*0.02,r*0.86,r*0.68,0,Math.PI*1.12,Math.PI*1.88); ctx.stroke();
      ctx.strokeStyle = 'rgba(199,148,255,0.7)'; ctx.lineWidth = Math.max(1,r*0.035);
      ctx.beginPath(); ctx.ellipse(site.x,site.y+r*0.02,r*0.72,r*0.56,0,Math.PI*1.16,Math.PI*1.84); ctx.stroke();
      break;
    }
    case 'barren': {
      [[-0.35,-0.3,0.25],[0.36,-0.08,0.18],[-0.08,0.42,0.31]].forEach(([x,y,s]) => {
        ctx.fillStyle='rgba(47,48,53,0.72)'; ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,s*r,s*r*0.68,0.1,0,Math.PI*2); ctx.fill();
        ctx.strokeStyle='rgba(219,194,151,0.82)'; ctx.lineWidth=Math.max(1,r*0.045);
        ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r-r*0.025,s*r,s*r*0.68,0.1,Math.PI*1.08,Math.PI*1.92); ctx.stroke();
      });
      break;
    }
    case 'dark': {
      ctx.fillStyle='rgba(3,7,17,0.78)'; ctx.beginPath(); ctx.ellipse(site.x+r*0.48,site.y,r*0.78,r*1.04,0,0,Math.PI*2); ctx.fill();
      ctx.strokeStyle='rgba(196,137,255,0.78)'; ctx.lineWidth=Math.max(1,r*0.045);
      ctx.beginPath(); ctx.ellipse(site.x-r*0.06,site.y,r*0.96,r*0.98,0,Math.PI*0.58,Math.PI*1.42); ctx.stroke();
      [[-0.35,-0.18],[-0.62,0.14],[-0.16,0.48],[0.08,-0.55]].forEach(([x,y],i) => {
        ctx.fillStyle=`rgba(190,205,255,${0.28+i*0.08})`; ctx.beginPath(); ctx.arc(site.x+x*r,site.y+y*r,Math.max(0.7,r*0.025),0,Math.PI*2); ctx.fill();
      });
      break;
    }
    case 'nebula': {
      [[-0.23,-0.18,0.57,0.39,'rgba(255,105,174,0.42)'],[0.24,0.03,0.53,0.4,'rgba(160,101,255,0.48)'],[-0.02,0.29,0.52,0.31,'rgba(255,145,208,0.36)']].forEach(([x,y,w,h,c]) => {
        ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(site.x+x*r,site.y+y*r,w*r,h*r,-0.35,0,Math.PI*2); ctx.fill();
      });
      ctx.fillStyle='rgba(255,230,248,0.95)'; ctx.shadowColor='#ff9ad9'; ctx.shadowBlur=r*0.35;
      ctx.beginPath(); ctx.arc(site.x,site.y,r*0.13,0,Math.PI*2); ctx.fill();
      break;
    }
    case 'shard': {
      const pts=[[0,-0.88],[0.78,-0.48],[0.84,0.2],[0.28,0.82],[-0.66,0.58],[-0.82,-0.22]];
      for (let i=0;i<pts.length;i++) {
        const a=pts[i], b=pts[(i+1)%pts.length]; ctx.fillStyle=i%2?'rgba(80,148,183,0.88)':'rgba(174,228,238,0.9)';
        ctx.beginPath(); ctx.moveTo(site.x,site.y); ctx.lineTo(site.x+a[0]*r,site.y+a[1]*r); ctx.lineTo(site.x+b[0]*r,site.y+b[1]*r); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'crystal': {
      const p=[[0,-0.9],[0.72,-0.48],[0.86,0.38],[0,0.82],[-0.76,0.42],[-0.68,-0.46]];
      for (let i=0;i<p.length;i++) {
        const a=p[i], b=p[(i+1)%p.length]; ctx.fillStyle=i%2?'rgba(48,158,120,0.9)':'rgba(119,232,172,0.88)';
        ctx.beginPath(); ctx.moveTo(site.x,site.y); ctx.lineTo(site.x+a[0]*r,site.y+a[1]*r); ctx.lineTo(site.x+b[0]*r,site.y+b[1]*r); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle='#eaffd9';
      [[-0.42,-0.38,0.1],[0.5,-0.17,0.075],[0.28,0.55,0.065]].forEach(([x,y,s]) => {
        const px=site.x+x*r, py=site.y+y*r; ctx.beginPath(); ctx.moveTo(px,py-s*r); ctx.lineTo(px+s*r*0.28,py); ctx.lineTo(px,py+s*r); ctx.lineTo(px-s*r*0.28,py); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px-s*r,py); ctx.lineTo(px+s*r,py); ctx.strokeStyle='#eaffd9'; ctx.lineWidth=Math.max(1,r*0.025); ctx.stroke();
      });
      ctx.fillStyle = 'rgba(240, 255, 248, 0.34)';
      for (const [wx, wy, ww] of [[-0.25, -0.42, 0.62], [0.3, 0.08, 0.5], [-0.1, 0.48, 0.55]]) {
        ctx.beginPath();
        ctx.ellipse(site.x + wx*r, site.y + wy*r, ww*r, ww*r*0.26, -0.18, 0, Math.PI*2);
        ctx.fill();
      }
      break;
    }
  }
  ctx.restore();
}

// One light for the whole system: north-west. The south-east limb falls
// into shade on every disc, so ten different surfaces still read as ten
// places under the same sun.
export function drawTerminator(ctx, site) {
  ctx.save();
  traceWorldDisc(ctx, site, 0);
  ctx.clip();
  const shade = ctx.createLinearGradient(
    site.x - site.radius, site.y - site.radius,
    site.x + site.radius * 0.9, site.y + site.radius * 0.9
  );
  shade.addColorStop(0, 'rgba(4, 10, 20, 0)');
  shade.addColorStop(0.55, 'rgba(4, 10, 20, 0.08)');
  shade.addColorStop(1, 'rgba(4, 10, 20, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  // Limb darkening: the disc's edge falls away like a sphere's, so
  // every world has volume instead of reading as a flat sticker.
  const limb = ctx.createRadialGradient(site.x, site.y, site.radius * 0.55, site.x, site.y, site.radius);
  limb.addColorStop(0, 'rgba(4, 10, 20, 0)');
  limb.addColorStop(1, 'rgba(4, 10, 20, 0.3)');
  ctx.fillStyle = limb;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  // A soft sheen where the light grazes the north-west limb.
  const sheen = ctx.createRadialGradient(
    site.x - site.radius * 0.55, site.y - site.radius * 0.6, 1,
    site.x - site.radius * 0.55, site.y - site.radius * 0.6, site.radius * 0.85
  );
  sheen.addColorStop(0, 'rgba(255, 252, 240, 0.2)');
  sheen.addColorStop(1, 'rgba(255, 252, 240, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(site.x - site.radius, site.y - site.radius, site.radius * 2, site.radius * 2);
  ctx.restore();
}

// BELLWETHER's ring passes behind the disc, shadows it, then crosses in
// front — three strokes that turn a circle into a ringed place.

// BELLWETHER's ring passes behind the disc, shadows it, then crosses in
// front — three strokes that turn a circle into a ringed place.

// Crystal spires standing off THORN's rim: the shard world grows its
// glass outward, so the silhouette itself is crystalline.
export function drawShardSpires(ctx, site) {
  const spires = [
    { a: -2.25, len: 0.42, w: 0.16 },
    { a: -0.7, len: 0.34, w: 0.13 },
    { a: 0.85, len: 0.38, w: 0.15 },
    { a: 2.4, len: 0.28, w: 0.11 },
  ];
  for (const spire of spires) {
    const bx = site.x + Math.cos(spire.a) * site.radius * 0.86;
    const by = site.y + Math.sin(spire.a) * site.radius * 0.86;
    const tx = site.x + Math.cos(spire.a) * site.radius * (1 + spire.len);
    const ty = site.y + Math.sin(spire.a) * site.radius * (1 + spire.len);
    const px = -Math.sin(spire.a) * site.radius * spire.w;
    const py = Math.cos(spire.a) * site.radius * spire.w;
    ctx.fillStyle = 'rgba(205, 190, 250, 0.92)';
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx - px, by - py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(120, 95, 190, 0.55)';
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(tx, ty);
    ctx.lineTo(bx - px, by - py);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(bx + px, by + py);
    ctx.lineTo(tx, ty);
    ctx.stroke();
  }
}

// A moonlet on a faint orbit arc: the giant has company, so it is a
// place with weather and moons, not a disc with a ring sticker.
