import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/baloo-2/latin-ext-600.css';
import '@fontsource/baloo-2/latin-ext-700.css';
import '@fontsource/baloo-2/latin-ext-800.css';
import './style.css';
import { Sound } from './audio';
import {
  FAIL_VERDICTS, HUB_URL, PLAYERS, pointsWord, REAL_PRAISE, ROOMS, SCORING, SHARE, TEXT, TITLE, VERDICTS, type Room,
} from './config';
import { avatarSvg, drawCouch, drawFurniture, drawMom, drawRoomBase, drawVacuum, drawWall, INK } from './draw';
import { H, W } from './game';
import { play, soundIcon } from './play';
import { pointsFor, starsFor, type RoundResult } from './scoring';
import { fill, share } from './share';
import { createStore } from './storage';

const app = document.getElementById('app')!;
const store = createStore();
const sound = new Sound(store.data.muted);
const ids = PLAYERS.map((p) => p.id);

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector<T>(sel)!;
const any = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
const player = () => PLAYERS.find((p) => p.id === store.data.player) ?? PLAYERS[0];
const room = () => ROOMS.find((r) => r.id === store.data.room) ?? ROOMS[0];
const nameOf = (id: string) => PLAYERS.find((p) => p.id === id)?.name ?? id;
const nf = (n: number) => n.toLocaleString('cs-CZ');
const pts = (n: number) => `${nf(n)} ${pointsWord(n)}`;

const NOZZLE = `<svg viewBox="0 0 64 48" aria-hidden="true" stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M32 26 44 4" stroke-width="9"/><path d="M32 26 44 4" stroke="#FFE59A" stroke-width="4"/><path d="M8 42q0-14 14-15h20q14 1 14 15z" fill="#FFD447"/><path d="M14 36h36" stroke="#fff"/></svg>`;
const star = (on: boolean) =>
  `<svg viewBox="0 0 40 40" class="star ${on ? 'on' : ''}" aria-hidden="true"><path d="m20 3 5.2 11 12 1.5-8.9 8.3 2.3 11.9L20 29.8 9.4 35.7l2.3-11.9L2.8 15.5l12-1.5z" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;

function toast(text: string) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 3000);
}

async function doShare(text: string) {
  if ((await share(text)) === 'copied') toast(TEXT.copied);
}

/** Malé plátno s mamkou; animuje se, dokud je na obrazovce. */
function momCanvas(cv: HTMLCanvasElement, pose: 'sit' | 'stand', calm: number) {
  const w = 180;
  const h = 132;
  const dpr = Math.min(devicePixelRatio || 1, 3);
  cv.width = w * dpr;
  cv.height = h * dpr;
  const c = cv.getContext('2d')!;
  const loop = (ms: number) => {
    if (!cv.isConnected) return;
    const t = ms / 1000;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    if (pose === 'sit') {
      drawCouch(c, 31, 62);
      drawMom(c, 90, 52, { calm, t, pose });
    } else {
      const x = 80 + Math.sin(t * 1.6) * 22;
      drawVacuum(c, x + 38, 118, 0, x + 27, 72, { on: true, battery: 100, t, color: '#FFD447' });
      drawMom(c, x, 46, { calm, t, pose });
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function thumb(cv: HTMLCanvasElement, r: Room) {
  const k = 0.5;
  cv.width = W * k;
  cv.height = H * k;
  const c = cv.getContext('2d')!;
  c.scale(k, k);
  drawRoomBase(c, r);
  drawWall(c, r);
  drawCouch(c, 0, 74);
  r.furniture.forEach((f) => drawFurniture(c, f));
}

const playersHtml = () => `<div class="players" role="radiogroup" aria-label="${TEXT.who}">${PLAYERS.map(
  (p) => `<button class="player" role="radio" aria-checked="${p === player()}" data-player="${p.id}">${avatarSvg(p)}<span>${p.name}</span></button>`,
).join('')}</div>`;
const roomsHtml = () => `<div class="rooms" role="radiogroup" aria-label="${TEXT.where}">${ROOMS.map(
  (r) => `<button class="room" role="radio" aria-checked="${r === room()}" data-room="${r.id}"><canvas></canvas><span>${r.name}</span></button>`,
).join('')}</div>`;

function bindPickers() {
  const group = (sel: string, key: 'player' | 'room') => {
    const btns = [...app.querySelectorAll<HTMLButtonElement>(sel)];
    for (const b of btns)
      b.onclick = () => {
        store.data[key] = b.dataset[key]!;
        store.save();
        btns.forEach((o) => o.setAttribute('aria-checked', String(o === b)));
      };
  };
  group('[data-player]', 'player');
  group('[data-room]', 'room');
  for (const r of ROOMS) thumb($<HTMLCanvasElement>(`[data-room="${r.id}"] canvas`), r);
}

function toggleMute(): boolean {
  store.data.muted = !store.data.muted;
  store.save();
  sound.unlock();
  sound.setMuted(store.data.muted);
  return store.data.muted;
}

// ───────────────────────── domů ─────────────────────────
function home() {
  const gold = store.golden(ids);
  app.innerHTML = `
    <main class="screen home">
      <a class="icon-btn corner left" href="${HUB_URL}" aria-label="${TEXT.allGames}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M5.5 10v10h13V10M10 20v-6h4v6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
      <button class="icon-btn corner" id="sound" aria-label="${store.data.muted ? TEXT.soundOn : TEXT.soundOff}">${soundIcon(store.data.muted)}</button>
      <header><canvas class="mom"></canvas><h1>${TITLE}</h1><p class="tagline">${TEXT.tagline}</p></header>
      <section class="panel">
        <h2>${TEXT.who}</h2>${playersHtml()}
        <h2 class="gap">${TEXT.where}</h2>${roomsHtml()}
      </section>
      <button class="btn primary" id="go">${TEXT.play}</button>
      <div class="pair">
        <button class="btn gold" id="real">${TEXT.realButton}</button>
        <button class="btn" id="board">${TEXT.leaderboard}${gold ? `<small>${TEXT.goldenTitle}: ${nameOf(gold)}</small>` : ''}</button>
      </div>
    </main>`;
  momCanvas($<HTMLCanvasElement>('.mom'), 'sit', 70);
  bindPickers();
  $('#sound').onclick = () => {
    const m = toggleMute();
    $('#sound').innerHTML = soundIcon(m);
    $('#sound').setAttribute('aria-label', m ? TEXT.soundOn : TEXT.soundOff);
  };
  $('#go').onclick = round;
  $('#real').onclick = realVacuuming;
  $('#board').onclick = board;
}

// ───────────────────────── kolo ─────────────────────────
function round() {
  sound.unlock();
  play(app, room(), player(), sound, { quit: home, end: result, muted: () => store.data.muted, toggleMute });
}

function result(r: RoundResult) {
  const n = starsFor(r);
  const points = pointsFor(r);
  const verdict = any(r.failed ? FAIL_VERDICTS : VERDICTS[n]);
  const record = store.add(player().id, points, false);
  const clean = Math.floor(r.clean);
  // Čím méně hvězd, tím černější rukavice.
  const smudge = [0, 1, 0.8, 0.5, 0.22, 0][n];
  app.innerHTML = `
    <main class="screen result">
      <div class="panel">
        <h2>${r.failed ? TEXT.failTitle : TEXT.inspection}</h2>
        ${
          r.failed
            ? '<canvas class="mom"></canvas>'
            : `<svg class="glove" viewBox="0 0 300 120" aria-hidden="true">
          <rect x="10" y="92" width="280" height="20" rx="5" fill="#C98B4E" stroke="${INK}" stroke-width="2.5"/>
          <rect class="shelf-dust" x="14" y="87" width="272" height="6" rx="3" fill="#8d8079" opacity="${smudge}"/>
          <g class="hand"><g stroke="${INK}" stroke-width="2.5" stroke-linejoin="round" fill="#fff">
            <path d="M44 6h34v22H44z" fill="#F2B134"/><rect x="40" y="24" width="42" height="13" rx="6"/>
            <path d="M42 36q-6 14-2 26v22q0 6 5.5 6t5.5-6V66v20q0 6 5.5 6t5.5-6V66v18q0 6 5.5 6t5.5-6V64l6 8q5 6 9 2 4-4 0-9L82 36z"/></g>
            <g class="smudge" fill="#5d504c" style="--s:${smudge}"><circle cx="45.5" cy="83" r="5"/><circle cx="56.5" cy="85" r="5"/><circle cx="67.5" cy="83" r="5"/><circle cx="56" cy="70" r="4" opacity=".5"/></g></g>
        </svg>`
        }
        <div class="stars" role="img" aria-label="${n} z 5 hvězdiček">${[1, 2, 3, 4, 5].map((i) => star(i <= n)).join('')}</div>
        <p class="verdict">„${verdict}“</p>
        <p class="score">+${points} <small>${pointsWord(points)}</small></p>
        ${record ? `<p class="record">${TEXT.newBest}</p>` : ''}
        <div class="facts"><span><b>${clean} %</b>${TEXT.cleanResult}</span><span><b>${Math.round(r.calm)} %</b>${TEXT.calmResult}</span></div>
      </div>
      <button class="btn primary" id="again">${TEXT.again}</button>
      <div class="pair"><button class="btn gold" id="share">${TEXT.share}</button><button class="btn" id="home">${TEXT.home}</button></div>
    </main>`;
  if (r.failed) momCanvas($<HTMLCanvasElement>('.mom'), 'stand', 95);
  const host = $('.result');
  const base = r.failed ? 300 : 1500;
  app.querySelectorAll('.star').forEach((s, i) =>
    setTimeout(() => {
      if (!host.isConnected) return;
      s.classList.add('in');
      if (i < n) sound.star(i);
    }, base + i * 260),
  );
  $('#again').onclick = round;
  $('#home').onclick = home;
  $('#share').onclick = () =>
    doShare(
      fill(any(r.failed ? SHARE.fail : SHARE.round), {
        jmeno: player().name, mistnost: room().name, cisto: String(clean), hvezdy: '⭐'.repeat(n), body: pts(points), verdikt: verdict,
      }),
    );
}

// ───────────────────────── opravdové vysávání ─────────────────────────
function realVacuuming() {
  app.innerHTML = `
    <main class="screen">
      <h1 class="small">${TEXT.realTitle}</h1>
      <p class="tagline">${TEXT.realIntro}</p>
      <section class="panel">
        <h2>${TEXT.who}</h2>${playersHtml()}
        <h2 class="gap">${TEXT.realWhere}</h2>${roomsHtml()}
        <label class="pledge"><input type="checkbox" id="pledge" /><span><b>${TEXT.pledge}</b>${TEXT.pledgeText}</span></label>
      </section>
      <button class="btn primary" id="ok" disabled>${TEXT.confirm} (+${nf(SCORING.realVacuuming)})</button>
      <button class="btn" id="home">${TEXT.back}</button>
    </main>`;
  bindPickers();
  const ok = $<HTMLButtonElement>('#ok');
  $<HTMLInputElement>('#pledge').onchange = (e) => (ok.disabled = !(e.target as HTMLInputElement).checked);
  $('#home').onclick = home;
  ok.onclick = () => {
    store.add(player().id, SCORING.realVacuuming, true);
    sound.unlock();
    sound.fanfare();
    realDone();
  };
}

function realDone() {
  const verdict = any(REAL_PRAISE);
  app.innerHTML = `
    <main class="screen result">
      <div class="panel">
        <canvas class="mom"></canvas>
        <p class="verdict">„${verdict}“</p>
        <p class="score">+${nf(SCORING.realVacuuming)} <small>${pointsWord(SCORING.realVacuuming)}</small></p>
        <p class="who">${player().name}, ${room().name}</p>
      </div>
      <button class="btn primary" id="share">${TEXT.share}</button>
      <div class="pair"><button class="btn gold" id="board">${TEXT.leaderboard}</button><button class="btn" id="home">${TEXT.home}</button></div>
    </main>`;
  momCanvas($<HTMLCanvasElement>('.mom'), 'sit', 100);
  $('#home').onclick = home;
  $('#board').onclick = board;
  $('#share').onclick = () =>
    doShare(fill(any(SHARE.real), { jmeno: player().name, mistnost: room().name, body: pts(SCORING.realVacuuming), verdikt: verdict }));
}

// ───────────────────────── žebříček ─────────────────────────
function board() {
  const gold = store.golden(ids);
  const last = store.golden(ids, new Date(), -1);
  app.innerHTML = `
    <main class="screen">
      <h1 class="small">${TEXT.leaderboard}</h1>
      <section class="panel golden">${NOZZLE}<div><h2>${TEXT.goldenTitle}</h2><p>${
        gold ? `<b>${nameOf(gold)}</b> ${TEXT.goldenNow}` : TEXT.goldenEmpty
      }</p>${last ? `<p class="last">${TEXT.goldenLast} ${nameOf(last)}</p>` : ''}</div></section>
      <section class="panel"><table><thead><tr><th></th><th></th><th>${TEXT.week}</th><th>${TEXT.total}</th></tr></thead><tbody>${store
        .table(ids)
        .map((r) => {
          const p = PLAYERS.find((q) => q.id === r.id)!;
          return `<tr><td class="ava">${avatarSvg(p)}</td><td><b>${p.name}</b><small>${TEXT.bestRound} ${r.best}<br />${TEXT.realCount} ${r.real}×</small></td><td class="n">${nf(r.week)}</td><td class="n dim">${nf(r.total)}</td></tr>`;
        })
        .join('')}</tbody></table></section>
      <p class="note">${TEXT.onDevice}</p>
      <button class="btn primary" id="home">${TEXT.back}</button>
    </main>`;
  $('#home').onclick = home;
}

// ───────────────────────── start ─────────────────────────
document.title = TITLE;
document.body.insertAdjacentHTML('beforeend', `<div class="rotate">${TEXT.rotate}</div>`);
// Text na plátně potřebuje písmo načtené předem.
void Promise.all(['600', '700', '800'].map((w) => document.fonts.load(`${w} 16px "Baloo 2"`, 'aěščř'))).finally(home);
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').catch(() => {});
}
