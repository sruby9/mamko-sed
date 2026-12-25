/** Kreslicí helpery: postavy a nábytek. Vlastní grafika, žádné obrázky. */
import type { Furniture, Player, Room } from './config';
import { H, W, WALL } from './game';

export type Ctx = CanvasRenderingContext2D;
export const INK = '#3B2A3F';
const SKIN = '#F6C9A4';
const TAU = Math.PI * 2;

export const FONT = (size: number, weight = 700) => `${weight} ${size}px "Baloo 2", system-ui, sans-serif`;

function fs(c: Ctx, fill: string | null, stroke = true, lw = 2) {
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = INK;
    c.lineWidth = lw;
    c.stroke();
  }
}
export function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke = true) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  fs(c, fill, stroke);
}
export function disc(c: Ctx, x: number, y: number, r: number, fill: string, stroke = true, ry = r) {
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, TAU);
  fs(c, fill, stroke);
}
export function line(c: Ctx, pts: number[], color = INK, lw = 2) {
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = color;
  c.lineWidth = lw;
  c.stroke();
}
function shadow(c: Ctx, x: number, y: number, rx: number, ry: number) {
  c.fillStyle = 'rgba(40,20,45,.22)';
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, TAU);
  c.fill();
}

// ───────── mamka ─────────
export interface MomLook {
  calm: number;
  t: number;
  pose: 'sit' | 'stand';
  talking?: boolean;
}
/** x, y = střed hlavy. */
export function drawMom(c: Ctx, x: number, y: number, m: MomLook) {
  c.save();
  c.translate(x, y);
  c.lineJoin = c.lineCap = 'round';
  const { calm, t } = m;
  if (calm < 25 && m.pose === 'sit') c.translate(Math.sin(t * 40) * 0.7, 0);
  const sit = m.pose === 'sit';

  // nohy a papuče
  if (sit) {
    box(c, -14, 40, 12, 24, 5, '#3F6C8F');
    box(c, 2, 40, 12, 24, 5, '#3F6C8F');
    const tap = calm < 50 ? Math.max(0, Math.sin(t * 9)) * 3 : 0;
    disc(c, -9, 66, 8, '#E88BA0', true, 5);
    disc(c, 9, 66 - tap, 8, '#E88BA0', true, 5);
  } else {
    const st = Math.sin(t * 16) * 4;
    box(c, -12, 42, 10, 24 + st, 4, '#3F6C8F');
    box(c, 2, 42, 10, 24 - st, 4, '#3F6C8F');
    disc(c, -8, 67 + st, 8, '#E88BA0', true, 5);
    disc(c, 8, 67 - st, 8, '#E88BA0', true, 5);
  }
  // svetr
  c.beginPath();
  c.moveTo(-11, 13);
  c.quadraticCurveTo(-22, 20, -19, 46);
  c.lineTo(19, 46);
  c.quadraticCurveTo(22, 20, 11, 13);
  c.closePath();
  fs(c, '#F2B134');
  line(c, [-17, 34, 17, 34], '#D9922030', 4);

  if (sit) {
    // ruka s kávou
    const sip = calm > 45 && Math.sin(t * 0.7) > 0.93 ? 1 : 0;
    const cx = 17 - sip * 8;
    const cy = 30 - sip * 17;
    line(c, [-14, 22, -20, 34, -8, 42], INK, 9);
    line(c, [-14, 22, -20, 34, -8, 42], '#F2B134', 5.5);
    line(c, [13, 22, 21, 32, cx, cy + 5], INK, 9);
    line(c, [13, 22, 21, 32, cx, cy + 5], '#F2B134', 5.5);
    box(c, cx - 6, cy - 5, 12, 11, 3, '#FFF');
    c.beginPath();
    c.arc(cx + 8, cy, 3.4, -1.5, 1.5);
    fs(c, null);
    c.globalAlpha = 0.6;
    c.beginPath();
    c.moveTo(cx - 2, cy - 9);
    c.quadraticCurveTo(cx - 5 + Math.sin(t * 3) * 2, cy - 13, cx - 1, cy - 18);
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.stroke();
    c.globalAlpha = 1;
  } else {
    line(c, [13, 22, 24, 34, 28, 40], INK, 9);
    line(c, [13, 22, 24, 34, 28, 40], '#F2B134', 5.5);
    line(c, [-13, 22, -22, 32, -14, 40], INK, 9);
    line(c, [-13, 22, -22, 32, -14, 40], '#F2B134', 5.5);
  }

  // vlasy, drdol, hlava
  disc(c, 0, -18, 8, '#8A4B2F');
  disc(c, 0, -2, 17, '#8A4B2F');
  disc(c, 0, 1, 13.5, SKIN);
  c.beginPath();
  c.moveTo(-14, -2);
  c.quadraticCurveTo(-10, -13, 3, -12);
  c.quadraticCurveTo(12, -11, 14, -2);
  c.quadraticCurveTo(6, -4, 2, -9);
  c.quadraticCurveTo(-4, -3, -14, -2);
  fs(c, '#8A4B2F', false);
  disc(c, -14.5, 5, 2, '#E4572E', false);
  disc(c, 14.5, 5, 2, '#E4572E', false);

  // obličej podle klidu
  const blink = Math.sin(t * 1.3) > 0.985;
  c.fillStyle = INK;
  if (calm > 80 || blink) {
    for (const ex of [-5, 5]) {
      c.beginPath();
      c.arc(ex, 2.4, 2.6, Math.PI, 0);
      c.strokeStyle = INK;
      c.lineWidth = 1.8;
      c.stroke();
    }
  } else {
    const r = calm < 25 ? 2.6 : 1.9;
    disc(c, -5, 1.5, r, INK, false);
    disc(c, 5, 1.5, r, INK, false);
  }
  if (calm < 50) {
    const k = calm < 25 ? 2.5 : 1;
    line(c, [-8, -3 - k * 0.4, -3, -3 + k * 0.7], INK, 1.8);
    line(c, [8, -3 - k * 0.4, 3, -3 + k * 0.7], INK, 1.8);
  }
  disc(c, -8.5, 6, 2.4, 'rgba(228,87,46,.35)', false);
  disc(c, 8.5, 6, 2.4, 'rgba(228,87,46,.35)', false);
  c.beginPath();
  if (m.talking && Math.sin(t * 18) > 0) c.ellipse(0, 8, 3, 2.6, 0, 0, TAU);
  else if (calm > 55) c.arc(0, 5.5, 4, 0.3, Math.PI - 0.3);
  else if (calm > 25) (c.moveTo(-3.5, 8), c.lineTo(3.5, 8));
  else c.arc(0, 11, 4, Math.PI + 0.4, -0.4);
  c.strokeStyle = INK;
  c.lineWidth = 1.8;
  c.stroke();

  // šéfka je šéfka
  if (calm > 85) {
    c.beginPath();
    c.moveTo(-9, -23);
    c.lineTo(-11, -34);
    c.lineTo(-4.5, -29);
    c.lineTo(0, -37);
    c.lineTo(4.5, -29);
    c.lineTo(11, -34);
    c.lineTo(9, -23);
    c.closePath();
    fs(c, '#FFD447');
  }
  c.restore();
}

export function drawCouch(c: Ctx, x: number, y: number) {
  shadow(c, x + 60, y + 64, 60, 6);
  box(c, x + 8, y - 24, 102, 62, 14, '#C2476B');
  box(c, x + 14, y + 22, 90, 34, 8, '#D9607F');
  line(c, [x + 59, y + 26, x + 59, y + 52], '#A93A5B', 2);
  box(c, x + 2, y + 6, 17, 54, 8, '#C2476B');
  box(c, x + 99, y + 6, 17, 54, 8, '#C2476B');
}

/** Tyčový vysavač. hx, hy = hlavice, tx, ty = konec rukojeti. */
export function drawVacuum(
  c: Ctx,
  hx: number,
  hy: number,
  angle: number,
  tx: number,
  ty: number,
  o: { on: boolean; battery: number; t: number; color?: string },
) {
  c.save();
  c.lineCap = c.lineJoin = 'round';
  const shake = o.on ? Math.sin(o.t * 70) * 0.6 : 0;
  c.save();
  c.translate(hx + shake, hy);
  c.rotate(angle);
  c.fillStyle = 'rgba(40,20,45,.22)';
  c.fillRect(-21, -4, 44, 13);
  box(c, -22, -8, 44, 15, 6, o.color ?? '#E4572E');
  c.fillStyle = o.on ? '#FFF1B8' : '#8b7a86';
  c.fillRect(-16, -5, 32, 3);
  c.restore();
  disc(c, hx, hy, 5, '#5c4a60');
  const px = (f: number) => hx + (tx - hx) * f;
  const py = (f: number) => hy + (ty - hy) * f;
  line(c, [hx, hy, tx, ty], INK, 8);
  line(c, [hx, hy, tx, ty], '#D8D5DE', 4.5);
  line(c, [px(0.5), py(0.5), px(0.82), py(0.82)], INK, 21);
  line(c, [px(0.5), py(0.5), px(0.82), py(0.82)], '#F4EFE6', 17);
  const lvl = Math.max(0, Math.min(1, o.battery / 100));
  if (lvl > 0.02)
    line(c, [px(0.5), py(0.5), px(0.5 + 0.32 * lvl), py(0.5 + 0.32 * lvl)], lvl < 0.25 ? '#E4572E' : '#2A9D8F', 7);
  c.restore();
}

// ───────── nábytek ─────────
type RectF = { x: number; y: number; w: number; h: number };
function leg(c: Ctx, f: RectF) {
  c.fillStyle = 'rgba(40,20,45,.2)';
  c.beginPath();
  c.roundRect(f.x + 3, f.y + 5, f.w, f.h, 8);
  c.fill();
}
export function drawFurniture(c: Ctx, f: Furniture) {
  c.lineJoin = c.lineCap = 'round';
  if ('r' in f) {
    const { x, y, r } = f;
    shadow(c, x + 2, y + 5, r, r);
    switch (f.kind) {
      case 'stolek':
        disc(c, x, y, r, '#C98B4E');
        disc(c, x, y, r - 7, '#D89C5E', false);
        box(c, x - 17, y - 14, 20, 14, 2, '#8CC5B4');
        line(c, [x - 13, y - 9, x - 2, y - 9], INK, 1.5);
        disc(c, x + 13, y + 8, 7, '#fff');
        disc(c, x + 13, y + 8, 4, '#7a4a2a', false);
        break;
      case 'kytka':
        disc(c, x, y, r - 2, '#B5562F');
        for (let i = 0; i < 7; i++) {
          c.save();
          c.translate(x, y);
          c.rotate((i / 7) * TAU + 0.3);
          disc(c, r * 0.62, 0, r * 0.52, i % 2 ? '#3E8E5A' : '#57A773', true, r * 0.25);
          c.restore();
        }
        break;
      case 'lampa':
        disc(c, x, y, r, '#F2B134');
        disc(c, x, y, r * 0.55, '#FFE59A', false);
        disc(c, x, y, 2.5, INK, false);
        break;
      case 'zidle':
        disc(c, x, y, r, '#5BA4A0');
        disc(c, x, y, r - 5, '#74BDB8', false);
        break;
      case 'kos':
        disc(c, x, y, r, '#8D99AE');
        disc(c, x, y, r - 5, '#5c667a');
        line(c, [x - 5, y - 3, x + 2, y + 4], '#fff', 3);
        break;
      case 'puf':
        disc(c, x, y, r, '#E88BA0');
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI;
          line(c, [x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r], '#C76880', 1.5);
        }
        disc(c, x, y, 3, INK, false);
        break;
      case 'destnik':
        for (let i = 0; i < 8; i++) {
          c.beginPath();
          c.moveTo(x, y);
          c.arc(x, y, r, (i / 8) * TAU, ((i + 1) / 8) * TAU);
          c.closePath();
          fs(c, i % 2 ? '#E4572E' : '#FFF3DC', true, 1.5);
        }
        break;
      default:
        disc(c, x, y, r, '#C98B4E');
    }
    return;
  }
  const { x, y, w, h } = f;
  leg(c, f);
  switch (f.kind) {
    case 'gauc':
      break; // gauč se kreslí zvlášť spolu s mamkou
    case 'tv':
      box(c, x, y, w, h, 5, '#8A5A3B');
      box(c, x + 12, y + 5, w - 24, 9, 3, '#2B2430');
      box(c, x + w / 2 - 14, y + 17, 28, 6, 3, '#5c4a60');
      break;
    case 'kreslo':
      box(c, x, y, w, h, 12, '#2F7F86');
      box(c, x + 14, y + 11, w - 20, h - 22, 8, '#4AA3A8');
      box(c, x + 18, y + 20, 20, 24, 6, '#F2B134');
      break;
    case 'knihovna': {
      box(c, x, y, w, h, 3, '#7A4B2E');
      const cols = ['#E4572E', '#2A9D8F', '#F2B134', '#FFF3DC', '#7B5EA7'];
      for (let i = 0, by = y + 5; by < y + h - 12; i++) {
        const bh = 8 + ((i * 5) % 6);
        box(c, x + 6, by, w - 13 - ((i * 7) % 8), bh, 1, cols[i % 5]);
        by += bh + 1;
      }
      break;
    }
    case 'linka':
      box(c, x, y, w, h, 4, '#EFE6D8');
      box(c, x + 8, y + 18, w - 18, 58, 6, '#B9C6CE');
      line(c, [x + 4, y + 47, x + 20, y + 47], '#7d8a94', 4);
      box(c, x + 6, y + 108, w - 13, 86, 5, '#4a4350');
      for (const [dx, dy, r] of [[15, 24, 8], [30, 24, 5], [15, 60, 5], [30, 60, 8]])
        disc(c, x + dx, y + 108 + dy, r, '#6d6475');
      disc(c, x + w / 2, y + 228, 14, '#fff');
      for (const [dx, dy, k] of [[-4, -3, '#E4572E'], [5, 0, '#57A773'], [-1, 6, '#F2B134']] as const)
        disc(c, x + w / 2 + dx, y + 228 + dy, 5, k, true);
      break;
    case 'lednice':
      box(c, x, y, w, h, 6, '#F7FAFB');
      line(c, [x + w - 8, y + 8, x + w - 8, y + h - 8], '#9fb0b8', 3);
      box(c, x + 9, y + 10, 13, 13, 1, '#F2B134');
      box(c, x + 24, y + 26, 11, 14, 1, '#E88BA0');
      break;
    case 'jidelnistul':
      box(c, x, y, w, h, 10, '#D89C5E');
      box(c, x + 12, y + 14, w - 24, h - 28, 4, '#FFF3DC');
      for (let i = 1; i < 4; i++) line(c, [x + 12, y + 14 + (i * (h - 28)) / 4, x + w - 12, y + 14 + (i * (h - 28)) / 4], '#E4572E55', 3);
      disc(c, x + w / 2, y + h / 2, 13, '#8CC5B4');
      disc(c, x + w / 2 - 3, y + h / 2 - 3, 5, '#E4572E');
      disc(c, x + w / 2 + 5, y + h / 2 + 3, 5, '#F2B134');
      break;
    case 'postel':
      box(c, x, y, w, h, 8, '#8A5A3B');
      box(c, x + 5, y + 5, w - 12, h - 10, 8, '#FFF9EE');
      box(c, x + 5, y + 5, w * 0.62, h - 10, 10, '#6C8EBF');
      for (let i = 0; i < 12; i++) disc(c, x + 20 + (i % 3) * 28, y + 24 + Math.floor(i / 3) * 32, 3.5, '#FFF3DC', false);
      box(c, x + w - 45, y + 14, 32, h / 2 - 22, 9, '#fff');
      box(c, x + w - 45, y + h / 2 + 7, 32, h / 2 - 22, 9, '#fff');
      break;
    case 'nocnistolek':
      box(c, x, y, w, h, 4, '#C98B4E');
      disc(c, x + w / 2, y + h / 2, 9, '#FFE59A');
      break;
    case 'skrin':
      box(c, x, y, w, h, 4, '#A56B43');
      line(c, [x + w - 9, y + 4, x + w - 9, y + h - 4], '#7A4B2E', 2);
      line(c, [x + 4, y + h / 2, x + w - 3, y + h / 2], INK, 2);
      disc(c, x + w - 4, y + h / 2 - 9, 2.5, '#F2B134');
      disc(c, x + w - 4, y + h / 2 + 9, 2.5, '#F2B134');
      break;
    case 'schody':
      box(c, x, y, w, h, 3, '#B97A48');
      for (let i = 0; i < 9; i++) {
        const sy = y + (i * h) / 9;
        c.fillStyle = `rgba(60,30,20,${0.05 + i * 0.035})`;
        c.fillRect(x + 1, sy, w - 2, h / 9);
        line(c, [x + 1, sy, x + w - 1, sy], INK, 1.5);
      }
      c.fillStyle = '#E4572E';
      c.globalAlpha = 0.75;
      c.fillRect(x + 22, y + 1, w - 44, h - 2);
      c.globalAlpha = 1;
      break;
    case 'botnik':
      box(c, x, y, w, h, 4, '#7FA99B');
      for (let i = 0; i < 4; i++) {
        const by = y + 12 + i * ((h - 20) / 4);
        const k = ['#E4572E', '#3B2A3F', '#F2B134', '#7B5EA7'][i];
        box(c, x + 9, by, 26, 8, 4, k);
        box(c, x + 9, by + 11, 26, 8, 4, k);
      }
      break;
    case 'lavice':
      box(c, x, y, w, h, 6, '#C98B4E');
      box(c, x + 7, y + 8, w - 13, h - 16, 8, '#7B5EA7');
      disc(c, x + w / 2, y + h / 2, 3, INK, false);
      break;
    default:
      box(c, x, y, w, h, 6, '#C98B4E');
  }
}

// ───────── místnost ─────────
export function drawRoomBase(c: Ctx, room: Room) {
  // podlaha
  if (room.floor === 'parkety') {
    c.fillStyle = '#F0BC7C';
    c.fillRect(0, WALL, W, H - WALL);
    for (let r = 0; r * 24 < H - WALL; r++) {
      for (let k = -1; k < 5; k++) {
        const x = k * 90 + (r % 2) * 45;
        c.fillStyle = ['#F3C489', '#EBB472', '#F0BC7C'][(r * 3 + k * 5 + 10) % 3];
        c.fillRect(x, WALL + r * 24, 89, 23);
      }
      c.fillStyle = 'rgba(130,70,30,.25)';
      c.fillRect(0, WALL + r * 24 + 23, W, 1);
    }
  } else if (room.floor === 'dlazba' || room.floor === 'chodbovka') {
    const [a, b, s] = room.floor === 'dlazba' ? ['#FFF6E3', '#A9DCD3', 40] : ['#F7DFA5', '#E9A66C', 30];
    for (let y = 0; y * +s < H - WALL; y++)
      for (let x = 0; x * +s < W; x++) {
        c.fillStyle = (x + y) % 2 ? String(a) : String(b);
        c.fillRect(x * +s, WALL + y * +s, +s, +s);
      }
    c.strokeStyle = 'rgba(80,60,60,.15)';
    c.lineWidth = 1;
    for (let y = 0; y * +s < H - WALL; y++) c.strokeRect(-1, WALL + y * +s, W + 2, +s);
  } else {
    c.fillStyle = '#C9B4E6';
    c.fillRect(0, WALL, W, H - WALL);
    c.fillStyle = '#D9C8F0';
    for (let y = 0; y < 27; y++)
      for (let x = 0; x < 19; x++) {
        c.beginPath();
        c.arc(x * 20 + (y % 2) * 10, WALL + y * 20 + 6, 3, 0, TAU);
        c.fill();
      }
  }
  if (room.rug) {
    const { x, y, w, h, color } = room.rug;
    box(c, x, y, w, h, 10, color);
    c.beginPath();
    c.roundRect(x + 10, y + 10, w - 20, h - 20, 6);
    c.strokeStyle = '#FFF3DC';
    c.lineWidth = 4;
    c.stroke();
    for (let i = 0; i <= w - 12; i += 9) {
      line(c, [x + 6 + i, y, x + 6 + i, y - 5], INK, 1.5);
      line(c, [x + 6 + i, y + h, x + 6 + i, y + h + 5], INK, 1.5);
    }
  }
  // rohožka u dveří
  const door = room.dadPath[0][0];
  box(c, door - 32, H - 20, 64, 24, 4, '#8D6E4E');
  c.fillStyle = '#FFF3DC';
  c.font = FONT(11, 800);
  c.textAlign = 'center';
  c.fillText('AHOJ', door, H - 6);
}

export function drawWall(c: Ctx, room: Room) {
  c.fillStyle = room.wall;
  c.fillRect(0, 0, W, WALL);
  c.fillStyle = 'rgba(255,255,255,.16)';
  for (let x = 0; x < W; x += 24) c.fillRect(x, 0, 12, WALL);
  c.fillStyle = '#FFF9EE';
  c.fillRect(0, WALL - 9, W, 9);
  line(c, [0, WALL, W, WALL], INK, 2);
  line(c, [0, WALL - 9, W, WALL - 9], 'rgba(59,42,63,.35)', 1);
}

/** Obličej hráče do výběru a žebříčku (SVG). */
export function avatarSvg(p: Player): string {
  const i = p.id.length + p.id.charCodeAt(0);
  const hair = ['#5B3A29', '#C98B4E', '#2B2430', '#A23E2A'][i % 4];
  const tufts = [
    'M9 21C8 9 32 5 31 21C26 15 16 13 9 21Z',
    'M8 24C5 6 35 6 32 24L30 18C24 18 20 13 18 12C16 17 11 18 10 18Z',
    'M9 19L11 9L16 12L20 6L24 12L30 9L31 19C24 14 16 14 9 19Z',
  ][i % 3];
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${p.color}"/><circle cx="20" cy="23" r="11.5" fill="${SKIN}" stroke="${INK}" stroke-width="1.6"/><path d="${tufts}" fill="${hair}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="16" cy="24" r="1.5" fill="${INK}"/><circle cx="24" cy="24" r="1.5" fill="${INK}"/><path d="M16 28q4 3.5 8 0" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/></svg>`;
}

// ───────── překážky ─────────
export function drawSock(c: Ctx, x: number, y: number, rot: number, s = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.scale(s, s);
  c.beginPath();
  c.moveTo(-6, -12);
  c.lineTo(5, -12);
  c.lineTo(5, 1);
  c.quadraticCurveTo(15, 3, 13, 10);
  c.quadraticCurveTo(4, 13, -4, 9);
  c.quadraticCurveTo(-7, 6, -6, -12);
  c.closePath();
  fs(c, '#FFF');
  line(c, [-6, -8, 5, -8], '#E4572E', 3);
  line(c, [-6, -3, 5, -3], '#2A9D8F', 3);
  disc(c, 11, 7, 3, '#E4572E', false);
  c.restore();
}

export function drawCable(c: Ctx, pts: readonly (readonly [number, number])[]) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  for (const [col, lw, off] of [['rgba(40,20,45,.25)', 6, 3], [INK, 6.5, 0], ['#F4EFE6', 3, 0]] as const) {
    c.beginPath();
    c.moveTo(pts[0][0], pts[0][1] + off);
    for (let i = 1; i < pts.length - 1; i++) {
      const [x, y] = pts[i];
      const mx = (x + pts[i + 1][0]) / 2;
      const my = (y + pts[i + 1][1]) / 2;
      if (i === pts.length - 2) c.quadraticCurveTo(x, y + off, pts[i + 1][0], pts[i + 1][1] + off);
      else c.quadraticCurveTo(x, y + off, mx, my + off);
    }
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.stroke();
  }
  c.restore();
}

export function drawCharger(c: Ctx, x: number, y: number, t: number, o: { charging: boolean; call: boolean }) {
  const pulse = o.call || o.charging ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  c.beginPath();
  c.ellipse(x, y, 27, 15, 0, 0, TAU);
  c.fillStyle = o.charging ? `rgba(255,212,71,${0.45 + pulse * 0.4})` : `rgba(42,157,143,${0.35 + pulse * 0.4})`;
  c.fill();
  c.setLineDash([6, 5]);
  c.strokeStyle = '#fff';
  c.lineWidth = 2;
  c.stroke();
  c.setLineDash([]);
  box(c, x - 15, y - 66, 30, 44, 7, '#F4EFE6');
  c.beginPath();
  for (const [i, [dx, dy]] of [[3, -60], [-8, -43], [-1, -43], [-3, -28], [8, -47], [1, -47]].entries())
    i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy);
  c.closePath();
  fs(c, o.charging ? '#FFD447' : o.call && pulse > 0.5 ? '#E4572E' : '#2A9D8F', true, 1.5);
}

export function drawDog(c: Ctx, x: number, y: number, dir: number, moving: boolean, t: number) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  shadow(c, x, y + 11, 20, 5);
  c.translate(x, y);
  c.scale(dir < 0 ? -1 : 1, 1);
  const s = moving ? Math.sin(t * 16) * 4 : 0;
  c.save();
  c.translate(-15, -5);
  c.rotate(-0.6 + Math.sin(t * 14) * 0.45);
  box(c, -11, -3, 13, 6, 3, '#B9773F');
  c.restore();
  for (const [lx, k] of [[-11, 1], [-5, -1], [6, -1], [11, 1]]) box(c, lx - 2.5 + s * k * 0.6, 1, 5, 11, 2, '#A5652F');
  c.beginPath();
  c.roundRect(-17, -11, 33, 17, 8);
  fs(c, '#C98B4E');
  disc(c, -5, -5, 5, '#F4E1C6', false);
  disc(c, 17, -13, 10, '#C98B4E');
  disc(c, 24, -10, 5, '#F4E1C6', true, 4);
  disc(c, 27.5, -12, 2.2, INK, false);
  disc(c, 19, -15.5, 1.7, INK, false);
  c.save();
  c.translate(11, -17);
  c.rotate(0.3 + s * 0.05);
  disc(c, 0, 5, 4, '#8A4B2F', true, 8);
  c.restore();
  if (Math.sin(t * 2) > 0) box(c, 23, -7, 4, 6, 2, '#E88BA0');
  c.restore();
}

/** x, y = střed mezi botami. */
export function drawDad(c: Ctx, x: number, y: number, dir: number, t: number, leaving: boolean) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  shadow(c, x, y + 4, 20, 6);
  c.translate(x, y);
  const st = Math.sin(t * (leaving ? 24 : 9));
  c.translate(0, -Math.abs(st) * 2);
  // boty jako boty
  for (const k of [-1, 1]) {
    const up = Math.max(0, st * k) * 6;
    box(c, k * 8 - 5, -26, 10, 22 - up, 3, '#4E6E8E');
    c.beginPath();
    c.roundRect(k * 8 - 8 + dir * 2, -9 - up, 17, 12, 5);
    fs(c, '#6B3F22');
    c.fillStyle = '#4a2a16';
    c.fillRect(k * 8 - 7 + dir * 2, -up, 15, 3);
  }
  box(c, -17, -58, 34, 36, 11, '#5C8D5A');
  line(c, [-13, -46, 13, -46], '#FFF3DC66', 3);
  line(c, [-13, -36, 13, -36], '#FFF3DC66', 3);
  // ruka s rohlíkem
  const bite = Math.sin(t * 5) > 0.3 ? 4 : 0;
  line(c, [dir * 13, -50, dir * 23, -42, dir * 18, -56 - bite], INK, 9);
  line(c, [dir * 13, -50, dir * 23, -42, dir * 18, -56 - bite], '#5C8D5A', 5.5);
  line(c, [-dir * 13, -50, -dir * 20, -40, -dir * 17, -32], INK, 9);
  line(c, [-dir * 13, -50, -dir * 20, -40, -dir * 17, -32], '#5C8D5A', 5.5);
  disc(c, 0, -70, 14.5, SKIN);
  disc(c, -13, -72, 4, '#7d7480', false);
  disc(c, 13, -72, 4, '#7d7480', false);
  c.fillStyle = INK;
  disc(c, -5 + dir * 2, -73, 1.9, INK, false);
  disc(c, 5 + dir * 2, -73, 1.9, INK, false);
  c.beginPath();
  c.moveTo(-9 + dir * 2, -64);
  c.quadraticCurveTo(-5 + dir * 2, -70, dir * 2, -67);
  c.quadraticCurveTo(5 + dir * 2, -70, 9 + dir * 2, -64);
  c.quadraticCurveTo(dir * 2, -62, -9 + dir * 2, -64);
  fs(c, '#7d7480', true, 1.5);
  c.save();
  c.translate(dir * 19, -60 - bite);
  c.rotate(-dir * 0.7);
  c.beginPath();
  c.moveTo(-11, 2);
  c.quadraticCurveTo(0, -11, 11, 2);
  c.quadraticCurveTo(0, 5, -11, 2);
  fs(c, '#E0A04A');
  line(c, [-4, -3, -2, 2], '#A5652F', 1.5);
  line(c, [4, -3, 2, 2], '#A5652F', 1.5);
  c.restore();
  c.restore();
}

export function drawDebris(c: Ctx, d: { kind: string; x: number; y: number; rot: number }) {
  c.save();
  c.translate(d.x, d.y);
  c.rotate(d.rot);
  if (d.kind === 'crumb') {
    box(c, -4, -3, 8, 6, 2, '#E0A04A');
    disc(c, 6, 4, 1.8, '#C07F2E', false);
    disc(c, -6, 5, 1.4, '#C07F2E', false);
  } else {
    c.lineCap = 'round';
    for (const [lw, col] of [[4, INK], [2, '#E8B475']] as const) {
      c.lineWidth = lw;
      c.strokeStyle = col;
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.arc(i * 3 - 3, (i % 2) * 3 - 2, 5, i * 2, i * 2 + 2.4);
        c.stroke();
      }
    }
  }
  c.restore();
}

/** Matýsek. x, y = nožičky. Ručičkou ukazuje na bordel. */
export function drawKid(c: Ctx, x: number, y: number, state: 'in' | 'point' | 'out', t: number) {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  shadow(c, x, y + 3, 15, 5);
  c.translate(x, y);
  const walk = state === 'point' ? 0 : Math.sin(t * 13);
  c.rotate(walk * 0.09);
  // nožičky
  for (const k of [-1, 1]) {
    const up = Math.max(0, walk * k) * 4;
    box(c, k * 6 - 4.5, -13, 9, 12 - up, 4, '#B98A5E');
    disc(c, k * 6 - 1, -1 - up, 6, '#FFF', true, 3.8);
  }
  const sleeve = (p: number[], hx: number, hy: number) => {
    line(c, p, INK, 11);
    line(c, p, '#FBEBD0', 7.5);
    disc(c, hx, hy, 4.2, SKIN);
  };
  // levá ruka volně (při chůzi balancuje)
  if (state === 'point') sleeve([9, -29, 16, -21], 18, -17);
  else sleeve([9, -29, 19, -33 + walk * 3], 23, -35 + walk * 3);
  // triko s medvídky
  box(c, -13, -35, 26, 25, 10, '#FBEBD0');
  for (const [bx, by] of [[-5, -25], [6, -18]]) {
    disc(c, bx - 2.4, by - 2.4, 1.5, '#B07A4E', false);
    disc(c, bx + 2.4, by - 2.4, 1.5, '#B07A4E', false);
    disc(c, bx, by, 3, '#B07A4E', false);
  }
  // hlava
  disc(c, -17, -49, 3.6, SKIN);
  disc(c, 17, -49, 3.6, SKIN);
  disc(c, 0, -52, 18, SKIN, true, 17);
  c.beginPath();
  c.moveTo(-16.5, -56);
  c.quadraticCurveTo(-14, -69, 0, -69);
  c.quadraticCurveTo(14, -69, 16.5, -56);
  c.quadraticCurveTo(8, -63, 0, -62);
  c.quadraticCurveTo(-8, -63, -16.5, -56);
  fs(c, '#F3D58E', true, 1.6);
  line(c, [-1, -69, -4, -74], '#D9B25F', 2);
  line(c, [2, -69, 4, -75], '#D9B25F', 2);
  const look = state === 'point' ? -2 : 0;
  disc(c, -6 + look, -51, 2.3, INK, false);
  disc(c, 6 + look, -51, 2.3, INK, false);
  disc(c, -6.7 + look, -51.8, 0.8, '#fff', false);
  disc(c, 5.3 + look, -51.8, 0.8, '#fff', false);
  disc(c, -11, -45.5, 3.4, 'rgba(228,87,46,.35)', false);
  disc(c, 11, -45.5, 3.4, 'rgba(228,87,46,.35)', false);
  c.beginPath();
  if (state === 'point' && t < 1.35) {
    c.ellipse(look, -43, 4, 3 + Math.sin(t * 60) * 0.8, 0, 0, TAU);
    fs(c, '#A23E2A', true, 1.6);
  } else {
    c.arc(look, -46, 4.5, 0.3, Math.PI - 0.3);
    fs(c, null, true, 1.8);
  }
  // pravá ruka: ukazováček k bordelu
  if (state === 'point') {
    const out = Math.min(1, t / 0.18);
    const wag = Math.sin(t * 14) * 2;
    const hx = -12 - 21 * out;
    const hy = -27 - 9 * out + wag;
    line(c, [hx, hy, hx - 9 * out, hy - 3 * out], INK, 6);
    sleeve([-9, -29, hx + 3, hy + 1], hx, hy);
    line(c, [hx - 1, hy, hx - 9 * out, hy - 3 * out], SKIN, 3);
  } else sleeve([-9, -29, -19, -33 - walk * 3], -23, -35 - walk * 3);
  c.restore();
}
