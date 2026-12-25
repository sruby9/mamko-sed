/** Obrazovka kola: HUD, dotyky a herní smyčka. */
import type { Sound } from './audio';
import { RULES, TEXT, type Player, type Room } from './config';
import { Game, H, type GameEvent } from './game';
import { Renderer } from './render';
import type { RoundResult } from './scoring';

const STEP = 1 / 60;
const PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';

const BOLT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 5 14h6l-1 8 9-13h-6z" fill="currentColor"/></svg>';
export const soundIcon = (muted: boolean) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${
    muted ? '<path d="m17 9 5 6m0-6-5 6"/>' : '<path d="M16.5 9q2 3 0 6M19.5 6.5q4 5.5 0 11"/>'
  }</svg>`;

export interface PlayCallbacks {
  end(r: RoundResult): void;
  quit(): void;
  muted(): boolean;
  toggleMute(): boolean;
}

/** Prst nemá zakrývat hubici: ta jede kus nad ním. U dolní zdi se odstup ztrácí. */
export function fingerToHead(y: number): number {
  const zone = 130;
  const lift = 56;
  const f = Math.max(0, Math.min(1, (y - (H - zone)) / zone));
  return y - lift * (1 - f);
}

export function play(app: HTMLElement, room: Room, player: Player, sound: Sound, cb: PlayCallbacks) {
  app.innerHTML = `
    <div class="game">
      <div class="hud">
        <div class="hud-row">
          <div class="time" id="time" role="timer" aria-label="${TEXT.time}">${RULES.roundSeconds}</div>
          <button class="btn gold submit" id="submit" hidden></button>
          <div class="meter" id="cleanMeter">
            <div class="meter-head"><span>${TEXT.clean}</span><b id="clean">0 %</b></div>
            <div class="track"><div class="fill" id="cleanFill"></div><div class="goal-mark" style="left:${RULES.goal}%"></div></div>
          </div>
          <button class="icon-btn" id="sound" aria-label="${cb.muted() ? TEXT.soundOn : TEXT.soundOff}">${soundIcon(cb.muted())}</button>
          <button class="icon-btn" id="pause" aria-label="${TEXT.paused}">${PAUSE_ICON}</button>
        </div>
        <div class="hud-row">
          <div class="meter">
            <div class="meter-head"><span>${TEXT.calm}</span><b id="calm"></b></div>
            <div class="track"><div class="fill" id="calmFill"></div></div>
          </div>
          <div class="meter battery">
            <div class="meter-head"><span>${BOLT_ICON}${TEXT.battery}</span><b id="bat"></b></div>
            <div class="track"><div class="fill" id="batFill"></div></div>
          </div>
        </div>
      </div>
      <div class="stage">
        <canvas></canvas>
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
    bat: $('bat'), batFill: $('batFill'), submit: $('submit'), cleanMeter: $('cleanMeter'), overlay: $('overlay'),
  };

  const renderer = new Renderer(canvas, player.color);
  const game = new Game(room, {
    cellClean: (i) => renderer.cleanCell(i),
    cellDirty: (i) => renderer.dirtyCell(i),
    event: onEvent,
  });
  renderer.setGame(game);

  function onEvent(e: GameEvent) {
    const sounds: Partial<Record<GameEvent, () => void>> = {
      trrrz: () => sound.trrrz(),
      goal: () => sound.fanfare(),
      takeover: () => sound.sad(),
      sock: () => sound.sock(),
      tap: () => sound.tap(),
      unclog: () => sound.pop(),
      low: () => sound.low(),
      empty: () => sound.empty(),
      charged: () => sound.charged(),
      pickup: () => sound.clink(true),
      bark: () => sound.bark(),
      dadEnter: () => sound.boss(),
      dadStep: () => sound.step(),
      dadBump: () => sound.bump(),
      dadLeave: () => sound.fanfare(),
    };
    sounds[e]?.();
    if (e === 'goal') renderer.confetti(180, 260, 60);
    if (e === 'unclog') renderer.confetti(game.head.x, game.head.y, 14);
    if (e === 'dadLeave' && game.dad) renderer.confetti(game.dad.x, game.dad.y - 40, 30);
    if (e === 'sock') navigator.vibrate?.(80);
    if (e === 'end') setTimeout(finish, 700);
  }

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
    setText(el.bat, `${Math.ceil(game.battery)} %`);
    setFill(el.batFill, game.battery);
    el.batFill.style.background = game.battery < RULES.batteryLow ? 'var(--tomato)' : game.charging ? 'var(--mustard)' : 'var(--teal)';
    el.calmFill.style.background = game.calm < 25 ? 'var(--tomato)' : game.calm < 50 ? 'var(--mustard)' : 'var(--teal)';
    // Po splnění cíle se z ukazatele stane tlačítko; na podlaze by se mačkalo omylem.
    const ready = game.phase === 'play' && game.clean >= RULES.goal;
    el.submit.hidden = !ready;
    el.cleanMeter.hidden = ready;
    if (ready) setText(el.submit, `${TEXT.submit} ${Math.floor(game.clean)}\u00a0%`);
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    if (paused) return;
    acc += dt;
    let sucked = 0;
    while (acc >= STEP) {
      game.step(STEP);
      sucked += game.sucked;
      acc -= STEP;
    }
    if (sucked && game.phase === 'play') sound.clink();
    const mom = game.phase === 'takeover' && game.mom.t > 1.2;
    sound.motor(game.motorOn || mom, Math.min(1, sucked / 10), game.clog > 0, game.flat && !mom);
    renderer.draw(dt);
    hud();
  }

  function pause(p: boolean) {
    if (game.phase !== 'play' && p) return;
    paused = p;
    pointer = null;
    game.release();
    sound.motor(false);
    el.overlay.hidden = !p;
  }

  function stop() {
    cancelAnimationFrame(raf);
    sound.motor(false);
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
    sound.unlock();
    // Doznívající ťuknutí na „Jdu vysávat“ nemá Matýska hned přeskočit.
    if (game.phase === 'intro' && game.kid?.state === 'in' && game.kid.t < 0.5) return;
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
  window.addEventListener('resize', () => {
    renderer.resize();
    if (innerWidth > innerHeight && innerHeight <= 480) pause(true);
  }, on);
  $('sound').onclick = () => {
    const m = cb.toggleMute();
    $('sound').innerHTML = soundIcon(m);
    $('sound').setAttribute('aria-label', m ? TEXT.soundOn : TEXT.soundOff);
  };
  $('pause').onclick = () => pause(true);
  $('resume').onclick = () => pause(false);
  $('quit').onclick = () => (stop(), cb.quit());
  el.submit.onclick = () => game.submit();

  raf = requestAnimationFrame(frame);
}
