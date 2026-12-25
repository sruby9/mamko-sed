# Mamko, seď!

Rodinná mobilní hra. Mamka pořád vysává barák, tak dneska vysáváme my. Ona sedí na gauči,
pije kafe a **nic neříká**.

Běží celá v prohlížeči: žádný server, žádné přihlášení. Body se ukládají v telefonu.

## Spuštění

Potřebuješ [Node.js](https://nodejs.org) 22 nebo novější.

```bash
npm install
npm run dev       # vývoj; vypíše i adresu pro mobil na stejné Wi-Fi
npm test          # testy pravidel, hlášek a ukládání
npm run build     # hotový web do složky dist/
npm run preview   # vyzkoušení hotového webu
```

Instalace na plochu a hraní bez signálu fungují až z HTTPS adresy, tedy po nasazení.

## Co kde upravit

Skoro všechno je v jednom souboru: [`src/config.ts`](src/config.ts).

| Chci změnit | Hledej |
| --- | --- |
| jména a barvy hráčů | `PLAYERS` (pole `id` neměň, jsou pod ním uložené body) |
| délku kola, cíl, baterii, ťukání, klid | `RULES` |
| body a hvězdičky | `SCORING`, `STARS` |
| místnosti, nábytek, trasu táty | `ROOMS` |
| mamčiny hlášky | `QUIPS` (do 60 znaků) |
| verdikty, sdílení, popisky | `VERDICTS`, `SHARE`, `TEXT` |

Po změně spusť `npm test`. Pohlídá, že hlášky nejsou dvakrát, že všechen prach jde vysát,
že táta neprochází skříní a že se 95 % dá opravdu stihnout.

**Pozor na jména:** repozitář je soukromý, ale nasazenou hru i se jmény uvidí každý, kdo má odkaz.

## Nasazení zdarma

### Jednorázově: Netlify Drop

1. `npm run build`
2. Otevři <https://app.netlify.com/drop> a přetáhni tam složku `dist`.
3. Přihlas se (zdarma), ať web nezmizí, a pošli odkaz do rodinného chatu.

### S automatickou aktualizací: Cloudflare Pages

Propoj repozitář na <https://pages.cloudflare.com> a nastav:

- Production branch: `main`
- Build command: `npm run build`
- Output directory: `dist`

Každý push se pak sám nasadí. Hra používá relativní cesty, takže funguje i v podsložce,
například na GitHub Pages.

### Přidání na plochu

- **iPhone (Safari):** Sdílet → Přidat na plochu
- **Android (Chrome):** nabídka ⋮ → Přidat na plochu / Instalovat

Po nové verzi hru jednou zavři a znovu otevři.

## Dobré vědět

- Body patří jednomu telefonu a jedné adrese webu. Smazání dat prohlížeče smaže i je.
- Na iPhonu může Safari data webu po týdnu bez návštěvy smazat. Hraj proto z ikony na ploše;
  ta má vlastní úložiště, takže ji přidej hned na začátku.
- iPhone v tichém režimu může zvuk hry ztlumit.

## Struktura

- `src/config.ts`: texty, jména, místnosti, body
- `src/game.ts`: herní logika bez vykreslování (testovatelná)
- `src/render.ts`, `src/draw.ts`: kreslení na canvas
- `src/play.ts`: obrazovka kola, dotyky, HUD
- `src/main.ts`: ostatní obrazovky
- `src/audio.ts`, `src/storage.ts`, `src/share.ts`: zvuk, ukládání, sdílení
- `src/sw.template.js`: offline režim
