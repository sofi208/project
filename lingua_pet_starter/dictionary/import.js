
const db = require("../database/db");
const dictionary = require("./index");

// Перевіряємо словник перед імпортом
const errors = dictionary.validateDictionary(dictionary.words);

if (errors.length > 0) {
  console.error("Знайдено помилки у словнику:");

  errors.forEach((error) => {
    console.error("-", error);
  });

  db.close();
  process.exit(1);
}

const insertWord = db.prepare(`
  INSERT INTO words (
    word,
    translation,
    transcription,
    part_of_speech,
    level,
    category,
    example,
    example_translation
  )
  SELECT
    @word,
    @translation,
    @transcription,
    @partOfSpeech,
    @level,
    @category,
    @example,
    @exampleTranslation
  WHERE NOT EXISTS (
    SELECT 1 FROM words
    WHERE word = @word COLLATE NOCASE
  )
`);

const importWords = db.transaction((words) => {
  let added = 0;
  let skipped = 0;

  for (const word of words) {
    const result = insertWord.run(word);

    if (result.changes > 0) {
      added++;
    } else {
      skipped++;
    }
  }

  return { added, skipped };
});

try {
  const result = importWords(dictionary.words);

  const total = db.prepare(
    "SELECT COUNT(*) AS count FROM words"
  ).get().count;

  console.log("Імпорт бібліотеки завершено!");
  console.log("Додано нових слів:", result.added);
  console.log("Пропущено дублікатів:", result.skipped);
  console.log("Усього слів у базі:", total);

} catch (error) {
  console.error("Помилка імпорту:", error.message);
  process.exitCode = 1;

} finally {
  db.close();
}
