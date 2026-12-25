import { hexWithAlpha, glowCircle, type Ctx } from '../primitives';

/** 确定性伪随机（避免每帧抖动）。 */
function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 在 780×1688 的地图局部坐标内绘制背景（space / ocean）。 */
export function drawMapBackground(ctx: Ctx, theme: string, w: number, h: number, time: number): void {
  if (theme === 'ocean') {
    drawOcean(ctx, w, h, time);
  } else {
    drawSpace(ctx, w, h, time);
  }
}

/** 地图节点标记在局部坐标中的位置（按章节顺序）。 */
export function mapMarkerPos(theme: string, index: number): { x: number; y: number } {
  if (theme === 'ocean') {
    return [
      { x: 250, y: 430 },
      { x: 540, y: 860 },
      { x: 300, y: 1320 },
    ][Math.min(2, index)];
  }
  return [
    { x: 430, y: 330 },
    { x: 260, y: 820 },
    { x: 470, y: 1320 },
  ][Math.min(2, index)];
}

function drawSpace(ctx: Ctx, w: number, h: number, time: number): void {
  const g = ctx.createLinearGradient(0, 0, w * 0.4, h);
  g.addColorStop(0, '#050716');
  g.addColorStop(0.4, '#0a1030');
  g.addColorStop(0.75, '#0b1a3c');
  g.addColorStop(1, '#071226');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 星云
  const nebulas: Array<[number, number, number, string]> = [
    [150, 500, 280, '#5a3cff'],
    [640, 900, 260, '#1f8fe0'],
    [200, 1250, 300, '#7a3cff'],
    [600, 1550, 240, '#1f6fe0'],
  ];
  nebulas.forEach(([x, y, r, c], i) => {
    const a = 0.12 + 0.04 * Math.sin(time / 2400 + i);
    glowCircle(ctx, x, y, r, c, a);
    glowCircle(ctx, x + 40, y - 20, r * 0.6, c, a * 0.7);
  });

  // 背景星点
  for (let i = 0; i < 220; i++) {
    const x = hash(i * 3.1) * w;
    const y = hash(i * 7.7 + 1) * h;
    const rr = 0.7 + hash(i * 1.3 + 2) * 1.8;
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(time / 700 + i * 1.9));
    ctx.fillStyle = hexWithAlpha(i % 5 === 0 ? '#ffe9b0' : i % 3 === 0 ? '#bfe4ff' : '#ffffff', tw * 0.85);
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 星图网格（淡淡的天球经纬线）
  ctx.strokeStyle = 'rgba(110, 160, 255, 0.07)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.45, 150 * i, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, h * 0.45);
    ctx.lineTo(w / 2 + Math.cos(a) * w, h * 0.45 + Math.sin(a) * w);
    ctx.stroke();
  }

  // 大型旋涡星系（宇宙大爆炸节点附近）
  drawSpiral(ctx, 430, 330, 150, time);

  // 银河与太阳系区域
  drawBigSolar(ctx, 230, 800, time);
  drawMilkyBand(ctx, w * 0.5, 760, 640, 160, time);

  // 原始地球区域
  drawBigEarth(ctx, 470, 1310, 150, time);

  // 星座连线点缀
  ctx.strokeStyle = 'rgba(150, 200, 255, 0.18)';
  ctx.lineWidth = 1.2;
  const constellations: Array<Array<[number, number]>> = [
    [[90, 200], [150, 170], [190, 230], [140, 280], [80, 300]],
    [[560, 580], [620, 540], [680, 590], [650, 650]],
    [[100, 1080], [170, 1030], [230, 1090], [190, 1150]],
    [[560, 1150], [630, 1200], [600, 1270]],
  ];
  for (const pts of constellations) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    for (const [x, y] of pts) {
      glowCircle(ctx, x, y, 10, '#9fd4ff', 0.35);
      ctx.fillStyle = '#e6f4ff';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSpiral(ctx: Ctx, cx: number, cy: number, r: number, time: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time / 24000);
  ctx.strokeStyle = 'rgba(160, 140, 255, 0.35)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  for (let arm = 0; arm < 3; arm++) {
    ctx.save();
    ctx.rotate((arm / 3) * Math.PI * 2);
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const ang = t * Math.PI * 1.7;
      const rr = 8 + t * r;
      const x = Math.cos(ang) * rr;
      const y = Math.sin(ang) * rr * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const grad = ctx.createLinearGradient(-r, 0, r, 0);
    grad.addColorStop(0, 'rgba(255, 220, 160, 0.5)');
    grad.addColorStop(0.5, 'rgba(180, 150, 255, 0.7)');
    grad.addColorStop(1, 'rgba(90, 140, 255, 0.15)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }
  glowCircle(ctx, 0, 0, r * 0.4, '#ffe2a8', 0.8);
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // 旋臂上的星点
  for (let i = 0; i < 40; i++) {
    const a = hash(i * 2.3) * Math.PI * 2 + time / 24000;
    const rr = r * (0.25 + hash(i * 5.1) * 0.85);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 0.72;
    ctx.fillStyle = hexWithAlpha('#ffffff', 0.4 + 0.5 * hash(i + 9));
    ctx.beginPath();
    ctx.arc(x, y, 1 + hash(i * 9.9) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMilkyBand(ctx: Ctx, cx: number, cy: number, w: number, h: number, time: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.35);
  for (let i = 0; i < 3; i++) {
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, 'rgba(90, 130, 255, 0)');
    g.addColorStop(0.5, hexWithAlpha(['#8b7bff', '#5fb8ff', '#c09cff'][i], 0.12 - i * 0.025));
    g.addColorStop(1, 'rgba(90, 130, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2 - i * 40, h / 2 - i * 20, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 80; i++) {
    const x = (hash(i * 1.7) - 0.5) * w * 0.9;
    const y = (hash(i * 3.3) - 0.5) * h * 0.7;
    const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(time / 500 + i));
    ctx.fillStyle = hexWithAlpha(i % 4 === 0 ? '#ffe3b0' : '#cfe6ff', tw * 0.75);
    ctx.beginPath();
    ctx.arc(x, y, 1 + hash(i * 7.1) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBigSolar(ctx: Ctx, cx: number, cy: number, time: number): void {
  glowCircle(ctx, cx, cy, 92, '#ffb347', 0.35);
  const g = ctx.createRadialGradient(cx - 12, cy - 12, 4, cx, cy, 38);
  g.addColorStop(0, '#fffbe8');
  g.addColorStop(0.5, '#ffd166');
  g.addColorStop(1, '#ff8a3c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, 36, 0, Math.PI * 2);
  ctx.fill();
  const planets: Array<[number, number, number, string]> = [
    [62, 40, 5, '#c7b8a8'],
    [88, 64, 7, '#ffd9a0'],
    [118, 84, 8, '#6fd3ff'],
    [150, 104, 6, '#ff9a7a'],
    [182, 120, 11, '#e8c08a'],
  ];
  planets.forEach(([rx, ry, rr, c], i) => {
    ctx.strokeStyle = 'rgba(160, 200, 255, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    const a = (i * 1.7 + time / 4200) % (Math.PI * 2);
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    glowCircle(ctx, x, y, rr + 12, c, 0.35);
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawBigEarth(ctx: Ctx, cx: number, cy: number, r: number, time: number): void {
  glowCircle(ctx, cx, cy, r * 1.55, '#4fd1ff', 0.28);
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#9fe9ff');
  g.addColorStop(0.45, '#3fa6ee');
  g.addColorStop(1, '#0d3f86');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // 大陆
  const lands: Array<[number, number, number, number, number]> = [
    [-0.36, -0.28, 0.3, 0.2, 0.4],
    [0.2, -0.1, 0.26, 0.34, -0.2],
    [-0.12, 0.38, 0.3, 0.16, 0.2],
    [0.42, 0.36, 0.14, 0.12, 0.1],
  ];
  ctx.fillStyle = 'rgba(84, 200, 130, 0.92)';
  for (const [bx, by, bw, bh, rot] of lands) {
    ctx.beginPath();
    ctx.ellipse(cx + bx * r, cy + by * r, bw * r, bh * r, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  // 云层（缓慢旋转）
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.translate(cx, cy);
  ctx.rotate(time / 20000);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.42, r * 0.34, r * 0.1, a * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(170, 230, 255, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  // 卫星
  const moonA = time / 5000;
  const mx = cx + Math.cos(moonA) * (r * 1.7);
  const my = cy - 60 + Math.sin(moonA) * (r * 0.7);
  glowCircle(ctx, mx, my, 24, '#d8e2f0', 0.3);
  ctx.fillStyle = '#cfd8e6';
  ctx.beginPath();
  ctx.arc(mx, my, 13, 0, Math.PI * 2);
  ctx.fill();
}

function drawOcean(ctx: Ctx, w: number, h: number, _time: number): void {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0c5a8a');
  g.addColorStop(0.25, '#0a3f6e');
  g.addColorStop(0.55, '#082a52');
  g.addColorStop(0.8, '#04152e');
  g.addColorStop(1, '#030b1c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 水面光线
  for (let i = 0; i < 12; i++) {
    const x = 40 + i * 62 + hash(i) * 20;
    const grd = ctx.createLinearGradient(x, 0, x + 40, 520);
    grd.addColorStop(0, 'rgba(120, 220, 255, 0.18)');
    grd.addColorStop(1, 'rgba(120, 220, 255, 0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 34, 0);
    ctx.lineTo(x + 130, 560);
    ctx.lineTo(x + 60, 560);
    ctx.closePath();
    ctx.fill();
  }

  // 海面波纹（顶部）
  ctx.strokeStyle = 'rgba(160, 235, 255, 0.35)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 12) {
      const y = 20 + row * 26 + Math.sin(x / 38 + row * 1.4) * 7;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160, 235, 255, 0.18)';
  }

  // 海底热泉（左下节点附近）
  const vents: Array<[number, number]> = [
    [250, 500],
    [190, 560],
    [560, 930],
    [300, 1390],
  ];
  vents.forEach(([vx, vy], vi) => {
    drawVentCluster(ctx, vx, vy, vi);
  });

  // 叠层石
  const stroms: Array<[number, number, number]> = [
    [420, 600, 1],
    [500, 660, 0.8],
    [120, 900, 1.1],
    [620, 1180, 0.9],
    [430, 1450, 1.2],
    [200, 1500, 0.9],
  ];
  for (const [sx, sy, sc] of stroms) {
    drawStromatoliteMound(ctx, sx, sy, sc);
  }

  // 气泡
  for (let i = 0; i < 46; i++) {
    const x = hash(i * 2.7) * w;
    const y = 200 + hash(i * 6.1) * (h - 300);
    const rr = 2 + hash(i * 4.3) * 5;
    ctx.strokeStyle = 'rgba(180, 240, 255, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(180, 240, 255, 0.12)';
    ctx.fill();
  }

  // 悬浮有机微粒
  for (let i = 0; i < 70; i++) {
    const x = hash(i * 5.9 + 3) * w;
    const y = 100 + hash(i * 8.3 + 7) * (h - 150);
    ctx.fillStyle = hexWithAlpha(i % 3 === 0 ? '#9dffd0' : '#7fd4ff', 0.25 + hash(i) * 0.35);
    ctx.beginPath();
    ctx.arc(x, y, 1.4 + hash(i * 1.1) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVentCluster(ctx: Ctx, x: number, y: number, seed: number): void {
  ctx.fillStyle = '#1b2438';
  ctx.beginPath();
  ctx.moveTo(x - 70, y + 60);
  ctx.lineTo(x - 44, y + 8);
  ctx.lineTo(x - 22, y + 2);
  ctx.lineTo(x - 12, y - 26);
  ctx.lineTo(x + 6, y - 24);
  ctx.lineTo(x + 14, y + 2);
  ctx.lineTo(x + 40, y + 10);
  ctx.lineTo(x + 68, y + 60);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 150, 90, 0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#0c111e';
  ctx.beginPath();
  ctx.ellipse(x - 3, y - 26, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // 热液羽流
  for (let i = 0; i < 9; i++) {
    const t = i / 9;
    const py = y - 34 - t * 180;
    const px = x - 3 + Math.sin(t * 7 + seed * 1.3) * (10 + t * 34);
    const rr = 16 + t * 42;
    glowCircle(ctx, px, py, rr, i % 2 === 0 ? '#ff9d5c' : '#ffcf7a', 0.28 - t * 0.2);
  }
  glowCircle(ctx, x - 3, y - 28, 34, '#ffb347', 0.75);
}

function drawStromatoliteMound(ctx: Ctx, x: number, y: number, sc: number): void {
  const layers: Array<[number, number, string]> = [
    [58, 0, '#5c5440'],
    [46, -20, '#7a6f4a'],
    [34, -38, '#556b45'],
    [22, -54, '#6d8452'],
    [10, -66, '#84a05e'],
  ];
  for (const [hw, dy, c] of layers) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - hw * sc, y + 10 * sc + dy * sc);
    ctx.quadraticCurveTo(x, y - 26 * sc + dy * sc, x + hw * sc, y + 10 * sc + dy * sc);
    ctx.lineTo(x + hw * sc, y + 30 * sc + dy * sc);
    ctx.lineTo(x - hw * sc, y + 30 * sc + dy * sc);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(210, 240, 200, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  glowCircle(ctx, x, y - 56 * sc, 44 * sc, '#8fffc0', 0.18);
}
