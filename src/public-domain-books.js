import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");
const textDir = path.join(rootDir, "data", "public-domain");

function readClassicText(fileName, fallback) {
  try {
    return fs.readFileSync(path.join(textDir, fileName), "utf8").trim();
  } catch {
    return fallback;
  }
}

function classicBook({
  seedKey,
  title,
  author,
  summary,
  accent,
  collectionIds,
  createdAt,
  textFile,
  fallback
}) {
  return {
    id: `classic-${seedKey}`,
    seedKey,
    title,
    author,
    category: "Русская классика",
    summary,
    coverUrl: "",
    accent,
    collectionIds,
    createdAt,
    createdBy: "system",
    content: readClassicText(textFile, fallback)
  };
}

const classicBooks = [
  ["pushkin-captains-daughter", "Капитанская дочка", "Александр Пушкин", "Полный текст исторической повести о взрослении, чести и выборе во время пугачевского восстания.", "#1f5f97", ["classic-start", "school-classics", "history"], "2026-05-10T10:00:00.000Z", "pushkin-captains-daughter.txt"],
  ["pushkin-dubrovsky", "Дубровский", "Александр Пушкин", "Полный текст романа о дворянской вражде, утраченной справедливости и любви, которая не отменяет трагического выбора.", "#203f62", ["classic-start", "drama"], "2026-05-10T09:50:00.000Z", "pushkin-dubrovsky.txt"],
  ["pushkin-belkin", "Повести Белкина", "А. С. Пушкин", "Полный текст цикла повестей о случайности, характере и неожиданной логике человеческой судьбы.", "#8bbad8", ["classic-start", "short-reads"], "2026-05-10T09:40:00.000Z", "pushkin-belkin.txt"],
  ["lermontov-hero", "Герой нашего времени", "Михаил Лермонтов", "Полный текст психологического романа о Печорине, внутренней пустоте, свободе и разрушительной силе наблюдающего ума.", "#5f7690", ["school-classics", "drama"], "2026-05-10T09:30:00.000Z", "lermontov-hero.txt"],
  ["lermontov-mtsyri", "Мцыри", "Михаил Лермонтов", "Полный текст романтической поэмы о свободе, бегстве и коротком опыте жизни, который важнее долгого пленного покоя.", "#2f6f5e", ["school-classics", "short-reads"], "2026-05-10T09:20:00.000Z", "lermontov-mtsyri.txt"],
  ["gogol-dead-souls", "Мертвые души", "Николай Гоголь", "Полный текст первого тома поэмы-романа о Чичикове, помещиках и странной России, где смешное открывает тревожное.", "#7a4e2f", ["school-classics", "satire"], "2026-05-10T09:10:00.000Z", "gogol-dead-souls.txt"],
  ["gogol-overcoat", "Шинель", "Николай Гоголь", "Полный текст петербургской повести о маленьком чиновнике, новой шинели и мире, где вещь оказывается заметнее человека.", "#8b6f47", ["short-reads", "satire"], "2026-05-10T09:00:00.000Z", "gogol-overcoat.txt"],
  ["turgenev-fathers", "Отцы и дети", "Иван Тургенев", "Полный текст романа о Базарове, споре поколений, нигилизме и чувствах, которые оказываются сложнее идей.", "#5f7f67", ["school-classics", "drama"], "2026-05-10T08:50:00.000Z", "turgenev-fathers.txt"],
  ["turgenev-mumu", "Муму", "Иван Тургенев", "Полный текст рассказа о Герасиме, крепостной несвободе и трагедии, которая звучит сдержанно и потому особенно сильно.", "#7f8f5f", ["short-reads", "school-classics"], "2026-05-10T08:40:00.000Z", "turgenev-mumu.txt"],
  ["tolstoy-after-ball", "После бала", "Лев Толстой", "Полный текст рассказа о нравственном прозрении: один утренний эпизод меняет взгляд героя на любовь, власть и насилие.", "#b88752", ["short-reads", "school-classics"], "2026-05-10T08:30:00.000Z", "tolstoy-after-ball.txt"],
  ["tolstoy-prisoner", "Кавказский пленник", "Лев Толстой", "Полный текст повести о плене, мужестве, взаимной помощи и человеческом достоинстве в опасных обстоятельствах.", "#8a6d3b", ["school-classics", "adventure"], "2026-05-10T08:20:00.000Z", "tolstoy-prisoner.txt"],
  ["chekhov-ward-six", "Палата № 6", "Антон Чехов", "Полный текст повести о равнодушии, болезни общества и страшной легкости, с которой наблюдатель может стать жертвой системы.", "#6e7c86", ["drama", "classic-start"], "2026-05-10T08:10:00.000Z", "chekhov-ward-six.txt"],
  ["chekhov-iodine", "Ионыч", "Антон Чехов", "Полный текст рассказа о том, как живой человек постепенно превращается в удобную, богатую и внутренне пустую привычку.", "#6f5f7f", ["short-reads", "drama"], "2026-05-10T08:00:00.000Z", "chekhov-iodine.txt"],
  ["chekhov-lady-dog", "Дама с собачкой", "Антон Чехов", "Полный текст рассказа о позднем чувстве, внутренней честности и жизни, которая внезапно перестает помещаться в привычные роли.", "#4f7f8f", ["short-reads", "classic-start"], "2026-05-10T07:50:00.000Z", "chekhov-lady-dog.txt"]
];

export const publicDomainBooks = classicBooks.map(
  ([seedKey, title, author, summary, accent, collectionIds, createdAt, textFile]) =>
    classicBook({
      seedKey,
      title,
      author,
      summary,
      accent,
      collectionIds,
      createdAt,
      textFile,
      fallback: `${title}

Текст временно недоступен.`
    })
);

export const publicDomainCollections = [
  {
    id: "classic-start",
    title: "Начать с классики",
    description: "Полные тексты русской классики: короткие формы, сильные сюжеты и узнаваемые авторы.",
    bookKeys: [
      "pushkin-captains-daughter",
      "pushkin-belkin",
      "chekhov-lady-dog",
      "chekhov-ward-six"
    ]
  },
  {
    id: "school-classics",
    title: "Школьная полка",
    description: "Полные произведения, которые часто проходят в школе и к которым удобно вернуться взрослым взглядом.",
    bookKeys: [
      "pushkin-captains-daughter",
      "lermontov-hero",
      "gogol-dead-souls",
      "turgenev-fathers",
      "tolstoy-after-ball"
    ]
  },
  {
    id: "short-reads",
    title: "Короткое чтение",
    description: "Небольшие полные произведения и повести для одного спокойного подхода.",
    bookKeys: [
      "gogol-overcoat",
      "turgenev-mumu",
      "tolstoy-after-ball",
      "chekhov-iodine",
      "lermontov-mtsyri"
    ]
  },
  {
    id: "drama",
    title: "Характер и выбор",
    description: "Полные книги о внутреннем конфликте, нравственном решении и цене поступка.",
    bookKeys: [
      "pushkin-dubrovsky",
      "lermontov-hero",
      "turgenev-fathers",
      "chekhov-ward-six",
      "chekhov-iodine"
    ]
  },
  {
    id: "satire",
    title: "Сатира и гротеск",
    description: "Гоголевская линия смешного, где бытовая деталь быстро становится тревожной.",
    bookKeys: ["gogol-dead-souls", "gogol-overcoat"]
  },
  {
    id: "history",
    title: "История и судьба",
    description: "Произведения, где частная жизнь сталкивается с большим историческим движением.",
    bookKeys: ["pushkin-captains-daughter", "tolstoy-prisoner"]
  },
  {
    id: "adventure",
    title: "Приключение и дорога",
    description: "Динамичные тексты о пути, опасности и способности действовать.",
    bookKeys: ["tolstoy-prisoner", "pushkin-dubrovsky"]
  }
];
