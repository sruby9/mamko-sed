import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import '@fontsource/baloo-2/latin-ext-600.css';
import '@fontsource/baloo-2/latin-ext-700.css';
import '@fontsource/baloo-2/latin-ext-800.css';
import './style.css';
import { FAIL_VERDICTS, ROOMS, TEXT, TITLE, VERDICTS } from './config';
import { play } from './play';
import { pointsFor, starsFor } from './scoring';

const app = document.getElementById('app')!;

function home() {
  app.innerHTML = `<main class="screen" style="justify-content:center"><h1>${TITLE}</h1><p class="tagline">${TEXT.tagline}</p>
    <button class="btn primary" id="go">${TEXT.play}</button></main>`;
  app.querySelector<HTMLButtonElement>('#go')!.onclick = start;
}

function start() {
  play(app, ROOMS[0], {
    quit: home,
    end(r) {
      const v = r.failed ? FAIL_VERDICTS : VERDICTS[starsFor(r)];
      app.innerHTML = `<main class="screen result"><div class="panel"><h2>${r.failed ? TEXT.failTitle : TEXT.inspection}</h2>
        <p class="verdict">${v[Math.floor(Math.random() * v.length)]}</p>
        <p class="score">${pointsFor(r)} <small>${TEXT.points}</small></p>${starsFor(r)}/5, ${Math.floor(r.clean)} %</div>
        <button class="btn primary" id="go">${TEXT.again}</button></main>`;
      app.querySelector<HTMLButtonElement>('#go')!.onclick = start;
    },
  });
}

void document.fonts.load('700 16px "Baloo 2"', 'ěšč').finally(home);
