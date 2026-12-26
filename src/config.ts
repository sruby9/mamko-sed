/**
 * VŠECHNO, CO SE DÁ LADIT, JE TADY: jména, místnosti, texty, hlášky i body.
 * Po úpravě stačí `npm run build` a nasadit.
 */

export const TITLE = 'Vysávej s Renou';
/** Rozcestník se všemi rodinnými hrami. */
export const HUB_URL = 'https://sruby9.github.io/';

// ───────────────────────── HRÁČI ─────────────────────────
// `id` neměň, jsou pod ním uložené body. `name` a `color` klidně přepiš.
export interface Player {
  id: string;
  name: string;
  color: string;
}
export const PLAYERS: Player[] = [
  { id: 'syn', name: 'Šruby', color: '#2A9D8F' },
  { id: 'dcera', name: 'Mor', color: '#E4572E' },
  { id: 'vnouce', name: 'Matýsek', color: '#F2B134' },
  { id: 'navsteva', name: 'Milda', color: '#7B5EA7' },
];

// ───────────────────────── PRAVIDLA ─────────────────────────
export const RULES = {
  roundSeconds: 60,
  goal: 95, // % čisté podlahy
  vacuumSpeed: 330, // rychlost hlavice (podlaha je široká 360)
  suctionRadius: 21,
  calmStart: 60, // Mamčin klid na začátku (0–100)
  calmDrain: 2.6, // kolik klidu za vteřinu ubere úplně špinavá podlaha
  calmGain: 0.9, // kolik klidu přidá každé vysáté procento
  batteryDrain: 4.6, // % za vteřinu při vysávání
  batteryCharge: 48, // % za vteřinu v nabíječce
  batteryLow: 25,
  sockTaps: 7, // počet ťuknutí na vyčištění ucpané hubice
  cableSlow: 0.35, // zpomalení na kabelu
  hairWeight: 5, // kolik „políček prachu“ váží chomáč chlupů
  crumbWeight: 6,
  dadSpeed: 62,
  dadBumps: 3, // kolikrát do táty drcnout, aby odešel
};

// ───────────────────────── BODY ─────────────────────────
export const SCORING = {
  perCleanPercent: 0.4, // 100 % = 40 bodů
  perStar: 10, // 5 hvězd = 50 bodů
  perSecondLeft: 0.5, // odevzdání před limitem…
  maxTimeBonus: 10, // …nejvýš 10 bodů; perfektní kolo tedy = 100
  failFactor: 0.25, // mamka to dodělala sama: jen zlomek bodů za úklid
  realVacuuming: 1000, // opravdové vysávání = 10× perfektní kolo
};

/**
 * Od jaké čistoty, klidu a časové rezervy (s) je kolik hvězd.
 * Pět je schválně vzácných: skoro dokonale uklidit a stihnout to s předstihem.
 */
export const STARS = [
  { stars: 5, clean: 99, calm: 90, left: 10 },
  { stars: 4, clean: 95, calm: 0, left: 0 },
  { stars: 3, clean: 85, calm: 0, left: 0 },
  { stars: 2, clean: 65, calm: 0, left: 0 },
  { stars: 1, clean: 0, calm: 0, left: 0 },
];

// ───────────────────────── MÍSTNOSTI ─────────────────────────
// Místnost je 360 × 600. Horních 74 je zeď, vlevo nahoře sedí mamka na gauči
// (0–118 × 74–138), vpravo nahoře visí nabíječka. Tahle místa nech volná.
export type FurnitureKind =
  | 'gauc' | 'stolek' | 'tv' | 'kreslo' | 'kytka' | 'knihovna' | 'lampa'
  | 'linka' | 'lednice' | 'jidelnistul' | 'zidle' | 'kos'
  | 'postel' | 'nocnistolek' | 'skrin' | 'puf'
  | 'schody' | 'botnik' | 'lavice' | 'destnik';
export type Furniture =
  | { kind: FurnitureKind; x: number; y: number; w: number; h: number }
  | { kind: FurnitureKind; x: number; y: number; r: number };
export type Point = [number, number];

export interface Room {
  id: string;
  name: string;
  floor: 'parkety' | 'dlazba' | 'koberec' | 'chodbovka';
  wall: string;
  rug?: { x: number; y: number; w: number; h: number; color: string };
  furniture: Furniture[];
  socks: number;
  cable: Point[];
  /** Jak často (s) pes utrousí chomáč. */
  dogHairEvery: number;
  /** Ve které vteřině přijde táta. */
  dadAt: number[];
  /** Kudy táta jde. První a poslední bod jsou dveře dole. */
  dadPath: Point[];
}

export const ROOMS: Room[] = [
  {
    id: 'obyvak',
    name: 'Obývák',
    floor: 'parkety',
    wall: '#8CC5B4',
    rug: { x: 78, y: 236, w: 204, h: 196, color: '#E4572E' },
    furniture: [
      { kind: 'stolek', x: 180, y: 334, r: 38 },
      { kind: 'tv', x: 104, y: 570, w: 130, h: 30 },
      { kind: 'kreslo', x: 0, y: 290, w: 54, h: 66 },
      { kind: 'knihovna', x: 326, y: 220, w: 34, h: 120 },
      { kind: 'kytka', x: 336, y: 560, r: 20 },
      { kind: 'lampa', x: 18, y: 440, r: 15 },
    ],
    socks: 2,
    cable: [[18, 440], [58, 462], [92, 508], [138, 498], [160, 572]],
    dogHairEvery: 1.1,
    dadAt: [25],
    dadPath: [[285, 625], [285, 500], [90, 480], [80, 210], [250, 190], [292, 400], [285, 625]],
  },
  {
    id: 'kuchyn',
    name: 'Kuchyň',
    floor: 'dlazba',
    wall: '#F0B96B',
    furniture: [
      { kind: 'linka', x: 0, y: 196, w: 50, h: 262 },
      { kind: 'lednice', x: 0, y: 458, w: 56, h: 56 },
      { kind: 'jidelnistul', x: 150, y: 290, w: 112, h: 100 },
      { kind: 'zidle', x: 180, y: 278, r: 14 },
      { kind: 'zidle', x: 232, y: 278, r: 14 },
      { kind: 'zidle', x: 180, y: 402, r: 14 },
      { kind: 'zidle', x: 232, y: 402, r: 14 },
      { kind: 'kos', x: 340, y: 580, r: 18 },
    ],
    socks: 1,
    cable: [[360, 446], [318, 470], [250, 458], [196, 500], [120, 486]],
    dogHairEvery: 1.1,
    dadAt: [20],
    dadPath: [[230, 625], [250, 520], [100, 470], [100, 200], [310, 210], [312, 430], [230, 625]],
  },
  {
    id: 'loznice',
    name: 'Ložnice',
    floor: 'koberec',
    wall: '#9FB4DE',
    furniture: [
      { kind: 'postel', x: 192, y: 244, w: 168, h: 160 },
      { kind: 'nocnistolek', x: 324, y: 404, w: 36, h: 36 },
      { kind: 'skrin', x: 0, y: 300, w: 46, h: 160 },
      { kind: 'puf', x: 120, y: 530, r: 22 },
    ],
    socks: 4,
    cable: [[342, 440], [300, 462], [240, 448], [196, 480], [150, 440]],
    dogHairEvery: 1.3,
    dadAt: [28],
    dadPath: [[290, 625], [280, 500], [120, 470], [110, 200], [280, 180], [140, 260], [120, 430], [290, 625]],
  },
  {
    id: 'chodba',
    name: 'Chodba',
    floor: 'chodbovka',
    wall: '#D98C7A',
    furniture: [
      { kind: 'schody', x: 0, y: 240, w: 96, h: 360 },
      { kind: 'botnik', x: 314, y: 200, w: 46, h: 124 },
      { kind: 'destnik', x: 338, y: 350, r: 15 },
      { kind: 'lavice', x: 314, y: 440, w: 46, h: 110 },
    ],
    socks: 2,
    cable: [[96, 330], [140, 352], [200, 330], [260, 372], [360, 392]],
    dogHairEvery: 0.9,
    dadAt: [14, 38], // chodbou se chodí, takže dvakrát
    dadPath: [[205, 625], [220, 470], [140, 330], [220, 190], [270, 400], [205, 625]],
  },
];

// ───────────────────────── MAMČINY HLÁŠKY ─────────────────────────
// Během jednoho kola se žádná neopakuje. Ideálně do 60 znaků, ať se vejdou.
export const QUIPS = {
  start: [
    'Kafe mám, můžete začít.',
    'Já dneska jen sedím. Prý.',
    'Tak ukaž, co umíš.',
    'Sedím. Zatím.',
    'Slyšeli jste. Je tu bordel.',
    'Matýsek to vidí. A je mu sotva po kolena.',
    'Po kom má ten postřeh? Po mně.',
  ],
  general: [
    'Já nic neříkám.',
    'A pod gaučem?',
    'Já jen koukám.',
    'Rohy, zlatíčko. Rohy.',
    'A lišty? Lišty taky.',
    'Odsud vidím všechno.',
    'Nevšímejte si mě, já relaxuju.',
    'To kafe je dneska výborné.',
    'Já bych to vzala od okna. Ale nic.',
    'Není to závod. Teda je, ale stejně.',
    'Dělej, jako bych tu nebyla.',
    'Víš, kolikrát jsem tohle vysála? Já taky ne.',
  ],
  bad: [
    'To je vysáto? To je rozprášeno.',
    'Mně už cuká ruka.',
    'Jsem klidná. Úplně klidná.',
    'Já tam odsud vidím drobek.',
    'Držte mě na tom gauči.',
    'Dýchám. Zhluboka.',
    'Kde máme druhý vysavač? Jen se ptám.',
    'Tomuhle ty říkáš čára?',
  ],
  good: [
    'No vida, ono to jde.',
    'Po kom to asi máš. Po mně.',
    'Já snad dopiju kafe teplé!',
    'Tohle si vyfotím pro tetu.',
    'Hele, ono se to leskne.',
    'Tak takhle vypadá volno?',
  ],
  goal: [
    'Tady by se dalo jíst ze země.',
    'To je skoro jako ode mě. Skoro.',
    'Jsem dojatá. Ale rohy zkontroluju.',
  ],
  idle: [
    'Samo se to nevysaje. Já to zkoušela.',
    'Copak, došel dech?',
    'Pauzu tu mám dneska já.',
  ],
  battery: [
    'Dochází šťáva. Mně nikdy.',
    'Nabíječka je na zdi. Vpravo.',
    'Mrkni na baterku, zlatíčko.',
  ],
  empty: [
    'Vybito? To já byla v pondělí taky.',
    'Já na nabíječku nikdy nemusela.',
  ],
  sock: [
    'Ponožka! Tu hledám od úterý.',
    'A ta druhá je kde?',
    'Koš na prádlo je hned vedle.',
    'Už vím, kam mizí ponožky.',
  ],
  cable: [
    'Kabel se nepřejíždí, kabel se zvedá.',
    'Pozor na kabel!',
    'Ten kabel tam má být. Asi.',
  ],
  dog: [
    'Z těch chlupů by byl druhý pes.',
    'On za to nemůže. Podívej na ty oči.',
    'Pes pomáhá. Přidává.',
    'Líná jen dvakrát do roka. Vždy půl roku.',
  ],
  dad: [
    'Boty! BOTY!',
    'Já ho mám ráda. Opakuju si to.',
    'Nad talířem, prosím tě!',
    'Třicet let mu říkám: zouvat.',
  ],
  dadGone: [
    'Happy je pryč. Drobky zůstaly.',
    'Vidíš, takhle se na něj musí.',
  ],
  hurry: [
    'Deset vteřin. Já jen že jdu na inspekci.',
    'Už si navlékám rukavici.',
  ],
};
export type Situation = keyof typeof QUIPS;

export const TAKEOVER_LINE = 'Ukaž, já to udělám sama.';

/** Matýsek na začátku kola ukáže na bordel a řekne si své. */
export const KID_LINE = 'Trrrž!';

/** Tátovy hlášky (bublina u táty). */
export const DAD_LINES = {
  enter: ['Já jen projdu!', 'Nevšímejte si mě.', 'Kde máme hořčici?'],
  bump: ['Vždyť mám čisté boty!', 'Au! To je rohlík!', 'Už jdu, už jdu!', 'Jen tři kroky!'],
};

/** Verdikt po inspekci bílou rukavicí, podle hvězd. */
export const VERDICTS: Record<number, string[]> = {
  5: ['Rukavice je bílá. Já… já nemám slov.', 'Čisto. Zapište si datum.'],
  4: [
    'Krásné! Pátou dám, až to stihneš o 10 vteřin dřív.',
    'Skoro dokonalé. Pátá hvězda je za čisto s předstihem.',
  ],
  3: ['Snaha byla. Prach taky.', 'Na návštěvu dobrý. Na tetu ne.'],
  2: ['Rukavice byla bílá. Byla.', 'Uprostřed krásné. A kolem?'],
  1: ['To prostě někdo přerovnal prach.', 'Příště to zkus i se zapnutým vysavačem.'],
};
export const FAIL_VERDICTS = [
  'Hotovo za tři vteřiny. Zase sedím.',
  'Vidíš? Takhle. Ale snaha se cení.',
];

// ───────────────────────── TEXTY ─────────────────────────
export const TEXT = {
  tagline: 'Dneska vysáváme my.',
  who: 'Kdo vysává?',
  where: 'Kde?',
  play: 'Jdu vysávat',
  time: 'Čas',
  clean: 'Čisto',
  calm: 'Renin klid',
  battery: 'Baterie',
  dragHint: 'Táhni prstem a vysávej',
  chargeHint: 'Dobij mě!',
  clogged: 'Ucpáno! Ťukej!',
  boss: 'Pozor, Happy v botách!',
  bossHint: 'Drcni do něj vysavačem!',
  bossGone: 'Happy vyhnán!',
  goalReached: '95 %! Teď to udržet',
  submit: 'Mami, hotovo!',
  paused: 'Pauza',
  pausedText: 'Rena zatím usrkává kafe.',
  resume: 'Pokračovat',
  giveUp: 'Zpátky domů',
  inspection: 'Inspekce bílou rukavicí',
  failTitle: 'Rena vstala',
  points: 'bodů',
  cleanResult: 'čisté podlahy',
  calmResult: 'Renin klid',
  newBest: 'Osobní rekord!',
  again: 'Ještě jednou',
  home: 'Domů',
  allGames: 'Všechny hry',
  share: 'Pochlubit se',
  copied: 'Zkopírováno. Vlož to do rodinného chatu.',
  leaderboard: 'Žebříček',
  week: 'Týden',
  total: 'Celkem',
  bestRound: 'nejlepší kolo',
  realCount: 'doopravdy',
  goldenTitle: 'Zlatá hubice',
  goldenNow: 'tento týden vede',
  goldenEmpty: 'Zatím bez majitele. Stačí vysát jednu místnost.',
  goldenLast: 'Minulý týden:',
  onDevice: 'Body se počítají na tomto zařízení. Nový týden začíná v pondělí.',
  realButton: 'Vysál/a jsem doopravdy',
  realTitle: 'Opravdové vysávání',
  realIntro: 'Skutečný vysavač, skutečný prach. A desetkrát víc bodů než za perfektní kolo.',
  realWhere: 'Co je vysáto?',
  pledge: 'Čestné mamčino',
  pledgeText: 'Vysáto i v rozích a pod gaučem.',
  confirm: 'Připsat body',
  back: 'Zpátky',
  soundOn: 'Zapnout zvuk',
  soundOff: 'Vypnout zvuk',
  rotate: 'Otoč mobil na výšku. Rena je taky na výšku.',
};

/** 1 bod, 2 body, 5 bodů */
export const pointsWord = (n: number) => (n === 1 ? 'bod' : n >= 2 && n <= 4 ? 'body' : 'bodů');

/** Co mamka řekne na opravdové vysávání. */
export const REAL_PRAISE = [
  'Doopravdy? Já si asi sednu. Aha, už sedím.',
  'Tohle je hezčí než kytka.',
  'Slyšela jsem to až sem. Krásná hudba.',
  'A já dopila kafe teplé. Děkuju.',
];

// ───────────────────────── SDÍLENÍ ─────────────────────────
// Zástupky: {jmeno} {mistnost} {cisto} {hvezdy} {body} {verdikt}
export const SHARE = {
  round: [
    '{jmeno} dnes vysává za Renu. {mistnost}: {cisto} % čisto, {hvezdy}\nRena: „{verdikt}“',
    'Hlášení z baráku: {mistnost} na {cisto} %, {hvezdy} a {body} pro hráče {jmeno}.\nRena: „{verdikt}“ Kdo dá víc?',
  ],
  fail: [
    '{mistnost}: {cisto} % a Rena vstala z gauče. {jmeno} se moc omlouvá.\nRena: „Ukaž, já to udělám sama.“',
  ],
  real: [
    'POZOR, TOHLE NENÍ HRA. {jmeno} má DOOPRAVDY vysáto: {mistnost}. Čestné mamčino! +{body}\nRena: „{verdikt}“',
  ],
};
