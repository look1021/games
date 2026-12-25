import { hexWithAlpha, type Ctx } from '../primitives';

export type IconName =
  | 'gold'
  | 'energy'
  | 'gem'
  | 'cart'
  | 'background'
  | 'merge'
  | 'cards'
  | 'tree'
  | 'reset'
  | 'lock'
  | 'check'
  | 'close'
  | 'volume'
  | 'up';

/** 顶栏/导航通用小图标，坐标半径 12 的局部空间。 */
export function drawUiIcon(ctx: Ctx, name: IconName | string, cx: number, cy: number, r: number, color = '#ffffff'): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(r / 12, r / 12);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (name) {
    case 'gold':
      drawCoin(ctx);
      break;
    case 'energy':
      drawBolt(ctx, color);
      break;
    case 'gem':
      drawGem(ctx, color);
      break;
    case 'cart':
      drawCart(ctx, color);
      break;
    case 'background':
      drawMapIcon(ctx, color);
      break;
    case 'merge': {
      drawBolt(ctx, color);
      break;
    }
    case 'cards':
      drawCardsIcon(ctx, color);
      break;
    case 'tree':
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-1.6, -2, 3.2, 10);
      ctx.beginPath();
      ctx.moveTo(-2, 8);
      ctx.lineTo(-7, 11);
      ctx.lineTo(7, 11);
      ctx.lineTo(2, 8);
      ctx.fill();
      break;
    case 'reset':
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, -0.4, Math.PI * 1.35);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(4, -10);
      ctx.lineTo(10, -4);
      ctx.lineTo(2, -2);
      ctx.closePath();
      ctx.fill();
      break;
    case 'lock':
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -3, 4.2, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.lineTo(6, 9);
      ctx.lineTo(-6, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(10, 20, 40, 0.8)';
      ctx.beginPath();
      ctx.arc(0, 3, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(-0.8, 3, 1.6, 3);
      break;
    case 'check':
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-2, 5.5);
      ctx.lineTo(8, -5.5);
      ctx.stroke();
      break;
    case 'close':
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-5.5, -5.5);
      ctx.lineTo(5.5, 5.5);
      ctx.moveTo(5.5, -5.5);
      ctx.lineTo(-5.5, 5.5);
      ctx.stroke();
      break;
    case 'volume':
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(-2, -6);
      ctx.lineTo(4, -11);
      ctx.lineTo(4, 11);
      ctx.lineTo(-2, 6);
      ctx.lineTo(-8, 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(4, 0, 6, -0.9, 0.9);
      ctx.stroke();
      break;
    case 'up':
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-6, 3);
      ctx.lineTo(0, -4);
      ctx.lineTo(6, 3);
      ctx.stroke();
      break;
    default:
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
  ctx.restore();
}

function drawCoin(ctx: Ctx): void {
  const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, 12);
  g.addColorStop(0, '#fff4c2');
  g.addColorStop(0.5, '#ffd166');
  g.addColorStop(1, '#c78f22');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 80, 10, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(140, 90, 10, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -4.6);
  ctx.lineTo(3.8, 0);
  ctx.lineTo(0, 4.6);
  ctx.lineTo(-3.8, 0);
  ctx.closePath();
  ctx.fill();
}

function drawBolt(ctx: Ctx, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(1.5, -11);
  ctx.lineTo(-6.5, 1);
  ctx.lineTo(-0.5, 1);
  ctx.lineTo(-2.5, 11);
  ctx.lineTo(6.5, -1.5);
  ctx.lineTo(0.5, -1.5);
  ctx.closePath();
  ctx.fill();
}

function drawGem(ctx: Ctx, color: string): void {
  const g = ctx.createLinearGradient(-8, -9, 8, 9);
  g.addColorStop(0, '#f1e4ff');
  g.addColorStop(0.45, color);
  g.addColorStop(1, '#5b3bd6');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(-4, -9);
  ctx.lineTo(4, -9);
  ctx.lineTo(8, -3);
  ctx.lineTo(0, 10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, -3);
  ctx.lineTo(8, -3);
  ctx.moveTo(0, -9);
  ctx.lineTo(0, 10);
  ctx.moveTo(-4, -9);
  ctx.lineTo(0, -3);
  ctx.lineTo(4, -9);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawCart(ctx: Ctx, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -8);
  ctx.lineTo(-7, -8);
  ctx.lineTo(-4, 4);
  ctx.lineTo(7, 4);
  ctx.lineTo(9, -4);
  ctx.lineTo(-5.5, -4);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(-3.5, 8, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(6, 8, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawMapIcon(ctx: Ctx, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -7);
  ctx.lineTo(-3, -9);
  ctx.lineTo(3, -6);
  ctx.lineTo(10, -8);
  ctx.lineTo(10, 8);
  ctx.lineTo(3, 10);
  ctx.lineTo(-3, 7);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3, -9);
  ctx.lineTo(-3, 7);
  ctx.moveTo(3, -6);
  ctx.lineTo(3, 10);
  ctx.stroke();
  ctx.fillStyle = hexWithAlpha(color, 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCardsIcon(ctx: Ctx, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(2, -10);
  ctx.lineTo(6, 6);
  ctx.lineTo(-4, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = hexWithAlpha(color, 0.25);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-3, -9);
  ctx.lineTo(7, -7);
  ctx.lineTo(10, 8);
  ctx.lineTo(1, 10);
  ctx.stroke();
}
