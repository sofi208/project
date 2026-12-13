
const fs = require("fs");
const path = require("path");
const db = require("../database/db");
const dictionary = require("./index");

const DIR = __dirname;
const A2_PATH = path.join(DIR, "A2.json");

const translations = {
  rent: "орендувати",
  reply: "відповідати",
  report: "звіт, доповідь",
  respect: "повага",
  rest: "відпочинок",
  ring: "кільце, перстень",
  rubber: "гума",
  secret: "секрет, таємниця",
  silver: "срібло",
  stick: "палиця, гілка",
  sweat: "піт",
  sneeze: "чхати",
  support: "підтримувати",
  taste: "смак",
  wish: "бажати",
  waste: "марнувати, витрачати даремно",
  would: "би; хотів би; ввічлива форма прохання",

  kiss: "цілувати",
  least: "найменше; найменш",
  load: "завантажувати; навантажувати",
  lock: "замикати; зачиняти на замок",
  male: "чоловічий; чоловічої статі",
  match: "матч; змагання",
  matter: "мати значення; бути важливим",
  middle: "середина; центр",
  mineral: "мінерал",
  monthly: "щомісячний",
  notice: "помічати; звертати увагу",
  offer: "пропонувати",
  patient: "пацієнт",
  phone: "телефон",
  photograph: "фотографія",
  plan: "план",
  plant: "рослина",
  plastic: "пластик",
  press: "натискати",
  pretty: "гарний; симпатичний",
  record: "запис",
  separate: "окремий",
  swing: "гойдалка",
  tidy: "охайний",
  total: "загальний; повний",
  underground: "метро",
  worse: "гірший",
  worst: "найгірший"
};

const examples = {
  alone: {
    example: "She is alone at home.",
    exampleTranslation: "Вона сама вдома."
  },
  land: {
    example: "The land is very dry.",
    exampleTranslation: "Земля дуже суха."
  },
  straight: {
    example: "Draw a straight line.",
    exampleTranslation: "Намалюй пряму лінію."
  },
  sidewalk: {
    example: "People were walking along the sidewalk.",
    exampleTranslation: "Люди йшли тротуаром."
  },
  would: {
    exampleTranslation: "Чи хотів би ти чаю?"
  }
};

const categories = {
  line: "Objects",
  list: "Everyday Objects",
  lack: "Common Words",
  limit: "Measurements",
  loss: "Feelings",
  material: "Materials",
  model: "Technology",
  mass: "Measurements",
  means: "Communication",
  miracle: "Common Words",
  net: "Sport",
  option: "Common Words",
  plan: "Daily Life",
  power: "Technology",
  process: "Learning",
  religion: "Society",
  reward: "Money",
  risk: "Safety",
  safety: "Safety",
  sample: "Shopping",
  success: "Common Words",
  service: "Work",
  situation: "Common Words",
  tip: "Communication",
  type: "Common Words"
};

function loadA2() {
  return JSON.parse(fs.readFileSync(A2_PATH, "utf8"));
}

function backupA2() {
  const backup = `${A2_PATH}.backup-${Date.now()}`;
  fs.copyFileSync(A2_PATH, backup);
  console.log("Резервна копія:", backup);
}

function syncA2(words) {
  const update = db.prepare(`
    UPDATE words SET
      translation = @translation,
      transcription = @transcription,
      part_of_speech = @partOfSpeech,
      level = @level,
      category = @category,
      example = @example,
      example_translation = @exampleTranslation
    WHERE word = @word COLLATE NOCASE
      AND level = 'A2'
  `);

  const transaction = db.transaction((items) => {
    for (const word of items) update.run(word);
  });

  transaction(words);
}

function check() {
  const all = [
    ...dictionary.A1,
    ...loadA2(),
    ...dictionary.B1
  ];

  const errors = dictionary.validateDictionary(all);
  const dbWords = db.prepare("SELECT * FROM words").all();
  const dbMap = new Map(
    dbWords.map((word) => [word.word.toLowerCase(), word])
  );

  const fields = {
    translation: "translation",
    transcription: "transcription",
    partOfSpeech: "part_of_speech",
    level: "level",
    category: "category",
    example: "example",
    exampleTranslation: "example_translation"
  };

  const differences = [];

  for (const word of all) {
    const saved = dbMap.get(word.word.toLowerCase());

    if (!saved) {
      differences.push(`${word.word}: немає у SQLite`);
      continue;
    }

    for (const [jsonField, dbField] of Object.entries(fields)) {
      if (word[jsonField] !== saved[dbField]) {
        differences.push(`${word.word}: розбіжність ${jsonField}`);
      }
    }
  }

  const badIPA = all.filter(
    (word) => !/^\/.+\/$/.test(word.transcription)
  );

  const missingCategories = all.filter(
    (word) => !word.category || !word.category.trim()
  );

  console.log("\n=== ПЕРЕВІРКА СЛОВНИКА ===");
  console.log("Усього JSON:", all.length);
  console.log("A1:", dictionary.A1.length);
  console.log("A2:", loadA2().length);
  console.log("B1:", dictionary.B1.length);
  console.log("Усього SQLite:", dbWords.length);
  console.log("Помилки структури та дублікатів:", errors.length);
  console.log("Помилки формату IPA:", badIPA.length);
  console.log("Без категорії:", missingCategories.length);
  console.log("Розбіжності JSON/SQLite:", differences.length);

  if (errors.length) console.log(errors);
  if (badIPA.length) console.log(badIPA.map((w) => w.word));
  if (differences.length) console.log(differences);

  console.log("\nПеревірку завершено. Дані не змінювалися.");
}

function stats() {
  const words = loadA2();
  const counts = {};

  for (const word of words) {
    counts[word.category] = (counts[word.category] || 0) + 1;
  }

  console.log("A2:", words.length, "слів");
  console.table(
    Object.entries(counts)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([category, count]) => ({ category, count }))
  );
}

function auditExamples() {
  const words = loadA2();
  const candidates = ["land", "mad", "sidewalk", "straight", "alone", "would"];

  for (const name of candidates) {
    const word = words.find((item) => item.word === name);
    if (word) {
      console.log("\n", word.word, "|", word.partOfSpeech);
      console.log(word.example);
      console.log(word.exampleTranslation);
    }
  }
}

function applyFixes() {
  const words = loadA2();
  let changed = 0;

  for (const word of words) {
    const translation = translations[word.word];
    const category = categories[word.word];
    const example = examples[word.word];

    if (translation && word.translation !== translation) {
      word.translation = translation;
      changed++;
    }

    if (category && word.category !== category) {
      word.category = category;
      changed++;
    }

    if (example) {
      for (const [field, value] of Object.entries(example)) {
        if (word[field] !== value) {
          word[field] = value;
          changed++;
        }
      }
    }
  }

  if (changed === 0) {
    console.log("Змін немає. Словник уже містить ці виправлення.");
    return;
  }

  backupA2();

  try {
    syncA2(words);
    fs.writeFileSync(A2_PATH, JSON.stringify(words, null, 2) + "\n", "utf8");
    console.log("Змінено полів:", changed);
    console.log("A2 JSON і SQLite синхронізовано.");
  } catch (error) {
    console.error("Помилка:", error.message);
    throw error;
  }
}

function auditCategories() {
  const words = loadA2();

  const missing = words.filter(
    (word) => !word.category || !word.category.trim()
  );

  console.log("Усього слів A2:", words.length);
  console.log("Без категорії:", missing.length);

  if (missing.length) {
    console.table(missing.map((word) => ({
      word: word.word,
      category: word.category
    })));
  }
}

const command = process.argv[2];

try {
  switch (command) {
    case "check":
      check();
      break;

    case "stats":
      stats();
      break;

    case "audit-examples":
      auditExamples();
      break;

    case "audit-categories":
      auditCategories();
      break;

    case "fix-a2":
      applyFixes();
      break;

    default:
      console.log(`
Команди maintenance.js:

  node dictionary/maintenance.js check
  node dictionary/maintenance.js stats
  node dictionary/maintenance.js audit-examples
  node dictionary/maintenance.js audit-categories
  node dictionary/maintenance.js fix-a2
      `);
  }
} catch (error) {
  console.error("Помилка:", error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
