
const A1 = require("./A1.json");
const A2 = require("./A2.json");
const B1 = require("./B1.json");

// Об'єднання всіх рівнів
const words = [
  ...A1,
  ...A2,
  ...B1
];

// Перевірка структури словника
function validateDictionary(items) {
  const requiredFields = [
    "word",
    "translation",
    "transcription",
    "partOfSpeech",
    "level",
    "category",
    "example",
    "exampleTranslation"
  ];

  const seen = new Set();
  const errors = [];

  items.forEach((word, index) => {
    const position = index + 1;

    for (const field of requiredFields) {
      if (
        typeof word[field] !== "string" ||
        word[field].trim() === ""
      ) {
        errors.push(
          `Слово №${position}: відсутнє поле ${field}`
        );
      }
    }

    if (!["A1", "A2", "B1"].includes(word.level)) {
      errors.push(
        `Слово №${position}: неправильний рівень ${word.level}`
      );
    }

    if (word.word) {
      const normalized = word.word.trim().toLowerCase();

      if (seen.has(normalized)) {
        errors.push(`Дублікат слова: ${word.word}`);
      }

      seen.add(normalized);
    }
  });

  return errors;
}

// Статистика словника
function getDictionaryStats() {
  return {
    total: words.length,
    A1: A1.length,
    A2: A2.length,
    B1: B1.length
  };
}

module.exports = {
  words,
  A1,
  A2,
  B1,
  validateDictionary,
  getDictionaryStats
};
