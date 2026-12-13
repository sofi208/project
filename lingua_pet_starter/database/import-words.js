
const db = require("./db");
const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "words-batch-1.json");

try {
  const words = JSON.parse(fs.readFileSync(filePath, "utf8"));

  if (!Array.isArray(words)) {
    throw new Error("Файл повинен містити масив слів.");
  }

  const findWord = db.prepare(`
    SELECT id FROM words
    WHERE word = ? COLLATE NOCASE
  `);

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
    VALUES (
      @word,
      @translation,
      @transcription,
      @partOfSpeech,
      @level,
      @category,
      @example,
      @exampleTranslation
    )
  `);

  let added = 0;
  let skipped = 0;

  const importWords = db.transaction((items) => {
    for (const word of items) {
      const requiredFields = [
        "word",
        "translation",
        "partOfSpeech",
        "level",
        "category",
        "example",
        "exampleTranslation"
      ];

      const valid = requiredFields.every(
        (field) =>
          typeof word[field] === "string" &&
          word[field].trim() !== ""
      );

      if (
        !valid ||
        !["A1", "A2", "B1"].includes(word.level)
      ) {
        throw new Error(
          `Некоректний запис: ${word.word || "невідоме слово"}`
        );
      }

      if (findWord.get(word.word.trim())) {
        skipped++;
        continue;
      }

      insertWord.run({
        ...word,
        word: word.word.trim()
      });

      added++;
    }
  });

  importWords(words);

  console.log("Імпорт завершено!");
  console.log(`Додано слів: ${added}`);
  console.log(`Пропущено дублікатів: ${skipped}`);

} catch (error) {
  console.error("Помилка імпорту:", error.message);
  process.exitCode = 1;
} finally {
  db.close();
}
