
const state = {
  page: "home",
  search: "",
  level: "",
  partOfSpeech: "",
  letter: "",
  sort: "alphabetical",
  currentPage: 1
};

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
    const stats = await response.json();

    $("#total-words").textContent =
      stats.totalWords.toLocaleString("uk-UA");

  } catch {
    $("#total-words").textContent = "—";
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

async function startQuiz() {
  try {
    quizStart.disabled = true;
    quizStart.textContent = "Завантаження...";

    const level = quizLevel.value;
    const url = level === "all"
      ? "/api/words"
      : `/api/words?level=${level}`;

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Не вдалося завантажити слова");
    }

    const data = await response.json();

    quizWords = Array.isArray(data) ? data : data.words;

    if (!Array.isArray(quizWords) || quizWords.length < 4) {
      throw new Error("Недостатньо слів для тесту");
    }

    quizWords = quizWords
      .filter(word => word.word && word.translation)
      .sort(() => Math.random() - 0.5)
      .slice(0, 10);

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

function finishQuiz() {
  quizArea.hidden = true;
  quizResult.hidden = false;

  quizScore.textContent =
    `Твій результат: ${quizCorrect} із ${quizWords.length} правильних відповідей.`;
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
const writingGameArea = document.querySelector("#writing-game-area");
const writingQuestion = document.querySelector("#writing-question");
const writingAnswer = document.querySelector("#writing-answer");
const writingCheck = document.querySelector("#writing-check");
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

    const response = await fetch("/api/words?page=1&limit=10000");

    if (!response.ok) {
      throw new Error("Не вдалося завантажити слова.");
    }

    const data = await response.json();

    if (!Array.isArray(data.words)) {
      throw new Error("Помилка завантаження словника.");
    }

    writingWords = data.words.filter(
      word => word.word && word.translation
    );

    if (!writingWords.length) {
      throw new Error("У словнику поки немає слів.");
    }

    writingWords = shuffleSpeedWords(writingWords);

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

function checkWritingAnswer() {
  // Якщо відповідь уже перевірена — відкриваємо наступне слово
  if (writingAnswered) {
    writingIndex++;
    showWritingQuestion();
    return;
  }

  const answer = writingAnswer.value.trim().toLowerCase();
  const correct = writingWords[writingIndex].word.trim().toLowerCase();

  if (!answer) {
    writingFeedback.textContent = "Спочатку введи слово.";
    return;
  }

  writingAnswered = true;

  if (answer === correct) {
    writingScore++;

    writingFeedback.textContent = "Правильно! +1 бал 🎉";
    writingFeedback.className = "muted speed-correct";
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

function finishSpeedGame() {
  if (!speedGameActive) return;

  speedGameActive = false;

  clearInterval(speedInterval);
  clearTimeout(speedAnswerTimeout);

  speedGameArea.hidden = true;
  speedResult.hidden = false;
  speedStart.hidden = true;

  speedFinalScore.textContent =
    `Правильних відповідей: ${speedScore} | Неправильних: ${speedWrong}`;

  const oldRecord =
    Number(localStorage.getItem(SPEED_RECORD_KEY)) || 0;

  if (speedScore > oldRecord) {
    localStorage.setItem(SPEED_RECORD_KEY, speedScore);
    speedRecord.textContent = speedScore;
    speedRecordMessage.textContent =
      `Новий особистий рекорд — ${speedScore} балів! 🏆`;
  } else {
    speedRecordMessage.textContent =
      `Твій рекорд: ${oldRecord} балів. Спробуй його перевершити!`;
  }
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

function selectMatchingWord(button, type) {
  if (matchingLocked || button.classList.contains("matched")) return;

  const english = document.getElementById("matching-english");
  const ukrainian = document.getElementById("matching-ukrainian");
  const feedback = document.getElementById("matching-feedback");

  const selected = type === "english"
    ? matchingSelectedEnglish
    : matchingSelectedUkrainian;

  if (selected) {
    selected.classList.remove("selected");
  }

  button.classList.add("selected");

  if (type === "english") {
    matchingSelectedEnglish = button;
  } else {
    matchingSelectedUkrainian = button;
  }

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

    matchingSelectedEnglish = null;
    matchingSelectedUkrainian = null;
    matchingLocked = false;

    if (matchingCorrect === 5) {
      document.getElementById("matching-game").hidden = true;
      document.getElementById("matching-result").hidden = false;
      feedback.textContent = "Усі пари знайдено!";
    }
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

  function showQuestion() {
    const question = story.questions[currentQuestion];

    if (!question) {
      content.innerHTML = `
        <h2>Історію завершено! 🎉</h2>
        <h3>Твій результат: ${score} / ${story.questions.length}</h3>
        <button type="button" class="primary-button" id="story-try-again">
          Пройти ще раз
        </button>
        <button type="button" class="secondary-button" id="story-back-to-list">
          ← До списку історій
        </button>
      `;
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
