
const express = require("express");
const path = require("path");
const db = require("./database/db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ==========================================
// ПЕРЕВІРКА РОБОТИ СЕРВЕРА
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "Lingua Pet"
  });
});

// ==========================================
// СПИСОК СЛІВ
// ==========================================

app.get("/api/words", (req, res) => {
  const {
    search = "",
    level = "",
    partOfSpeech = "",
    letter = "",
    sort = "alphabetical",
    page = "1",
    limit = "20"
  } = req.query;

  const safePage = Math.max(
    1,
    Number.parseInt(page, 10) || 1
  );

  const safeLimit = Math.min(
    100,
    Math.max(1, Number.parseInt(limit, 10) || 20)
  );

  const conditions = [];
  const params = {};

  // Пошук англійською та українською
const searchText = String(search).trim().replace(/\s+/g, " ");

if (searchText) {
  conditions.push(`
    (
      LOWER(word) LIKE LOWER(@search)
      OR LOWER(translation) LIKE LOWER(@search)
    )
  `);

  params.search = `%${searchText}%`;
}

  // Фільтр за рівнем
  if (["A1", "A2", "B1"].includes(level)) {
    conditions.push("level = @level");
    params.level = level;
  }

  // Фільтр за частиною мови
  if (partOfSpeech) {
    conditions.push("part_of_speech = @partOfSpeech");
    params.partOfSpeech = partOfSpeech;
  }

  // Фільтр за першою літерою
  if (/^[A-Za-z]$/.test(letter)) {
    conditions.push(
      "UPPER(substr(word, 1, 1)) = UPPER(@letter)"
    );

    params.letter = letter;
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  // Сортування
  const orderBy = sort === "level"
    ? "CASE level WHEN 'A1' THEN 1 WHEN 'A2' THEN 2 ELSE 3 END, word COLLATE NOCASE"
    : "word COLLATE NOCASE";

  // Загальна кількість слів
  const total = db.prepare(
    `SELECT COUNT(*) AS count FROM words ${where}`
  ).get(params).count;

  // Отримання слів
  const words = db.prepare(`
    SELECT
      id,
      word,
      translation,
      transcription,
      part_of_speech AS partOfSpeech,
      level,
      category,
      example,
      example_translation AS exampleTranslation
    FROM words
    ${where}
    ORDER BY ${orderBy}
    LIMIT @limit OFFSET @offset
  `).all({
    ...params,
    limit: safeLimit,
    offset: (safePage - 1) * safeLimit
  });

  res.json({
    words,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      pages: Math.ceil(total / safeLimit)
    }
  });
});

// ==========================================
// КАТЕГОРІЇ ТА СЛОВА ДЛЯ КАРТОК
// ==========================================

// Отримати список категорій
app.get("/api/flashcards/categories", (req, res) => {
  try {
    const categories = db.prepare(`
      SELECT DISTINCT category
      FROM words
      WHERE category IS NOT NULL AND TRIM(category) != ''
      ORDER BY category COLLATE NOCASE
    `).all().map(item => item.category);

    res.json({ categories });
  } catch (error) {
    console.error("Помилка категорій карток:", error.message);
    res.status(500).json({ error: "Не вдалося завантажити категорії." });
  }
});

// Отримати слова вибраної категорії

app.get("/api/flashcards", (req, res) => {
  try {
    const mode = String(req.query.mode || "all").trim();
    const level = String(req.query.level || "").trim();
    const category = String(req.query.category || "").trim();

    let sql = `
      SELECT
        id,
        word,
        translation,
        transcription,
        part_of_speech AS partOfSpeech,
        level,
        category
      FROM words
      WHERE 1 = 1
    `;

    const params = [];

    if (mode === "level") {
      if (!["A1", "A2", "B1"].includes(level)) {
        return res.status(400).json({
          error: "Обери правильний рівень."
        });
      }

      sql += " AND level = ?";
      params.push(level);

    } else if (mode === "category") {
      if (!category) {
        return res.status(400).json({
          error: "Обери категорію."
        });
      }

      sql += " AND category = ?";
      params.push(category);

    } else if (mode !== "all") {
      return res.status(400).json({
        error: "Невідомий режим навчання."
      });
    }

    sql += " ORDER BY word COLLATE NOCASE";

    const words = db.prepare(sql).all(...params);

    res.json({ words });

  } catch (error) {
    console.error("Помилка карток:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити картки."
    });
  }
});
// ==========================================
// ВИВЧЕНІ СЛОВА
// ==========================================

// Отримати всі вивчені слова
app.get("/api/learned-words", (req, res) => {
  try {
    const words = db.prepare(`
      SELECT word_id AS wordId, learned_at AS learnedAt
      FROM learned_words
      ORDER BY learned_at DESC
    `).all();

    res.json({
      words,
      total: words.length
    });

  } catch (error) {
    console.error("Помилка завантаження вивчених слів:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити вивчені слова."
    });
  }
});

// Позначити слово як вивчене
app.post("/api/learned-words", (req, res) => {
  try {
    const wordId = Number(req.body.wordId);

    if (!Number.isInteger(wordId) || wordId <= 0) {
      return res.status(400).json({
        error: "Некоректний ID слова."
      });
    }

    const word = db.prepare(`
      SELECT id FROM words WHERE id = ?
    `).get(wordId);

    if (!word) {
      return res.status(404).json({
        error: "Такого слова не знайдено."
      });
    }

    const today = getKyivDate();

    const saveWord = db.transaction(() => {
      const insertWord = db.prepare(`
        INSERT OR IGNORE INTO learned_words (word_id)
        VALUES (?)
      `).run(wordId);

      const total = db.prepare(`
        SELECT COUNT(*) AS count
        FROM learned_words
      `).get().count;

      let reward = 0;

      // Враховуємо лише справді нове вивчене слово
      if (insertWord.changes > 0) {
        db.prepare(`
          INSERT OR IGNORE INTO daily_tasks
          (task_date, task_id, progress, target)
          VALUES (?, 'learn_words', 0, 5)
        `).run(today);

        db.prepare(`
          UPDATE daily_tasks
          SET
            progress = MIN(progress + 1, target),
            completed = CASE
              WHEN progress + 1 >= target THEN 1
              ELSE 0
            END,
            completed_at = CASE
              WHEN progress + 1 >= target
              THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
              ELSE completed_at
            END
          WHERE task_date = ?
            AND task_id = 'learn_words'
            AND completed = 0
        `).run(today);
      }

      const task = db.prepare(`
        SELECT progress, completed, reward_claimed
        FROM daily_tasks
        WHERE task_date = ?
          AND task_id = 'learn_words'
      `).get(today);

      // Нараховуємо 5 монет лише один раз
      if (task && task.completed && !task.reward_claimed) {
        const claim = db.prepare(`
          INSERT OR IGNORE INTO reward_claims
          (activity, completion_key, coins)
          VALUES ('dailyLearnWords', ?, 5)
        `).run(`learn-words-${today}`);

        if (claim.changes > 0) {
          db.prepare(`
            UPDATE coin_balance
            SET coins = coins + 5
            WHERE id = 1
          `).run();

          reward = 5;
        }

        db.prepare(`
          UPDATE daily_tasks
          SET reward_claimed = 1
          WHERE task_date = ?
            AND task_id = 'learn_words'
        `).run(today);
      }

      return {
        total,
        dailyTask: {
          id: "learn_words",
          progress: task ? task.progress : 0,
          target: 5,
          completed: task ? Boolean(task.completed) : false,
          rewardClaimed: task ? Boolean(task.reward_claimed) : false,
          reward
        }
      };
    });

    const result = saveWord();

    res.json({
      success: true,
      ...result
    });

  } catch (error) {
    console.error("Помилка збереження вивченого слова:", error);

    res.status(500).json({
      error: "Не вдалося зберегти слово."
    });
  }
});
// ==========================================
// ЩОДЕННІ ЗАВДАННЯ
// ==========================================

function getKyivDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv"
  }).format(new Date());
}

// Отримати прогрес щоденного завдання
app.get("/api/daily-tasks", (req, res) => {
  try {
    const today = getKyivDate();

    const tasks = [
  { id: "learn_words", target: 5, reward: 5 },
  { id: "quiz", target: 1, reward: 5 },
  { id: "review", target: 10, reward: 5 }
];

    const result = tasks.map(task => {
      const saved = db.prepare(`
        SELECT progress, completed, reward_claimed
        FROM daily_tasks
        WHERE task_date = ? AND task_id = ?
      `).get(today, task.id);

      return {
        ...task,
        progress: saved ? saved.progress : 0,
        completed: saved ? Boolean(saved.completed) : false,
        rewardClaimed: saved ? Boolean(saved.reward_claimed) : false
      };
    });

    res.json({ date: today, tasks: result });

  } catch (error) {
    console.error("Помилка отримання щоденних завдань:", error);

    res.status(500).json({
      error: "Не вдалося отримати щоденні завдання."
    });
  }
});

// ==========================================
// ЗАВЕРШЕННЯ ЩОДЕННОГО МІНІТЕСТУ
// ==========================================

app.post("/api/daily-tasks/complete-quiz", (req, res) => {
  try {
    const today = getKyivDate();

    const completeQuiz = db.transaction(() => {
      db.prepare(`
        INSERT OR IGNORE INTO daily_tasks
        (task_date, task_id, progress, target)
        VALUES (?, 'quiz', 0, 1)
      `).run(today);

      db.prepare(`
        UPDATE daily_tasks
        SET progress = 1,
            completed = 1,
            completed_at = COALESCE(
              completed_at,
              CURRENT_TIMESTAMP
            )
        WHERE task_date = ?
          AND task_id = 'quiz'
      `).run(today);

      const task = db.prepare(`
        SELECT progress, completed, reward_claimed
        FROM daily_tasks
        WHERE task_date = ? AND task_id = 'quiz'
      `).get(today);

      let reward = 0;

      if (!task.reward_claimed) {
        const claim = db.prepare(`
          INSERT OR IGNORE INTO reward_claims
          (activity, completion_key, coins)
          VALUES ('dailyQuiz', ?, 5)
        `).run(`quiz-${today}`);

        if (claim.changes > 0) {
          db.prepare(`
            UPDATE coin_balance
            SET coins = coins + 5
            WHERE id = 1
          `).run();

          reward = 5;
        }

        db.prepare(`
          UPDATE daily_tasks
          SET reward_claimed = 1
          WHERE task_date = ? AND task_id = 'quiz'
        `).run(today);
      }

      return {
        progress: task.progress,
        completed: Boolean(task.completed),
        rewardClaimed: true,
        reward
      };
    });

    res.json(completeQuiz());

  } catch (error) {
    console.error("Помилка щоденного мінітесту:", error);

    res.status(500).json({
      error: "Не вдалося зарахувати щоденний мінітест."
    });
  }
});

// ==========================================
// ЗАВЕРШЕННЯ ЩОДЕННОГО ПОВТОРЕННЯ
// ==========================================


app.post("/api/daily-tasks/complete-review", (req, res) => {
  try {
    const today = getKyivDate();
    const progress = Math.max(
      0,
      Math.min(10, Math.floor(Number(req.body.progress) || 0))
    );

    const completeReview = db.transaction(() => {
      db.prepare(`
        INSERT OR IGNORE INTO daily_tasks
        (task_date, task_id, progress, target)
        VALUES (?, 'review', 0, 10)
      `).run(today);

      db.prepare(`
        UPDATE daily_tasks
        SET target = 10,
            progress = MAX(progress, ?),
            completed = CASE
              WHEN MAX(progress, ?) >= 10 THEN 1
              ELSE 0
            END,
            completed_at = CASE
              WHEN MAX(progress, ?) >= 10
              THEN COALESCE(completed_at, CURRENT_TIMESTAMP)
              ELSE completed_at
            END
        WHERE task_date = ? AND task_id = 'review'
      `).run(progress, progress, progress, today);

      const task = db.prepare(`
        SELECT progress, completed, reward_claimed
        FROM daily_tasks
        WHERE task_date = ? AND task_id = 'review'
      `).get(today);

      let reward = 0;

      if (task.completed && !task.reward_claimed) {
        const claim = db.prepare(`
          INSERT OR IGNORE INTO reward_claims
          (activity, completion_key, coins)
          VALUES ('dailyReview', ?, 5)
        `).run(`review-${today}`);

        if (claim.changes > 0) {
          db.prepare(`
            UPDATE coin_balance
            SET coins = coins + 5
            WHERE id = 1
          `).run();

          reward = 5;
        }

        db.prepare(`
          UPDATE daily_tasks
          SET reward_claimed = 1
          WHERE task_date = ? AND task_id = 'review'
        `).run(today);
      }

      const updatedTask = db.prepare(`
        SELECT progress, completed, reward_claimed
        FROM daily_tasks
        WHERE task_date = ? AND task_id = 'review'
      `).get(today);

      return {
        progress: updatedTask.progress,
        target: 10,
        completed: Boolean(updatedTask.completed),
        rewardClaimed: Boolean(updatedTask.reward_claimed),
        reward
      };
    });

    res.json(completeReview());

  } catch (error) {
    console.error("Помилка щоденного повторення:", error);

    res.status(500).json({
      error: "Не вдалося зарахувати щоденне повторення."
    });
  }
});



// ==========================================
// ЗОВНІШНІЙ АНГЛІЙСЬКИЙ СЛОВНИК
// ==========================================


app.get("/api/dictionary/:word", async (req, res) => {
  const originalWord = String(req.params.word || "").trim();

  const isUkrainian = /^[а-яіїєґ'’ʼ-]+$/i.test(originalWord);
  const isEnglish = /^[a-z]+(?:[-'][a-z]+)*$/i.test(originalWord);

  if (!isUkrainian && !isEnglish) {
    return res.status(400).json({
      error: "Введи одне слово англійською або українською."
    });
  }

  try {
    let word = originalWord.toLowerCase();

    // Якщо ввели українське слово — перекладаємо його англійською
    if (isUkrainian) {
      const translationUrl = new URL(
        "https://api.mymemory.translated.net/get"
      );

      translationUrl.searchParams.set("q", originalWord);
      translationUrl.searchParams.set("langpair", "uk|en");

      const translationResponse = await fetch(translationUrl);

      if (!translationResponse.ok) {
        throw new Error("Сервіс перекладу тимчасово недоступний.");
      }

      const translationData = await translationResponse.json();

      const translatedText =
        translationData.responseData?.translatedText || "";

      word = translatedText
        .trim()
        .split(/\s+/)[0]
        .replace(/^[^a-z]+|[^a-z'-]+$/gi, "")
        .toLowerCase();

      if (
        translationData.responseStatus !== 200 ||
        !/^[a-z]+(?:[-'][a-z]+)*$/.test(word)
      ) {
        return res.status(404).json({
          error: "Не вдалося знайти англійський відповідник цього слова."
        });
      }
    }

    // Шукаємо англійське слово у зовнішньому словнику
    const dictionaryResponse = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`
    );

    if (dictionaryResponse.status === 404) {
      return res.status(404).json({
        error: "Цього слова не знайдено у зовнішньому словнику."
      });
    }

    if (!dictionaryResponse.ok) {
      throw new Error("Зовнішній словник тимчасово недоступний.");
    }

    const entries = await dictionaryResponse.json();

    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(404).json({
        error: "Інформацію про слово не знайдено."
      });
    }

    const entry = entries[0];

    const phonetic =
      entry.phonetic ||
      entry.phonetics?.find((item) => item.text)?.text ||
      "";

    const meanings = (entry.meanings || []).map((meaning) => ({
      partOfSpeech: meaning.partOfSpeech || "",
      definitions: (meaning.definitions || []).slice(0, 3).map((item) => ({
        definition: item.definition || "",
        example: item.example || "",
        synonyms: item.synonyms || []
      }))
    }));

    // Переклад українською
    let translation = originalWord;

    if (isEnglish) {
      try {
        const translationUrl = new URL(
          "https://api.mymemory.translated.net/get"
        );

        translationUrl.searchParams.set("q", word);
        translationUrl.searchParams.set("langpair", "en|uk");

        const translationResponse = await fetch(translationUrl);

        if (translationResponse.ok) {
          const translationData = await translationResponse.json();

          if (
            translationData.responseStatus === 200 &&
            translationData.responseData?.translatedText
          ) {
            translation = translationData.responseData.translatedText;
          }
        }
      } catch (error) {
        console.error("Помилка перекладу:", error.message);
      }
    }

    res.json({
      word: entry.word || word,
      translation,
      transcription: phonetic,
      meanings,
      sourceUrls: entry.sourceUrls || []
    });

  } catch (error) {
    console.error("Помилка зовнішнього словника:", error.message);

    res.status(502).json({
      error: "Не вдалося отримати дані. Спробуй пізніше."
    });
  }
});

// ==========================================
// МОЇ ЗБЕРЕЖЕНІ СЛОВА
// ==========================================

// Отримати всі збережені слова
app.get("/api/saved-words", (req, res) => {
  try {
    const words = db.prepare(`
      SELECT
        id,
        word,
        translation,
        transcription,
        meanings_json,
        source_urls_json,
        created_at
      FROM saved_words
      ORDER BY created_at DESC, id DESC
    `).all();

    const result = words.map((item) => ({
      id: item.id,
      word: item.word,
      translation: item.translation,
      transcription: item.transcription,
      meanings: JSON.parse(item.meanings_json || "[]"),
      sourceUrls: JSON.parse(item.source_urls_json || "[]"),
      createdAt: item.created_at
    }));

    res.json({ words: result });

  } catch (error) {
    console.error("Помилка отримання збережених слів:", error.message);
    res.status(500).json({
      error: "Не вдалося отримати збережені слова."
    });
  }
});


// Зберегти нове слово
app.post("/api/saved-words", (req, res) => {
  try {
    const {
      word,
      translation = "",
      transcription = "",
      meanings = [],
      sourceUrls = []
    } = req.body || {};

    const safeWord = String(word || "").trim().toLowerCase();

    if (!/^[a-z]+(?:[-'][a-z]+)*$/.test(safeWord)) {
      return res.status(400).json({
        error: "Некоректне англійське слово."
      });
    }

    if (
      typeof translation !== "string" ||
      typeof transcription !== "string" ||
      !Array.isArray(meanings) ||
      !Array.isArray(sourceUrls)
    ) {
      return res.status(400).json({
        error: "Некоректні дані слова."
      });
    }

    // Обмежуємо кількість і довжину отриманих даних
    const safeMeanings = meanings.slice(0, 10).map((meaning) => ({
      partOfSpeech: String(meaning.partOfSpeech || "").slice(0, 50),
      definitions: Array.isArray(meaning.definitions)
        ? meaning.definitions.slice(0, 5).map((item) => ({
            definition: String(item.definition || "").slice(0, 1000),
            example: String(item.example || "").slice(0, 1000),
            synonyms: Array.isArray(item.synonyms)
              ? item.synonyms.slice(0, 10).map((value) =>
                  String(value).slice(0, 100)
                )
              : []
          }))
        : []
    }));

    const safeSourceUrls = sourceUrls
      .filter((url) => {
        try {
          return new URL(url).protocol === "https:";
        } catch {
          return false;
        }
      })
      .slice(0, 10);

    const insert = db.prepare(`
      INSERT OR IGNORE INTO saved_words
      (word, translation, transcription, meanings_json, source_urls_json)
      VALUES (?, ?, ?, ?, ?)
    `);

    
const insertResult = insert.run(
  safeWord,
  translation.slice(0, 500),
  transcription.slice(0, 100),
  JSON.stringify(safeMeanings),
  JSON.stringify(safeSourceUrls)
);


    const savedWord = db.prepare(`
      SELECT id, word
      FROM saved_words
      WHERE word = ?
    `).get(safeWord);

    res.status(201).json({
      message: "Слово збережено.",
alreadySaved: insertResult.changes === 0,
      id: savedWord.id,
      word: savedWord.word
    });

  } catch (error) {
    console.error("Помилка збереження слова:", error.message);

    res.status(500).json({
      error: "Не вдалося зберегти слово."
    });
  }
});


// Видалити збережене слово
app.delete("/api/saved-words/:id", (req, res) => {
  const id = Number.parseInt(req.params.id, 10);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({
      error: "Некоректний ID слова."
    });
  }

  try {
    const result = db.prepare(`
      DELETE FROM saved_words
      WHERE id = ?
    `).run(id);

    if (result.changes === 0) {
      return res.status(404).json({
        error: "Збережене слово не знайдено."
      });
    }

    res.json({
      message: "Слово видалено."
    });

  } catch (error) {
    console.error("Помилка видалення слова:", error.message);

    res.status(500).json({
      error: "Не вдалося видалити слово."
    });
  }
});

// ==========================================
// СИСТЕМА МОНЕТ І НАГОРОД
// ==========================================

// Нагорода за завершення активності
const REWARDS = {
  quiz: 5,
  speed: 1,
  writing: 5,
  matching: 5,
  story: 5,
  daily: 10,
  smartReview: 3
};

// Отримати поточний баланс
app.get("/api/coins", (req, res) => {
  try {
    const balance = db.prepare(`
      SELECT coins
      FROM coin_balance
      WHERE id = 1
    `).get();

    res.json({
      coins: balance ? balance.coins : 30
    });

  } catch (error) {
    console.error("Помилка отримання балансу:", error.message);

    res.status(500).json({
      error: "Не вдалося отримати баланс монет."
    });
  }
});
// ==========================================
// ОТРИМАННЯ ДОСВІДУ ГРАВЦЯ
// ==========================================

app.get("/api/experience", (req, res) => {
  try {
    const experience = db.prepare(`
      SELECT total_xp
      FROM player_experience
      WHERE id = 1
    `).get();

    res.json({
      totalXP: experience ? experience.total_xp : 0
    });

  } catch (error) {
    console.error("Помилка отримання досвіду:", error.message);

    res.status(500).json({
      error: "Не вдалося отримати досвід."
    });
  }
});

// ==========================================
// ЗБЕРЕЖЕННЯ РЕЗУЛЬТАТІВ НАВЧАННЯ
// ==========================================


app.post("/api/learning-sessions", (req, res) => {
  try {
    const {
      activity,
      completionKey,
      correctAnswers,
      totalQuestions,
      level
    } = req.body || {};

    // Дозволені навчальні активності
    if (!["quiz", "writing"].includes(activity)) {
      return res.status(400).json({
        error: "Невідомий тип навчальної активності."
      });
    }

    // Перевіряємо ідентифікатор проходження
    if (
      typeof completionKey !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(completionKey)
    ) {
      return res.status(400).json({
        error: "Некоректний ідентифікатор проходження."
      });
    }

    // Перевіряємо кількість запитань
    if (
      !Number.isInteger(totalQuestions) ||
      totalQuestions < 1 ||
      totalQuestions > 100
    ) {
      return res.status(400).json({
        error: "Некоректна кількість запитань."
      });
    }

    // Перевіряємо правильні відповіді
    if (
      !Number.isInteger(correctAnswers) ||
      correctAnswers < 0 ||
      correctAnswers > totalQuestions
    ) {
      return res.status(400).json({
        error: "Некоректна кількість правильних відповідей."
      });
    }

    // Письмо: одне правильно введене слово за одне проходження
    if (
      activity === "writing" &&
      (totalQuestions !== 1 || correctAnswers !== 1)
    ) {
      return res.status(400).json({
        error: "Некоректний результат письмової вправи."
      });
    }

    // Перевіряємо рівень
    if (
      level !== null &&
      level !== undefined &&
      !["A1", "A2", "B1"].includes(level)
    ) {
      return res.status(400).json({
        error: "Некоректний рівень."
      });
    }

    const incorrectAnswers = totalQuestions - correctAnswers;

    // Розрахунок XP
    const xp = activity === "quiz"
      ? correctAnswers * 2 + 5
      : correctAnswers * 2;

    // Зберігаємо результат без дублікатів
    const saveSession = db.transaction(() => {
      const insert = db.prepare(`
        INSERT OR IGNORE INTO learning_sessions (
          activity,
          completion_key,
          correct_answers,
          incorrect_answers,
          total_questions,
          level
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        activity,
        completionKey,
        correctAnswers,
        incorrectAnswers,
        totalQuestions,
        level || null
      );

      if (insert.changes === 0) {
        return {
          saved: false,
          xpAwarded: 0
        };
      }

      const claim = db.prepare(`
        INSERT OR IGNORE INTO xp_claims (
          activity,
          completion_key,
          xp
        )
        VALUES (?, ?, ?)
      `).run(activity, completionKey, xp);

      if (claim.changes > 0) {
        db.prepare(`
          UPDATE player_experience
          SET total_xp = total_xp + ?
          WHERE id = 1
        `).run(xp);
      }

      return {
        saved: true,
        xpAwarded: claim.changes > 0 ? xp : 0
      };
    });

    const result = saveSession();

    const experience = db.prepare(`
      SELECT total_xp
      FROM player_experience
      WHERE id = 1
    `).get();

    res.json({
      ...result,
      totalXP: experience.total_xp
    });

  } catch (error) {
    console.error(
      "Помилка збереження статистики:",
      error.message
    );

    res.status(500).json({
      error: "Не вдалося зберегти статистику."
    });
  }
});


// ==========================================
// ОТРИМАННЯ СТАТИСТИКИ НАВЧАННЯ
// ==========================================


app.get("/api/learning-sessions", (req, res) => {
  try {
    const stats = db.prepare(`
      SELECT
        COUNT(*) AS tests_completed,
        COALESCE(SUM(correct_answers), 0) AS correct_answers,
        COALESCE(SUM(incorrect_answers), 0) AS incorrect_answers,
        COALESCE(SUM(total_questions), 0) AS total_questions
      FROM learning_sessions
    `).get();

    const recentSessions = db.prepare(`
      SELECT
        activity,
        correct_answers,
        incorrect_answers,
        total_questions,
        level,
        created_at
      FROM learning_sessions
      ORDER BY id DESC
      LIMIT 20
    `).all();

    // =====================================
    // ДАТИ НАВЧАННЯ ЗА КИЄВОМ
    // =====================================

    const kyivDateFormatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Kyiv",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });

    const sessionDates = db.prepare(`
      SELECT DISTINCT created_at
      FROM learning_sessions
    `).all();

    const activeDates = new Set();

    sessionDates.forEach(session => {
      const utcDate = new Date(
        session.created_at.replace(" ", "T") + "Z"
      );

      if (!Number.isNaN(utcDate.getTime())) {
        activeDates.add(kyivDateFormatter.format(utcDate));
      }
    });

    const sortedDates = [...activeDates].sort().reverse();

    const today = kyivDateFormatter.format(new Date());

    const [year, month, day] = today.split("-").map(Number);

    const yesterdayDate = new Date(
      Date.UTC(year, month - 1, day - 1)
    );

    const yesterday = yesterdayDate
      .toISOString()
      .slice(0, 10);

    let streak = 0;

    if (
      sortedDates.length > 0 &&
      (sortedDates[0] === today || sortedDates[0] === yesterday)
    ) {
      let expectedDate = sortedDates[0];

      for (const date of sortedDates) {
        if (date !== expectedDate) {
          break;
        }

        streak++;

        const [y, m, d] = expectedDate.split("-").map(Number);

        expectedDate = new Date(
          Date.UTC(y, m - 1, d - 1)
        ).toISOString().slice(0, 10);
      }
    }

    // =====================================
    // ДАНІ ДЛЯ ГРАФІКА АКТИВНОСТІ
    // =====================================

    const allSessions = db.prepare(`
      SELECT created_at, total_questions
      FROM learning_sessions
    `).all();

    const activityByDay = {};

    allSessions.forEach(session => {
      const utcDate = new Date(
        session.created_at.replace(" ", "T") + "Z"
      );

      if (Number.isNaN(utcDate.getTime())) {
        return;
      }

      const dateKey = kyivDateFormatter.format(utcDate);

      activityByDay[dateKey] =
        (activityByDay[dateKey] || 0) +
        Number(session.total_questions || 0);
    });

    // =====================================
    // ТОЧНІСТЬ ВІДПОВІДЕЙ
    // =====================================

    const accuracy = stats.total_questions > 0
      ? Math.round(
          (stats.correct_answers / stats.total_questions) * 100
        )
      : 0;

    res.json({
  ...stats,
  accuracy,
  recentSessions,
  streak,
  activityByDay,
  activeDates: [...activeDates]
});

  } catch (error) {
    console.error(
      "Помилка отримання статистики:",
      error.message
    );

    res.status(500).json({
      error: "Не вдалося отримати статистику."
    });
  }
});


// Отримати нагороду за завершену активність
app.post("/api/coins/reward", (req, res) => {
  try {
   const {
  activity,
  completionKey,
  correctAnswers,
  totalQuestions,
  level
} = req.body || {};

    // Перевіряємо тип активності
    if (!Object.prototype.hasOwnProperty.call(REWARDS, activity)) {
      return res.status(400).json({
        error: "Невідома навчальна активність."
      });
    }

    // Перевіряємо ідентифікатор проходження
    if (
      typeof completionKey !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(completionKey)
    ) {
      return res.status(400).json({
        error: "Некоректний ідентифікатор проходження."
      });
    }
// Перевірка дати щоденного виклику
if (activity === "daily") {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv"
  }).format(new Date());

  if (completionKey !== `daily-${today}`) {
    return res.status(400).json({
      error: "Неправильна дата щоденного виклику."
    });
  }
}
    let reward = REWARDS[activity];


// Для мінітесту та швидкісного виклику
// монети залежать від правильних відповідей
if (
  activity === "quiz" ||
  activity === "speed" ||
  activity === "story"
) {
  if (
    !Number.isInteger(correctAnswers) ||
    correctAnswers < 0 ||
    correctAnswers > 100
  ) {
    return res.status(400).json({
      error: "Некоректна кількість правильних відповідей."
    });
  }

  if (activity === "quiz" || activity === "story") {
    if (
      !Number.isInteger(totalQuestions) ||
      totalQuestions < 1 ||
      totalQuestions > 100 ||
      correctAnswers > totalQuestions
    ) {
      return res.status(400).json({
        error: "Некоректна кількість питань."
      });
    }
  }

  if (activity === "story") {
    const storyRewards = {
      A1: 1,
      A2: 2,
      B1: 3
    };

    if (
      !Object.prototype.hasOwnProperty.call(
        storyRewards,
        level
      )
    ) {
      return res.status(400).json({
        error: "Некоректний рівень історії."
      });
    }

    reward = correctAnswers * storyRewards[level];
  } else {
    reward = correctAnswers;
  }
}
// Нагороди за правильно написані слова
if (activity === "writing") {
  const writingRewards = {
    A1: 1,
    A2: 2,
    B1: 3
  };

  if (!Object.prototype.hasOwnProperty.call(writingRewards, level)) {
    return res.status(400).json({
      error: "Некоректний рівень слова."
    });
  }

  reward = writingRewards[level];
}


    const claimReward = db.transaction(() => {
      const insert = db.prepare(`
        INSERT OR IGNORE INTO reward_claims
        (activity, completion_key, coins)
        VALUES (?, ?, ?)
      `).run(activity, completionKey, reward);

      // Якщо така нагорода вже була отримана
      if (insert.changes === 0) {
        const balance = db.prepare(`
          SELECT coins FROM coin_balance WHERE id = 1
        `).get();

        return {
          claimed: false,
          coins: balance.coins,
          reward: 0
        };
      }

      // Додаємо монети до загального балансу
      db.prepare(`
        UPDATE coin_balance
        SET coins = coins + ?
        WHERE id = 1
      `).run(reward);

      const balance = db.prepare(`
        SELECT coins FROM coin_balance WHERE id = 1
      `).get();

      return {
        claimed: true,
        coins: balance.coins,
        reward
      };
    });

    const result = claimReward();

    res.json(result);

  } catch (error) {
    console.error("Помилка нарахування монет:", error.message);

    res.status(500).json({
      error: "Не вдалося нарахувати нагороду."
    });
  }
});

// ==========================================
// СИСТЕМА УЛЮБЛЕНЦІВ
// ==========================================

// Отримати всіх улюбленців та статус покупки
app.get("/api/pets", (req, res) => {
  try {
    const pets = db.prepare(`
      SELECT
        pets.id,
        pets.slug,
        pets.name,
        pets.price,
        pets.image_path AS imagePath,
        CASE
          WHEN owned_pets.id IS NOT NULL THEN 1
          ELSE 0
        END AS owned,
        COALESCE(owned_pets.is_active, 0) AS isActive
      FROM pets
      LEFT JOIN owned_pets
        ON owned_pets.pet_id = pets.id
      ORDER BY pets.sort_order
    `).all();

    const balance = db.prepare(`
      SELECT coins FROM coin_balance WHERE id = 1
    `).get();

    res.json({
      pets,
      coins: balance ? balance.coins : 30
    });

  } catch (error) {
    console.error("Помилка отримання улюбленців:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити улюбленців."
    });
  }
});


// Отримати придбаних улюбленців
app.get("/api/pets/owned", (req, res) => {
  try {
    const pets = db.prepare(`
      SELECT
        pets.id,
        pets.slug,
        pets.name,
        pets.price,
        pets.image_path AS imagePath,
        owned_pets.id AS ownedPetId,
        owned_pets.is_active AS isActive,
        owned_pets.acquired_at AS acquiredAt
      FROM owned_pets
      JOIN pets ON pets.id = owned_pets.pet_id
      ORDER BY owned_pets.acquired_at
    `).all();

    res.json({ pets });

  } catch (error) {
    console.error("Помилка інвентарю улюбленців:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити придбаних улюбленців."
    });
  }
});


// Купити улюбленця
app.post("/api/pets/:slug/purchase", (req, res) => {
  try {
    const slug = String(req.params.slug || "").trim();

    const purchasePet = db.transaction(() => {
      const pet = db.prepare(`
        SELECT id, slug, name, price
        FROM pets
        WHERE slug = ?
      `).get(slug);

      if (!pet) {
        return {
          success: false,
          status: 404,
          error: "Такого улюбленця не знайдено."
        };
      }

      const existing = db.prepare(`
        SELECT id
        FROM owned_pets
        WHERE pet_id = ?
      `).get(pet.id);

      if (existing) {
        return {
          success: false,
          status: 409,
          error: "Ти вже придбав цього улюбленця."
        };
      }

      const balance = db.prepare(`
        SELECT coins
        FROM coin_balance
        WHERE id = 1
      `).get();

      if (!balance || balance.coins < pet.price) {
        return {
          success: false,
          status: 400,
          error: "Недостатньо монет для покупки.",
          coins: balance ? balance.coins : 0,
          price: pet.price
        };
      }

      const activePet = db.prepare(`
        SELECT id
        FROM owned_pets
        WHERE is_active = 1
      `).get();

      const isActive = activePet ? 0 : 1;

      const updateBalance = db.prepare(`
        UPDATE coin_balance
        SET coins = coins - ?
        WHERE id = 1 AND coins >= ?
      `).run(pet.price, pet.price);

      if (updateBalance.changes !== 1) {
        return {
          success: false,
          status: 400,
          error: "Не вдалося провести оплату."
        };
      }

      const result = db.prepare(`
        INSERT INTO owned_pets (pet_id, is_active)
        VALUES (?, ?)
      `).run(pet.id, isActive);

      const newBalance = db.prepare(`
        SELECT coins
        FROM coin_balance
        WHERE id = 1
      `).get();

      return {
        success: true,
        pet: {
          id: pet.id,
          slug: pet.slug,
          name: pet.name,
          ownedPetId: result.lastInsertRowid,
          isActive: Boolean(isActive)
        },
        coins: newBalance.coins,
        spent: pet.price
      };
    });

    const result = purchasePet();

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    res.status(201).json(result);

  } catch (error) {
    console.error("Помилка покупки улюбленця:", error.message);

    res.status(500).json({
      error: "Не вдалося придбати улюбленця."
    });
  }
});


// Зробити придбаного улюбленця активним
app.post("/api/pets/:id/activate", (req, res) => {
  try {
    const id = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({
        error: "Некоректний ID улюбленця."
      });
    }

    const activatePet = db.transaction(() => {
      const pet = db.prepare(`
        SELECT id
        FROM owned_pets
        WHERE pet_id = ?
      `).get(id);

      if (!pet) {
        return {
          success: false,
          status: 404,
          error: "Спочатку потрібно придбати цього улюбленця."
        };
      }

      db.prepare(`
        UPDATE owned_pets
        SET is_active = 0
        WHERE is_active = 1
      `).run();

      db.prepare(`
        UPDATE owned_pets
        SET is_active = 1
        WHERE id = ?
      `).run(pet.id);

      return {
        success: true,
        message: "Улюбленця обрано!",
        petId: id
      };
    });

    const result = activatePet();

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error("Помилка вибору улюбленця:", error.message);

    res.status(500).json({
      error: "Не вдалося обрати улюбленця."
    });
  }
});

// ==========================================
// API МАГАЗИНУ ТА ІНВЕНТАРЮ
// ==========================================

const SHOP_CATEGORIES = [
  "hats",
  "necklaces",
  "glasses",
  "bracelets",
  "clothes",
  "shoes"
];

// Отримати каталог товарів
app.get("/api/shop/items", (req, res) => {
  try {
    const category = String(req.query.category || "").trim();

    if (category && !SHOP_CATEGORIES.includes(category)) {
      return res.status(400).json({
        error: "Невідома категорія товарів."
      });
    }

    let sql = `
      SELECT
        shop_items.id,
        shop_items.slug,
        shop_items.name,
        shop_items.category,
        shop_items.price,
        shop_items.image_path AS imagePath,
        CASE
          WHEN owned_items.id IS NOT NULL THEN 1
          ELSE 0
        END AS owned
      FROM shop_items
      LEFT JOIN owned_items
        ON owned_items.item_id = shop_items.id
    `;

    const params = [];

    if (category) {
      sql += " WHERE shop_items.category = ?";
      params.push(category);
    }

    sql += " ORDER BY shop_items.sort_order, shop_items.id";

    const items = db.prepare(sql).all(...params);

    const balance = db.prepare(`
      SELECT coins FROM coin_balance WHERE id = 1
    `).get();

    res.json({
      items,
      coins: balance ? balance.coins : 30
    });

  } catch (error) {
    console.error("Помилка каталогу:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити каталог."
    });
  }
});


// Отримати інвентар користувача
app.get("/api/shop/inventory", (req, res) => {
  try {
    const items = db.prepare(`
      SELECT
        shop_items.id,
        shop_items.slug,
        shop_items.name,
        shop_items.category,
        shop_items.price,
        shop_items.image_path AS imagePath,
        owned_items.acquired_at AS acquiredAt,
        CASE
          WHEN pet_equipment.id IS NOT NULL THEN 1
          ELSE 0
        END AS equipped,
        pets.id AS equippedPetId
      FROM owned_items
      JOIN shop_items
        ON shop_items.id = owned_items.item_id
      LEFT JOIN pet_equipment
        ON pet_equipment.item_id = owned_items.item_id
      LEFT JOIN owned_pets
        ON owned_pets.id = pet_equipment.owned_pet_id
      LEFT JOIN pets
        ON pets.id = owned_pets.pet_id
      ORDER BY owned_items.acquired_at DESC
    `).all();

    res.json({ items });

  } catch (error) {
    console.error("Помилка інвентарю:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити інвентар."
    });
  }
});


// Купити товар
app.post("/api/shop/items/:slug/purchase", (req, res) => {
  try {
    const slug = String(req.params.slug || "").trim();

    const purchase = db.transaction(() => {
      const item = db.prepare(`
        SELECT id, slug, name, category, price
        FROM shop_items
        WHERE slug = ?
      `).get(slug);

      if (!item) {
        return {
          success: false,
          status: 404,
          error: "Товар не знайдено."
        };
      }

      const existing = db.prepare(`
        SELECT id
        FROM owned_items
        WHERE item_id = ?
      `).get(item.id);

      if (existing) {
        return {
          success: false,
          status: 409,
          error: "Ти вже маєш цей товар."
        };
      }

      const balance = db.prepare(`
        SELECT coins
        FROM coin_balance
        WHERE id = 1
      `).get();

      if (!balance || balance.coins < item.price) {
        return {
          success: false,
          status: 400,
          error: "Недостатньо монет."
        };
      }

      const payment = db.prepare(`
        UPDATE coin_balance
        SET coins = coins - ?
        WHERE id = 1 AND coins >= ?
      `).run(item.price, item.price);

      if (payment.changes !== 1) {
        return {
          success: false,
          status: 400,
          error: "Не вдалося провести оплату."
        };
      }

      db.prepare(`
        INSERT INTO owned_items (item_id)
        VALUES (?)
      `).run(item.id);

      const newBalance = db.prepare(`
        SELECT coins FROM coin_balance WHERE id = 1
      `).get();

      return {
        success: true,
        item,
        coins: newBalance.coins,
        spent: item.price
      };
    });

    const result = purchase();

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    res.status(201).json(result);

  } catch (error) {
    console.error("Помилка покупки товару:", error.message);

    res.status(500).json({
      error: "Не вдалося придбати товар."
    });
  }
});


// Продати придбану річ
app.post("/api/shop/items/:id/sell", (req, res) => {
  try {
    const itemId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(itemId) || itemId < 1) {
      return res.status(400).json({
        error: "Некоректний ID товару."
      });
    }

    const sell = db.transaction(() => {
      const item = db.prepare(`
        SELECT
          shop_items.id,
          shop_items.name,
          shop_items.price,
          shop_items.category
        FROM shop_items
        JOIN owned_items
          ON owned_items.item_id = shop_items.id
        WHERE shop_items.id = ?
          AND shop_items.category != 'shoes'
      `).get(itemId);

      if (!item) {
        return {
          success: false,
          status: 404,
          error: "Цю річ не знайдено у твоєму інвентарі."
        };
      }

      const refund = Math.floor(item.price / 2);

      // Знімаємо річ з усіх улюбленців
      db.prepare(`
        DELETE FROM pet_equipment
        WHERE item_id = ?
      `).run(itemId);

      // Видаляємо річ з інвентарю
      db.prepare(`
        DELETE FROM owned_items
        WHERE item_id = ?
      `).run(itemId);

      // Повертаємо монети
      db.prepare(`
        UPDATE coin_balance
        SET coins = coins + ?
        WHERE id = 1
      `).run(refund);

      const balance = db.prepare(`
        SELECT coins
        FROM coin_balance
        WHERE id = 1
      `).get();

      return {
        success: true,
        message: "Річ успішно продано!",
        itemName: item.name,
        refund,
        coins: balance.coins
      };
    });

    const result = sell();

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error("Помилка продажу речі:", error.message);

    res.status(500).json({
      error: "Не вдалося продати річ."
    });
  }
});

// Одягнути товар на активного улюбленця
app.post("/api/shop/items/:id/equip", (req, res) => {
  try {
    const itemId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(itemId) || itemId < 1) {
      return res.status(400).json({
        error: "Некоректний ID товару."
      });
    }

    const equip = db.transaction(() => {
      const activePet = db.prepare(`
        SELECT id
        FROM owned_pets
        WHERE is_active = 1
      `).get();

      if (!activePet) {
        return {
          success: false,
          status: 400,
          error: "Спочатку обери активного улюбленця."
        };
      }

      const item = db.prepare(`
        SELECT
          shop_items.id,
          shop_items.name,
          shop_items.category
        FROM shop_items
        JOIN owned_items
          ON owned_items.item_id = shop_items.id
        WHERE shop_items.id = ?
      `).get(itemId);

      if (!item) {
        return {
          success: false,
          status: 404,
          error: "Спочатку придбай цей товар."
        };
      }

      db.prepare(`
        DELETE FROM pet_equipment
        WHERE owned_pet_id = ?
          AND slot = ?
      `).run(activePet.id, item.category);

      db.prepare(`
        INSERT INTO pet_equipment
          (owned_pet_id, item_id, slot)
        VALUES (?, ?, ?)
      `).run(activePet.id, item.id, item.category);

      return {
        success: true,
        message: "Річ одягнено!",
        item,
        petId: activePet.id
      };
    });

    const result = equip();

    if (!result.success) {
      return res.status(result.status).json(result);
    }

    res.json(result);

  } catch (error) {
    console.error("Помилка одягання:", error.message);

    res.status(500).json({
      error: "Не вдалося одягнути товар."
    });
  }
});


// Зняти річ з активного улюбленця
app.delete("/api/shop/items/:id/equip", (req, res) => {
  try {
    const itemId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(itemId) || itemId < 1) {
      return res.status(400).json({
        error: "Некоректний ID товару."
      });
    }

    const activePet = db.prepare(`
      SELECT id
      FROM owned_pets
      WHERE is_active = 1
    `).get();

    if (!activePet) {
      return res.status(400).json({
        error: "Немає активного улюбленця."
      });
    }

    const result = db.prepare(`
      DELETE FROM pet_equipment
      WHERE owned_pet_id = ?
        AND item_id = ?
    `).run(activePet.id, itemId);

    if (result.changes === 0) {
      return res.status(404).json({
        error: "Ця річ зараз не одягнена."
      });
    }

    res.json({
      success: true,
      message: "Річ знято."
    });

  } catch (error) {
    console.error("Помилка знімання речі:", error.message);

    res.status(500).json({
      error: "Не вдалося зняти товар."
    });
  }
});


// Отримати речі, одягнені на конкретного улюбленця
app.get("/api/pets/:id/equipment", (req, res) => {
  try {
    const petId = Number.parseInt(req.params.id, 10);

    if (!Number.isInteger(petId) || petId < 1) {
      return res.status(400).json({
        error: "Некоректний ID улюбленця."
      });
    }

    const ownedPet = db.prepare(`
      SELECT id
      FROM owned_pets
      WHERE pet_id = ?
    `).get(petId);

    if (!ownedPet) {
      return res.status(404).json({
        error: "Улюбленця не придбано."
      });
    }

    const items = db.prepare(`
      SELECT
        shop_items.id,
        shop_items.slug,
        shop_items.name,
        shop_items.category,
        shop_items.image_path AS imagePath
      FROM pet_equipment
      JOIN shop_items
        ON shop_items.id = pet_equipment.item_id
      WHERE pet_equipment.owned_pet_id = ?
      ORDER BY shop_items.category
    `).all(ownedPet.id);

    res.json({ items });

  } catch (error) {
    console.error("Помилка отримання одягу:", error.message);

    res.status(500).json({
      error: "Не вдалося отримати одяг улюбленця."
    });
  }
});

// ==========================================
// СТАТИСТИКА
// ==========================================

app.get("/api/stats", (req, res) => {
  try {
    const totalWords = db.prepare(`
      SELECT COUNT(*) AS count FROM words
    `).get().count;

    const learnedWords = db.prepare(`
      SELECT COUNT(*) AS count FROM learned_words
    `).get().count;

    const byLevel = db.prepare(`
      SELECT
        level,
        COUNT(*) AS count
      FROM words
      GROUP BY level
      ORDER BY level
    `).all();

    res.json({
      totalWords,
      learnedWords,
      byLevel
    });

  } catch (error) {
    console.error("Помилка статистики:", error.message);

    res.status(500).json({
      error: "Не вдалося завантажити статистику."
    });
  }
});

// ==========================================
// ЗАПУСК СЕРВЕРА
// ==========================================
app.listen(PORT, () => {
  console.log(
    `Lingua Pet is running at http://localhost:${PORT}`
  );
});
