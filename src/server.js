import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { seedBooks, seedCollections } from "./seed.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const publicDir = path.join(rootDir, "public");

const port = Number(process.env.PORT || 3002);
const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(rootDir, "data");
const dbPath = path.join(dataDir, "library.json");
const cookieName = "lumi_session";
const sessionDays = 7;
const maxJsonBytes = 12 * 1024 * 1024;
const passwordIterations = 120000;

let db = null;
let saveQueue = Promise.resolve();

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml; charset=utf-8",
  ".ico": "image/x-icon"
};

const sampleBooks = [
  {
    id: crypto.randomUUID(),
    title: "Тихий сад",
    author: "Lumi Editorial",
    category: "Проза",
    summary:
      "Камерная история о доме у воды, где старые письма помогают героине вернуть себе спокойствие.",
    coverUrl: "",
    accent: "#0a84ff",
    createdAt: new Date().toISOString(),
    createdBy: "system",
    content: [
      "Утро пришло без спешки. Ветер едва касался воды, и сад за домом казался собранным из тонких зеленых стекол. Марина открыла окно, поставила на подоконник чашку кофе и впервые за долгое время не стала проверять телефон.",
      "На письменном столе лежала коробка с письмами. Их перевязали шелковой лентой, давно выцветшей на сгибах. Каждое письмо пахло бумагой, солнцем и чем-то еще, что невозможно было назвать одним словом.",
      "Она читала медленно, будто училась заново слышать тишину. В этих строках не было больших обещаний. Только маленькие доказательства жизни: дождь в июне, яблоки на кухне, голос соседки за изгородью.",
      "К полудню сад стал светлее. Марина вынесла кресло под грушу и поняла, что возвращение иногда не требует дороги. Иногда достаточно открыть старое письмо и позволить дому снова произнести твое имя.",
      "Вечером она зажгла лампу и написала ответ. Не тем, кто давно ушел, а себе самой. Почерк сначала дрожал, затем стал ровным. За окном темнела вода, и город на другом берегу включал огни один за другим."
    ].join("\n\n")
  },
  {
    id: crypto.randomUUID(),
    title: "Маршрут без карты",
    author: "Lumi Editorial",
    category: "Путешествия",
    summary:
      "Небольшой путевой дневник о северном поезде, случайных городах и людях, которые меняют план лучше навигатора.",
    coverUrl: "",
    accent: "#30d158",
    createdAt: new Date(Date.now() - 3600 * 1000).toISOString(),
    createdBy: "system",
    content: [
      "Поезд уходил в шесть десять, и вокзал еще не успел проснуться окончательно. На табло мерцали города, похожие на чужие пароли. Илья купил чай в бумажном стакане и сел у окна, не открывая карту.",
      "Он обещал себе ехать туда, где захочется выйти. Первый день прошел в ровном стуке колес. Второй принес станцию с коротким названием, деревянный мост и женщину в красном пальто, которая спросила, не ищет ли он гостиницу.",
      "Гостиница оказалась бывшей школой. В коридоре пахло мелом и свежей краской. Хозяин рассказывал о реке так, будто она была членом семьи: капризная весной, щедрая летом и совершенно честная осенью.",
      "Илья остался на три дня. Он ходил вдоль берега, пил крепкий чай, записывал разговоры и все никак не мог объяснить, почему незнакомый город быстро стал понятным. Возможно, потому что никто не требовал от него готового ответа.",
      "Когда поезд пришел снова, карта в телефоне так и осталась закрытой. Впереди было еще несколько станций, несколько случайных улиц и странное удовольствие жить не по маршруту, а по вниманию."
    ].join("\n\n")
  },
  {
    id: crypto.randomUUID(),
    title: "Свет в мастерской",
    author: "Lumi Editorial",
    category: "Нон-фикшн",
    summary:
      "Эссе о творческой дисциплине, тихой работе и привычках, которые помогают доводить идеи до формы.",
    coverUrl: "",
    accent: "#ff9f0a",
    createdAt: new Date(Date.now() - 7200 * 1000).toISOString(),
    createdBy: "system",
    content: [
      "Мастерская редко похожа на вдохновение. Чаще она выглядит как стол, на котором осталось место только для локтей, лампа с теплым кругом света и список дел, написанный слишком крупно.",
      "Но именно в таких условиях идея перестает быть туманом. Ей дают время, бумагу, сопротивление материала и право быть несовершенной в первые часы. Дисциплина не делает работу холодной. Она сохраняет для нее пространство.",
      "Полезная привычка начинается с малого движения: открыть документ, наточить карандаш, положить рядом книгу, выключить лишний звук. Через несколько минут тело понимает сигнал раньше головы.",
      "Творческая работа редко вознаграждает немедленно. Зато она накапливает доверие к собственному вниманию. День за днем становится ясно: форма появляется не потому, что момент идеален, а потому, что ты снова сел к столу.",
      "Когда вечером лампа гаснет, важен не масштаб сделанного. Важнее, что мысль получила продолжение. Завтра она вернется уже не пустой, а с краем, за который можно взяться."
    ].join("\n\n")
  }
];

function nowIso() {
  return new Date().toISOString();
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto
    .pbkdf2Sync(password, salt, passwordIterations, 32, "sha256")
    .toString("hex");
  return `pbkdf2$${passwordIterations}$${salt}$${hash}`;
}

function verifyPassword(password, storedHash) {
  const [scheme, iterations, salt, hash] = String(storedHash || "").split("$");
  if (scheme !== "pbkdf2" || !iterations || !salt || !hash) return false;
  const candidate = crypto
    .pbkdf2Sync(password, salt, Number(iterations), 32, "sha256")
    .toString("hex");
  const left = Buffer.from(hash, "hex");
  const right = Buffer.from(candidate, "hex");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

function bookStats(content) {
  const words = String(content || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return {
    words,
    minutes: Math.max(1, Math.ceil(words / 220)),
    pages: Math.max(1, Math.ceil(words / 300))
  };
}

function generatedCoverPath(book) {
  const key = encodeURIComponent(book.seedKey || book.id);
  return `/generated-covers/${key}.svg`;
}

function publicBook(book, includeContent = false) {
  const base = {
    id: book.id,
    seedKey: book.seedKey,
    title: book.title,
    author: book.author,
    category: book.category,
    summary: book.summary,
    coverUrl: book.coverUrl || generatedCoverPath(book),
    accent: book.accent,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt || book.createdAt,
    stats: bookStats(book.content)
  };
  if (includeContent) base.content = book.content;
  return base;
}

function escapeXml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    const map = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&apos;"
    };
    return map[char];
  });
}

function coverLines(title) {
  const words = String(title || "Книга").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > 15 && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function coverMotifSvg(book, accent) {
  const key = book.seedKey || "";
  const common = 'stroke="#fff8ec" stroke-linecap="round" stroke-linejoin="round"';
  const dark = 'stroke="#172033" stroke-linecap="round" stroke-linejoin="round"';

  if (key === "pushkin-captains-daughter") {
    return `
  <g filter="url(#shadow)">
    <path d="M125 560V328h90v-74h78v74h120v-74h78v74h90v232z" fill="#fff8ec" opacity="0.94"/>
    <path d="M168 560V392h370v168" fill="${accent}" opacity="0.34"/>
    <path d="M125 328h90v-74h78v74h120v-74h78v74h90" fill="none" ${dark} stroke-opacity="0.28" stroke-width="14"/>
    <path d="M248 560V448c0-34 26-62 58-62s58 28 58 62v112" fill="#172033" opacity="0.42"/>
    <path d="M476 255v-96l86 30-86 30" fill="#fff8ec" opacity="0.92"/>
  </g>`;
  }

  if (key === "pushkin-dubrovsky") {
    return `
  <g filter="url(#shadow)">
    <path d="M126 572c76-94 139-147 203-160 74-15 132 31 265-64-44 104-104 176-181 216-82 43-172 42-287 8z" fill="#fff8ec" opacity="0.9"/>
    <path d="M184 535c91-59 164-85 246-108" fill="none" ${dark} stroke-opacity="0.32" stroke-width="14"/>
    <path d="M194 318l308 226" fill="none" ${common} stroke-width="20"/>
    <path d="M466 278l70 52-42 57-70-52z" fill="#172033" opacity="0.44"/>
  </g>`;
  }

  if (key === "pushkin-belkin") {
    return `
  <g filter="url(#shadow)">
    <rect x="146" y="254" width="344" height="258" rx="24" fill="#fff8ec" opacity="0.94"/>
    <path d="M180 318h276M180 378h228M180 438h258" fill="none" ${dark} stroke-opacity="0.22" stroke-width="14"/>
    <path d="M466 544c57-73 86-150 88-230" fill="none" ${common} stroke-width="18"/>
    <path d="M511 319c-34-16-62-14-86 5 27 4 48 20 63 48" fill="#fff8ec" opacity="0.82"/>
    <circle cx="506" cy="548" r="18" fill="#fff8ec"/>
  </g>`;
  }

  if (key === "lermontov-hero") {
    return `
  <g filter="url(#shadow)">
    <path d="M88 574 285 230l96 168 72-124 179 300z" fill="#fff8ec" opacity="0.92"/>
    <path d="M285 230 88 574h392z" fill="#172033" opacity="0.22"/>
    <path d="M381 398 285 230l-70 122c56 0 111 15 166 46z" fill="${accent}" opacity="0.42"/>
    <path d="M160 506c121-43 247-43 379 0" fill="none" ${common} stroke-opacity="0.82" stroke-width="12"/>
    <circle cx="512" cy="224" r="38" fill="#fff8ec" opacity="0.82"/>
  </g>`;
  }

  if (key === "lermontov-mtsyri") {
    return `
  <g filter="url(#shadow)">
    <path d="M166 580V338l190-118 190 118v242" fill="#fff8ec" opacity="0.9"/>
    <path d="M356 220v360" fill="none" ${dark} stroke-opacity="0.22" stroke-width="16"/>
    <path d="M244 580V438c0-62 50-112 112-112s112 50 112 112v142" fill="#172033" opacity="0.34"/>
    <path d="M126 470c99 8 160-22 214-92 76 84 152 113 254 92" fill="none" ${common} stroke-width="18"/>
  </g>`;
  }

  if (key === "gogol-dead-souls") {
    return `
  <g filter="url(#shadow)">
    <path d="M122 494c78-69 165-96 260-79 77 14 137 55 216 38-36 76-110 125-218 146-104 20-190-13-258-105z" fill="#fff8ec" opacity="0.9"/>
    <circle cx="295" cy="420" r="54" fill="#172033" opacity="0.36"/>
    <circle cx="445" cy="426" r="54" fill="#172033" opacity="0.36"/>
    <path d="M315 520c48 24 96 24 144 0" fill="none" ${dark} stroke-opacity="0.32" stroke-width="14"/>
    <path d="M135 358c104-74 218-98 342-72" fill="none" ${common} stroke-width="17"/>
  </g>`;
  }

  if (key === "gogol-overcoat") {
    return `
  <g filter="url(#shadow)">
    <path d="M216 214h288l84 138-74 46-36-58v240H242V340l-36 58-74-46z" fill="#fff8ec" opacity="0.93"/>
    <path d="M360 214v366" fill="none" ${dark} stroke-opacity="0.2" stroke-width="14"/>
    <path d="M284 292c44 33 108 33 152 0" fill="none" ${dark} stroke-opacity="0.26" stroke-width="14"/>
    <circle cx="392" cy="385" r="12" fill="#172033" opacity="0.34"/>
    <circle cx="392" cy="455" r="12" fill="#172033" opacity="0.34"/>
  </g>`;
  }

  if (key === "turgenev-fathers") {
    return `
  <g filter="url(#shadow)">
    <path d="M130 558c78-151 151-228 222-230 76-2 153 76 235 230z" fill="#fff8ec" opacity="0.88"/>
    <path d="M360 558V276" fill="none" ${dark} stroke-opacity="0.24" stroke-width="16"/>
    <path d="M360 374c-70-46-136-54-198-24 76 9 128 45 157 108" fill="${accent}" opacity="0.44"/>
    <path d="M360 414c72-57 140-73 204-48-76 17-128 61-157 132" fill="#172033" opacity="0.24"/>
    <circle cx="284" cy="292" r="44" fill="#fff8ec" opacity="0.9"/>
    <circle cx="452" cy="292" r="44" fill="#172033" opacity="0.28"/>
  </g>`;
  }

  if (key === "turgenev-mumu") {
    return `
  <g filter="url(#shadow)">
    <path d="M116 540c72-88 150-132 234-132s164 44 240 132c-58 42-135 62-231 62-100 0-181-20-243-62z" fill="#fff8ec" opacity="0.9"/>
    <path d="M250 410c-22-58-4-106 54-144 20 48 10 94-30 139" fill="#fff8ec" opacity="0.95"/>
    <path d="M459 410c22-58 4-106-54-144-20 48-10 94 30 139" fill="#fff8ec" opacity="0.95"/>
    <circle cx="304" cy="512" r="14" fill="#172033" opacity="0.42"/>
    <circle cx="416" cy="512" r="14" fill="#172033" opacity="0.42"/>
    <path d="M332 558c20 17 40 17 60 0" fill="none" ${dark} stroke-opacity="0.36" stroke-width="12"/>
  </g>`;
  }

  if (key === "tolstoy-after-ball") {
    return `
  <g filter="url(#shadow)">
    <circle cx="360" cy="395" r="178" fill="#fff8ec" opacity="0.9"/>
    <path d="M360 218v354M183 395h354" fill="none" ${dark} stroke-opacity="0.18" stroke-width="14"/>
    <path d="M249 506c62-120 135-182 219-186-36 68-31 134 15 198-78 35-156 31-234-12z" fill="${accent}" opacity="0.46"/>
    <path d="M238 266c71 45 152 47 244 6" fill="none" ${common} stroke-width="16"/>
  </g>`;
  }

  if (key === "tolstoy-prisoner") {
    return `
  <g filter="url(#shadow)">
    <path d="M94 588 278 258l82 146 70-122 196 306z" fill="#fff8ec" opacity="0.9"/>
    <path d="M154 548c116-36 225-36 328 0" fill="none" ${common} stroke-width="16"/>
    <path d="M214 470c36-58 82-86 138-84 56 2 100 32 132 90" fill="none" ${dark} stroke-opacity="0.28" stroke-width="16"/>
    <path d="M322 384v132M398 392v132" fill="none" ${dark} stroke-opacity="0.32" stroke-width="12"/>
  </g>`;
  }

  if (key === "chekhov-ward-six") {
    return `
  <g filter="url(#shadow)">
    <rect x="162" y="226" width="396" height="342" rx="34" fill="#fff8ec" opacity="0.92"/>
    <path d="M242 226v342M320 226v342M398 226v342M476 226v342" fill="none" ${dark} stroke-opacity="0.18" stroke-width="12"/>
    <path d="M162 356h396" fill="none" ${dark} stroke-opacity="0.18" stroke-width="12"/>
    <circle cx="360" cy="448" r="58" fill="${accent}" opacity="0.36"/>
    <text x="360" y="466" text-anchor="middle" fill="#172033" font-family="Inter, Arial, sans-serif" font-size="48" font-weight="820" opacity="0.62">6</text>
  </g>`;
  }

  if (key === "chekhov-iodine") {
    return `
  <g filter="url(#shadow)">
    <path d="M242 570c-20-112 3-203 69-272 52 58 67 127 45 208 58-51 121-66 189-45-51 76-126 112-225 109z" fill="#fff8ec" opacity="0.9"/>
    <circle cx="303" cy="274" r="46" fill="#fff8ec" opacity="0.92"/>
    <path d="M380 294c54-22 104-17 150 15" fill="none" ${common} stroke-width="16"/>
    <path d="M278 435c68 54 146 69 234 45" fill="none" ${dark} stroke-opacity="0.24" stroke-width="14"/>
  </g>`;
  }

  if (key === "chekhov-lady-dog") {
    return `
  <g filter="url(#shadow)">
    <path d="M172 554c86-96 174-144 264-144 60 0 112 20 156 60-72 88-157 132-256 132-61 0-116-16-164-48z" fill="#fff8ec" opacity="0.9"/>
    <path d="M284 410c-16-72 14-127 90-166 25 64 10 119-46 166" fill="#fff8ec" opacity="0.95"/>
    <path d="M408 410c18-62 59-95 124-100-4 65-39 105-106 120" fill="#fff8ec" opacity="0.9"/>
    <path d="M144 308c72-72 145-72 218 0s146 72 218 0" fill="none" ${common} stroke-width="16"/>
    <circle cx="330" cy="512" r="13" fill="#172033" opacity="0.4"/>
  </g>`;
  }

  return `
  <g filter="url(#shadow)">
    <path d="M78 168h358c36 0 65 29 65 65v360c0 36-29 65-65 65H78z" fill="url(#paper)" opacity="0.96"/>
    <path d="M133 226h304M133 286h304M133 346h230M133 456h304M133 516h248" fill="none" ${dark} stroke-opacity="0.18" stroke-width="14"/>
    <rect x="102" y="144" width="42" height="546" rx="21" fill="#172033" opacity="0.22"/>
  </g>`;
}

function generatedCoverSvg(book) {
  const accent = /^#[0-9a-f]{6}$/i.test(book.accent) ? book.accent : "#1f5f97";
  const titleLines = coverLines(book.title);
  const author = escapeXml(book.author || "Lumi Books");
  const initials = String(book.author || "LB")
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const titleSvg = titleLines
    .map((line, index) => {
      const y = 716 + index * 66;
      return `<text x="70" y="${y}" fill="#fff8ec" font-family="Inter, Arial, sans-serif" font-size="58" font-weight="820">${escapeXml(line)}</text>`;
    })
    .join("");
  const motifSvg = coverMotifSvg(book, accent);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1000" role="img" aria-labelledby="title desc">
  <title id="title">${escapeXml(book.title)}</title>
  <desc id="desc">Минималистичная обложка Lumi Books для книги ${escapeXml(book.title)}.</desc>
  <defs>
    <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#fff3d8"/>
      <stop offset="0.42" stop-color="${accent}"/>
      <stop offset="1" stop-color="#172033"/>
    </linearGradient>
    <linearGradient id="paper" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#fff8ec"/>
      <stop offset="1" stop-color="#e2d2b5"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="22" stdDeviation="24" flood-color="#172033" flood-opacity="0.28"/>
    </filter>
  </defs>
  <rect width="720" height="1000" rx="44" fill="url(#bg)"/>
  <circle cx="575" cy="156" r="94" fill="#fff8ec" opacity="0.14"/>
  <circle cx="585" cy="166" r="56" fill="#fff8ec" opacity="0.22"/>
  <path d="M0 668c103-70 205-85 330-33 144 61 250 47 390-42v407H0z" fill="#111827" opacity="0.68"/>
  ${motifSvg}
  <circle cx="566" cy="588" r="76" fill="#172033" opacity="0.28"/>
  <text x="566" y="616" text-anchor="middle" fill="#fff8ec" font-family="Inter, Arial, sans-serif" font-size="64" font-weight="820">${escapeXml(initials)}</text>
  ${titleSvg}
  <text x="74" y="932" fill="#f3e7cf" font-family="Inter, Arial, sans-serif" font-size="25" font-weight="680">${author}</text>
</svg>`;
}

function sendSvg(res, status, svg, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
    ...extraHeaders
  });
  res.end(svg);
}

function publicProgress(progress) {
  return {
    bookId: progress.bookId,
    page: progress.page,
    totalPages: progress.totalPages,
    percent: progress.percent,
    completed: Boolean(progress.completed),
    updatedAt: progress.updatedAt
  };
}

function publicCollection(collection) {
  const bookIds = (collection.bookKeys || collection.bookIds || [])
    .map((keyOrId) => {
      const book = db.books.find(
        (candidate) => candidate.seedKey === keyOrId || candidate.id === keyOrId
      );
      return book?.id;
    })
    .filter(Boolean);

  return {
    id: collection.id,
    title: collection.title,
    description: collection.description,
    bookIds
  };
}

async function loadDb() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const raw = await fs.readFile(dbPath, "utf8");
    db = JSON.parse(raw);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    db = {
      meta: { createdAt: nowIso() },
      users: [],
      sessions: [],
      books: seedBooks.map((book) => ({ ...book })),
      collections: seedCollections.map((collection) => ({ ...collection }))
    };
  }

  syncSeedData();
  await ensureAdminUser();
  pruneExpiredSessions();
  await saveDb();
}

function syncSeedData() {
  db.books ||= [];
  db.collections ||= [];
  db.readingProgress ||= [];

  for (const seed of seedBooks) {
    const existing = db.books.find(
      (book) => book.seedKey === seed.seedKey || book.id === seed.id || book.title === seed.title
    );

    if (existing) {
      Object.assign(existing, {
        seedKey: seed.seedKey,
        title: seed.title,
        author: seed.author,
        category: seed.category,
        summary: seed.summary,
        coverUrl: seed.coverUrl,
        accent: seed.accent,
        collectionIds: seed.collectionIds,
        content: seed.content,
        updatedAt: nowIso(),
        createdBy: existing.createdBy || "system"
      });
    } else {
      db.books.push({ ...seed });
    }
  }

  db.collections = seedCollections.map((collection) => ({ ...collection }));
  const existingBookIds = new Set(db.books.map((book) => book.id));
  db.readingProgress = db.readingProgress.filter((progress) =>
    existingBookIds.has(progress.bookId)
  );
}

async function saveDb() {
  saveQueue = saveQueue.then(async () => {
    const tmpPath = `${dbPath}.tmp`;
    await fs.writeFile(tmpPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
    await fs.rename(tmpPath, dbPath);
  });
  return saveQueue;
}

async function ensureAdminUser() {
  const adminEmail = normalizeEmail(
    process.env.ADMIN_EMAIL || "admin@lumi-books.local"
  );
  const adminPassword = process.env.ADMIN_PASSWORD || "ChangeMe123!";
  const adminName = process.env.ADMIN_NAME || "Администратор";
  const existing = db.users.find((user) => user.email === adminEmail);

  if (existing) {
    if (existing.role !== "admin") {
      existing.role = "admin";
      existing.updatedAt = nowIso();
    }
    return;
  }

  db.users.push({
    id: crypto.randomUUID(),
    name: adminName,
    email: adminEmail,
    passwordHash: hashPassword(adminPassword),
    role: "admin",
    createdAt: nowIso()
  });
}

function pruneExpiredSessions() {
  const now = Date.now();
  db.sessions = db.sessions.filter((session) => session.expiresAt > now);
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function cleanText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

const cp1251Special = new Map(
  [
    "\u0402",
    "\u0403",
    "\u201A",
    "\u0453",
    "\u201E",
    "\u2026",
    "\u2020",
    "\u2021",
    "\u20AC",
    "\u2030",
    "\u0409",
    "\u2039",
    "\u040A",
    "\u040C",
    "\u040B",
    "\u040F",
    "\u0452",
    "\u2018",
    "\u2019",
    "\u201C",
    "\u201D",
    "\u2022",
    "\u2013",
    "\u2014",
    "",
    "\u2122",
    "\u0459",
    "\u203A",
    "\u045A",
    "\u045C",
    "\u045B",
    "\u045F",
    "\u00A0",
    "\u040E",
    "\u045E",
    "\u0408",
    "\u00A4",
    "\u0490",
    "\u00A6",
    "\u00A7",
    "\u0401",
    "\u00A9",
    "\u0404",
    "\u00AB",
    "\u00AC",
    "\u00AD",
    "\u00AE",
    "\u0407",
    "\u00B0",
    "\u00B1",
    "\u0406",
    "\u0456",
    "\u0491",
    "\u00B5",
    "\u00B6",
    "\u00B7",
    "\u0451",
    "\u2116",
    "\u0454",
    "\u00BB",
    "\u0458",
    "\u0405",
    "\u0455",
    "\u0457"
  ]
    .map((char, index) => (char ? [char, index + 0x80] : null))
    .filter(Boolean)
);

function cp1251ByteForChar(char) {
  const code = char.charCodeAt(0);
  if (code <= 0x7f) return code;
  if (code >= 0x0410 && code <= 0x044f) return code - 0x0410 + 0xc0;
  return cp1251Special.get(char);
}

function mojibakeScore(value) {
  return (
    String(value || "").match(
      /(Р[А-Яа-яЁёЇїІіЄєҐґЎў]|С[А-Яа-яЁёЇїІіЄєҐґЎў]|В[«»]|вЂ)/g
    ) || []
  ).length;
}

function repairMojibake(value) {
  const text = String(value || "");
  if (mojibakeScore(text) < 6) return text;
  const bytes = [];
  for (const char of text) {
    const byte = cp1251ByteForChar(char);
    if (byte === undefined) return text;
    bytes.push(byte);
  }
  const repaired = Buffer.from(bytes).toString("utf8");
  return mojibakeScore(repaired) < mojibakeScore(text) ? repaired : text;
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + sessionDays * 24 * 60 * 60 * 1000;
  db.sessions.push({
    id: crypto.randomUUID(),
    userId,
    tokenHash: sha256(token),
    expiresAt,
    createdAt: nowIso()
  });
  return { token, expiresAt };
}

function parseCookies(header = "") {
  return header.split(";").reduce((cookies, part) => {
    const [rawKey, ...rest] = part.trim().split("=");
    if (!rawKey) return cookies;
    cookies[rawKey] = decodeURIComponent(rest.join("=") || "");
    return cookies;
  }, {});
}

function sessionCookie(token, expiresAt) {
  const parts = [
    `${cookieName}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor((expiresAt - Date.now()) / 1000)}`
  ];
  if (process.env.NODE_ENV === "production") parts.push("Secure");
  return parts.join("; ");
}

function clearSessionCookie() {
  return `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

function getCurrentUser(req) {
  const token = parseCookies(req.headers.cookie || "")[cookieName];
  if (!token) return null;
  const tokenHash = sha256(token);
  const session = db.sessions.find(
    (candidate) =>
      candidate.tokenHash === tokenHash && candidate.expiresAt > Date.now()
  );
  if (!session) return null;
  return db.users.find((user) => user.id === session.userId) || null;
}

function deleteSession(req) {
  const token = parseCookies(req.headers.cookie || "")[cookieName];
  if (!token) return;
  const tokenHash = sha256(token);
  db.sessions = db.sessions.filter((session) => session.tokenHash !== tokenHash);
}

function sendJson(res, status, payload, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders
  });
  res.end(JSON.stringify(payload));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxJsonBytes) {
      const error = new Error("Слишком большой запрос");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const error = new Error("Некорректный JSON");
    error.status = 400;
    throw error;
  }
}

function requireUser(req, res) {
  const user = getCurrentUser(req);
  if (!user) {
    sendError(res, 401, "Нужен вход в учетную запись");
    return null;
  }
  return user;
}

function requireAdmin(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (user.role !== "admin") {
    sendError(res, 403, "Добавлять книги может только администратор");
    return null;
  }
  return user;
}

function normalizeBookInput(body) {
  const title = cleanText(repairMojibake(body.title), 120);
  const author = cleanText(repairMojibake(body.author), 120);
  const category = cleanText(repairMojibake(body.category || "Без категории"), 60);
  const summary = cleanText(repairMojibake(body.summary), 280);
  const content = cleanText(repairMojibake(body.content), 2000000);
  const coverUrl = cleanText(body.coverUrl, 500);
  const accent = cleanText(body.accent || "#0a84ff", 20);

  if (title.length < 2) return { error: "Укажите название книги" };
  if (author.length < 2) return { error: "Укажите автора" };
  if (summary.length < 10) return { error: "Добавьте короткое описание" };
  if (content.length < 80) return { error: "Добавьте текст книги" };
  if (coverUrl && !/^(https?:\/\/|\/).+/i.test(coverUrl)) {
    return { error: "Обложка должна быть ссылкой http или https" };
  }
  if (!/^#[0-9a-f]{6}$/i.test(accent)) {
    return { error: "Акцентный цвет должен быть в формате #0a84ff" };
  }

  return {
    book: { title, author, category, summary, content, coverUrl, accent }
  };
}

async function handleApi(req, res, url) {
  pruneExpiredSessions();

  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      uptime: Math.round(process.uptime()),
      books: db.books.length,
      users: db.users.length
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/session") {
    sendJson(res, 200, { user: publicUser(getCurrentUser(req)) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/register") {
    const body = await readJsonBody(req);
    const name = cleanText(body.name, 80);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");

    if (name.length < 2) return sendError(res, 400, "Укажите имя");
    if (!validateEmail(email)) return sendError(res, 400, "Укажите email");
    if (password.length < 8) {
      return sendError(res, 400, "Пароль должен быть не короче 8 символов");
    }
    if (db.users.some((user) => user.email === email)) {
      return sendError(res, 409, "Пользователь с таким email уже есть");
    }

    const user = {
      id: crypto.randomUUID(),
      name,
      email,
      passwordHash: hashPassword(password),
      role: "reader",
      createdAt: nowIso()
    };
    db.users.push(user);
    const session = createSession(user.id);
    await saveDb();
    sendJson(
      res,
      201,
      { user: publicUser(user) },
      { "Set-Cookie": sessionCookie(session.token, session.expiresAt) }
    );
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = String(body.password || "");
    const user = db.users.find((candidate) => candidate.email === email);

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendError(res, 401, "Неверный email или пароль");
    }

    const session = createSession(user.id);
    await saveDb();
    sendJson(
      res,
      200,
      { user: publicUser(user) },
      { "Set-Cookie": sessionCookie(session.token, session.expiresAt) }
    );
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    deleteSession(req);
    await saveDb();
    sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/books") {
    const books = db.books
      .slice()
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .map((book) => publicBook(book));
    sendJson(res, 200, { books });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/collections") {
    const collections = db.collections
      .map((collection) => publicCollection(collection))
      .filter((collection) => collection.bookIds.length > 0);
    sendJson(res, 200, { collections });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/me/progress") {
    const user = requireUser(req, res);
    if (!user) return;
    const bookIds = new Set(db.books.map((book) => book.id));
    const progress = db.readingProgress
      .filter((record) => record.userId === user.id && bookIds.has(record.bookId))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
      .map((record) => publicProgress(record));
    sendJson(res, 200, { progress });
    return;
  }

  const progressMatch = url.pathname.match(/^\/api\/me\/progress\/([^/]+)$/);

  if (req.method === "PUT" && progressMatch) {
    const user = requireUser(req, res);
    if (!user) return;
    const bookId = decodeURIComponent(progressMatch[1]);
    const book = db.books.find((candidate) => candidate.id === bookId);
    if (!book) return sendError(res, 404, "Книга не найдена");

    const body = await readJsonBody(req);
    const totalPages = Math.max(1, Math.min(Number(body.totalPages) || 1, 10000));
    const page = Math.max(
      0,
      Math.min(Math.floor(Number(body.page) || 0), totalPages - 1)
    );
    const percent = totalPages <= 1 ? 100 : Math.round((page / (totalPages - 1)) * 100);
    const completed = Boolean(body.completed) || percent >= 98;
    const existing = db.readingProgress.find(
      (record) => record.userId === user.id && record.bookId === book.id
    );
    const next = {
      userId: user.id,
      bookId: book.id,
      page,
      totalPages,
      percent,
      completed,
      updatedAt: nowIso()
    };

    if (existing) {
      Object.assign(existing, next);
    } else {
      db.readingProgress.push({ id: crypto.randomUUID(), createdAt: nowIso(), ...next });
    }

    await saveDb();
    sendJson(res, 200, { progress: publicProgress(existing || next) });
    return;
  }

  const bookMatch = url.pathname.match(/^\/api\/books\/([^/]+)$/);

  if (req.method === "GET" && bookMatch) {
    const user = requireUser(req, res);
    if (!user) return;
    const book = db.books.find((candidate) => candidate.id === bookMatch[1]);
    if (!book) return sendError(res, 404, "Книга не найдена");
    sendJson(res, 200, { book: publicBook(book, true) });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/books") {
    const user = requireAdmin(req, res);
    if (!user) return;
    const body = await readJsonBody(req);
    const normalized = normalizeBookInput(body);
    if (normalized.error) return sendError(res, 400, normalized.error);

    const book = {
      id: crypto.randomUUID(),
      ...normalized.book,
      createdAt: nowIso(),
      updatedAt: nowIso(),
      createdBy: user.id
    };
    db.books.unshift(book);
    await saveDb();
    sendJson(res, 201, { book: publicBook(book, true) });
    return;
  }

  if (req.method === "PUT" && bookMatch) {
    const user = requireAdmin(req, res);
    if (!user) return;
    const book = db.books.find((candidate) => candidate.id === bookMatch[1]);
    if (!book) return sendError(res, 404, "Книга не найдена");
    const body = await readJsonBody(req);
    const normalized = normalizeBookInput(body);
    if (normalized.error) return sendError(res, 400, normalized.error);

    Object.assign(book, normalized.book, { updatedAt: nowIso() });
    await saveDb();
    sendJson(res, 200, { book: publicBook(book, true) });
    return;
  }

  if (req.method === "DELETE" && bookMatch) {
    const user = requireAdmin(req, res);
    if (!user) return;
    const index = db.books.findIndex((candidate) => candidate.id === bookMatch[1]);
    if (index === -1) return sendError(res, 404, "Книга не найдена");
    db.readingProgress = db.readingProgress.filter(
      (record) => record.bookId !== db.books[index].id
    );
    db.books.splice(index, 1);
    await saveDb();
    sendJson(res, 200, { ok: true });
    return;
  }

  sendError(res, 404, "Маршрут не найден");
}

async function serveStatic(req, res, url) {
  const safePath = decodeURIComponent(url.pathname);
  const relativePath = safePath === "/" ? "index.html" : safePath.slice(1);
  const normalizedPath = path.normalize(relativePath).replace(/^(\.\.[/\\])+/, "");
  let filePath = path.join(publicDir, normalizedPath);

  if (!filePath.startsWith(publicDir)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  try {
    const data = await fs.readFile(filePath);
    const contentType =
      mimeTypes[path.extname(filePath).toLowerCase()] ||
      "application/octet-stream";
    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": (
        contentType.startsWith("text/html") ||
        contentType.startsWith("text/css") ||
        contentType.startsWith("application/javascript")
      )
        ? "no-store"
        : "public, max-age=3600"
    });
    res.end(data);
  } catch (error) {
    if (error.code === "ENOENT" && !path.extname(filePath)) {
      filePath = path.join(publicDir, "index.html");
      const data = await fs.readFile(filePath);
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store"
      });
      res.end(data);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
  }
}

async function handleRequest(req, res) {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  try {
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }

    const generatedCoverMatch = url.pathname.match(/^\/generated-covers\/([^/]+)\.svg$/);
    if ((req.method === "GET" || req.method === "HEAD") && generatedCoverMatch) {
      const key = decodeURIComponent(generatedCoverMatch[1]);
      const book = db.books.find(
        (candidate) => candidate.seedKey === key || candidate.id === key
      );
      if (!book) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not found");
        return;
      }
      sendSvg(res, 200, generatedCoverSvg(book));
      return;
    }

    await serveStatic(req, res, url);
  } catch (error) {
    const status = error.status || 500;
    const message = status >= 500 ? "Внутренняя ошибка сервера" : error.message;
    if (status >= 500) console.error(error);
    sendError(res, status, message);
  }
}

await loadDb();

http.createServer(handleRequest).listen(port, () => {
  console.log(`Lumi Books is running at http://localhost:${port}`);
  console.log(`Data directory: ${dataDir}`);
  if (!process.env.ADMIN_PASSWORD) {
    console.log("Default admin: admin@lumi-books.local / ChangeMe123!");
  }
});
