import { hexWithAlpha, type Ctx } from '../primitives';

/** 程序化物品/碎片/母体图标。局部坐标半径 24，按 r 缩放。 */
export function drawItemIcon(ctx: Ctx, icon: string, cx: number, cy: number, r: number, color: string, alpha = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r / 24, r / 24);
  ctx.globalAlpha *= alpha;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (icon) {
    case 'pebble':
      drawPebble(ctx, color);
      break;
    case 'spark':
      drawStar(ctx, 0, 0, 18, 6, color, '#fff6d8');
      break;
    case 'galaxy':
      drawGalaxy(ctx, color);
      break;
    case 'solar':
      drawSolar(ctx, color);
      break;
    case 'earth':
      drawEarth(ctx, 0, 0, 19, color);
      break;
    case 'molecule':
      drawMolecule(ctx, color);
      break;
    case 'cell':
      drawCell(ctx, color);
      break;
    case 'cyano':
      drawCyano(ctx, color);
      break;
    case 'eukaryote':
      drawEukaryote(ctx, color);
      break;
    case 'multicellular':
      drawMulticellular(ctx, color);
      break;
    case 'lightning':
      drawLightning(ctx, color);
      break;
    case 'vent':
      drawVent(ctx, color);
      break;
    case 'photon':
      drawPhoton(ctx, color);
      break;
    case 'blackhole':
      drawBlackhole(ctx);
      break;
    case 'nebula':
      drawNebula(ctx, color);
      break;
    case 'sun':
      drawSolar(ctx, '#ffd166');
      break;
    case 'orbit':
      drawOrbit(ctx, color);
      break;
    case 'ocean':
      drawOcean(ctx, color);
      break;
    case 'oxygen':
      drawOxygen(ctx, color);
      break;
    case 'life':
      drawLife(ctx, color);
      break;
    case 'methane':
      drawMethane(ctx, color);
      break;
    case 'membrane':
      drawMembrane(ctx, color);
      break;
    case 'helix':
      drawHelix(ctx, color);
      break;
    case 'metabolism':
      drawMetabolism(ctx, color);
      break;
    case 'stromatolite':
      drawStromatolite(ctx, color);
      break;
    case 'nucleus':
      drawNucleus(ctx, color);
      break;
    case 'mito':
      drawMito(ctx, color);
      break;
    case 'symbiosis':
      drawSymbiosis(ctx, color);
      break;
    case 'cluster':
      drawMulticellular(ctx, color);
      break;
    case 'tissue':
      drawTissue(ctx, color);
      break;
    case 'tree':
      drawMiniTree(ctx, color);
      break;
    default:
      drawGenericOrb(ctx, color);
      break;
  }
  ctx.restore();
}

function drawGenericOrb(ctx: Ctx, color: string): void {
  const g = ctx.createRadialGradient(-6, -8, 2, 0, 0, 22);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(1, hexWithAlpha(color, 0.35));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
}

function drawPebble(ctx: Ctx, color: string): void {
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-10, -12);
  ctx.lineTo(4, -16);
  ctx.lineTo(16, -6);
  ctx.lineTo(14, 10);
  ctx.lineTo(0, 16);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  const g = ctx.createLinearGradient(-14, -16, 14, 16);
  g.addColorStop(0, '#d7e2ee');
  g.addColorStop(0.5, color);
  g.addColorStop(1, '#5d718a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(2, -2);
  ctx.lineTo(-2, 8);
  ctx.moveTo(2, -2);
  ctx.lineTo(10, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(-6, -8, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function starPath(ctx: Ctx, cx: number, cy: number, outer: number, inner: number, points = 4, rot = 0): void {
  ctx.beginPath();
  const total = points * 2;
  for (let i = 0; i < total; i++) {
    const rr = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawStar(ctx: Ctx, cx: number, cy: number, outer: number, inner: number, color: string, core: string): void {
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer * 1.3);
  g.addColorStop(0, core);
  g.addColorStop(0.45, color);
  g.addColorStop(1, hexWithAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 1.35, 0, Math.PI * 2);
  ctx.fill();
  starPath(ctx, cx, cy, outer, inner, 4, 0);
  const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer);
  g2.addColorStop(0, '#ffffff');
  g2.addColorStop(0.5, color);
  g2.addColorStop(1, hexWithAlpha(color, 0.85));
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function drawGalaxy(ctx: Ctx, color: string): void {
  ctx.save();
  ctx.rotate(-0.5);
  for (let arm = 0; arm < 2; arm++) {
    ctx.save();
    ctx.rotate(arm * Math.PI);
    ctx.beginPath();
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const ang = t * Math.PI * 1.25;
      const rr = 2 + t * 22;
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr * 0.62;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = hexWithAlpha(color, 0.85);
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 14);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.4, '#ffe9b0');
  g.addColorStop(1, hexWithAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  const dots: Array<[number, number]> = [[-14, -8], [12, 9], [-8, 12], [15, -6], [5, -14]];
  for (const [x, y] of dots) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(x, y, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSolar(ctx: Ctx, color: string): void {
  ctx.save();
  ctx.rotate(-0.35);
  ctx.strokeStyle = hexWithAlpha(color, 0.5);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#9fd8ff';
  ctx.beginPath();
  ctx.arc(15, 5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffb37a';
  ctx.beginPath();
  ctx.arc(-18, 3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.45, color);
  g.addColorStop(1, hexWithAlpha('#ff8a3c', 0.9));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = hexWithAlpha(color, 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
    ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.stroke();
  }
}

/** 可复用的地球圆盘（中心任意、局部坐标）。 */
export function drawEarth(ctx: Ctx, cx: number, cy: number, r: number, color = '#4fd1ff', alpha = 1): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha *= alpha;
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.15, 0, 0, r);
  g.addColorStop(0, '#8ee9ff');
  g.addColorStop(0.45, color);
  g.addColorStop(1, '#124a9e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(86, 214, 128, 0.9)';
  const blobs: Array<[number, number, number, number]> = [
    [-0.35, -0.25, 0.32, 0.22],
    [0.22, -0.05, 0.28, 0.34],
    [-0.05, 0.42, 0.3, 0.18],
    [0.42, 0.38, 0.16, 0.14],
  ];
  for (const [bx, by, bw, bh] of blobs) {
    ctx.beginPath();
    ctx.ellipse(bx * r, by * r, bw * r, bh * r, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.3, -r * 0.45, r * 0.42, r * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(160, 230, 255, 0.65)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawMolecule(ctx: Ctx, color: string): void {
  const pts: Array<[number, number, number]> = [[-12, 8, 7], [-4, -8, 8], [11, -2, 7], [6, 12, 6]];
  ctx.strokeStyle = hexWithAlpha(color, 0.85);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  ctx.lineTo(pts[1][0], pts[1][1]);
  ctx.lineTo(pts[2][0], pts[2][1]);
  ctx.lineTo(pts[3][0], pts[3][1]);
  ctx.lineTo(pts[0][0], pts[0][1]);
  ctx.stroke();
  for (const [x, y, rr] of pts) {
    const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 1, x, y, rr);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, color);
    g.addColorStop(1, hexWithAlpha(color, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawCell(ctx: Ctx, color: string): void {
  drawGenericOrb(ctx, color);
  ctx.fillStyle = hexWithAlpha(color, 0.85);
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(10, 40, 40, 0.55)';
  ctx.beginPath();
  ctx.arc(2, -2, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(0, -4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const dots: Array<[number, number]> = [[-9, 8], [8, 9], [11, -9], [-11, -6]];
  for (const [x, y] of dots) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCyano(ctx: Ctx, color: string): void {
  ctx.strokeStyle = hexWithAlpha(color, 0.85);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.quadraticCurveTo(-6, -12, 4, 2);
  ctx.quadraticCurveTo(12, 12, 20, -6);
  ctx.stroke();
  const beads: Array<[number, number]> = [[-16, 7], [-8, -4], [0, -2], [6, 6], [14, 4], [19, -5]];
  for (const [x, y] of beads) {
    const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, 6);
    g.addColorStop(0, '#eafff6');
    g.addColorStop(0.45, color);
    g.addColorStop(1, hexWithAlpha(color, 0.6));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawEukaryote(ctx: Ctx, color: string): void {
  drawCell(ctx, color);
  ctx.fillStyle = 'rgba(255, 240, 120, 0.95)';
  ctx.beginPath();
  ctx.arc(-10, 7, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 100, 20, 0.8)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-13, 6);
  ctx.lineTo(-7, 8);
  ctx.stroke();
}

function drawMulticellular(ctx: Ctx, color: string): void {
  const pts: Array<[number, number, number]> = [
    [0, 0, 8],
    [-11, -6, 7],
    [11, -7, 7],
    [-8, 10, 7],
    [9, 10, 7],
    [0, -14, 6],
    [0, 16, 6],
  ];
  for (const [x, y, rr] of pts) {
    const g = ctx.createRadialGradient(x - rr * 0.3, y - rr * 0.3, 1, x, y, rr);
    g.addColorStop(0, '#f2fff0');
    g.addColorStop(0.45, color);
    g.addColorStop(1, hexWithAlpha(color, 0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(20, 60, 40, 0.5)';
    ctx.beginPath();
    ctx.arc(x + rr * 0.15, y - rr * 0.1, rr * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLightning(ctx: Ctx, color: string): void {
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
  g.addColorStop(0, 'rgba(255, 238, 150, 0.55)');
  g.addColorStop(1, 'rgba(255, 220, 100, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(4, -22);
  ctx.lineTo(-11, 2);
  ctx.lineTo(-1, 2);
  ctx.lineTo(-6, 22);
  ctx.lineTo(12, -4);
  ctx.lineTo(2, -4);
  ctx.closePath();
  const g2 = ctx.createLinearGradient(-8, -20, 8, 20);
  g2.addColorStop(0, '#fffbe0');
  g2.addColorStop(0.5, color);
  g2.addColorStop(1, '#ff9d3c');
  ctx.fillStyle = g2;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawVent(ctx: Ctx, color: string): void {
  // 热泉烟囱 + 橙色热液羽流
  ctx.fillStyle = '#3a2a34';
  ctx.beginPath();
  ctx.moveTo(-22, 22);
  ctx.lineTo(-15, 4);
  ctx.lineTo(-7, 2);
  ctx.lineTo(-3, -4);
  ctx.lineTo(7, -3);
  ctx.lineTo(10, 3);
  ctx.lineTo(18, 5);
  ctx.lineTo(23, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 170, 110, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = 'rgba(60, 46, 58, 0.9)';
  ctx.beginPath();
  ctx.ellipse(2, -4, 7, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // 羽流
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    const y = -7 - t * 15;
    const x = Math.sin(t * 5) * 4;
    const rr = 5 - t * 3.2;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr + 4);
    g.addColorStop(0, hexWithAlpha(color, 0.9 - t * 0.4));
    g.addColorStop(1, hexWithAlpha(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr + 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 205, 150, 0.9)';
  ctx.beginPath();
  ctx.arc(2, -3, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawPhoton(ctx: Ctx, color: string): void {
  ctx.strokeStyle = hexWithAlpha(color, 0.9);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i <= 30; i++) {
    const x = -22 + (i / 30) * 44;
    const y = Math.sin((i / 30) * Math.PI * 3) * 7;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  drawStar(ctx, 0, 0, 9, 3.4, color, '#ffffff');
}

function drawBlackhole(ctx: Ctx): void {
  const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 24);
  g.addColorStop(0, 'rgba(255, 170, 80, 0.95)');
  g.addColorStop(0.45, 'rgba(160, 90, 255, 0.55)');
  g.addColorStop(1, 'rgba(60, 20, 120, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffce7a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 7, -0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#05060c';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 130, 0.7)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.stroke();
}

function drawNebula(ctx: Ctx, color: string): void {
  const blobs: Array<[number, number, number, string]> = [
    [-7, -4, 13, color],
    [8, 2, 11, '#ff7bd5'],
    [0, 9, 10, '#5b8cff'],
    [-10, 8, 8, '#ffd166'],
  ];
  for (const [x, y, rr, c] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, hexWithAlpha(c, 0.85));
    g.addColorStop(1, hexWithAlpha(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [x, y] of [[-3, -2], [6, 4], [-8, 6], [3, -9]]) {
    ctx.beginPath();
    ctx.arc(x, y, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOrbit(ctx: Ctx, color: string): void {
  ctx.strokeStyle = hexWithAlpha(color, 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 12, -0.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 10, 0.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath();
  ctx.arc(-15, 6, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffae7a';
  ctx.beginPath();
  ctx.arc(12, -10, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawOcean(ctx: Ctx, color: string): void {
  const g = ctx.createLinearGradient(0, -20, 0, 20);
  g.addColorStop(0, '#1a6aa8');
  g.addColorStop(1, '#0a2a5e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hexWithAlpha(color, 0.9);
  ctx.lineWidth = 1.6;
  for (let row = -1; row <= 1; row++) {
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const x = -17 + (i / 20) * 34;
      const y = row * 8 + Math.sin((i / 20) * Math.PI * 2 + row) * 2.4;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.arc(-6, -8, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawOxygen(ctx: Ctx, color: string): void {
  for (const [dx, c] of [[-8, color], [8, '#7fd4ff']] as Array<[number, string]>) {
    const g = ctx.createRadialGradient(dx - 3, -3, 1, dx, 0, 13);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, c);
    g.addColorStop(1, hexWithAlpha(c, 0.45));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(dx, 0, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.arc(-4, -6, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, -8, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawLife(ctx: Ctx, color: string): void {
  drawGenericOrb(ctx, color);
  const g = ctx.createRadialGradient(-4, -4, 1, 0, 0, 18);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, color);
  g.addColorStop(1, hexWithAlpha(color, 0.3));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(10, 50, 30, 0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 8);
  ctx.lineTo(0, -4);
  ctx.moveTo(0, -2);
  ctx.quadraticCurveTo(-9, -6, -10, -13);
  ctx.moveTo(0, -2);
  ctx.quadraticCurveTo(9, -6, 10, -13);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(0, -15, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawMethane(ctx: Ctx, color: string): void {
  const pts: Array<[number, number]> = [[0, -14], [-14, 8], [14, 8], [0, 4]];
  ctx.strokeStyle = hexWithAlpha(color, 0.8);
  ctx.lineWidth = 2;
  for (const [x, y] of pts.slice(0, 3)) {
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  for (const [x, y] of pts) {
    ctx.fillStyle = '#d9fff3';
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 4, 8, 0, Math.PI * 2);
  ctx.fill();
}

function drawMembrane(ctx: Ctx, color: string): void {
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const x = Math.cos(a) * 16;
    const y = Math.sin(a) * 16;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : color;
    ctx.beginPath();
    ctx.arc(x, y, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = hexWithAlpha(color, 0.6);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
    ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
    ctx.stroke();
  }
  ctx.fillStyle = hexWithAlpha(color, 0.25);
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
}

function drawHelix(ctx: Ctx, color: string): void {
  for (let s = 0; s < 2; s++) {
    ctx.strokeStyle = s === 0 ? '#ffffff' : color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = -20 + t * 40;
      const x = Math.sin(t * Math.PI * 2.5 + s * Math.PI) * 11;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = hexWithAlpha(color, 0.65);
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= 5; i++) {
    const y = -18 + i * 7.2;
    const x1 = Math.sin((i / 6) * Math.PI * 2.5) * 11;
    const x2 = -x1;
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }
}

function drawMetabolism(ctx: Ctx, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 14, -0.3, Math.PI * 1.2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 14, Math.PI * 0.9, Math.PI * 2.25);
  ctx.stroke();
  // 箭头
  ctx.fillStyle = color;
  for (const [x, y, rot] of [[-11, -11, 0.6], [12, 10, 0.6]] as Array<[number, number, number]>) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(5, 3);
    ctx.lineTo(-5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  drawStar(ctx, 0, 0, 8, 3.2, color, '#ffffff');
}

function drawStromatolite(ctx: Ctx, color: string): void {
  const layers: Array<[number, number, string]> = [
    [14, 12, '#6b5a4a'],
    [10, 7, color],
    [6, 2, '#3b7a5e'],
    [2, -3, color],
  ];
  for (const [halfW, y, c] of layers) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(-halfW, y + 6);
    ctx.quadraticCurveTo(0, y - 4, halfW, y + 6);
    ctx.lineTo(halfW, y + 10);
    ctx.lineTo(-halfW, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(180, 240, 210, 0.75)';
  ctx.beginPath();
  ctx.arc(0, -7, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawNucleus(ctx: Ctx, color: string): void {
  drawGenericOrb(ctx, color);
  ctx.fillStyle = hexWithAlpha(color, 0.9);
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(30, 70, 40, 0.75)';
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(-3, -3, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawMito(ctx: Ctx, color: string): void {
  ctx.save();
  ctx.rotate(-0.4);
  const g = ctx.createLinearGradient(0, -12, 0, 12);
  g.addColorStop(0, '#ffd6a0');
  g.addColorStop(0.5, color);
  g.addColorStop(1, '#ff8a5c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 50, 30, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i <= 6; i++) {
    const x = -13 + i * 4.4;
    const y = i % 2 === 0 ? -6 : 6;
    if (i === 0) ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 2, y, x + 4.4, 0);
  }
  ctx.stroke();
  ctx.restore();
}

function drawSymbiosis(ctx: Ctx, color: string): void {
  const g1 = ctx.createRadialGradient(-6, -4, 1, -6, -2, 15);
  g1.addColorStop(0, '#ffffff');
  g1.addColorStop(0.45, color);
  g1.addColorStop(1, hexWithAlpha(color, 0.35));
  ctx.fillStyle = g1;
  ctx.beginPath();
  ctx.arc(-6, -2, 13, 0, Math.PI * 2);
  ctx.fill();
  const g2 = ctx.createRadialGradient(10, 2, 1, 7, 4, 12);
  g2.addColorStop(0, '#fff8e0');
  g2.addColorStop(0.5, '#ffb347');
  g2.addColorStop(1, 'rgba(255, 140, 60, 0.3)');
  ctx.fillStyle = g2;
  ctx.beginPath();
  ctx.arc(7, 4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(-6, -2, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(7, 4, 10, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTissue(ctx: Ctx, color: string): void {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x = -13 + c * 13;
      const y = -13 + r * 13;
      const rr = 5.6;
      const g = ctx.createRadialGradient(x - 2, y - 2, 1, x, y, rr);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, color);
      g.addColorStop(1, hexWithAlpha(color, 0.5));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }
}

function drawMiniTree(ctx: Ctx, color: string): void {
  ctx.strokeStyle = '#9c7a4a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, -2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.lineTo(-11, -6);
  ctx.moveTo(0, 0);
  ctx.lineTo(11, -9);
  ctx.lineWidth = 3;
  ctx.stroke();
  const blobs: Array<[number, number, number]> = [[0, -12, 12], [-11, -7, 9], [11, -9, 9], [0, 0, 9]];
  for (const [x, y, rr] of blobs) {
    const g = ctx.createRadialGradient(x - 3, y - 4, 1, x, y, rr);
    g.addColorStop(0, '#eaffd0');
    g.addColorStop(0.5, color);
    g.addColorStop(1, hexWithAlpha(color, 0.45));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }
}
