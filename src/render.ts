import { KID_LINE, PLAYERS, RULES, TEXT } from './config';
import { drawCable, drawCharger, drawCouch, drawDad, drawDebris, drawDog, drawFurniture, drawKid, drawMom, drawRoomBase, drawSock, drawVacuum, drawWall, FONT, INK, box, disc, line, type Ctx } from './draw';
import { cellX, cellY, CELL, COLS, DOCK, Game, H, W, WALL } from './game';

const DS = 2; // rozlišení vrstvy prachu

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  g: number;
}

function layer(scale: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * scale);
  cv.height = Math.ceil(H * scale);
  const c = cv.getContext('2d')!;
  c.scale(scale, scale);
  return [cv, c];
}

export function wrap(c: Ctx, text: string, max: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const w of text.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && c.measureText(next).width > max) {
      out.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

export class Renderer {
  private c: Ctx;
  private scale = 1;
  private rect = { left: 0, top: 0, k: 1 };
  private floor!: HTMLCanvasElement;
  private top!: HTMLCanvasElement;
  private dust: HTMLCanvasElement;
  private dc: Ctx;
  private parts: Particle[] = [];
  private t = 0;
  private goalT = 0;
  private game!: Game;

  constructor(private canvas: HTMLCanvasElement, private color = PLAYERS[0].color) {
    this.c = canvas.getContext('2d')!;
    [this.dust, this.dc] = layer(DS);
  }

  setGame(g: Game) {
    this.game = g;
    this.parts = [];
    this.goalT = 0;
    this.resize();
    this.dc.clearRect(0, 0, W, H);
    for (let i = 0; i < g.dust.length; i++) if (g.dust[i]) this.dirtyCell(i);
  }

  resize() {
    const host = this.canvas.parentElement!;
    const k = Math.min(host.clientWidth / W, host.clientHeight / H) || 1;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.style.width = `${W * k}px`;
    this.canvas.style.height = `${H * k}px`;
    this.canvas.width = Math.round(W * k * dpr);
    this.canvas.height = Math.round(H * k * dpr);
    this.scale = k * dpr;
    const r = this.canvas.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, k };
    if (!this.game) return;
    // Statické vrstvy se kreslí jednou, každý snímek se už jen kopírují.
    let c: Ctx;
    [this.floor, c] = layer(this.scale);
    drawRoomBase(c, this.game.room);
    drawWall(c, this.game.room);
    [this.top, c] = layer(this.scale);
    for (const f of this.game.room.furniture) drawFurniture(c, f);
    drawCouch(c, 0, WALL);
  }

  toWorld(clientX: number, clientY: number) {
    return { x: (clientX - this.rect.left) / this.rect.k, y: (clientY - this.rect.top) / this.rect.k };
  }

  cleanCell(i: number) {
    const c = this.dc;
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000'; // musí být neprůhledná, jinak zůstává šmouha
    // Chomáč přesahuje do sousedů, takže čisté sousedy je třeba setřít taky.
    const dust = this.game.dust;
    for (const j of [i, i - 1, i + 1, i - COLS, i + COLS, i - COLS - 1, i - COLS + 1, i + COLS - 1, i + COLS + 1]) {
      if (dust[j]) continue;
      c.beginPath();
      c.arc(cellX(j), cellY(j), 5.6, 0, 7);
      c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    if (Math.random() < 0.16) {
      const h = this.game.head;
      const x = cellX(i);
      const y = cellY(i);
      this.parts.push({ x, y, vx: (h.x - x) * 5, vy: (h.y - y) * 5, life: 0.2, max: 0.2, color: '#8d8079', size: 2.4, g: 0 });
    }
  }

  dirtyCell(i: number) {
    const c = this.dc;
    const x = cellX(i);
    const y = cellY(i);
    const r = Math.random;
    c.fillStyle = `rgba(${122 + r() * 18},${110 + r() * 14},${104 + r() * 10},.5)`;
    c.beginPath();
    c.arc(x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, CELL * (0.75 + r() * 0.35), 0, 7);
    c.fill();
    if (r() < 0.1) {
      c.fillStyle = r() < 0.5 ? '#5d504c' : '#cfc4ba';
      c.fillRect(x - 1, y - 1, 1.5 + r() * 1.5, 1.5 + r());
    } else if (r() < 0.03) {
      c.beginPath();
      c.arc(x, y, 4, r() * 6, r() * 6 + 2);
      c.strokeStyle = '#574b49';
      c.lineWidth = 0.8;
      c.stroke();
    }
  }

  confetti(x: number, y: number, n = 40) {
    const cols = ['#E4572E', '#2A9D8F', '#F2B134', '#7B5EA7', '#FFF3DC'];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3;
      const v = 60 + Math.random() * 200;
      const life = 0.8 + Math.random() * 0.8;
      this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life, max: life, color: cols[i % 5], size: 5, g: 380 });
    }
  }

  draw(dt: number) {
    const { c, game: g } = this;
    this.t += dt;
    if (this.game.goalReached) this.goalT += dt;
    const t = this.t;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.floor, 0, 0);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    c.drawImage(this.dust, 0, WALL * DS, W * DS, (H - WALL) * DS, 0, WALL, W, H - WALL);
    drawCharger(c, DOCK.x, DOCK.y, t, { charging: g.charging, call: g.battery < RULES.batteryLow });
    drawCable(c, g.room.cable);
    for (const d of g.debris) drawDebris(c, d);
    for (const k of g.socks) drawSock(c, k.x, k.y, k.rot);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.top, 0, 0);
    c.setTransform(this.scale, 0, 0, this.scale, 0, 0);

    this.drawParticles(dt);
    if (g.phase !== 'takeover' && !(g.phase === 'done' && g.mom.t)) {
      // Kdo je níž na obrazovce, stojí vpředu.
      const actors: [number, () => void][] = [
        [g.head.y + 20, () => this.drawPlayerVacuum(t)],
        [g.dog.y, () => drawDog(c, g.dog.x, g.dog.y, g.dog.dir, g.dog.moving, t)],
      ];
      const kid = g.kid;
      if (kid) actors.push([kid.y, () => drawKid(c, kid.x, kid.y, kid.state, kid.t)]);
      const dad = g.dad;
      if (dad) actors.push([dad.y, () => drawDad(c, dad.x, dad.y, dad.dir, dad.t, dad.leaving)]);
      for (const [, fn] of actors.sort((a, b) => a[0] - b[0])) fn();
      drawMom(c, 58, 66, { calm: g.calm, t, pose: 'sit', talking: !!g.bubble && g.bubble.age < 1.4 });
      this.drawBubble(100, 58);
      this.drawAlerts(t);
      if (kid?.state === 'point') {
        const r = Math.max(0, 1 - kid.t / 1.35);
        const jit = Math.sin(t * 75) * 3 * r;
        const pop = Math.min(1, kid.t / 0.12);
        this.label(KID_LINE, kid.x - 20 + jit, kid.y - 118, 38 * pop + 1, '#E4572E');
      }
    } else {
      const m = g.mom;
      drawVacuum(c, m.x + 34, m.y + 66, 0, m.x + 26, m.y + 8, { on: true, battery: 100, t, color: '#FFD447' });
      drawMom(c, m.x, m.y - 6, { calm: 95, t, pose: 'stand', talking: m.t < 1.6 });
      this.drawBubble(m.t < 1.2 ? 100 : -1, 58);
    }
    if (g.phase === 'ready') this.drawHint(t);
  }

  private drawPlayerVacuum(t: number) {
    const { head } = this.game;
    const tx = Math.max(12, Math.min(W - 12, head.x + 14));
    const ty = Math.min(H - 4, head.y + 58);
    drawVacuum(this.c, head.x, head.y, head.angle, tx, ty, {
      on: this.game.motorOn && !this.game.flat, battery: this.game.battery, t, color: this.color,
    });
    if (this.game.clog) drawSock(this.c, head.x + Math.sin(t * 30) * 2, head.y - 3, 0.4 + Math.sin(t * 20) * 0.15, 1.15);
  }

  /** Co se zrovna děje a co s tím; nahrazuje návod. */
  private drawAlerts(t: number) {
    const { game: g } = this;
    const { head, dad } = g;
    if (g.phase !== 'play') return;
    if (dad?.bubble) {
      const w = 116;
      const x = Math.max(6, Math.min(W - w - 6, dad.x - w / 2));
      const c = this.c;
      c.font = FONT(13, 700);
      const lines = wrap(c, dad.bubble.text, w - 14);
      const h = lines.length * 15 + 8;
      const y = Math.max(WALL + 2, dad.y - 92 - h);
      box(c, x, y, w, h, 9, '#fff');
      c.fillStyle = INK;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      lines.forEach((l, i) => c.fillText(l, x + w / 2, y + 12 + i * 15));
    }
    if (dad && !dad.leaving) {
      if (dad.t < 2.6) this.label(TEXT.boss, W / 2, 176, 21 + Math.sin(t * 10), '#E4572E');
      else if (!dad.bumps && !dad.bubble) this.label(TEXT.bossHint, dad.x, Math.max(WALL + 14, dad.y - 100), 14, '#E4572E');
      for (let i = 0; i < RULES.dadBumps; i++)
        disc(this.c, dad.x - 12 + i * 12, dad.y + 13, 4, i < dad.bumps ? '#fff' : '#E4572E');
    } else if (dad?.leaving) this.label(TEXT.bossGone, W / 2, 176, 20, '#2A9D8F');

    if (g.clog) {
      const y = Math.max(WALL + 60, head.y - 48);
      this.label(TEXT.clogged, head.x, y, 24 + Math.sin(t * 14) * 1.5, '#E4572E');
      for (let i = 0; i < RULES.sockTaps; i++)
        disc(this.c, Math.max(50, Math.min(W - 50, head.x)) - (RULES.sockTaps - 1) * 6 + i * 12, y + 30, 4.5, i < g.clog ? '#E4572E' : '#fff');
    } else if (g.battery < RULES.batteryLow && !g.charging) {
      this.label(TEXT.chargeHint, DOCK.x - 20, DOCK.y + 32 + Math.sin(t * 8) * 3, 15, '#E4572E');
      if (g.flat) {
        // Šipka od hubice k nabíječce.
        const a = Math.atan2(DOCK.y - head.y, DOCK.x - head.x);
        const o = 38 + Math.sin(t * 8) * 5;
        const c = this.c;
        c.save();
        c.translate(head.x + Math.cos(a) * o, head.y + Math.sin(a) * o);
        c.rotate(a);
        c.beginPath();
        c.moveTo(16, 0);
        c.lineTo(-6, -13);
        c.lineTo(-6, 13);
        c.closePath();
        c.fillStyle = '#E4572E';
        c.fill();
        c.strokeStyle = '#fff';
        c.lineWidth = 2.5;
        c.stroke();
        c.restore();
      }
    }
    if (g.goalReached && this.goalT < 2.4) this.label(TEXT.goalReached, W / 2, 210, 21, '#2A9D8F');
  }

  private drawParticles(dt: number) {
    const c = this.c;
    this.parts = this.parts.filter((p) => (p.life -= dt) > 0);
    for (const p of this.parts) {
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = Math.min(1, (p.life / p.max) * 1.5);
      c.fillStyle = p.color;
      c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
    }
    c.globalAlpha = 1;
  }

  private drawBubble(tailX: number, tailY: number) {
    const b = this.game.bubble;
    if (!b) return;
    const pop = Math.min(1, b.age / 0.14);
    this.speech(b.text, 126, 5, 174, tailX, tailY, 15, pop);
  }

  /** Bublina na zdi; ocásek míří k mluvčímu. */
  private speech(text: string, x: number, y: number, w: number, tailX: number, tailY: number, size: number, pop: number) {
    const c = this.c;
    c.save();
    let lines: string[];
    do {
      c.font = FONT(size, 700);
      lines = wrap(c, text, w - 18);
    } while (lines.length > 3 && size-- > 10);
    const lh = size * 1.12;
    const h = lines.length * lh + 11;
    const top = y + (58 - h) / 2;
    c.translate(x, top + h / 2);
    c.scale(0.6 + 0.4 * pop, 0.6 + 0.4 * pop);
    c.translate(-x, -(top + h / 2));
    if (tailX >= 0) {
      const my = top + h / 2;
      c.beginPath();
      c.moveTo(x + 4, my - 7);
      c.lineTo(tailX, tailY);
      c.lineTo(x + 4, my + 7);
      c.fillStyle = '#fff';
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 2;
      c.stroke();
    }
    box(c, x, top, w, h, 11, '#fff');
    if (tailX >= 0) {
      c.fillStyle = '#fff';
      c.fillRect(x - 1, top + h / 2 - 6, 4, 12);
    }
    c.fillStyle = INK;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, x + w / 2, top + 6.5 + lh * (i + 0.5)));
    c.restore();
  }

  private label(text: string, x: number, y: number, size: number, fill: string, color = '#fff') {
    const c = this.c;
    c.font = FONT(size, 800);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const w = c.measureText(text).width + size * 1.3;
    const bx = Math.max(4, Math.min(W - w - 4, x - w / 2));
    box(c, bx, y - size * 0.85, w, size * 1.7, size * 0.8, fill);
    c.fillStyle = color;
    c.fillText(text, bx + w / 2, y + 1);
  }

  /** Úvodní nápověda: prst, který ukazuje, co dělat. */
  private drawHint(t: number) {
    const c = this.c;
    const { head } = this.game;
    const dx = Math.sin(t * 2.2) * 60;
    const x = head.x + 14 + dx;
    const y = head.y + 62;
    line(c, [head.x - 60, y + 2, head.x + 88, y + 2], 'rgba(255,255,255,.55)', 5);
    disc(c, x, y, 16, 'rgba(255,255,255,.5)', false);
    box(c, x - 7, y - 4, 14, 38, 7, '#F6C9A4');
    this.label(TEXT.dragHint, W / 2, head.y - 66, 19, '#2A9D8F');
  }
}

