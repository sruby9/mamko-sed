/** Obrazovka kola: HUD, dotyky a herní smyčka. */
import { RULES, TEXT, type Room } from './config';
import { Game, H } from './game';
import { Renderer } from './render';
import type { RoundResult } from './scoring';

const STEP = 1 / 60;
const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';

export interface PlayCallbacks {
  end(r: RoundResult): void;
  quit(): void;
}

/** Prst nemá zakrývat hubici: ta jede kus nad ním. U dolní zdi se odstup ztrácí. */
export function fingerToHead(y: number): number {
  const zone = 130;
  const lift = 56;
  const f = Math.max(0, Math.min(1, (y - (H - zone)) / zone));
  return y - lift * (1 - f);
}

export function play(app: HTMLElement, room: Room, cb: PlayCallbacks) {
  app.innerHTML = `
    <div class="game">
      <div class="hud">
        <div class="hud-row">
          <div class="time" id="time" role="timer" aria-label="${TEXT.time}">${RULES.roundSeconds}</div>
          <div class="meter">
            <div class="meter-head"><span>${TEXT.clean}</span><b id="clean">0 %</b></div>
            <div class="track"><div class="fill" id="cleanFill"></div><div class="goal-mark" style="left:${RULES.goal}%"></div></div>
          </div>
          <button class="icon-btn" id="pause" aria-label="${TEXT.paused}">${PAUSE_ICON}</button>
        </div>
        <div class="hud-row">
          <div class="meter">
            <div class="meter-head"><span>${TEXT.calm}</span><b id="calm"></b></div>
            <div class="track"><div class="fill" id="calmFill"></div></div>
          </div>
        </div>
      </div>
      <div class="stage">
        <canvas></canvas>
        <button class="btn gold submit" id="submit" hidden>${TEXT.submit}</button>
        <div class="overlay" id="overlay" hidden><div class="panel">
          <h2>${TEXT.paused}</h2><p>${TEXT.pausedText}</p>
          <button class="btn primary" id="resume">${TEXT.resume}</button>
          <button class="btn" id="quit">${TEXT.giveUp}</button>
        </div></div>
      </div>
    </div>`;
  const $ = <T extends HTMLElement>(id: string) => app.querySelector<T>(`#${id}`)!;
  const stage = app.querySelector<HTMLElement>('.stage')!;
  const canvas = app.querySelector('canvas')!;
  const el = {
    time: $('time'), clean: $('clean'), cleanFill: $('cleanFill'), calm: $('calm'), calmFill: $('calmFill'),
    submit: $('submit'), overlay: $('overlay'),
  };

  const renderer = new Renderer(canvas);
  const game = new Game(room, {
    cellClean: (i) => renderer.cleanCell(i),
    cellDirty: (i) => renderer.dirtyCell(i),
    event: (e) => {
      if (e === 'goal') renderer.confetti(180, 260, 60);
      if (e === 'end') setTimeout(finish, 700);
    },
  });
  renderer.setGame(game);

  const ac = new AbortController();
  const on = { signal: ac.signal };
  let raf = 0;
  let last = 0;
  let acc = 0;
  let paused = false;
  let pointer: number | null = null;

  const setText = (n: HTMLElement, s: string) => n.textContent !== s && (n.textContent = s);
  const setFill = (n: HTMLElement, v: number) => (n.style.transform = `scaleX(${Math.max(0, Math.min(1, v / 100))})`);

  function hud() {
    const s = Math.ceil(game.secondsLeft);
    setText(el.time, String(s));
    el.time.classList.toggle('low', s <= 10);
    setText(el.clean, `${Math.floor(game.clean)} %`);
    setFill(el.cleanFill, game.clean);
    setText(el.calm, `${Math.round(game.calm)} %`);
    setFill(el.calmFill, game.calm);
    el.calmFill.style.background = game.calm < 25 ? 'var(--tomato)' : game.calm < 50 ? 'var(--mustard)' : 'var(--teal)';
    el.submit.hidden = !(game.phase === 'play' && game.clean >= RULES.goal);
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (paused) return;
    acc += dt;
    while (acc >= STEP) {
      game.step(STEP);
      acc -= STEP;
    }
    renderer.draw(dt);
    hud();
  }

  function pause(p: boolean) {
    if (game.phase !== 'play' && p) return;
    paused = p;
    pointer = null;
    game.release();
    el.overlay.hidden = !p;
  }

  function stop() {
    cancelAnimationFrame(raf);
    ac.abort();
  }
  function finish() {
    if (ac.signal.aborted) return;
    stop();
    cb.end(game.result);
  }

  const world = (e: PointerEvent) => {
    const p = renderer.toWorld(e.clientX, e.clientY);
    return { x: p.x, y: e.pointerType === 'mouse' ? p.y : fingerToHead(p.y) };
  };
  stage.addEventListener('pointerdown', (e) => {
    if (paused || (e.target as HTMLElement).closest('button')) return;
    pointer = e.pointerId;
    const p = world(e);
    game.press(p.x, p.y);
  }, on);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pointer) return;
    const p = world(e);
    game.drag(p.x, p.y);
  }, on);
  for (const ev of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(ev, (e) => {
      if (e.pointerId !== pointer) return;
      pointer = null;
      game.release();
    }, on);
  // iOS: žádné posouvání ani zoom během hry.
  stage.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false, signal: ac.signal });
  document.addEventListener('visibilitychange', () => document.hidden && pause(true), on);
  window.addEventListener('resize', () => renderer.resize(), on);
  $('pause').onclick = () => pause(true);
  $('resume').onclick = () => pause(false);
  $('quit').onclick = () => (stop(), cb.quit());
  el.submit.onclick = () => game.submit();

  raf = requestAnimationFrame(frame);
}
