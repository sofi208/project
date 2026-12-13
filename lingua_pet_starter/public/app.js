
const state = {
  page: "home",
  search: "",
  level: "",
  partOfSpeech: "",
  letter: "",
  sort: "alphabetical",
  currentPage: 1
};
// ==========================================
// РОЗУМНЕ ПОВТОРЕННЯ
// ==========================================

let reviewWords = [];
let reviewCurrentWord = null;
let reviewSessionWords = [];
let reviewCurrentIndex = 0;
let reviewDailyCount = 0;
let reviewDailyRewardClaimed = false;
let reviewCorrect = 0;
let reviewCorrectStreak = 0;
let reviewAnswered = false;

const REVIEW_STORAGE_KEY = "linguaPetSmartReview";

function getReviewDailyKey() {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv"
  }).format(new Date());

  return `smart-review-daily-${date}`;
}


function loadReviewDailyCount() {
  const saved = Number(
    localStorage.getItem(getReviewDailyKey()) || 0
  );

  reviewDailyCount = Number.isFinite(saved) && saved >= 0
    ? saved
    : 0;

  reviewDailyRewardClaimed =
    localStorage.getItem(`${getReviewDailyKey()}-claimed`) === "true";
}

function saveReviewDailyCount() {
  localStorage.setItem(
    getReviewDailyKey(),
    String(reviewDailyCount)
  );
}

function saveReviewDailyRewardClaimed() {
  localStorage.setItem(
    `${getReviewDailyKey()}-claimed`,
    "true"
  );
}


function saveReviewDailyCount() {
  localStorage.setItem(
    getReviewDailyKey(),
    String(reviewDailyCount)
  );
}

// Завантаження збереженого прогресу
function loadReviewProgress() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(REVIEW_STORAGE_KEY)
    );

    return saved && typeof saved === "object" ? saved : {};
  } catch {
    return {};
  }
}

// Збереження прогресу
function saveReviewProgress(progress) {
  localStorage.setItem(
    REVIEW_STORAGE_KEY,
    JSON.stringify(progress)
  );
}

// Отримання дати у форматі YYYY-MM-DD
function getReviewDate() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
// Розрахунок наступного повторення
function calculateNextReview(wordProgress, correct) {
  const intervals = [1, 3, 7, 14, 30];

  if (!correct) {
    return {
      repetitions: 0,
      nextReview: Date.now() + 60 * 1000,
      learned: false
    };
  }

  const repetitions = (wordProgress?.repetitions || 0) + 1;
  const interval = intervals[
    Math.min(repetitions - 1, intervals.length - 1)
  ];

  return {
    repetitions,
    nextReview: Date.now() + interval * 24 * 60 * 60 * 1000,
    learned: repetitions >= 5
  };
}

const $ = (selector) => document.querySelector(selector);

// ==========================================
// ПЕРЕХІД МІЖ СТОРІНКАМИ
// ==========================================


function showView(viewName) {
  state.page = viewName;

  document.querySelectorAll(".view").forEach((view) => {
    view.classList.remove("active-view");
  });

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.view === viewName);
  });

  const target = document.getElementById(`${viewName}-view`);

  if (target) {
    target.classList.add("active-view");
  }

  const activeLink = document.querySelector(
    `.nav-link[data-view="${viewName}"]`
  );

  $("#page-title").textContent = activeLink
    ? activeLink.textContent.trim()
    : "Головна";

  if (viewName === "dictionary") {
    loadWords();
  }

  if (viewName === "matching") {
    startMatchingGame();
  }

  if (viewName === "stories") {
    loadStories();
  }
  if (viewName === "progress") {
  loadProgress();
}
  if (viewName === "daily-challenge") {
  if (loadDailyProgress()) {
    if (dailyCompleted) {
      finishDailyChallenge();
    } else {
      showDailyQuestion();
    }
  }
}
}


document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    showView(button.dataset.view);
  });
});

document.querySelectorAll("[data-go]").forEach((button) => {
  button.addEventListener("click", () => {
    showView(button.dataset.go);
  });
});

// ==========================================
// ЗАХИСТ ТЕКСТУ
// ==========================================

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

// ==========================================
// АЛФАВІТ
// ==========================================

function renderAlphabet() {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

  $("#alphabet-filter").innerHTML =
    `<button class="letter-button ${state.letter === "" ? "active" : ""}" data-letter="">Усі</button>` +
    alphabet.map((letter) => `
      <button class="letter-button ${state.letter === letter ? "active" : ""}"
        data-letter="${letter}">${letter}</button>
    `).join("");

  document.querySelectorAll("[data-letter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.letter = button.dataset.letter;
      state.currentPage = 1;

      renderAlphabet();
      loadWords();
    });
  });
}

// ==========================================
// ДЕТАЛЬНА ІНФОРМАЦІЯ ПРО СЛОВО
// ==========================================

function openWordDetails(word) {
  const oldModal = document.querySelector(".word-modal");

  if (oldModal) {
    oldModal.remove();
  }

  const modal = document.createElement("div");
  modal.className = "word-modal";

  modal.innerHTML = `
    <div class="word-modal-content" role="dialog"
      aria-modal="true" aria-label="Інформація про слово">

      <button class="word-modal-close" aria-label="Закрити">
        &times;
      </button>

      <span class="level-tag">${escapeHtml(word.level)}</span>
      <span class="part-tag">${escapeHtml(word.partOfSpeech)}</span>

      <h2>${escapeHtml(word.word)}</h2>

      <p class="modal-transcription">
        ${escapeHtml(word.transcription || "Транскрипція відсутня")}
      </p>

      <p class="word-translation">
        ${escapeHtml(word.translation)}
      </p>

      <p>
        <strong>Категорія:</strong>
        ${escapeHtml(word.category || "—")}
      </p>

      <div class="modal-example">
        <strong>Приклад речення:</strong>

        <p>${escapeHtml(word.example || "Приклад відсутній")}</p>

        <em>${escapeHtml(word.exampleTranslation || "")}</em>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  const closeButton = modal.querySelector(".word-modal-close");

  function closeModal() {
    modal.remove();
    document.removeEventListener("keydown", closeOnEscape);
  }

  closeButton.addEventListener("click", closeModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  function closeOnEscape(event) {
    if (event.key === "Escape") {
      closeModal();
    }
  }

  document.addEventListener("keydown", closeOnEscape);
}

// ==========================================
// ЗАВАНТАЖЕННЯ СЛІВ
// ==========================================

async function loadWords() {
  const params = new URLSearchParams({
    search: state.search,
    level: state.level,
    partOfSpeech: state.partOfSpeech,
    letter: state.letter,
    sort: state.sort,
    page: String(state.currentPage),
    limit: "12"
  });

  $("#word-count").textContent = "Завантаження...";

  try {
    const response = await fetch(`/api/words?${params}`);

    if (!response.ok) {
      throw new Error("Не вдалося завантажити слова");
    }

    const data = await response.json();
    // Серія навчання
const streakElement = document.getElementById("progress-streak");

if (streakElement) {
  streakElement.textContent = data.streak ?? 0;
}

    $("#word-count").textContent =
      `Знайдено слів: ${data.pagination.total}`;

    $("#word-grid").innerHTML = data.words.length
      ? data.words.map((word) => `
        <article class="word-card"
          data-word-id="${word.id}"
          tabindex="0"
          role="button"
          aria-label="Відкрити слово ${escapeHtml(word.word)}">

          <div class="word-top">
            <span class="level-tag">${escapeHtml(word.level)}</span>
            <span class="part-tag">${escapeHtml(word.partOfSpeech)}</span>
          </div>

          <h3>${escapeHtml(word.word)}</h3>

          <p class="modal-transcription">
            ${escapeHtml(word.transcription || "Транскрипція відсутня")}
          </p>

          <p class="word-translation">
            ${escapeHtml(word.translation)}
          </p>

          <p class="word-example">
            ${escapeHtml(word.example || "")}<br>
            <em>${escapeHtml(word.exampleTranslation || "")}</em>
          </p>

          <span class="word-card-hint">
            Натисни, щоб дізнатися більше
          </span>
        </article>
      `).join("")
      : `<div class="empty-state">
          За цими фільтрами слів не знайдено.
        </div>`;

    document.querySelectorAll(".word-card").forEach((card, index) => {
      const word = data.words[index];

      card.addEventListener("click", () => {
        openWordDetails(word);
      });

      card.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openWordDetails(word);
        }
      });
    });

    renderPagination(data.pagination);

  } catch (error) {
    $("#word-count").textContent = "Помилка завантаження";

    $("#word-grid").innerHTML =
      `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}
// Завантаження всіх слів для розумного повторення
async function loadReviewWords() {
  const firstResponse = await fetch("/api/words?page=1&limit=100");

  if (!firstResponse.ok) {
    throw new Error("Не вдалося завантажити словник");
  }

  const firstData = await firstResponse.json();

  if (!Array.isArray(firstData.words)) {
    throw new Error("Неправильний формат словника");
  }

  let allWords = [...firstData.words];

  const totalPages = firstData.pagination.pages;

  for (let page = 2; page <= totalPages; page++) {
    const response = await fetch(
      `/api/words?page=${page}&limit=100`
    );

    if (!response.ok) {
      throw new Error("Не вдалося завантажити всі слова");
    }

    const data = await response.json();

    if (!Array.isArray(data.words)) {
      throw new Error("Помилка формату словника");
    }

    allWords.push(...data.words);
  }

  reviewWords = allWords;

  updateReviewCounters();
}
// Вибір слів для повторення
function getWordsForReview() {
  const progress = loadReviewProgress();
  const now = Date.now();

  const availableWords = reviewWords.filter(word => {
    const wordProgress = progress[word.id];

    if (!wordProgress) {
      return true;
    }

    if (wordProgress.learned) {
      return false;
    }

    return wordProgress.nextReview <= now;
  });

  return availableWords.sort(() => Math.random() - 0.5);
}
// Початок розумного повторення
async function startSmartReview() {
  const content = document.getElementById("smart-review-content");

  content.innerHTML = "<p>Завантажуємо слова...</p>";

  try {
    await loadReviewWords();

    reviewSessionWords = getWordsForReview();
    reviewCurrentIndex = 0;
    reviewCorrect = 0;
    reviewCorrectStreak = 0;
    loadReviewDailyCount();

    if (reviewSessionWords.length === 0) {
      content.innerHTML = `
        <h2>Усе повторено! 🎉</h2>
        <p>На сьогодні немає слів, які потребують повторення.</p>
      `;
      return;
    }

    showSmartReviewQuestion();
  } catch (error) {
    content.innerHTML = `
      <p class="empty-state">${escapeHtml(error.message)}</p>
    `;
  }
}
// Відображення питання розумного повторення
function showSmartReviewQuestion() {
  const content = document.getElementById("smart-review-content");
  const word = reviewSessionWords[reviewCurrentIndex];

  if (!word) return;

  reviewAnswered = false;
  reviewCurrentWord = word;

  const otherWords = reviewWords
    .filter(item => item.id !== word.id && item.translation !== word.translation)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const options = [
    word.translation,
    ...otherWords.map(item => item.translation)
  ].sort(() => Math.random() - 0.5);

  content.innerHTML = `
    <div class="review-question">
      <p class="muted">
        Слово ${reviewCurrentIndex + 1} з ${reviewSessionWords.length}
      </p>

      <h2 class="review-word">${escapeHtml(word.word)}</h2>
      <p>${escapeHtml(word.transcription || "")}</p>

      <div class="review-options">
        ${options.map((option, index) => `
          <button type="button"
            class="secondary-button review-option"
            data-answer="${index}">
            ${escapeHtml(option)}
          </button>
        `).join("")}
      </div>

      <div id="review-feedback"></div>
    </div>
  `;

  content.querySelectorAll(".review-option").forEach(button => {
    button.addEventListener("click", () => {
      checkSmartReviewAnswer(
        button,
        options[Number(button.dataset.answer)]
      );
    });
  });
}
// Перевірка відповіді

async function checkSmartReviewAnswer(button, answer) {
  if (reviewAnswered) return;

  reviewAnswered = true;

  const isCorrect = answer === reviewCurrentWord.translation;
  const progress = loadReviewProgress();
  const wordId = reviewCurrentWord.id;
  const previousProgress = progress[wordId] || {};

  const result = calculateNextReview(
    previousProgress,
    isCorrect
  );

  progress[wordId] = {
    ...previousProgress,
    ...result,
    lastReviewed: Date.now()
  };

  saveReviewProgress(progress);

  if (isCorrect) {
    reviewCorrect++;
    reviewCorrectStreak++;
  } else {
    reviewCorrectStreak = 0;
  }

  // Блокуємо всі варіанти
  const buttons = document.querySelectorAll(".review-option");

  buttons.forEach(option => {
    option.disabled = true;

    if (option.textContent.trim() === reviewCurrentWord.translation) {
      option.classList.add("correct");
    }
  });

  if (!isCorrect) {
    button.classList.add("incorrect");
  }

  const feedback = document.getElementById("review-feedback");

  feedback.innerHTML = isCorrect
    ? `<p class="correct">Правильно! 🎉</p>`
    : `<p class="incorrect">Не зовсім. Правильна відповідь: <strong>${escapeHtml(reviewCurrentWord.translation)}</strong></p>`;

  // Підрахунок пройдених слів за день
  reviewDailyCount++;
  saveReviewDailyCount();

  // Оновлення прогресу щоденного завдання
  try {
    const response = await fetch(
      "/api/daily-tasks/complete-review",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          progress: reviewDailyCount
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося зберегти прогрес.");
    }

    reviewDailyRewardClaimed = Boolean(data.rewardClaimed);

    if (reviewDailyRewardClaimed) {
      saveReviewDailyRewardClaimed();
    }

    if (data.reward > 0) {
      feedback.innerHTML += `
        <p class="correct">
          Щоденне завдання виконано! +5 монет! 🪙
        </p>
      `;

      await loadCoinBalance();
    }

    await loadDailyTasks();

  } catch (error) {
    console.error("Помилка збереження повторення:", error);
  }

  // Нагорода за 5 правильних відповідей поспіль
  if (reviewCorrectStreak >= 5) {
    const reward = await claimLearningReward(
      "smartReview",
      `smart-review-${Date.now()}-${reviewCurrentIndex}`
    );

    if (reward && reward.claimed) {
      feedback.innerHTML += `
        <p class="correct">
          Чудово! 5 правильних відповідей поспіль!
          Ти отримала 3 монети! 🪙
        </p>
      `;

      reviewCorrectStreak = 0;

    } else if (reward && !reward.claimed) {
      feedback.innerHTML += `
        <p class="muted">Нагороду за цю серію вже було отримано.</p>
      `;

      reviewCorrectStreak = 0;

    } else {
      feedback.innerHTML += `
        <p class="incorrect">
          Не вдалося отримати монети. Спробуй ще раз пізніше.
        </p>
      `;
    }
  }

  feedback.innerHTML += `
    <button type="button" class="primary-button" id="review-next-button">
      Наступне слово →
    </button>
  `;

  updateReviewCounters();

  document
    .getElementById("review-next-button")
    .addEventListener("click", () => {
      reviewCurrentIndex++;

      if (reviewCurrentIndex < reviewSessionWords.length) {
        showSmartReviewQuestion();
      } else {
        finishSmartReview();
      }
    });
}


// Оновлення статистики
function updateReviewCounters() {
  const progress = loadReviewProgress();
  const now = Date.now();

  const learnedCount = Object.values(progress).filter(
    item => item.learned
  ).length;

  const dueCount = reviewWords.filter(word => {
    const item = progress[word.id];

    return !item || (
      !item.learned &&
      (!item.nextReview || item.nextReview <= now)
    );
  }).length;

  document.getElementById("review-total").textContent = dueCount;
  document.getElementById("review-learned").textContent = learnedCount;
}

// Завершення повторення

async function finishSmartReview() {
  const content = document.getElementById("smart-review-content");

  const total = reviewSessionWords.length;
  const percentage = total
    ? Math.round((reviewCorrect / total) * 100)
    : 0;

  content.innerHTML = `
    <div class="review-result">
      <h2>Повторення завершено! 🎉</h2>

      <div class="speed-game-info">
        <div class="speed-stat">
          <span>Правильних відповідей</span>
          <strong>${reviewCorrect} / ${total}</strong>
        </div>

        <div class="speed-stat">
          <span>Точність</span>
          <strong>${percentage}%</strong>
        </div>
      </div>

      <p>
        ${percentage >= 80
          ? "Чудовий результат! Так тримати! 🌟"
          : "Гарна робота! Продовжуй практикуватися 💪"}
      </p>

      <button type="button" class="primary-button" id="review-restart-button">
        Повторити ще раз
      </button>
    </div>
  `;

  updateReviewCounters();

  document
    .getElementById("review-restart-button")
    .addEventListener("click", startSmartReview);
}


// ==========================================
// ЩОДЕННИЙ ВИКЛИК І ЗБЕРЕЖЕННЯ ПРОГРЕСУ
// ==========================================

let dailyChallenge = [];
let dailyCurrentQuestion = 0;
let dailyScore = 0;
let dailyAnswered = false;
let dailySelectedAnswer = "";
let dailyCompleted = false;

const DAILY_STORAGE_KEY = "linguaPetDailyChallenge";

function getDailyDate() {
  const now = new Date();

  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0")
  ].join("-");
}

function saveDailyProgress() {
  const progress = {
    date: getDailyDate(),
    challenge: dailyChallenge,
    currentQuestion: dailyCurrentQuestion,
    score: dailyScore,
    answered: dailyAnswered,
    selectedAnswer: dailySelectedAnswer,
    completed: dailyCompleted
  };

  localStorage.setItem(
    DAILY_STORAGE_KEY,
    JSON.stringify(progress)
  );
}

function loadDailyProgress() {
  try {
    const saved = JSON.parse(
      localStorage.getItem(DAILY_STORAGE_KEY)
    );

    if (
      !saved ||
      saved.date !== getDailyDate() ||
      !Array.isArray(saved.challenge) ||
      saved.challenge.length !== 5 ||
      !Number.isInteger(saved.currentQuestion) ||
      saved.currentQuestion < 0 ||
      (saved.currentQuestion > 4 && !saved.completed)
    ) {
      return false;
    }

    dailyChallenge = saved.challenge;
    dailyCurrentQuestion = saved.currentQuestion;
    dailyScore = saved.score || 0;
    dailyAnswered = saved.answered || false;
    dailySelectedAnswer = saved.selectedAnswer || "";
    dailyCompleted = saved.completed || false;

    return true;
  } catch {
    return false;
  }
}

async function startDailyChallenge() {
  const content = document.getElementById("daily-challenge-content");

  if (loadDailyProgress()) {
    if (dailyCompleted) {
      finishDailyChallenge();
    } else {
      showDailyQuestion();
    }
    return;
  }

  const level = document.getElementById("daily-level").value;

  content.innerHTML = "<p>Завантажуємо завдання...</p>";

  try {
    const response = await fetch(
      `/api/words?level=${level}&page=1&limit=100`
    );

    if (!response.ok) {
      throw new Error("Не вдалося завантажити слова");
    }

    const data = await response.json();

    if (!data.words || data.words.length < 5) {
      throw new Error("Недостатньо слів для виклику");
    }

    const shuffledWords = [...data.words].sort(
      () => Math.random() - 0.5
    );

    dailyChallenge = shuffledWords.slice(0, 5).map(word => {
      const wrongAnswers = shuffledWords
        .filter(item => item.word !== word.word)
        .slice(0, 3)
        .map(item => item.translation);

      return {
        word,
        options: [word.translation, ...wrongAnswers]
          .sort(() => Math.random() - 0.5)
      };
    });

    dailyCurrentQuestion = 0;
    dailyScore = 0;
    dailyAnswered = false;
    dailySelectedAnswer = "";
    dailyCompleted = false;

    saveDailyProgress();
    showDailyQuestion();

  } catch (error) {
    content.innerHTML =
      `<p class="empty-state">${escapeHtml(error.message)}</p>`;
  }
}
// Автоматичне відновлення щоденного виклику
document.addEventListener("DOMContentLoaded", () => {
  if (loadDailyProgress()) {
    if (dailyCompleted) {
      finishDailyChallenge();
    } else {
      showDailyQuestion();
    }
  }
});

function showDailyQuestion() {
  const content = document.getElementById("daily-challenge-content");
  const question = dailyChallenge[dailyCurrentQuestion];

  if (!question) return;

  const word = question.word;

  document.getElementById("daily-progress").textContent =
    `${dailyCurrentQuestion + 1} / 5`;

  document.getElementById("daily-score").textContent = dailyScore;

  content.innerHTML = `
    <p class="muted">Обери правильний переклад:</p>
    <h2>${escapeHtml(word.word)}</h2>

    <div class="daily-options">
      ${question.options.map((option, index) => `
        <button type="button"
          class="secondary-button"
          data-option="${index}">
          ${escapeHtml(option)}
        </button>
      `).join("")}
    </div>

    <p id="daily-feedback"></p>

    <button type="button" class="primary-button"
      id="daily-next" hidden>
      Наступне завдання →
    </button>
  `;

  content.querySelectorAll("[data-option]").forEach(button => {
    const option = question.options[Number(button.dataset.option)];

    button.addEventListener("click", () => {
      checkDailyAnswer(option);
    });
  });

  document.getElementById("daily-next").addEventListener(
    "click",
    nextDailyQuestion
  );

  if (dailyAnswered) {
    restoreDailyAnswer();
  }
}

function checkDailyAnswer(answer) {
  if (dailyAnswered) return;

  dailyAnswered = true;
  dailySelectedAnswer = answer;

  const correctAnswer =
    dailyChallenge[dailyCurrentQuestion].word.translation;

  const feedback = document.getElementById("daily-feedback");

  if (answer === correctAnswer) {
    dailyScore += 10;
    feedback.textContent = "Правильно! +10 балів 🎉";
  } else {
    feedback.textContent =
      `Правильна відповідь: ${correctAnswer}`;
  }

  document.querySelectorAll(".daily-options button").forEach(button => {
    button.disabled = true;
  });

  document.getElementById("daily-score").textContent = dailyScore;
  document.getElementById("daily-next").hidden = false;

  saveDailyProgress();
}

function restoreDailyAnswer() {
  const question = dailyChallenge[dailyCurrentQuestion];
  const correctAnswer = question.word.translation;

  const feedback = document.getElementById("daily-feedback");

  document.querySelectorAll(".daily-options button").forEach(button => {
    const option = question.options[Number(button.dataset.option)];

    button.disabled = true;

    if (option === correctAnswer) {
      button.classList.add("correct");
    }
  });

  if (dailySelectedAnswer === correctAnswer) {
    feedback.textContent = "Правильно! +10 балів 🎉";
  } else {
    feedback.textContent = `Правильна відповідь: ${correctAnswer}`;
  }

  document.getElementById("daily-next").hidden = false;
}

function nextDailyQuestion() {
  dailyCurrentQuestion++;
  dailyAnswered = false;
  dailySelectedAnswer = "";

  if (dailyCurrentQuestion >= dailyChallenge.length) {
    dailyCompleted = true;
    saveDailyProgress();
    finishDailyChallenge();
    return;
  }

  saveDailyProgress();
  showDailyQuestion();
}

async function finishDailyChallenge() {
  const content = document.getElementById("daily-challenge-content");

  document.getElementById("daily-progress").textContent = "5 / 5";
  document.getElementById("daily-score").textContent = dailyScore;

  content.innerHTML = `
    <h2>Виклик завершено! 🏆</h2>
    <p>Твій результат: ${dailyScore} з 50 балів</p>
    <p id="daily-reward-status" class="muted">
      Перевіряємо нагороду...
    </p>
    <p>Наступний виклик буде доступний завтра.</p>
  `;

  const rewardStatus =
    document.getElementById("daily-reward-status");

  const reward = await claimLearningReward(
    "daily",
    `daily-${getDailyDate()}`
  );

  if (!reward) {
    rewardStatus.textContent =
      "Не вдалося отримати нагороду. Спробуй оновити сторінку.";
    return;
  }

  if (reward.claimed) {
    rewardStatus.textContent =
      `Вітаю! Ти отримала 10 монет за щоденний виклик! 🪙`;
  } else {
    rewardStatus.textContent =
      "Ти вже отримала нагороду за сьогоднішній виклик.";
  }
}


// ==========================================
// ПАГІНАЦІЯ
// ==========================================

function renderPagination(pagination) {
  const container = $("#pagination");

  if (pagination.pages <= 1) {
    container.innerHTML = "";
    return;
  }

  const buttons = [];

  for (let page = 1; page <= pagination.pages; page++) {
    buttons.push(`
      <button class="page-button ${page === pagination.page ? "active" : ""}"
        data-page="${page}">
        ${page}
      </button>
    `);
  }

  container.innerHTML = buttons.join("");

  container.querySelectorAll("[data-page]").forEach((button) => {
    button.addEventListener("click", () => {
      state.currentPage = Number(button.dataset.page);
      loadWords();
    });
  });
}

// ==========================================
// ПОШУК
// ==========================================

let searchTimer;

$("#word-search").addEventListener("input", (event) => {
  clearTimeout(searchTimer);

  searchTimer = setTimeout(() => {
    state.search = event.target.value;
    state.currentPage = 1;
    loadWords();
  }, 250);
});

// ==========================================
// ФІЛЬТРИ
// ==========================================

$("#level-filter").addEventListener("change", (event) => {
  state.level = event.target.value;
  state.currentPage = 1;
  loadWords();
});

$("#type-filter").addEventListener("change", (event) => {
  state.partOfSpeech = event.target.value;
  state.currentPage = 1;
  loadWords();
});

$("#sort-filter").addEventListener("change", (event) => {
  state.sort = event.target.value;
  state.currentPage = 1;
  loadWords();
});

// ==========================================
// СТАТИСТИКА
// ==========================================


async function loadStats() {
  try {
    const response = await fetch("/api/stats");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити статистику.");
    }

    const stats = await response.json();

    // Загальна кількість слів у словнику
    const totalWords = document.getElementById("total-words");
    if (totalWords) {
      totalWords.textContent =
        stats.totalWords.toLocaleString("uk-UA");
    }

    // Кількість вивчених слів
    const learnedWords = document.getElementById("learned-words");
    if (learnedWords) {
      learnedWords.textContent =
        stats.learnedWords.toLocaleString("uk-UA");
    }

    // Кількість слів у розділі «Мій прогрес»
    const progressWords = document.getElementById("progress-words");
    if (progressWords) {
      progressWords.textContent =
        stats.learnedWords.toLocaleString("uk-UA");
    }

  } catch (error) {
    const elements = [
      "total-words",
      "learned-words",
      "progress-words"
    ];

    elements.forEach(id => {
      const element = document.getElementById(id);
      if (element) element.textContent = "—";
    });

    console.error("Помилка статистики:", error);
  }
}


// ==========================================
// ЗАПУСК ПРОЄКТУ
// ==========================================

renderAlphabet();
loadStats();

// ==========================================
// ПЕРЕМИКАННЯ РЕЖИМІВ СЛОВНИКА
// ==========================================

const dictionaryTabs = document.querySelectorAll("[data-dictionary-tab]");

dictionaryTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const selectedTab = tab.dataset.dictionaryTab;

    dictionaryTabs.forEach((item) => {
      item.classList.toggle("active", item === tab);
    });

    $("#learning-dictionary-panel").hidden = selectedTab !== "learning";
    $("#lookup-dictionary-panel").hidden = selectedTab !== "lookup";
    $("#saved-dictionary-panel").hidden = selectedTab !== "saved";

    if (selectedTab === "learning") loadWords();
    if (selectedTab === "saved") loadSavedWords();
  });
});

// ==========================================
// ЗОВНІШНІЙ СЛОВНИК
// ==========================================


async function lookupWord() {
  const input = $("#lookup-word");
  const button = $("#lookup-button");
  const status = $("#lookup-status");
  const results = $("#lookup-results");

  const word = input.value.trim().toLowerCase();

  if (!word) {
    status.textContent = "Введи англійське слово.";
    return;
  }

  status.textContent = "Шукаємо слово...";
  results.innerHTML = "";
  button.disabled = true;

  try {
    const response = await fetch(
      `/api/dictionary/${encodeURIComponent(word)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Слово не знайдено.");
    }

    const meaningsHtml = (data.meanings || []).map((meaning) => `
      <div class="lookup-meaning">
        <h3>${escapeHtml(meaning.partOfSpeech || "Інше")}</h3>

        ${(meaning.definitions || []).map((item) => `
          <div class="lookup-definition">
            <p>${escapeHtml(item.definition)}</p>

            ${item.example ? `
              <div class="lookup-example">
                <strong>Приклад:</strong>
                <p>${escapeHtml(item.example)}</p>
              </div>
            ` : ""}
          </div>
        `).join("")}
      </div>
    `).join("");

    results.innerHTML = `
      <article class="lookup-card">
        <div class="lookup-word-heading">
          <h2>${escapeHtml(data.word)}</h2>
          <span class="lookup-translation">
            ${escapeHtml(data.translation || "Переклад недоступний")}
          </span>
        </div>

        <p class="lookup-transcription">
          ${escapeHtml(data.transcription || "Транскрипція відсутня")}
        </p>

        <button type="button"
          class="primary-button save-word-button"
          id="save-lookup-word">
          ⭐ Зберегти слово
        </button>

        <div class="lookup-meanings">
          ${meaningsHtml || "<p>Визначення не знайдено.</p>"}
        </div>
      </article>
    `;

    $("#save-lookup-word").addEventListener("click", () => {
      saveLookupWord(data);
    });

    status.textContent = "Результат пошуку:";

  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}


$("#lookup-button").addEventListener("click", lookupWord);

$("#lookup-word").addEventListener("keydown", (event) => {
  if (event.key === "Enter") lookupWord();
});

// ==========================================
// ЗБЕРЕЖЕННЯ СЛОВА
// ==========================================

async function saveLookupWord(data) {
  const button = $("#save-lookup-word");
  const status = $("#lookup-status");

  button.disabled = true;
  button.textContent = "Зберігаємо...";

  try {
    const response = await fetch("/api/saved-words", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        word: data.word,
        translation: data.translation,
        transcription: data.transcription,
        meanings: data.meanings,
        sourceUrls: data.sourceUrls
      })
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Помилка збереження.");
    }

    button.textContent = result.alreadySaved
      ? "✓ Уже збережено"
      : "✓ Збережено";

    status.textContent = result.alreadySaved
      ? "Це слово вже є у твоєму словнику."
      : "Слово успішно збережено!";

  } catch (error) {
    status.textContent = error.message;
    button.disabled = false;
    button.textContent = "⭐ Зберегти слово";
  }
}

// ==========================================
// МОЇ ЗБЕРЕЖЕНІ СЛОВА
// ==========================================

async function loadSavedWords() {
  const panel = $("#saved-dictionary-panel");

  try {
    const response = await fetch("/api/saved-words");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося завантажити слова.");
    }

    if (!data.words.length) {
      panel.innerHTML = `
        <div class="coming-panel">
          <div>⭐</div>
          <h2>Тут поки немає слів</h2>
          <p>Знайди цікаве слово у зовнішньому словнику та збережи його.</p>
        </div>
      `;
      return;
    }

    panel.innerHTML = `
      <div class="saved-words-grid">
        ${data.words.map((word) => `
          <article class="lookup-card saved-word-card">
            <h2>${escapeHtml(word.word)}</h2>
            <p class="lookup-translation">
              ${escapeHtml(word.translation || "Переклад відсутній")}
            </p>
            <p class="lookup-transcription">
              ${escapeHtml(word.transcription || "Транскрипція відсутня")}
            </p>

            ${(word.meanings || []).map((meaning) => `
              <div class="lookup-meaning">
                <h3>${escapeHtml(meaning.partOfSpeech || "Інше")}</h3>
                ${(meaning.definitions || []).map((item) => `
                  <div class="lookup-definition">
                    <p>${escapeHtml(item.definition)}</p>
                    ${item.example ? `<p><em>${escapeHtml(item.example)}</em></p>` : ""}
                  </div>
                `).join("")}
              </div>
            `).join("")}

            <button type="button"
              class="delete-saved-word"
              data-delete-word="${word.id}">
              Видалити
            </button>
          </article>
        `).join("")}
      </div>
    `;

    panel.querySelectorAll("[data-delete-word]").forEach((button) => {
      button.addEventListener("click", () => {
        deleteSavedWord(button.dataset.deleteWord);
      });
    });

  } catch (error) {
    panel.innerHTML = `
      <div class="empty-state">${escapeHtml(error.message)}</div>
    `;
  }
}

async function deleteSavedWord(id) {
  if (!confirm("Видалити це слово зі збережених?")) return;

  try {
    const response = await fetch(`/api/saved-words/${id}`, {
      method: "DELETE"
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Не вдалося видалити слово.");
    }

    loadSavedWords();

  } catch (error) {
    alert(error.message);
  }
}

// ==========================================
// НАВЧАННЯ — ІНТЕРАКТИВНІ КАРТКИ
// ==========================================

let flashcardWords = [];
let flashcardIndex = 0;
let flashcardCategoriesLoaded = false;
let learnedWordIds = new Set();

// Завантаження категорій
async function loadFlashcardCategories() {
  const select = $("#flashcard-category");
  const status = $("#flashcard-status");

  if (flashcardCategoriesLoaded) return;

  try {
    select.innerHTML = `<option value="">Завантаження...</option>`;

    const response = await fetch("/api/flashcards/categories");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити категорії.");
    }

    const data = await response.json();
    const learnedResponse = await fetch("/api/learned-words");

if (!learnedResponse.ok) {
  throw new Error("Не вдалося завантажити вивчені слова.");
}

const learnedData = await learnedResponse.json();

learnedWordIds = new Set(
  (learnedData.words || []).map(item => Number(item.wordId))
);

    select.innerHTML = `
      <option value="">Обери категорію</option>
      ${(data.categories || []).map(category => `
        <option value="${escapeHtml(category)}">
          ${escapeHtml(category)}
        </option>
      `).join("")}
    `;

    flashcardCategoriesLoaded = true;
    status.textContent = "Обери режим навчання, щоб почати.";

  } catch (error) {
    select.innerHTML = `<option value="">Помилка завантаження</option>`;
    status.textContent = error.message;
  }
}

// Показ потрібних фільтрів
function updateFlashcardMode() {
  const mode = $("#flashcard-mode").value;

  $("#flashcard-level-wrapper").hidden = mode !== "level";
  $("#flashcard-category-wrapper").hidden = mode !== "category";

  $("#flashcard-area").hidden = true;
  flashcardWords = [];
  flashcardIndex = 0;

  if (mode === "all") {
    loadFlashcards("all");
  } else {
    $("#flashcard-status").textContent =
      mode === "level"
        ? "Обери рівень англійської."
        : "Обери категорію для навчання.";
  }
}

// Завантаження карток
async function loadFlashcards(mode, value = "") {
  const area = $("#flashcard-area");
  const status = $("#flashcard-status");

  area.hidden = true;
  status.textContent = "Завантажуємо слова...";

  const params = new URLSearchParams({ mode });

  if (mode === "level") {
    params.set("level", value);
  }

  if (mode === "category") {
    params.set("category", value);
  }

  try {
    const response = await fetch(`/api/flashcards?${params}`);

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || "Не вдалося завантажити слова.");
    }

    const data = await response.json();
    // Завантажуємо список уже вивчених слів
      const learnedResponse = await fetch("/api/learned-words");

      if (!learnedResponse.ok) {
        throw new Error("Не вдалося завантажити вивчені слова.");
      }

      const learnedData = await learnedResponse.json();

      learnedWordIds = new Set(
        (learnedData.words || []).map(item => Number(item.wordId))
      );

    flashcardWords = data.words || [];
    flashcardIndex = 0;

    if (!flashcardWords.length) {
      status.textContent = "У цьому режимі поки немає слів.";
      return;
    }

    status.textContent =
      `Завантажено карток: ${flashcardWords.length}`;

    area.hidden = false;
    showFlashcard();

  } catch (error) {
    status.textContent = error.message;
  }
}

// Відображення картки
function showFlashcard() {
  const word = flashcardWords[flashcardIndex];

  if (!word) return;

  $("#flashcard-word").textContent = word.word;

  $("#flashcard-transcription").textContent =
    word.transcription || "";

  $("#flashcard-translation").textContent =
    word.translation || "Переклад відсутній";

  $("#flashcard-translation").hidden = true;

  $("#flashcard-hint").textContent =
    "Натисни, щоб побачити переклад";

  $("#flashcard-counter").textContent =
    `Картка ${flashcardIndex + 1} із ${flashcardWords.length}`;

  $("#flashcard-prev").disabled = flashcardIndex === 0;

  $("#flashcard-next").disabled =
    flashcardIndex === flashcardWords.length - 1;
    const knowButton = $("#flashcard-know");
const alreadyLearned = learnedWordIds.has(Number(word.id));

knowButton.disabled = alreadyLearned;
knowButton.textContent = alreadyLearned
  ? "✓ Вже вивчено"
  : "✓ Знаю";

knowButton.classList.toggle("is-learned", alreadyLearned);
}

// Зміна режиму
$("#flashcard-mode").addEventListener("change", updateFlashcardMode);

// Вибір рівня
$("#flashcard-level").addEventListener("change", (event) => {
  const level = event.target.value;

  if (level) {
    loadFlashcards("level", level);
  } else {
    $("#flashcard-area").hidden = true;
    $("#flashcard-status").textContent = "Обери рівень англійської.";
  }
});

// Вибір категорії
$("#flashcard-category").addEventListener("change", (event) => {
  const category = event.target.value;

  if (category) {
    loadFlashcards("category", category);
  } else {
    $("#flashcard-area").hidden = true;
    $("#flashcard-status").textContent = "Обери категорію для навчання.";
  }
});

// Перевертання картки
$("#flashcard").addEventListener("click", () => {
  const translation = $("#flashcard-translation");
  const hint = $("#flashcard-hint");

  translation.hidden = !translation.hidden;

  hint.textContent = translation.hidden
    ? "Натисни, щоб побачити переклад"
    : "Натисни, щоб повернутися";
});

// Попередня картка
$("#flashcard-prev").addEventListener("click", () => {
  if (flashcardIndex > 0) {
    flashcardIndex--;
    showFlashcard();
  }
});

// Наступна картка
$("#flashcard-next").addEventListener("click", () => {
  if (flashcardIndex < flashcardWords.length - 1) {
    flashcardIndex++;
    showFlashcard();
  }
});
// Позначити слово як вивчене

$("#flashcard-know").addEventListener("click", async () => {
  const word = flashcardWords[flashcardIndex];

  if (!word || learnedWordIds.has(Number(word.id))) return;

  const button = $("#flashcard-know");
  button.disabled = true;

  try {
    const response = await fetch("/api/learned-words", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        wordId: word.id
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося зберегти слово.");
    }

    // Додаємо слово до списку вивчених
    learnedWordIds.add(Number(word.id));

    // Оновлюємо статистику на головній
    await loadStats();
    await loadDailyTasks();

    // Переходимо до наступної картки
    if (flashcardIndex < flashcardWords.length - 1) {
      flashcardIndex++;
      showFlashcard();
    } else {
      $("#flashcard-status").textContent =
        "Чудово! Ти переглянула всі картки. 🎉";

      $("#flashcard-area").hidden = true;
    }

  } catch (error) {
    alert(error.message);
    button.disabled = false;
  }
});


// Перемішування карток
$("#flashcard-shuffle").addEventListener("click", () => {
  if (flashcardWords.length < 2) return;

  for (let i = flashcardWords.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));

    [flashcardWords[i], flashcardWords[j]] =
      [flashcardWords[j], flashcardWords[i]];
  }

  flashcardIndex = 0;
  showFlashcard();

  $("#flashcard-status").textContent =
    "Картки перемішано! Починай навчання 🔀";
});

// Завантаження карток при відкритті окремої сторінки
const originalShowView = showView;

showView = function(viewName) {
  originalShowView(viewName);

  if (viewName === "flashcards") {
    loadFlashcardCategories();

    if (
      $("#flashcard-mode").value === "all" &&
      flashcardWords.length === 0
    ) {
      loadFlashcards("all");
    }
  }
};


// ==========================================
// МІНІТЕСТ — ОБЕРИ ПРАВИЛЬНИЙ ПЕРЕКЛАД
// ==========================================

let quizWords = [];
let quizIndex = 0;
let quizCorrect = 0;
let quizAnswered = false;

const quizLevel = document.querySelector("#quiz-level");
const quizStart = document.querySelector("#quiz-start");
const quizArea = document.querySelector("#quiz-area");
const quizCounter = document.querySelector("#quiz-counter");
const quizQuestion = document.querySelector("#quiz-question");
const quizOptions = document.querySelector("#quiz-options");
const quizFeedback = document.querySelector("#quiz-feedback");
const quizNext = document.querySelector("#quiz-next");
const quizResult = document.querySelector("#quiz-result");
const quizScore = document.querySelector("#quiz-score");
const quizRestart = document.querySelector("#quiz-restart");


// Перемішування слів для мінітесту
function shuffleQuizWords(array) {
  const shuffled = [...array];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

// Зберігаємо слова, які нещодавно траплялися в тестах
const QUIZ_RECENT_KEY = "linguaPetQuizRecentWords";

async function startQuiz() {
  try {
    quizStart.disabled = true;
    quizStart.textContent = "Завантаження...";

    const level = quizLevel.value;

    // Завантажуємо весь словник, а не тільки перші 20 слів
    const firstResponse = await fetch(
      "/api/words?page=1&limit=100"
    );

    if (!firstResponse.ok) {
      throw new Error("Не вдалося завантажити слова.");
    }

    const firstData = await firstResponse.json();

    if (!Array.isArray(firstData.words)) {
      throw new Error("Неправильний формат словника.");
    }

    let allWords = [...firstData.words];

    const totalPages = firstData.pagination.pages;

    // Завантажуємо всі наступні сторінки
    for (let page = 2; page <= totalPages; page++) {
      const response = await fetch(
        `/api/words?page=${page}&limit=100`
      );

      if (!response.ok) {
        throw new Error("Не вдалося завантажити весь словник.");
      }

      const data = await response.json();

      if (!Array.isArray(data.words)) {
        throw new Error("Помилка формату словника.");
      }

      allWords.push(...data.words);
    }

    // Залишаємо тільки потрібні рівні та прибираємо дублікати
    const uniqueWords = [
      ...new Map(
        allWords
          .filter(word =>
            word.word &&
            word.translation &&
            ["A1", "A2", "B1"].includes(word.level) &&
            (level === "all" || word.level === level)
          )
          .map(word => [
            word.word.trim().toLowerCase(),
            word
          ])
      ).values()
    ];

    if (uniqueWords.length < 4) {
      throw new Error("Недостатньо слів для тесту.");
    }

    // Отримуємо історію нещодавніх слів
    let recentWords = [];

    try {
      recentWords = JSON.parse(
        localStorage.getItem(QUIZ_RECENT_KEY)
      ) || [];
    } catch {
      recentWords = [];
    }

    // Виключаємо слова з попередніх тестів
    const freshWords = uniqueWords.filter(word =>
      !recentWords.includes(word.word.trim().toLowerCase())
    );

    // Якщо нових слів залишилося мало — використовуємо весь словник
    const availableWords = freshWords.length >= 4
      ? freshWords
      : uniqueWords;

    // Випадково вибираємо 10 слів
    quizWords = shuffleQuizWords(availableWords).slice(0, 10);

    // Запам'ятовуємо використані слова
    const usedWords = quizWords.map(word =>
      word.word.trim().toLowerCase()
    );

    localStorage.setItem(
      QUIZ_RECENT_KEY,
      JSON.stringify([
        ...recentWords,
        ...usedWords
      ].slice(-100))
    );

    quizIndex = 0;
    quizCorrect = 0;

    quizResult.hidden = true;
    quizArea.hidden = false;

    showQuizQuestion();

  } catch (error) {
    quizFeedback.textContent = error.message;
    quizArea.hidden = false;

  } finally {
    quizStart.disabled = false;
    quizStart.textContent = "Почати тест";
  }
}


function showQuizQuestion() {
  const current = quizWords[quizIndex];

  if (!current) return;

  quizAnswered = false;

  quizCounter.textContent =
    `Питання ${quizIndex + 1} із ${quizWords.length}`;

  quizQuestion.textContent =
    `Обери переклад слова: ${current.word}`;

  quizFeedback.textContent = "";
  quizNext.hidden = true;
  quizOptions.innerHTML = "";

  const answers = [
    current.translation,
    ...quizWords
      .filter((word, index) =>
        index !== quizIndex &&
        word.translation !== current.translation
      )
      .map(word => word.translation)
  ];

  const uniqueAnswers = [...new Set(answers)]
    .sort(() => Math.random() - 0.5)
    .slice(0, 4);

  if (!uniqueAnswers.includes(current.translation)) {
    uniqueAnswers[0] = current.translation;
  }

  uniqueAnswers.sort(() => Math.random() - 0.5);

  uniqueAnswers.forEach(answer => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "quiz-option";
    button.textContent = answer;

    button.addEventListener("click", () => {
      checkQuizAnswer(answer, current.translation);
    });

    quizOptions.appendChild(button);
  });
}

function checkQuizAnswer(selected, correct) {
  if (quizAnswered) return;

  quizAnswered = true;

  const buttons = quizOptions.querySelectorAll("button");

  buttons.forEach(button => {
    button.disabled = true;

    if (button.textContent === correct) {
      button.classList.add("correct");
    } else if (button.textContent === selected) {
      button.classList.add("incorrect");
    }
  });

  if (selected === correct) {
    quizCorrect++;
    quizFeedback.textContent = "Правильно! Молодець! 🎉";
  } else {
    quizFeedback.textContent = `Не зовсім. Правильна відповідь: ${correct}`;
  }

  quizNext.hidden = false;
}

function nextQuizQuestion() {
  quizIndex++;

  if (quizIndex >= quizWords.length) {
    finishQuiz();
  } else {
    showQuizQuestion();
  }
}

async function finishQuiz() {
  quizArea.hidden = true;
  quizResult.hidden = false;

  quizScore.textContent =
    `Твій результат: ${quizCorrect} із ${quizWords.length} правильних відповідей.`;

  const completionKey = `quiz-${Date.now()}`;

  // Визначаємо рівень тесту
  const selectedLevel = quizLevel.value;
  const level = selectedLevel === "all"
    ? null
    : selectedLevel;

  // Зберігаємо статистику
  try {
    const statsResponse = await fetch("/api/learning-sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        activity: "quiz",
        completionKey,
        correctAnswers: quizCorrect,
        totalQuestions: quizWords.length,
        level
      })
    });

    const statsData = await statsResponse.json();

    if (!statsResponse.ok || !statsData.saved) {
      throw new Error(
        statsData.error || "Не вдалося зберегти статистику"
      );
    }
  } catch (error) {
    console.error("Помилка збереження статистики:", error);
    quizScore.textContent +=
      " Не вдалося зберегти статистику.";
  }

  // Нарахування монет — стара система залишається
  const reward = await claimLearningReward(
    "quiz",
    completionKey,
    {
      correctAnswers: quizCorrect,
      totalQuestions: quizWords.length
    }
  );

  if (reward && reward.claimed && reward.reward > 0) {
    quizScore.textContent +=
      ` Ти отримала ${reward.reward} монет! 🪙`;
  } else if (reward && reward.reward === 0) {
    quizScore.textContent +=
      " Цього разу без монет. Спробуй ще раз!";
  }

// Зарахування щоденного завдання за мінітест
try {
  const dailyResponse = await fetch(
    "/api/daily-tasks/complete-quiz",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      }
    }
  );

  const dailyData = await dailyResponse.json();

  if (!dailyResponse.ok) {
    throw new Error(
      dailyData.error || "Не вдалося зарахувати завдання."
    );
  }

  if (dailyData.reward > 0) {
    quizScore.textContent +=
      " Щоденне завдання виконано! Ще +5 монет! 🪙";
  } else {
    quizScore.textContent +=
      " Щоденне завдання вже виконано! 🎉";
  }

  await loadCoinBalance();
  await loadDailyTasks();

} catch (error) {
  console.error("Помилка щоденного завдання:", error);
}

}

quizStart.addEventListener("click", startQuiz);
quizNext.addEventListener("click", nextQuizQuestion);
quizRestart.addEventListener("click", startQuiz);

// ==========================================
// ШВИДКІСНИЙ ВИКЛИК — 30 СЕКУНД
// ==========================================

let speedWords = [];
let speedAllWords = [];
let speedScore = 0;
let speedWrong = 0;
let speedTime = 30;
let speedInterval = null;
let speedAnswerTimeout = null;
let speedGameActive = false;
let speedAnswered = false;

const speedTimer = document.querySelector("#speed-timer");
const speedScoreElement = document.querySelector("#speed-score");
const speedRecord = document.querySelector("#speed-record");
const speedStart = document.querySelector("#speed-start");
const speedGameArea = document.querySelector("#speed-game-area");
const speedQuestion = document.querySelector("#speed-question");
const speedOptions = document.querySelector("#speed-options");
const speedFeedback = document.querySelector("#speed-feedback");
const speedResult = document.querySelector("#speed-result");
const speedFinalScore = document.querySelector("#speed-final-score");
const speedRecordMessage = document.querySelector("#speed-record-message");
const speedRestart = document.querySelector("#speed-restart");

const SPEED_RECORD_KEY = "linguaPetSpeedRecord";
// ==========================================
// ВПРАВА: НАПИШИ СЛОВО
// ==========================================

let writingWords = [];
let writingIndex = 0;
let writingScore = 0;
let writingAnswered = false;

const writingStart = document.querySelector("#writing-start");
const writingChangeLevel = document.querySelector("#writing-change-level");
const writingGameArea = document.querySelector("#writing-game-area");
const writingQuestion = document.querySelector("#writing-question");
const writingAnswer = document.querySelector("#writing-answer");
const writingCheck = document.querySelector("#writing-check");
const writingHintButton = document.querySelector("#writing-hint-button");
const writingHint = document.querySelector("#writing-hint");
const writingFeedback = document.querySelector("#writing-feedback");
const writingScoreElement = document.querySelector("#writing-score");
const writingCount = document.querySelector("#writing-count");
const writingResult = document.querySelector("#writing-result");
const writingFinalScore = document.querySelector("#writing-final-score");
const writingRestart = document.querySelector("#writing-restart");

function shuffleSpeedWords(array) {
  const shuffled = [...array];

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

function loadSpeedRecord() {
  const record = Number(localStorage.getItem(SPEED_RECORD_KEY)) || 0;
  speedRecord.textContent = record;
}



async function startSpeedGame() {
  try {
    clearInterval(speedInterval);
    clearTimeout(speedAnswerTimeout);

    speedStart.disabled = true;
    speedStart.textContent = "Завантаження...";

    // Завантажуємо першу сторінку словника
    const firstResponse = await fetch("/api/words?page=1&limit=100");

    if (!firstResponse.ok) {
      throw new Error("Не вдалося завантажити слова.");
    }

    const firstData = await firstResponse.json();

    if (!Array.isArray(firstData.words)) {
      throw new Error("Неправильний формат словника.");
    }

    let allWords = [...firstData.words];

    // Завантажуємо решту сторінок
    const totalPages = firstData.pagination.pages;

    for (let page = 2; page <= totalPages; page++) {
      const response = await fetch(
        `/api/words?page=${page}&limit=100`
      );

      if (!response.ok) {
        throw new Error("Не вдалося завантажити всі сторінки словника.");
      }

      const data = await response.json();

      if (!Array.isArray(data.words)) {
        throw new Error("Помилка формату словника.");
      }

      allWords.push(...data.words);
    }

    // Прибираємо дублікати
    const uniqueWords = [
      ...new Map(
        allWords
          .filter(word => word.word && word.translation)
          .map(word => [word.word.trim().toLowerCase(), word])
      ).values()
    ];

    if (uniqueWords.length < 4) {
      throw new Error("Недостатньо слів для гри.");
    }

    // Повний словник для гри
    speedAllWords = [...uniqueWords];

    // Перший перемішаний цикл
    speedWords = shuffleSpeedWords([...speedAllWords]);

    speedScore = 0;
    speedWrong = 0;
    speedTime = 30;
    speedGameActive = true;

    speedScoreElement.textContent = speedScore;
    speedTimer.textContent = speedTime;

    speedResult.hidden = true;
    speedGameArea.hidden = false;
    speedStart.hidden = true;

    showSpeedQuestion();

    speedInterval = setInterval(() => {
      speedTime--;
      speedTimer.textContent = speedTime;

      if (speedTime <= 0) {
        finishSpeedGame();
      }
    }, 1000);

  } catch (error) {
    speedGameActive = false;
    speedFeedback.textContent = error.message;
    speedGameArea.hidden = false;
    speedStart.hidden = false;

  } finally {
    speedStart.disabled = false;
    speedStart.textContent = "Почати гру ⚡";
  }
}
// ==========================================
// ЛОГІКА ВПРАВИ: НАПИШИ СЛОВО
// ==========================================


async function startWritingGame() {
  try {
    writingStart.disabled = true;
    writingStart.textContent = "Завантаження...";

    const selectedLevel =
      document.querySelector("#writing-level").value;

    // Завантажуємо першу сторінку
    const firstResponse = await fetch(
      "/api/words?page=1&limit=100"
    );

    if (!firstResponse.ok) {
      throw new Error("Не вдалося завантажити слова.");
    }

    const firstData = await firstResponse.json();

    if (!Array.isArray(firstData.words)) {
      throw new Error("Помилка завантаження словника.");
    }

    let allWords = [...firstData.words];

    // Завантажуємо решту сторінок
    const totalPages = firstData.pagination.pages;

    for (let page = 2; page <= totalPages; page++) {
      const response = await fetch(
        `/api/words?page=${page}&limit=100`
      );

      if (!response.ok) {
        throw new Error("Не вдалося завантажити всі слова.");
      }

      const data = await response.json();
      allWords.push(...data.words);
    }

    // Фільтруємо за рівнем
    writingWords = allWords.filter(word => {
      return (
        word.word &&
        word.translation &&
        ["A1", "A2", "B1"].includes(word.level) &&
        (selectedLevel === "" || word.level === selectedLevel)
      );
    });
    console.log("Вибраний рівень:", selectedLevel);
console.log(
  "Рівні після фільтра:",
  [...new Set(writingWords.map(word => word.level))]
);
console.log(
  "Кількість слів:",
  writingWords.length
);

console.log(
  "Слово software:",
  allWords.find(word => word.word.toLowerCase() === "software")
);

console.log("Вибраний рівень:", selectedLevel);

console.log(
  "Рівні після фільтра:",
  [...new Set(writingWords.map(word => word.level))]
);

console.log("Кількість слів:", writingWords.length);

console.log(
  "Слово software:",
  allWords.find(word => word.word.toLowerCase() === "software")
);
    if (!writingWords.length) {
      throw new Error("Для цього рівня немає слів.");
    }

    // Випадковий порядок
    for (let i = writingWords.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));

      [writingWords[i], writingWords[j]] =
        [writingWords[j], writingWords[i]];
    }

    writingIndex = 0;
    writingScore = 0;

    writingScoreElement.textContent = "0";
    writingCount.textContent = "0";

    writingStart.hidden = true;
    writingResult.hidden = true;
    writingGameArea.hidden = false;

    showWritingQuestion();

  } catch (error) {
    writingFeedback.textContent = error.message;
    writingGameArea.hidden = false;

  } finally {
    writingStart.disabled = false;
    writingStart.textContent = "Почати вправу ✍️";
  }
}


function showWritingQuestion() {
  if (writingIndex >= writingWords.length) {
    finishWritingGame();
    return;
  }

  writingAnswered = false;
  writingHint.hidden = true;
writingHintButton.hidden = false;
writingHintButton.disabled = false;
writingHintButton.textContent = "💡 Показати підказку";

  const current = writingWords[writingIndex];

  writingQuestion.textContent =
    `Напиши англійською: ${current.translation}`;

  writingAnswer.value = "";
  writingAnswer.disabled = false;

  writingCheck.disabled = false;
  writingCheck.textContent = "Перевірити";

  writingFeedback.textContent = "";
  writingFeedback.className = "muted";

  writingAnswer.focus();
}
function showWritingHint() {
  const current = writingWords[writingIndex];

  if (!current) return;

  const word = current.word.trim();
  const letters = word.match(/[a-z]/gi) || [];

  if (letters.length === 0) return;

  writingHint.textContent =
    `${letters[0].toUpperCase()} ${"_ ".repeat(letters.length - 1).trim()} — ${letters.length} літер`;

  writingHint.hidden = false;
  writingHintButton.disabled = true;
  writingHintButton.textContent = "Підказка показана";
}


async function checkWritingAnswer() {
  // Якщо відповідь уже перевірена — відкриваємо наступне слово
  if (writingAnswered) {
  const selectedLevel = document.querySelector("#writing-level").value;
  const currentLevel = writingWords[0]?.level;

  if (selectedLevel !== "" && selectedLevel !== currentLevel) {
    startWritingGame();
    return;
  }

  writingIndex++;
  showWritingQuestion();
  return;
}

  const answer = writingAnswer.value.trim().toLowerCase();
  const current = writingWords[writingIndex];
  const correct = current.word.trim().toLowerCase();

  if (!answer) {
    writingFeedback.textContent = "Спочатку введи слово.";
    return;
  }

  writingAnswered = true;
  writingHintButton.disabled = true;

  if (answer === correct) {
    writingScore++;

    writingFeedback.textContent = "Правильно! 🎉";
    writingFeedback.className = "muted speed-correct";

    const completionKey = `writing-${Date.now()}-${writingIndex}`;

    const reward = await claimLearningReward(
      "writing",
      completionKey,
      {
        level: current.level
      }
    );

    if (reward && reward.claimed) {
      writingFeedback.textContent +=
        ` +${reward.reward} монет! 🪙`;
    }

  } else {
    writingFeedback.textContent =
      `Правильна відповідь: ${correct}`;

    writingFeedback.className = "muted speed-incorrect";
  }

  writingScoreElement.textContent = writingScore;
  writingCount.textContent = writingIndex + 1;

  writingAnswer.disabled = true;
  writingCheck.textContent = "Наступне слово";
}


function finishWritingGame() {
  writingGameArea.hidden = true;
  writingResult.hidden = false;

  writingFinalScore.textContent =
    `Твій результат: ${writingScore} із ${writingWords.length} правильних відповідей.`;
}

writingStart.addEventListener("click", startWritingGame);
writingRestart.addEventListener("click", startWritingGame);
writingCheck.addEventListener("click", checkWritingAnswer);
writingChangeLevel.addEventListener("click", () => {
  startWritingGame();
});
writingHintButton.addEventListener("click", showWritingHint);
writingAnswer.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    checkWritingAnswer();
  }
});



function showSpeedQuestion() {
  if (!speedGameActive) return;

  // Якщо слова закінчилися — перемішуємо весь список знову
  if (!speedWords.length) {
    speedWords = shuffleSpeedWords([...speedAllWords]);
  }

  speedAnswered = false;

  // Беремо слово та видаляємо його з поточного циклу
  const current = speedWords.shift();

  speedQuestion.textContent = `Обери переклад: ${current.word}`;
  speedFeedback.textContent = "";
  speedOptions.innerHTML = "";

  const wrongAnswers = [
    ...new Set(
      speedAllWords
        .filter(word => word.translation !== current.translation)
        .map(word => word.translation)
    )
  ];

  const answers = shuffleSpeedWords([
    current.translation,
    ...shuffleSpeedWords(wrongAnswers).slice(0, 3)
  ]);

  answers.forEach(answer => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "quiz-option";
    button.textContent = answer;

    button.addEventListener("click", () => {
      checkSpeedAnswer(button, answer, current.translation);
    });

    speedOptions.appendChild(button);
  });
}


function checkSpeedAnswer(selectedButton, selected, correct) {
  if (!speedGameActive || speedAnswered) return;

  speedAnswered = true;

  const buttons = speedOptions.querySelectorAll("button");

  buttons.forEach(button => {
    button.disabled = true;

    if (button.textContent === correct) {
      button.classList.add("correct");
    } else {
      button.classList.add("speed-muted");
    }
  });

  if (selected === correct) {
    speedScore++;
    speedScoreElement.textContent = speedScore;
    speedFeedback.textContent = "Правильно! +1 бал 🎉";
    speedFeedback.className = "speed-feedback speed-correct";
  } else {
    speedWrong++;
    selectedButton.classList.remove("speed-muted");
    selectedButton.classList.add("incorrect");

    speedFeedback.textContent =
      `Неправильно! Правильна відповідь: ${correct}`;

    speedFeedback.className = "speed-feedback speed-incorrect";
  }

  speedAnswerTimeout = setTimeout(() => {
    if (speedGameActive) {
      showSpeedQuestion();
    }
  }, 800);
}



speedStart.addEventListener("click", startSpeedGame);
speedRestart.addEventListener("click", startSpeedGame);

loadSpeedRecord();

// ==========================================
// ГРА "З'ЄДНАЙ СЛОВА"
// ==========================================

let matchingWords = [];
let matchingSelectedEnglish = null;
let matchingSelectedUkrainian = null;
let matchingCorrect = 0;
let matchingLocked = false;

async function startMatchingGame() {
  const english = document.getElementById("matching-english");
  const ukrainian = document.getElementById("matching-ukrainian");
  const progress = document.getElementById("matching-progress");
  const feedback = document.getElementById("matching-feedback");
  const result = document.getElementById("matching-result");
  const game = document.getElementById("matching-game");

  matchingCorrect = 0;
  matchingSelectedEnglish = null;
  matchingSelectedUkrainian = null;
  matchingLocked = false;

  english.innerHTML = "";
  ukrainian.innerHTML = "";
  feedback.textContent = "Обери слово та його переклад.";
  progress.textContent = "З'єднано: 0 із 5";

  result.hidden = true;
  game.hidden = false;

  try {
    const response = await fetch("/api/flashcards?mode=all");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити слова.");
    }

    const data = await response.json();

    const availableWords = (data.words || []).filter(word =>
      word.word && word.translation
    );

    if (availableWords.length < 5) {
      throw new Error("Недостатньо слів для гри.");
    }

    matchingWords = availableWords
      .sort(() => Math.random() - 0.5)
      .slice(0, 5);

    const englishWords = [...matchingWords]
      .sort(() => Math.random() - 0.5);

    const ukrainianWords = [...matchingWords]
      .sort(() => Math.random() - 0.5);

    englishWords.forEach((word, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "matching-word";
      button.textContent = word.word;
      button.dataset.index = matchingWords.indexOf(word);

      button.addEventListener("click", () => {
        selectMatchingWord(button, "english");
      });

      english.appendChild(button);
    });

    ukrainianWords.forEach(word => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "matching-word";
      button.textContent = word.translation;
      button.dataset.index = matchingWords.indexOf(word);

      button.addEventListener("click", () => {
        selectMatchingWord(button, "ukrainian");
      });

      ukrainian.appendChild(button);
    });

  } catch (error) {
    feedback.textContent = error.message;
    game.hidden = true;
  }
}


async function selectMatchingWord(button, type) {
  if (matchingLocked || button.classList.contains("matched")) return;

  const feedback = document.getElementById("matching-feedback");

  if (type === "english") {
    if (matchingSelectedEnglish) {
      matchingSelectedEnglish.classList.remove("selected");
    }
    matchingSelectedEnglish = button;
  } else {
    if (matchingSelectedUkrainian) {
      matchingSelectedUkrainian.classList.remove("selected");
    }
    matchingSelectedUkrainian = button;
  }

  button.classList.add("selected");

  if (!matchingSelectedEnglish || !matchingSelectedUkrainian) return;

  matchingLocked = true;

  const first = matchingSelectedEnglish;
  const second = matchingSelectedUkrainian;

  if (first.dataset.index === second.dataset.index) {
    first.classList.add("matched");
    second.classList.add("matched");

    matchingCorrect++;

    document.getElementById("matching-progress").textContent =
      `З'єднано: ${matchingCorrect} із 5`;

    feedback.textContent = "Правильно! 🎉";

    setTimeout(() => {
      first.classList.add("disappearing");
      second.classList.add("disappearing");

      setTimeout(async () => {
        first.remove();
        second.remove();

        matchingSelectedEnglish = null;
        matchingSelectedUkrainian = null;
        matchingLocked = false;

        if (matchingCorrect === 5) {
  document.getElementById("matching-game").hidden = true;
  document.getElementById("matching-result").hidden = false;
  feedback.textContent = "Усі пари знайдено!";

  const completionKey = `matching-${Date.now()}`;

  const reward = await claimLearningReward(
    "matching",
    completionKey
  );

  if (reward && reward.claimed) {
    document.querySelector("#matching-result p").textContent =
      `Ти успішно з'єднав усі слова та отримав ${reward.reward} монет! 🪙`;
  }
}
      }, 300);
    }, 250);

  } else {
    first.classList.add("incorrect");
    second.classList.add("incorrect");

    feedback.textContent = "Не зовсім! Спробуй ще раз.";

    setTimeout(() => {
      first.classList.remove("selected", "incorrect");
      second.classList.remove("selected", "incorrect");

      matchingSelectedEnglish = null;
      matchingSelectedUkrainian = null;
      matchingLocked = false;
    }, 700);
  }
}


document.getElementById("matching-restart")
  .addEventListener("click", startMatchingGame);


// ==========================================
// МІНІІСТОРІЇ — ЗАВАНТАЖЕННЯ
// ==========================================

let storiesData = [];

// ==========================================
// ПРОГРЕС МІНІІСТОРІЙ
// ==========================================

const STORY_PROGRESS_KEY = "linguaPetStoryProgress";

function getStoryProgress() {
  try {
    return JSON.parse(
      localStorage.getItem(STORY_PROGRESS_KEY)
    ) || {
      completed: [],
      coins: 0
    };
  } catch {
    return {
      completed: [],
      coins: 0
    };
  }
}

function saveStoryProgress(progress) {
  localStorage.setItem(
    STORY_PROGRESS_KEY,
    JSON.stringify(progress)
  );
}

function updateStoriesProgress() {
  const progress = getStoryProgress();

  const completedElement =
    document.getElementById("stories-completed");

  if (completedElement) {
    completedElement.textContent =
      progress.completed.length;
  }
}


function escapeStoryText(text) {
  return String(text).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

async function loadStories() {
  const list = document.getElementById("stories-list");
  const content = document.getElementById("story-content");
  const levelSelect = document.getElementById("stories-level");

  if (!list || !content || !levelSelect) return;

  content.hidden = true;
  list.hidden = false;
  list.innerHTML = "<p>Завантаження історій...</p>";

  try {
    const response = await fetch("/stories.json");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити stories.json");
    }

    storiesData = await response.json();

    if (!Array.isArray(storiesData)) {
      throw new Error("Неправильний формат stories.json");
    }

    document.getElementById("stories-total").textContent =
      storiesData.length;

    renderStoriesList();

  } catch (error) {
    console.error("Помилка мініісторій:", error);
    list.innerHTML =
      "<p>Не вдалося завантажити історії. Перевір файл stories.json.</p>";
  }
}

function renderStoriesList() {
  const list = document.getElementById("stories-list");
  const level = document.getElementById("stories-level").value;

  const filteredStories = storiesData.filter(
    story => story.level === level
  );
  console.log("Обраний рівень:", level);
console.log("Рівні в історіях:", [...new Set(storiesData.map(s => s.level))]);
console.log("Знайдено історій:", filteredStories.length);

  if (filteredStories.length === 0) {
    list.innerHTML = "<p>На цьому рівні поки немає історій.</p>";
    return;
  }

  list.innerHTML = filteredStories.map(story => `
    <div class="coming-panel">
      <h3>${escapeStoryText(story.title)}</h3>
      <p>Рівень ${escapeStoryText(story.level)}</p>
      <button
        type="button"
        class="primary-button"
        data-story-id="${Number(story.id)}">
        Читати історію 📖
      </button>
    </div>
  `).join("");
}



function openStory(storyId) {
  const story = storiesData.find(
    item => Number(item.id) === storyId
  );

  if (!story) return;

  const list = document.getElementById("stories-list");
  const content = document.getElementById("story-content");

  list.hidden = true;
  content.hidden = false;

  let currentQuestion = 0;
  let score = 0;
  let answered = false;
  let quizStarted = false;

  async function showQuestion() {
    const question = story.questions[currentQuestion];

    if (!question) {
  content.innerHTML = `
    <h2>Історію завершено! 🎉</h2>
    <h3>Твій результат: ${score} / ${story.questions.length}</h3>

    <p id="story-reward-status" class="muted">
      Нараховуємо монети...
    </p>

    <button type="button" class="primary-button" id="story-try-again">
      Пройти ще раз
    </button>

    <button type="button" class="secondary-button" id="story-back-to-list">
      ← До списку історій
    </button>
  `;

  const reward = await claimLearningReward(
    "story",
    `story-${story.id}`,
    {
      correctAnswers: score,
      totalQuestions: story.questions.length,
      level: story.level
    }
  );

  const rewardStatus =
    document.getElementById("story-reward-status");

  if (reward && reward.claimed) {
    rewardStatus.textContent =
      `Чудово! Ти отримала ${reward.reward} монет 🪙`;
  } else {
    rewardStatus.textContent =
      "За цю історію ти вже отримувала монети.";
  }

  return;
}

    answered = false;

    content.innerHTML = `
      <h2>${escapeStoryText(story.title)}</h2>
      <p>Запитання ${currentQuestion + 1} із ${story.questions.length}</p>

      <div class="speed-panel">
        <h3>${escapeStoryText(question.question)}</h3>

        <div>
          ${question.options.map((option, index) => `
            <button type="button"
              class="secondary-button story-option"
              data-answer="${index}"
              style="display:block;width:100%;margin:8px 0;">
              ${escapeStoryText(option)}
            </button>
          `).join("")}
        </div>

        <p id="story-feedback" class="muted"></p>

        <button type="button" class="primary-button"
          id="story-next" hidden>
          ${currentQuestion === story.questions.length - 1
            ? "Завершити 🎉"
            : "Наступне запитання →"}
        </button>
      </div>
    `;
  }

  content.onclick = (event) => {
    const button = event.target.closest("button");

    if (!button) return;

    if (button.id === "story-translation-toggle") {
      const translation = document.getElementById("story-translation");
      translation.hidden = !translation.hidden;
      button.textContent = translation.hidden
        ? "Показати переклад"
        : "Сховати переклад";
      return;
    }

    if (button.id === "story-start-quiz") {
      quizStarted = true;
      currentQuestion = 0;
      score = 0;
      showQuestion();
      return;
    }

    if (button.dataset.answer !== undefined && quizStarted) {
      if (answered) return;

      answered = true;

      const question = story.questions[currentQuestion];
      const selected = Number(button.dataset.answer);
      const correct = selected === question.correct;

      if (correct) score++;

      document.getElementById("story-feedback").innerHTML = `
        <strong>${correct ? "Правильно! 🎉" : "Не зовсім правильно."}</strong>
        <br>${escapeStoryText(question.explanation)}
      `;

      content.querySelectorAll(".story-option").forEach(option => {
        option.disabled = true;
        if (Number(option.dataset.answer) === question.correct) {
          option.textContent += " ✓";
        }
      });

      document.getElementById("story-next").hidden = false;
      return;
    }

    if (button.id === "story-next") {
      currentQuestion++;
      showQuestion();
      return;
    }

    if (button.id === "story-try-again") {
      currentQuestion = 0;
      score = 0;
      quizStarted = true;
      showQuestion();
      return;
    }

    if (button.id === "story-back-to-list") {
      content.hidden = true;
      list.hidden = false;
      content.onclick = null;
    }
  };

  content.innerHTML = `
    <h2>${escapeStoryText(story.title)}</h2>
    <p>${escapeStoryText(story.text)}</p>

    <button type="button" class="secondary-button"
      id="story-translation-toggle">
      Показати переклад
    </button>

    <p id="story-translation" hidden>
      ${escapeStoryText(story.translation)}
    </p>

    <h3>Корисні слова</h3>
    <ul>
      ${story.vocabulary.map(item => `
        <li>
          <strong>${escapeStoryText(item.word)}</strong> —
          ${escapeStoryText(item.translation)}
        </li>
      `).join("")}
    </ul>

    <button type="button" class="primary-button"
      id="story-start-quiz">
      Перевірити розуміння 🧠
    </button>

    <button type="button" class="secondary-button"
      id="story-back-to-list">
      ← До списку історій
    </button>
  `;
}
// ВІДКРИТТЯ ІСТОРІЙ
document.getElementById("stories-list")
  .addEventListener("click", (event) => {
    const button = event.target.closest("[data-story-id]");

    if (button) {
      openStory(Number(button.dataset.storyId));
    }
  });
// ==========================================
// ТАЙМЕР ЩОДЕННОГО ВИКЛИКУ
// ==========================================

function updateDailyCountdown() {
  const timer = document.getElementById("daily-countdown");

  if (!timer) return;

  const now = new Date();
  const midnight = new Date(now);

  midnight.setHours(24, 0, 0, 0);

  const difference = midnight - now;

  const hours = Math.floor(difference / (1000 * 60 * 60));
  const minutes = Math.floor((difference / (1000 * 60)) % 60);
  const seconds = Math.floor((difference / 1000) % 60);

  timer.textContent =
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:` +
    `${String(seconds).padStart(2, "0")}`;
}

// Оновлюємо таймер одразу
updateDailyCountdown();

// Оновлюємо щосекунди
setInterval(updateDailyCountdown, 1000);


// ==========================================
// БАЛАНС МОНЕТ
// ==========================================


// Завантажуємо баланс після відкриття сторінки
document.addEventListener("DOMContentLoaded", () => {
  loadCoinBalance();
  loadExperience();
});
// ==========================================
// ОТРИМАННЯ НАГОРОД ЗА НАВЧАННЯ
// ==========================================



async function claimLearningReward(
  activity,
  completionKey,
  extraData = {}
) {
  try {
    // 1. Нарахування монет
    const response = await fetch("/api/coins/reward", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        activity,
        completionKey,
        ...extraData
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Помилка отримання нагороди");
    }

    // 2. Оновлюємо баланс монет
    await loadCoinBalance();

    // 3. Нарахування XP
    if (
      activity === "quiz" &&
      extraData.correctAnswers !== undefined &&
      extraData.totalQuestions !== undefined
    ) {
      const xpResponse = await fetch("/api/learning-sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          activity: "quiz",
          completionKey,
          correctAnswers: extraData.correctAnswers,
          totalQuestions: extraData.totalQuestions,
          level: extraData.level || null
        })
      });

      if (!xpResponse.ok) {
        const xpError = await xpResponse.json();
        console.error("Помилка нарахування XP:", xpError.error);
      } else {
  const xpData = await xpResponse.json();
  console.log("Результат нарахування XP:", xpData);
  await loadExperience();
}
    }

    // 4. XP за правильну відповідь у письмовій вправі
    if (activity === "writing" && extraData.level) {
      const xpResponse = await fetch("/api/learning-sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          activity: "writing",
          completionKey,
          correctAnswers: 1,
          totalQuestions: 1,
          level: extraData.level
        })
      });

      if (!xpResponse.ok) {
        const xpError = await xpResponse.json();
        console.error("Помилка нарахування XP за письмо:", xpError.error);
     } else {
  const xpData = await xpResponse.json();
  console.log("XP за письмо:", xpData);
  await loadExperience();
} 
    }

    return data;

  } catch (error) {
    console.error("Помилка нарахування нагороди:", error);
    return null;
  }
}


// ==========================================
// УЛЮБЛЕНЦІ — ЗАВАНТАЖЕННЯ ТА ПОКУПКА
// ==========================================

let petsCache = [];

function getPetEmoji(slug) {
  const emojis = {
    cat: "🐱",
    bunny: "🐰",
    fox: "🦊"
  };

  return emojis[slug] || "🐾";
}


// Оновлення балансу монет на всіх сторінках
async function loadCoinBalance() {
  try {
    const response = await fetch("/api/coins");

    if (!response.ok) {
      throw new Error("Не вдалося отримати баланс");
    }

    const data = await response.json();

    ["coin-count", "pets-coins", "shop-coins"].forEach(id => {
      const element = document.getElementById(id);

      if (element) {
        element.textContent = data.coins;
      }
    });

  } catch (error) {
    console.error("Помилка завантаження монет:", error);
  }
}

// ==========================================
// СИСТЕМА ДОСВІДУ ТА РІВНІ ГРАВЦЯ
// ==========================================

async function loadExperience() {
  try {
    const response = await fetch("/api/experience");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити XP");
    }

    const data = await response.json();
    const totalXP = Number(data.totalXP) || 0;

    // Кожні 100 XP — новий рівень
    const level = Math.floor(totalXP / 100) + 1;
    const currentLevelXP = totalXP % 100;
    const nextLevelXP = 100;

    const progress = currentLevelXP;

    // Назви рівнів гравця
    let levelName = "Початківець";

    if (level >= 2 && level < 5) {
      levelName = "Учень";
    } else if (level >= 5 && level < 10) {
      levelName = "Дослідник";
    } else if (level >= 10 && level < 20) {
      levelName = "Майстер";
    } else if (level >= 20) {
      levelName = "Легенда";
    }

    const experienceElement =
      document.querySelector("#experience-total");

    const playerLevelElement =
      document.querySelector("#player-level");

    const playerLevelNameElement =
      document.querySelector("#player-level-name");

    const progressCurrent =
      document.querySelector("#xp-progress-current");

    const progressLabel =
      document.querySelector("#xp-progress-label");

    const progressFill =
      document.querySelector("#xp-progress-fill");

    const nextLevelElement =
      document.querySelector("#xp-next-level");

    const progressMessage =
      document.querySelector("#xp-progress-message");

    if (experienceElement) {
      experienceElement.textContent = totalXP;
    }

    if (playerLevelElement) {
      playerLevelElement.textContent = level;
    }

    if (playerLevelNameElement) {
      playerLevelNameElement.textContent = levelName;
    }

    if (progressCurrent) {
      progressCurrent.textContent = `${totalXP} XP`;
    }

    if (progressLabel) {
      progressLabel.textContent =
        `${currentLevelXP} / ${nextLevelXP} XP`;
    }

    if (progressFill) {
      progressFill.style.width = `${progress}%`;
    }

    if (nextLevelElement) {
      nextLevelElement.textContent =
        `${100 - currentLevelXP} XP до рівня ${level + 1}`;
    }

    if (progressMessage) {
      progressMessage.textContent =
        currentLevelXP === 0
          ? "Новий рівень! Продовжуй навчання! ✨"
          : `Залишилося ${100 - currentLevelXP} XP до наступного рівня!`;
    }

  } catch (error) {
    console.error("Помилка завантаження XP:", error);
  }
}



// Завантаження улюбленців
async function loadPets() {
  const grid = document.getElementById("pets-grid");
  const status = document.getElementById("pets-status");

  if (!grid) return;

  grid.innerHTML = '<div class="loading-panel">Завантажуємо улюбленців...</div>';

  try {
    const response = await fetch("/api/pets");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити улюбленців.");
    }

    const data = await response.json();

    petsCache = data.pets || [];

    renderPets(petsCache, data.coins);

    if (status) {
      status.textContent = "";
    }

    await loadCoinBalance();

  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state">
        ${escapeHtml(error.message)}
      </div>
    `;
  }
}


// Відображення карток улюбленців
function renderPets(pets, coins) {
  const grid = document.getElementById("pets-grid");

  if (!grid) return;

  const coinsElement = document.getElementById("pets-coins");

  if (coinsElement) {
    coinsElement.textContent = coins;
  }

  const activePet = pets.find(pet => pet.isActive);

  renderActivePet(activePet);

  grid.innerHTML = pets.map(pet => {
    const owned = Boolean(pet.owned);
    const active = Boolean(pet.isActive);
    const canAfford = coins >= pet.price;

    return `
      <article class="pet-card ${active ? "active-pet-card" : ""}">

        <div class="pet-card-image">
  <img
    class="pet-image pet-image-${escapeHtml(pet.slug)}"
    src="${escapeHtml(pet.imagePath)}"
    alt="${escapeHtml(pet.name)}"
    onerror="this.style.display='none'; this.nextElementSibling.hidden=false"
  >
  <span class="pet-fallback" hidden>
    ${getPetEmoji(pet.slug)}
  </span>
</div>

        <div class="pet-card-info">
          <h3>${escapeHtml(pet.name)}</h3>

          <p class="pet-price">
            🪙 ${pet.price} монет
          </p>

          ${
            active
              ? `<span class="pet-status-badge">✓ Активний</span>`
              : owned
                ? `
                  <button
                    type="button"
                    class="primary-button"
                    data-activate-pet="${pet.id}"
                  >
                    Обрати друга
                  </button>
                `
                : `
                  <button
                    type="button"
                    class="primary-button"
                    data-buy-pet="${escapeHtml(pet.slug)}"
                    ${canAfford ? "" : "disabled"}
                  >
                    ${canAfford ? "Купити 🪙" : "Не вистачає монет"}
                  </button>
                `
          }
        </div>
      </article>
    `;
  }).join("");


  // Обробка покупки
  grid.querySelectorAll("[data-buy-pet]").forEach(button => {
    button.addEventListener("click", () => {
      purchasePet(button.dataset.buyPet, button);
    });
  });


  // Обробка вибору активного улюбленця
  grid.querySelectorAll("[data-activate-pet]").forEach(button => {
    button.addEventListener("click", () => {
      activatePet(button.dataset.activatePet, button);
    });
  });
}


// Відображення активного улюбленця
function renderActivePet(pet) {
  const name = document.getElementById("active-pet-name");
  const description = document.getElementById("active-pet-description");
  const image = document.getElementById("active-pet-image");

  if (!name || !description || !image) return;

  if (!pet) {
    name.textContent = "Поки що немає улюбленця";
    description.textContent = "Придбай свого першого друга!";
    image.textContent = "🐾";
    return;
  }

  name.textContent = pet.name;
  description.textContent = "Це твій активний друг!";

  image.innerHTML = `
    <img
      src="${escapeHtml(pet.imagePath)}"
      alt="${escapeHtml(pet.name)}"
      onerror="this.style.display='none'; this.nextElementSibling.hidden=false"
    >
    <span hidden>${getPetEmoji(pet.slug)}</span>
  `;
}


// Покупка улюбленця
async function purchasePet(slug, button) {
  const status = document.getElementById("pets-status");

  button.disabled = true;
  button.textContent = "Купуємо...";

  try {
    const response = await fetch(
      `/api/pets/${encodeURIComponent(slug)}/purchase`,
      {
        method: "POST"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося придбати улюбленця.");
    }

    if (status) {
      status.textContent = "Вітаю! У тебе з'явився новий друг! 🎉";
    }

    await loadPets();

  } catch (error) {
    if (status) {
      status.textContent = error.message;
    }

    button.disabled = false;
    button.textContent = "Купити 🪙";
  }
}


// Вибір активного улюбленця
async function activatePet(petId, button) {
  const status = document.getElementById("pets-status");

  button.disabled = true;
  button.textContent = "Обираємо...";

  try {
    const response = await fetch(
      `/api/pets/${encodeURIComponent(petId)}/activate`,
      {
        method: "POST"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося обрати улюбленця.");
    }

    if (status) {
      status.textContent = "Тепер цей друг буде твоїм активним улюбленцем! 💜";
    }

    await loadPets();

  } catch (error) {
    if (status) {
      status.textContent = error.message;
    }

    button.disabled = false;
    button.textContent = "Обрати друга";
  }
}


// ==========================================
// МАГАЗИН — ПІДГОТОВКА КАТАЛОГУ
// ==========================================


let linguaPetShopCategory = "hats";

// ==========================================
// ЗАВАНТАЖЕННЯ МАГАЗИНУ
// ==========================================

async function loadShopPage() {
  const status = document.getElementById("shop-status");

  try {
    const response = await fetch("/api/pets");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити інформацію про улюбленців.");
    }

    const data = await response.json();
    const activePet = (data.pets || []).find(pet => pet.isActive);

    const petStatus = document.getElementById("shop-pet-status");
    const petName = document.getElementById("shop-pet-name");
    const petPreview = document.getElementById("shop-pet-preview");

    if (activePet) {
  if (petStatus) petStatus.textContent = "Твій активний друг 💜";
  if (petName) petName.textContent = activePet.name;

  const preview = document.getElementById("shop-pet-preview");

  if (preview) {
    preview.dataset.pet = activePet.slug;
  }

      if (petPreview) {
        petPreview.innerHTML = `
          <img
            src="${escapeHtml(activePet.imagePath)}"
            alt="${escapeHtml(activePet.name)}"
            onerror="this.style.display='none'; this.nextElementSibling.hidden=false"
          >
          <span hidden>${getPetEmoji(activePet.slug)}</span>
        `;
            }

      await renderPetEquipment(activePet.id);

    } else {
      if (petStatus) petStatus.textContent = "Спочатку обери улюбленця";
      if (petName) petName.textContent = "Тут буде твій улюбленець";
      if (petPreview) petPreview.textContent = "🐾";
    }
    

    setupShopCategoryButtons();
await loadShopItems(linguaPetShopCategory);
await loadShopInventory();
await loadCoinBalance();

    if (status) status.textContent = "";

  } catch (error) {
    if (status) status.textContent = error.message;
    console.error("Помилка магазину:", error);
  }
}

// ==========================================
// ПЕРЕМИКАННЯ КАТЕГОРІЙ
// ==========================================

function setupShopCategoryButtons() {
  const categories = document.querySelectorAll(".shop-category");

  categories.forEach(button => {
    if (button.dataset.shopBound === "true") return;

    button.dataset.shopBound = "true";

    button.addEventListener("click", async () => {
      linguaPetShopCategory = button.dataset.category;

      categories.forEach(categoryButton => {
        categoryButton.classList.toggle(
          "active",
          categoryButton === button
        );
      });

      await loadShopItems(linguaPetShopCategory);
    });
  });
}

// ==========================================
// ЗАВАНТАЖЕННЯ ТОВАРІВ
// ==========================================


async function loadShopItems(category) {
  const grid = document.getElementById("shop-grid");
  const status = document.getElementById("shop-status");

  if (!grid) return;

  grid.innerHTML = `
    <div class="loading-panel">Завантажуємо товари...</div>
  `;

  try {
    const response = await fetch(
      `/api/shop/items?category=${encodeURIComponent(category)}`
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося завантажити товари.");
    }

    // Знаходимо активного улюбленця
    const petsResponse = await fetch("/api/pets");
    const petsData = await petsResponse.json();

    const activePet = (petsData.pets || []).find(pet => pet.isActive);

    let equippedIds = [];

    // Отримуємо речі, які зараз одягнені
    if (activePet) {
      const equipmentResponse = await fetch(
        `/api/pets/${activePet.id}/equipment`
      );

      if (equipmentResponse.ok) {
        const equipmentData = await equipmentResponse.json();

        equippedIds = (equipmentData.items || []).map(item => item.id);
      }
    }

    const items = (data.items || []).map(item => ({
      ...item,
      equipped: equippedIds.includes(item.id)
    }));

    renderShopItems(items, data.coins ?? 0);

    if (status) status.textContent = "";

  } catch (error) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>Не вдалося завантажити каталог</h3>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;

    if (status) status.textContent = error.message;

    console.error("Помилка завантаження магазину:", error);
  }
}

// Завантажити мій гардероб
async function loadShopInventory() {
  const container = document.getElementById("shop-inventory");

  if (!container) return;

  container.innerHTML = `
    <div class="loading-panel">Завантажуємо гардероб...</div>
  `;

  try {
    const response = await fetch("/api/shop/inventory");
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося завантажити гардероб.");
    }

    const items = data.items || [];

    if (items.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>Твій гардероб поки порожній 🧺</h3>
          <p>Придбай першу річ у магазині, і вона з'явиться тут!</p>
        </div>
      `;
      return;
    }

    container.innerHTML = items.map(item => `
      <article class="shop-item-card inventory-item">
        <div class="shop-item-image">
          <img
            src="${escapeHtml(item.imagePath)}"
            alt="${escapeHtml(item.name)}"
            onerror="this.style.display='none'"
          >
        </div>

        <div class="shop-item-info">
          <h3>${escapeHtml(item.name)}</h3>
          <p class="muted">
            ${item.equipped ? "Одягнено 💜" : "У гардеробі"}
          </p>

          <button
            class="shop-action-button sell-item-button"
            data-sell-id="${item.id}"
            data-sell-name="${escapeHtml(item.name)}"
          >
            Продати за ${Math.floor(item.price / 2)} 🪙
          </button>
        </div>
      </article>
    `).join("");

  } catch (error) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Не вдалося завантажити гардероб</h3>
        <p>${escapeHtml(error.message)}</p>
      </div>
    `;

    console.error("Помилка гардероба:", error);
  }
}

async function sellShopItem(itemId, itemName) {
  const confirmed = confirm(
    `Продати "${itemName}" за половину вартості?`
  );

  if (!confirmed) return;

  try {
    const response = await fetch(
      `/api/shop/items/${itemId}/sell`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося продати річ.");
    }

    alert(`Річ продано! Ти отримала ${data.refund} монет 🪙`);

    await loadShopInventory();
    await loadCoinBalance();

  } catch (error) {
    alert(error.message);
    console.error("Помилка продажу:", error);
  }
}

// Обробник кнопок продажу
document.addEventListener("click", event => {
  const button = event.target.closest(".sell-item-button");

  if (!button) return;

  const itemId = Number(button.dataset.sellId);
  const itemName = button.dataset.sellName;

  if (!Number.isInteger(itemId) || itemId < 1) return;

  sellShopItem(itemId, itemName);
});



// ==========================================
// ВІДОБРАЖЕННЯ ТОВАРІВ
// ==========================================


function renderShopItems(items, coins) {
  const grid = document.getElementById("shop-grid");
  const coinsElement = document.getElementById("shop-coins");

  if (!grid) return;

  if (coinsElement) {
    coinsElement.textContent = coins;
  }

  if (!items.length) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>У цій категорії поки немає товарів</h3>
        <p>Завітай до іншої категорії 💜</p>
      </div>
    `;
    return;
  }

  const categoryEmoji = {
    hats: "🎩",
    necklaces: "🎀",
    glasses: "🤓",
    bracelets: "📿",
    clothes: "👕",
    shoes: "👟"
  };

  grid.innerHTML = items.map(item => {
    const owned = Boolean(item.owned);
    const equipped = Boolean(item.equipped);
    const canAfford = coins >= item.price;

    let actionButton = "";

    if (equipped) {
      actionButton = `
        <button
          class="primary-button shop-unequip-button"
          data-unequip-shop-item="${item.id}"
        >
          Зняти
        </button>
      `;
    } else if (owned) {
      actionButton = `
        <button
          class="primary-button shop-equip-button"
          data-equip-shop-item="${item.id}"
        >
          Одягнути ✨
        </button>
      `;
    } else {
      actionButton = `
        <button
          class="primary-button"
          data-buy-shop-item="${escapeHtml(item.slug)}"
          ${canAfford ? "" : "disabled"}
        >
          ${canAfford ? "Купити 🪙" : "Не вистачає монет"}
        </button>
      `;
    }

    return `
      <article class="shop-item-card ${equipped ? "shop-item-equipped" : ""}">
        <div class="shop-item-image">
          <img
            src="${escapeHtml(item.imagePath)}"
            alt="${escapeHtml(item.name)}"
            onerror="this.style.display='none'; this.nextElementSibling.hidden=false"
          >

          <span class="shop-item-fallback" hidden>
            ${categoryEmoji[item.category] || "🎁"}
          </span>

          ${equipped ? `
            <span class="shop-equipped-label">✓ Одягнено</span>
          ` : ""}
        </div>

        <div class="shop-item-info">
          <h3>${escapeHtml(item.name)}</h3>

          <p class="shop-item-price">
            🪙 ${item.price} монет
          </p>

          ${actionButton}
        </div>
      </article>
    `;
  }).join("");

  grid.querySelectorAll("[data-buy-shop-item]").forEach(button => {
    button.addEventListener("click", () => {
      purchaseShopItem(button.dataset.buyShopItem, button);
    });
  });

  grid.querySelectorAll("[data-equip-shop-item]").forEach(button => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Одягаємо...";
      await equipShopItem(button.dataset.equipShopItem);
    });
  });

  grid.querySelectorAll("[data-unequip-shop-item]").forEach(button => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "Знімаємо...";
      await unequipShopItem(button.dataset.unequipShopItem);
    });
  });
}


// ==========================================
// КУПІВЛЯ ТОВАРУ
// ==========================================

async function purchaseShopItem(slug, button) {
  const status = document.getElementById("shop-status");

  if (button.disabled) return;

  button.disabled = true;
  button.textContent = "Купуємо...";

  try {
    const response = await fetch(
      `/api/shop/items/${encodeURIComponent(slug)}/purchase`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося придбати товар.");
    }

    if (status) {
      status.textContent = "Покупку успішно здійснено! 🎉";
    }

await loadShopItems(linguaPetShopCategory);
await loadShopInventory();
await loadCoinBalance();

  } catch (error) {
    if (status) status.textContent = error.message;

    await loadShopItems(linguaPetShopCategory);
    console.error("Помилка покупки:", error);
  }
}


// Перемикання категорій магазину
document.querySelectorAll(".shop-category").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".shop-category").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    const categoryNames = {
      hats: "Головні убори",
      necklaces: "Прикраси на шию",
      glasses: "Окуляри",
      bracelets: "Браслети",
      clothing: "Одяг",
      shoes: "Взуття"
    };

    const status = document.getElementById("shop-status");

    if (status) {
      status.textContent =
        `Категорія «${categoryNames[button.dataset.category]}»`;
    }
  });
});


// ==========================================
// ПІДКЛЮЧЕННЯ СТОРІНОК УЛЮБЛЕНЦІВ І МАГАЗИНУ
// ==========================================

const petsShopOriginalShowView = showView;

showView = function(viewName) {
  petsShopOriginalShowView(viewName);

  if (viewName === "pets") {
    loadPets();
  }

  if (viewName === "shop") {
    loadShopPage();
  }
};

async function equipShopItem(itemId) {
  const status = document.getElementById("shop-status");

  try {
    const response = await fetch(
      `/api/shop/items/${encodeURIComponent(itemId)}/equip`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        }
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося одягнути товар.");
    }

    if (status) {
      status.textContent = "Улюбленець отримав новий образ! ✨";
    }

    await loadShopItems(linguaPetShopCategory);
    await loadShopPage();

  } catch (error) {
    if (status) status.textContent = error.message;
    console.error("Помилка одягання товару:", error);
  }
}

async function unequipShopItem(itemId) {
  const status = document.getElementById("shop-status");

  try {
    const response = await fetch(
      `/api/shop/items/${encodeURIComponent(itemId)}/equip`,
      {
        method: "DELETE"
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Не вдалося зняти товар.");
    }

    if (status) {
      status.textContent = "Річ знято! 💜";
    }

    await loadShopItems(linguaPetShopCategory);
    await loadShopPage();

  } catch (error) {
    if (status) status.textContent = error.message;

    console.error("Помилка знімання товару:", error);
  }
}

async function renderPetEquipment(petId) {
  const preview = document.getElementById("shop-pet-preview");

  if (!preview) return;

  // Видаляємо попередні шари одягу
  preview.querySelectorAll(".shop-equipped-layer").forEach(layer => {
    layer.remove();
  });

  try {
    const response = await fetch(`/api/pets/${petId}/equipment`);

    if (!response.ok) {
      throw new Error("Не вдалося завантажити образ улюбленця.");
    }

    const data = await response.json();

    (data.items || []).forEach(item => {
      const image = document.createElement("img");

      image.src = item.imagePath;
      image.alt = item.name;
      image.className = `shop-equipped-layer equipment-${item.category} equipment-item-${item.slug}`;

      image.onerror = () => image.remove();

      preview.appendChild(image);
    });

  } catch (error) {
    console.error("Помилка завантаження образу:", error);
  }
}

 // ==========================================
 // ЗАВАНТАЖЕННЯ СТОРІНКИ МОГО ПРОГРЕСУ
 // ==========================================



async function loadProgress() {
  const status = document.getElementById("progress-status");

  try {
    if (status) {
      status.textContent = "Завантажуємо твої результати...";
    }

    const response = await fetch("/api/learning-sessions");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити статистику.");
    }

    const data = await response.json();

    // Серія навчання
    const streakElement = document.getElementById("progress-streak");

    if (streakElement) {
      streakElement.textContent = data.streak ?? 0;
    }

    // Правильні відповіді
    const correctElement = document.getElementById("progress-correct");

    if (correctElement) {
      correctElement.textContent =
        `${data.correct_answers} (${data.accuracy}%)`;
    }

    // Монети
    const coinsElement = document.getElementById("progress-coins");

    if (coinsElement) {
      const coinsResponse = await fetch("/api/coins");

      if (coinsResponse.ok) {
        const coinsData = await coinsResponse.json();
        coinsElement.textContent = coinsData.coins ?? 0;
      }
    }

    // Результати за рівнями
    const levels = {
      A1: 0,
      A2: 0,
      B1: 0
    };

    data.recentSessions.forEach(session => {
      if (session.level && levels[session.level] !== undefined) {
        levels[session.level] += session.total_questions;
      }
    });

   
const levelTotals = {
  A1: 624,
  A2: 857,
  B1: 756
};

["A1", "A2", "B1"].forEach(level => {
  const countElement = document.getElementById(
    `progress-${level.toLowerCase()}-count`
  );

  const barElement = document.getElementById(
    `progress-${level.toLowerCase()}-bar`
  );

  const count = levels[level];

  if (countElement) {
    countElement.textContent = `${count} завдань`;
  }

  if (barElement) {
    const percentage = Math.min(
      (count / levelTotals[level]) * 100,
      100
    );

    barElement.style.width = `${percentage}%`;
  }
});


    // Графік активності
    renderProgressChart(data.activityByDay || {});
    renderProgressCalendar(data.activeDates || []);
    renderAchievements(data);

    if (status) {
      status.textContent =
        `Збережено тестів: ${data.tests_completed}. Правильних відповідей: ${data.correct_answers} із ${data.total_questions}.`;
    }

  } catch (error) {
    console.error("Помилка завантаження прогресу:", error);

    if (status) {
      status.textContent = "Не вдалося завантажити статистику.";
    }
  }
}

// ==========================================
// КАЛЕНДАР НАВЧАННЯ
// ==========================================

let progressCalendarDate = new Date();

function renderProgressCalendar(activeDates) {
  const calendar = document.getElementById("progress-calendar");

  if (!calendar) return;

  const year = progressCalendarDate.getFullYear();
  const month = progressCalendarDate.getMonth();

  const monthName = new Intl.DateTimeFormat("uk-UA", {
    month: "long",
    year: "numeric"
  }).format(progressCalendarDate);

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  const today = formatter.format(new Date());
  const activeSet = new Set(activeDates);

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Перший день тижня: понеділок
  const startOffset = (firstDay.getDay() + 6) % 7;

  let daysHTML = "";

  for (let i = 0; i < startOffset; i++) {
    daysHTML += `<div class="calendar-day empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey =
      `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    const isActive = activeSet.has(dateKey);
    const isToday = dateKey === today;

    const classes = [
      "calendar-day",
      isActive ? "active" : "",
      isToday ? "today" : ""
    ].filter(Boolean).join(" ");

    daysHTML += `
      <div class="${classes}" title="${dateKey}${isActive ? " — було навчання" : ""}">
        ${day}
      </div>
    `;
  }

  calendar.innerHTML = `
    <div class="calendar-navigation">
      <button type="button" class="calendar-nav-button" data-calendar-shift="-1">
        &#8249;
      </button>

      <strong>${monthName}</strong>

      <button type="button" class="calendar-nav-button" data-calendar-shift="1">
        &#8250;
      </button>
    </div>

    <div class="calendar-grid">
      <div class="calendar-weekday">Пн</div>
      <div class="calendar-weekday">Вт</div>
      <div class="calendar-weekday">Ср</div>
      <div class="calendar-weekday">Чт</div>
      <div class="calendar-weekday">Пт</div>
      <div class="calendar-weekday">Сб</div>
      <div class="calendar-weekday">Нд</div>

      ${daysHTML}
    </div>

    <div class="calendar-legend">
      <span class="calendar-legend-dot"></span>
      День навчання
      <span class="calendar-today-dot"></span>
      Сьогодні
    </div>
  `;

  calendar.querySelectorAll("[data-calendar-shift]").forEach(button => {
    button.addEventListener("click", () => {
      const shift = Number(button.dataset.calendarShift);

      progressCalendarDate = new Date(
        year,
        month + shift,
        1
      );

      renderProgressCalendar(activeDates);
    });
  });
}


// ==========================================
// СИСТЕМА ДОСЯГНЕНЬ
// ==========================================

function renderAchievements(data) {
  const container = document.getElementById("progress-achievements");

  if (!container) return;

  const achievements = [
    {
      icon: "🌱",
      title: "Перший крок",
      description: "Заверши своє перше заняття",
      unlocked: data.tests_completed >= 1
    },
    {
      icon: "📚",
      title: "Учень",
      description: "Виконай 10 занять",
      unlocked: data.tests_completed >= 10
    },
    {
      icon: "🔥",
      title: "Тиждень навчання",
      description: "Навчайся 7 днів поспіль",
      unlocked: data.streak >= 7
    },
    {
      icon: "🎯",
      title: "Влучно!",
      description: "Дай 10 правильних відповідей",
      unlocked: data.correct_answers >= 10
    },
    {
      icon: "🧠",
      title: "Знавець",
      description: "Дай 100 правильних відповідей",
      unlocked: data.correct_answers >= 100
    },
    {
      icon: "💎",
      title: "Наполегливість",
      description: "Виконай 50 занять",
      unlocked: data.tests_completed >= 50
    }
  ];

  const unlockedCount = achievements.filter(
    achievement => achievement.unlocked
  ).length;

  container.innerHTML = `
    <div class="achievements-summary">
      <strong>${unlockedCount} / ${achievements.length}</strong>
      <span>досягнень відкрито</span>
    </div>

    <div class="achievements-grid">
      ${achievements.map(achievement => `
        <div class="achievement-card ${achievement.unlocked ? "unlocked" : "locked"}">
          <div class="achievement-icon">
            ${achievement.icon}
          </div>

          <strong>${achievement.title}</strong>

          <p>${achievement.description}</p>

          <span class="achievement-status">
            ${achievement.unlocked ? "✓ Відкрито" : "🔒 Ще попереду"}
          </span>
        </div>
      `).join("")}
    </div>
  `;
}


// ==========================================
// ГРАФІК АКТИВНОСТІ
// ==========================================

let progressChartPeriod = 7;

function renderProgressChart(activityByDay) {
  const chart = document.getElementById("progress-chart");

  if (!chart) return;

  const today = new Date();

  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });

  const dates = [];

  for (let i = progressChartPeriod - 1; i >= 0; i--) {
    const date = new Date(
      today.getTime() - i * 24 * 60 * 60 * 1000
    );

    const dateKey = formatter.format(date);

    dates.push(dateKey);
  }

  const values = dates.map(date => Number(activityByDay[date] || 0));

  const maxValue = Math.max(...values, 1);

  const weekdays = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

  chart.innerHTML = `
    <div class="progress-chart-bars">
      ${dates.map((date, index) => {
        const value = values[index];

        const [year, month, day] = date.split("-").map(Number);

        const dateObject = new Date(year, month - 1, day);

        const label = progressChartPeriod === 7
          ? weekdays[dateObject.getDay()]
          : `${day}.${String(month).padStart(2, "0")}`;

        const height = value > 0
          ? Math.max((value / maxValue) * 145, 8)
          : 4;

        return `
          <div class="progress-chart-day">
            <span class="progress-chart-value">${value || ""}</span>

            <div class="progress-chart-bar-wrapper">
              <div
                class="progress-chart-bar ${value > 0 ? "has-activity" : ""}"
                style="height: ${height}px"
                title="${date}: ${value} завдань"
              ></div>
            </div>

            <span class="progress-chart-label">${label}</span>
          </div>
        `;
      }).join("")}
    </div>
  `;
}


// ==========================================
// ПЕРЕМИКАННЯ 7 / 30 ДНІВ
// ==========================================

document.querySelectorAll(".progress-period").forEach(button => {
  button.addEventListener("click", () => {
    progressChartPeriod = Number(button.dataset.period);

    document.querySelectorAll(".progress-period").forEach(item => {
      item.classList.remove("active");
    });

    button.classList.add("active");

    loadProgress();
  });
});



// ==========================================
// ПЕРЕМИКАННЯ ВКЛАДОК МАГАЗИНУ ТА ГАРДЕРОБА
// ==========================================

function setupShopTabs() {
  const tabs = document.querySelectorAll(".shop-tab");
  const catalog = document.getElementById("shop-catalog-tab");
  const inventory = document.getElementById("shop-inventory-tab");

  if (!tabs.length || !catalog || !inventory) return;

  tabs.forEach(tab => {
    tab.addEventListener("click", async () => {
      const selectedTab = tab.dataset.shopTab;

      tabs.forEach(button => {
        button.classList.toggle("active", button === tab);
      });

      catalog.hidden = selectedTab !== "catalog";
      inventory.hidden = selectedTab !== "inventory";

      if (selectedTab === "inventory") {
        await loadShopInventory();
      }
    });
  });
}

setupShopTabs();

// ==========================================
// ЩОДЕННІ ЗАВДАННЯ
// ==========================================




async function loadDailyTasks() {
  try {
    const response = await fetch("/api/daily-tasks");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити щоденні завдання.");
    }

    const data = await response.json();

    function updateTask(task, prefix, cardId, unit, remainingText) {
      if (!task) return;

      const count = document.getElementById(`${prefix}-task-count`);
      const percent = document.getElementById(`${prefix}-task-percent`);
      const bar = document.getElementById(`${prefix}-task-bar`);
      const status = document.getElementById(`${prefix}-task-status`);
      const card = document.getElementById(cardId);
      const reward = document.getElementById(`${prefix}-task-reward`);

      const progress = Math.min(task.progress, task.target);
      const percentage = Math.round(progress / task.target * 100);

      if (count) {
        count.textContent = `${progress} / ${task.target} ${unit}`;
      }

      if (percent) {
        percent.textContent = `${percentage}%`;
      }

      if (bar) {
        bar.style.width = `${percentage}%`;
      }

      if (card) {
        card.classList.toggle("is-completed", task.completed);
      }

      if (status) {
        status.textContent = task.completed
          ? "Виконано! Чудова робота! 🎉"
          : `${remainingText} ${task.target - progress}`;
      }

      if (reward) {
        reward.textContent = task.rewardClaimed
          ? "Отримано ✓"
          : "+5 🪙";
      }
    }

    const learnTask = data.tasks.find(task => task.id === "learn_words");
    const quizTask = data.tasks.find(task => task.id === "quiz");
    const reviewTask = data.tasks.find(task => task.id === "review");

    updateTask(
      learnTask,
      "learn",
      "daily-learn-task",
      "слів",
      "Залишилося вивчити"
    );

    updateTask(
      quizTask,
      "quiz",
      "daily-quiz-task",
      "тест",
      "Залишилося пройти"
    );

    updateTask(
  reviewTask,
  "review",
  "daily-review-task",
  "слів",
  "Залишилося повторити"
);
  } catch (error) {
    console.error("Помилка щоденних завдань:", error);
  }
}

loadDailyTasks();



// Завантажуємо завдання під час відкриття сторінки
loadDailyTasks();
