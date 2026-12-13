
const fs = require("fs");
const path = require("path");
const db = require("../database/db");
const { validateDictionary } = require("./index");

const files = ["A1.json", "A2.json", "B1.json"];

// ==========================================
// 1. ЄДИНІ НАЗВИ КАТЕГОРІЙ
// ==========================================

const categoryAliases = {
  "Clothing": "Clothes",
  "Food and drinks": "Food",
  "Daily routine": "Daily Life",
  "everyday life": "Daily Life",
  "Everyday objects": "Everyday Objects",
  "Objects": "Everyday Objects",
  "Jobs": "Work",
  "professions": "Work",
  "Common verbs": "Verbs",
  "Actions": "Verbs",
  "Descriptions": "Adjectives",
  "Hobbies": "Free Time",
  "Activities": "Free Time",
  "Place": "Places",
  "Food and places": "Places",
  "Food and shopping": "Shopping",
  "Numbers and time": "Time",
  "Everyday words": "Common Words",
  "celebrations": "Holidays",
  "Social life": "Social Life",
  "Personal information": "Personal Information",
  "countries": "Countries",
  "nationalities": "Nationalities",
  "common expressions": "Common Expressions",
  "Language": "Languages"
};

// ==========================================
// 2. КАТЕГОРІЇ КОНКРЕТНИХ СЛІВ
// ==========================================

const wordCategories = {
  zoo: "Places",
  restaurant: "Places",
  body: "Body",
  although: "Grammar",
  hair: "Body",
  friendship: "Social Life",
  address: "Personal Information",
  word: "Common Words",
  you: "Pronouns",
  your: "Grammar",
  yourself: "Pronouns",
  doctor: "Work",
  farmer: "Work",
  chef: "Work",
  cleaner: "Work",
  coach: "Work",
  dentist: "Work",
  worker: "Work",
  writer: "Work",
  artist: "Work",
  age: "Personal Information",
  anyone: "Pronouns",
  everyone: "Pronouns",
  everybody: "Pronouns",
  young: "Adjectives",
  near: "Prepositions",
  opposite: "Prepositions",
  there: "Places",
  under: "Prepositions",
  up: "Directions",
  through: "Prepositions",
  order: "Shopping",
  quarter: "Time",
  pair: "Numbers",
  case: "Common Words",
  culture: "Society",
  each: "Grammar",
  else: "Common Words",
  everywhere: "Places",
  how: "Question words",
  fly: "Verbs",
  his: "Grammar",
  its: "Grammar",
  together: "Common Words",
  really: "Common Words",
  busy: "Adjectives",
  ready: "Adjectives",
  correct: "Adjectives",
  they: "Pronouns",
  them: "Pronouns",
  off: "Common Words",
  only: "Common Words",
  above: "Prepositions",
  around: "Prepositions",
  behind: "Prepositions",
  below: "Prepositions",
  between: "Prepositions",
  about: "Prepositions",
  with: "Prepositions",
  without: "Prepositions",
  if: "Grammar",
  every: "Grammar",
  few: "Grammar",
  many: "Grammar",
  all: "Grammar",
  another: "Grammar",
  anything: "Pronouns",
  everything: "Pronouns",
  free: "Adjectives",
  last: "Adjectives",
  quite: "Common Words",
  that: "Pronouns",
  this: "Pronouns",
  those: "Pronouns"
};

// ==========================================
// 3. ВИПРАВЛЕННЯ СЛОВНИКОВИХ ЗАПИСІВ
// ==========================================

const wordFieldUpdates = {

  // Британські транскрипції.
  water: {
    transcription: "/ˈwɔːtə(r)/"
  },
  answer: {
    transcription: "/ˈɑːnsə(r)/"
  },
  flower: {
    transcription: "/ˈflaʊə(r)/"
  },
  brother: {
    transcription: "/ˈbrʌðə(r)/"
  },
  colour: {
    transcription: "/ˈkʌlə(r)/"
  },
  computer: {
    transcription: "/kəmˈpjuːtə(r)/"
  },
  customer: {
    transcription: "/ˈkʌstəmə(r)/"
  },
  daughter: {
    transcription: "/ˈdɔːtə(r)/"
  },
  dinner: {
    transcription: "/ˈdɪnə(r)/"
  },
  doctor: {
    transcription: "/ˈdɒktə(r)/"
  },
  door: {
    transcription: "/dɔː(r)/"
  },

  // Переклади, узгоджені з частинами мови.
  close: {
    translation: "закривати"
  },
  drink: {
    translation: "пити"
  },
  cold: {
    translation: "холодний"
  },
  correct: {
    translation: "правильний"
  },
  dark: {
    translation: "темний"
  },
  early: {
    translation: "рано"
  },
  east: {
    translation: "схід"
  },
  end: {
    translation: "кінець"
  },
  english: {
    translation: "англійська мова"
  },
  excuse: {
    translation: "вибачати; перепрошувати"
  },
  fall: {
    translation: "падати"
  },
  far: {
    translation: "далеко"
  },
  fast: {
    translation: "швидкий"
  },
  first: {
    translation: "перший"
  },
  fly: {
    translation: "літати"
  },
  better: {
    translation: "кращий"
  },
  copy: {
    translation: "копіювати"
  },
  cost: {
    translation: "коштувати"
  },
  cough: {
    translation: "кашляти"
  },
  cross: {
    translation: "перетинати"
  },
  comic: {
    translation: "комікс"
  },
  park: {
    translation: "парк"
  },
  orange: {
    translation: "апельсин"
  },
  train: {
    translation: "потяг"
  },
  travel: {
    translation: "подорожувати"
  },
  test: {
    translation: "тест"
  },
  order: {
    translation: "замовляти"
  },
  need: {
    translation: "потребувати"
  },
  round: {
    translation: "круглий"
  },
  about: {
    translation: "про"
  },
  around: {
    translation: "навколо"
  },
  on: {
    translation: "на"
  },
  near: {
    translation: "біля"
  },
  opposite: {
    translation: "навпроти"
  },

  // Частини мови та приклади.
  left: {
    translation: "ліворуч",
    partOfSpeech: "adverb",
    example: "Turn left at the next street.",
    exampleTranslation: "Поверни ліворуч на наступній вулиці."
  },
  right: {
    translation: "праворуч",
    partOfSpeech: "adverb"
  },
  off: {
    translation: "вимкнений",
    partOfSpeech: "adjective"
  },
  as: {
    translation: "як; у ролі",
    partOfSpeech: "preposition"
  },
  that: {
    translation: "той; та; те",
    partOfSpeech: "pronoun"
  },
  this: {
    translation: "цей; ця; це",
    partOfSpeech: "pronoun"
  },
  those: {
    translation: "ті",
    partOfSpeech: "pronoun",
    exampleTranslation: "То моє взуття."
  },
  which: {
    partOfSpeech: "determiner"
  },
  whose: {
    partOfSpeech: "determiner"
  },
  welcome: {
    translation: "ласкаво просимо",
    partOfSpeech: "interjection"
  },

  // Інші вигуки.
  hello: {
    partOfSpeech: "interjection"
  },
  hey: {
    partOfSpeech: "interjection"
  },
  hi: {
    partOfSpeech: "interjection"
  },
  thanks: {
    partOfSpeech: "interjection"
  },
  yes: {
    partOfSpeech: "interjection"
  }
};

// ==========================================
// 4. ВІДПОВІДНІСТЬ ПОЛІВ JSON ТА SQLITE
// ==========================================

const databaseFields = {
  category: "category",
  translation: "translation",
  transcription: "transcription",
  partOfSpeech: "part_of_speech",
  level: "level",
  example: "example",
  exampleTranslation: "example_translation"
};

const timestamp = new Date()
  .toISOString()
  .replace(/[:.]/g, "-");

// ==========================================
// 5. ОСНОВНА ФУНКЦІЯ
// ==========================================

async function main() {
  const loadedFiles = [];
  const backups = [];

  const categoryChanges = [];
  const fieldChanges = [];
  const dirtyWords = new Set();

  try {
    // 1. Завантажуємо словники.
    for (const fileName of files) {
      const filePath = path.join(__dirname, fileName);

      const items = JSON.parse(
        fs.readFileSync(filePath, "utf8")
      );

      if (!Array.isArray(items)) {
        throw new Error(`${fileName} не містить масив слів.`);
      }

      loadedFiles.push({
        fileName,
        filePath,
        items
      });
    }

    const allWords = loadedFiles.flatMap(file => file.items);

    // 2. Підготовка запитів до SQLite.
    const findDatabaseWord = db.prepare(
      `SELECT word, category, translation, transcription,
              part_of_speech, level, example, example_translation
       FROM words
       WHERE LOWER(word) = LOWER(?)`
    );

    // 3. Перевіряємо наявність слів, дублікатів та синхронізацію.
    const seenWords = new Set();

    for (const item of allWords) {
      if (
        !item.word ||
        typeof item.word !== "string"
      ) {
        throw new Error("Знайдено запис без правильної назви слова.");
      }

      const key = item.word.toLowerCase();

      if (seenWords.has(key)) {
        throw new Error(`Дублікат слова в JSON: ${item.word}`);
      }

      seenWords.add(key);

      const databaseWord = findDatabaseWord.get(item.word);

      if (!databaseWord) {
        throw new Error(`У SQLite немає слова: ${item.word}`);
      }

      // Перевіряємо, чи не залишилися несинхронізовані зміни.
      for (const [jsonField, databaseField] of Object.entries(databaseFields)) {
        if (databaseWord[databaseField] !== item[jsonField]) {
          throw new Error(
            `Розбіжність для "${item.word}" у полі "${jsonField}". ` +
            `Спочатку перевіримо синхронізацію JSON і SQLite.`
          );
        }
      }
    }

    const databaseCount = db.prepare(
      "SELECT COUNT(*) AS total FROM words"
    ).get().total;

    if (seenWords.size !== databaseCount) {
      throw new Error(
        "Кількість слів у JSON та SQLite не збігається."
      );
    }

    // Перевіряємо, чи всі слова з правил існують.
    const allRuleWords = [
      ...Object.keys(wordCategories),
      ...Object.keys(wordFieldUpdates)
    ];

    for (const word of allRuleWords) {
      const matches = allWords.filter(
        item => item.word.toLowerCase() === word.toLowerCase()
      );

      if (matches.length !== 1) {
        throw new Error(
          `Для слова "${word}" очікується один запис, ` +
          `знайдено ${matches.length}.`
        );
      }
    }

    // ==========================================
    // 6. ВИЗНАЧАЄМО ЗМІНИ
    // ==========================================

    for (const file of loadedFiles) {
      for (const item of file.items) {
        const key = item.word.toLowerCase();
        const databaseWord = findDatabaseWord.get(item.word);

        // Зміна категорії.
        const newCategory =
          wordCategories[key] ||
          categoryAliases[item.category];

        if (newCategory && newCategory !== item.category) {
          categoryChanges.push({
            word: item.word,
            newValue: newCategory
          });

          item.category = newCategory;
          dirtyWords.add(key);
        }

        // Додаткові заплановані поля.
        const updates = {
          ...(wordFieldUpdates[key] || {})
        };

        // Усі числівники в категорії Numbers мають
        // однакову назву частини мови.
        if (
          item.category === "Numbers" &&
          ["number", "numeral"].includes(item.partOfSpeech)
        ) {
          updates.partOfSpeech = "numeral";
        }

        // Уніфікуємо назву вигуків.
        if (item.partOfSpeech === "exclamation") {
          updates.partOfSpeech = "interjection";
        }

        // Застосовуємо зміни до JSON і готуємо SQLite.
        for (const [field, newValue] of Object.entries(updates)) {
          if (!Object.prototype.hasOwnProperty.call(databaseFields, field)) {
            throw new Error(`Невідоме поле для оновлення: ${field}`);
          }

          if (
            typeof newValue !== "string" ||
            newValue.trim() === ""
          ) {
            throw new Error(
              `Порожнє або неправильне значення: ${item.word}, ${field}`
            );
          }

          const oldValue = item[field];
          const databaseField = databaseFields[field];

          if (oldValue === newValue) {
            if (databaseWord[databaseField] !== newValue) {
              throw new Error(
                `JSON та SQLite не збігаються для ${item.word}, ${field}.`
              );
            }

            continue;
          }

          // Змінюємо JSON.
          item[field] = newValue;
          dirtyWords.add(key);

          // Записуємо зміну для SQLite.
          fieldChanges.push({
            word: item.word,
            field,
            newValue
          });
        }
      }
    }

    // ==========================================
    // 7. ПЕРЕВІРКА ОНОВЛЕНОГО СЛОВНИКА
    // ==========================================

    const updatedWords = loadedFiles.flatMap(
      file => file.items
    );

    const validationErrors = validateDictionary(updatedWords);

    if (validationErrors.length > 0) {
      throw new Error(
        "Помилки валідації: " +
        JSON.stringify(validationErrors)
      );
    }

    // Перевірка назв категорій.
    const categoryVariants = new Map();

    for (const item of updatedWords) {
      const category = item.category.trim();
      const key = category.toLowerCase();

      if (!categoryVariants.has(key)) {
        categoryVariants.set(key, new Set());
      }

      categoryVariants.get(key).add(category);
    }

    for (const variants of categoryVariants.values()) {
      if (variants.size > 1) {
        throw new Error(
          "Виявлено різні написання однієї категорії: " +
          [...variants].join(", ")
        );
      }
    }

    // Визначаємо змінені файли.
    const changedFiles = loadedFiles.filter(file =>
      file.items.some(item =>
        dirtyWords.has(item.word.toLowerCase())
      )
    );

    if (changedFiles.length === 0) {
      console.log("Усі категорії та словникові записи вже впорядковані.");
      return;
    }

    // ==========================================
    // 8. РЕЗЕРВНІ КОПІЇ
    // ==========================================

    for (const file of changedFiles) {
      const backupPath =
        file.filePath + `.before-update-${timestamp}.bak`;

      fs.copyFileSync(file.filePath, backupPath);

      backups.push({
        original: file.filePath,
        backup: backupPath
      });
    }

    const databaseBackup = path.join(
      __dirname,
      "..",
      "database",
      `lingua-pet-before-update-${timestamp}.sqlite`
    );

    await db.backup(databaseBackup);

    // ==========================================
    // 9. ПІДГОТОВКА SQL-ЗАПИТІВ
    // ==========================================

    const updateStatements = {};

    for (const [jsonField, databaseField] of Object.entries(databaseFields)) {
      updateStatements[jsonField] = db.prepare(
        `UPDATE words
         SET ${databaseField} = ?
         WHERE LOWER(word) = LOWER(?)`
      );
    }

    // ==========================================
    // 10. СИНХРОННЕ ОНОВЛЕННЯ SQLITE ТА JSON
    // ==========================================

    const updateTransaction = db.transaction(() => {

      // Категорії.
      for (const change of categoryChanges) {
        const result = updateStatements.category.run(
          change.newValue,
          change.word
        );

        if (result.changes !== 1) {
          throw new Error(
            `Не вдалося оновити категорію слова ${change.word}.`
          );
        }
      }

      // Переклади, транскрипції, частини мови, приклади.
      for (const change of fieldChanges) {
        const result = updateStatements[change.field].run(
          change.newValue,
          change.word
        );

        if (result.changes !== 1) {
          throw new Error(
            `Не вдалося оновити ${change.field} для ${change.word}.`
          );
        }
      }

      // Записуємо JSON-файли.
      for (const file of changedFiles) {
        fs.writeFileSync(
          file.filePath,
          JSON.stringify(file.items, null, 2) + "\n",
          "utf8"
        );
      }
    });

    try {
      updateTransaction();
    } catch (error) {
      // Повертаємо JSON до попереднього стану,
      // якщо транзакція не завершилася.
      for (const backup of backups) {
        fs.copyFileSync(
          backup.backup,
          backup.original
        );
      }

      throw error;
    }

    // ==========================================
    // 11. РЕЗУЛЬТАТ
    // ==========================================

    const transcriptionCount = fieldChanges.filter(
      item => item.field === "transcription"
    ).length;

    const translationCount = fieldChanges.filter(
      item => item.field === "translation"
    ).length;

    const partOfSpeechCount = fieldChanges.filter(
      item => item.field === "partOfSpeech"
    ).length;

    const exampleCount = fieldChanges.filter(
      item =>
        item.field === "example" ||
        item.field === "exampleTranslation"
    ).length;

    console.log("\nОновлення словника успішно завершено!");
    console.log("Змінено категорій:", categoryChanges.length);
    console.log("Змінено транскрипцій:", transcriptionCount);
    console.log("Змінено перекладів:", translationCount);
    console.log("Змінено частин мови:", partOfSpeechCount);
    console.log("Змінено прикладів:", exampleCount);
    console.log("Усього змін словникових полів:", fieldChanges.length);
    console.log("Оновлено JSON-файлів:", changedFiles.length);
    console.log("Резервна копія SQLite:", databaseBackup);

    for (const backup of backups) {
      console.log("Резервна копія JSON:", backup.backup);
    }

  } catch (error) {
    console.error("\nПомилка оновлення:", error.message);
    process.exitCode = 1;

  } finally {
    db.close();
  }
}

main();
