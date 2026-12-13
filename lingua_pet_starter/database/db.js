
const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

const dbPath = path.join(__dirname, "lingua-pet.sqlite");
const db = new Database(dbPath);
db.pragma("foreign_keys = ON");

db.pragma("journal_mode = WAL");

// ==========================================
// НАВЧАЛЬНИЙ СЛОВНИК
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL,
    translation TEXT NOT NULL,
    transcription TEXT,
    part_of_speech TEXT NOT NULL,
    level TEXT NOT NULL CHECK(level IN ('A1', 'A2', 'B1')),
    category TEXT,
    example TEXT,
    example_translation TEXT
  );
`);

// ==========================================
// ЗБЕРЕЖЕНІ СЛОВА КОРИСТУВАЧА
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS saved_words (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    word TEXT NOT NULL COLLATE NOCASE UNIQUE,
    translation TEXT DEFAULT '',
    transcription TEXT DEFAULT '',
    meanings_json TEXT NOT NULL DEFAULT '[]',
    source_urls_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

// ==========================================
// БАЛАНС МОНЕТ КОРИСТУВАЧА
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS coin_balance (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    coins INTEGER NOT NULL DEFAULT 30 CHECK (coins >= 0)
  );

  CREATE TABLE IF NOT EXISTS reward_claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity TEXT NOT NULL,
    completion_key TEXT NOT NULL,
    coins INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(activity, completion_key)
  );
`);

// Створюємо початковий баланс лише для нового гравця.
db.prepare(`
  INSERT OR IGNORE INTO coin_balance (id, coins)
  VALUES (1, 30)
`).run();



// ==========================================
// УЛЮБЛЕНЦІ
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS pets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    price INTEGER NOT NULL CHECK (price >= 0),
    image_path TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS owned_pets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    pet_id INTEGER NOT NULL UNIQUE,
    is_active INTEGER NOT NULL DEFAULT 0,
    acquired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (pet_id) REFERENCES pets(id)
      ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS one_active_pet
  ON owned_pets(is_active)
  WHERE is_active = 1;
`);

// Початкові улюбленці
const insertPets = db.prepare(`
  INSERT OR IGNORE INTO pets
    (slug, name, price, image_path, sort_order)
  VALUES
    (@slug, @name, @price, @imagePath, @sortOrder)
`);

const initialPets = [
  {
    slug: "cat",
    name: "Котик",
    price: 50,
    imagePath: "/images/pets/cat.png",
    sortOrder: 1
  },
  {
    slug: "bunny",
    name: "Кролик",
    price: 80,
    imagePath: "/images/pets/bunny.png",
    sortOrder: 2
  },
  {
    slug: "fox",
    name: "Лисичка",
    price: 110,
    imagePath: "/images/pets/fox.png",
    sortOrder: 3
  }
];

const insertInitialPets = db.transaction((pets) => {
  for (const pet of pets) {
    insertPets.run(pet);
  }
});

insertInitialPets(initialPets);

// ==========================================
// ПОЧАТКОВИЙ КАТАЛОГ МАГАЗИНУ
// ==========================================

const initialShopItems = [
  // ГОЛОВНІ УБОРИ
  {
    slug: "flower-crown",
    name: "Квітковий вінок",
    category: "hats",
    price: 15,
    image_path: "/images/shop/flower-crown.png",
    sort_order: 1
  },
  {
    slug: "blue-cap",
    name: "Блакитна кепка",
    category: "hats",
    price: 20,
    image_path: "/images/shop/blue-cap.png",
    sort_order: 2
  },
  {
    slug: "royal-crown",
    name: "Золота корона",
    category: "hats",
    price: 35,
    image_path: "/images/shop/royal-crown.png",
    sort_order: 3
  },
  {
    slug: "pink-bow",
    name: "Рожевий бантик",
    category: "hats",
    price: 15,
    image_path: "/images/shop/pink_bow.png",
    sort_order: 4
  },

  // ПРИКРАСИ НА ШИЮ
  {
    slug: "red-scarf",
    name: "Червоний шарфик",
    category: "necklaces",
    price: 15,
    image_path: "/images/shop/red-scarf.png",
    sort_order: 1
  },
  {
    slug: "gold-pendant",
    name: "Золотий кулон",
    category: "necklaces",
    price: 25,
    image_path: "/images/shop/gold-pendant.png",
    sort_order: 2
  },
  {
    slug: "blue-bow",
    name: "Блакитний бантик",
    category: "necklaces",
    price: 20,
    image_path: "/images/shop/blue-bow.png",
    sort_order: 3
  },

  // ОКУЛЯРИ
  {
    slug: "round-glasses",
    name: "Круглі окуляри",
    category: "glasses",
    price: 20,
    image_path: "/images/shop/round-glasses.png",
    sort_order: 1
  },
  {
    slug: "heart-glasses",
    name: "Окуляри-сердечка",
    category: "glasses",
    price: 25,
    image_path: "/images/shop/heart-glasses.png",
    sort_order: 2
  },
  {
    slug: "star-glasses",
    name: "Зоряні окуляри",
    category: "glasses",
    price: 30,
    image_path: "/images/shop/star-glasses.png",
    sort_order: 3
  },
 {
    slug: "pink-glasses",
    name: "Рожеві окуляри",
    category: "glasses",
    price: 25,
    image_path: "/images/shop/pink_glasses.png",
    sort_order: 4
  },

  // БРАСЛЕТИ
  {
    slug: "rainbow-bracelet",
    name: "Веселковий браслет",
    category: "bracelets",
    price: 10,
    image_path: "/images/shop/rainbow-bracelet.png",
    sort_order: 1
  },
  {
    slug: "gold-bracelet",
    name: "Золотий браслет",
    category: "bracelets",
    price: 20,
    image_path: "/images/shop/gold-bracelet.png",
    sort_order: 2
  },
  {
    slug: "star-bracelet",
    name: "Браслет із зірочкою",
    category: "bracelets",
    price: 15,
    image_path: "/images/shop/star-bracelet.png",
    sort_order: 3
  },

  // ОДЯГ
  {
    slug: "pink-hoodie",
    name: "Рожева кофтинка",
    category: "clothes",
    price: 30,
    image_path: "/images/shop/pink-hoodie.png",
    sort_order: 1
  },
  {
    slug: "blue-overalls",
    name: "Блакитний комбінезон",
    category: "clothes",
    price: 35,
    image_path: "/images/shop/blue-overalls.png",
    sort_order: 2
  },
  {
    slug: "yellow-dress",
    name: "Жовта сукенка",
    category: "clothes",
    price: 40,
    image_path: "/images/shop/yellow-dress.png",
    sort_order: 3
  },
  
  // ВЗУТТЯ
  {
  slug: "red-sneakers",
  name: "Білі кросівки",
  category: "shoes",
  price: 20,
  image_path: "/images/shop/white-sneakers.png",
  sort_order: 1
},
{
  slug: "purple-boots",
  name: "Чорні кросівки",
  category: "shoes",
  price: 25,
  image_path: "/images/shop/black-sneakers.png",
  sort_order: 2
},
{
  slug: "golden-shoes",
  name: "Червоно-білі кросівки",
  category: "shoes",
  price: 35,
  image_path: "/images/shop/red-white-sneakers.png",
  sort_order: 3
}
];

const insertInitialShopItems = db.prepare(`
  INSERT OR IGNORE INTO shop_items
  (slug, name, category, price, image_path, sort_order)
  VALUES (
    @slug,
    @name,
    @category,
    @price,
    @image_path,
    @sort_order
  )
`);

const seedShopItems = db.transaction(() => {
  for (const item of initialShopItems) {
    insertInitialShopItems.run(item);
  }

// Видаляємо взуття з магазинчика
db.prepare(`
  DELETE FROM shop_items
  WHERE slug IN (
    'red-sneakers',
    'purple-boots',
    'golden-shoes'
  )
`).run();
});

seedShopItems();

// Оновлюємо ціни вже наявних улюбленців
db.prepare(`
  UPDATE pets
  SET price = CASE slug
    WHEN 'cat' THEN 50
    WHEN 'bunny' THEN 80
    WHEN 'fox' THEN 110
  END
  WHERE slug IN ('cat', 'bunny', 'fox')
`).run();

// ==========================================
// ТОВАРИ МАГАЗИНУ
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS shop_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL CHECK (
      category IN (
        'hats',
        'necklaces',
        'glasses',
        'bracelets',
        'clothes',
        'shoes'
      )
    ),
    price INTEGER NOT NULL CHECK (price >= 0),
    image_path TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS shop_items_category
  ON shop_items(category, sort_order);

  CREATE TABLE IF NOT EXISTS owned_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL UNIQUE,
    acquired_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES shop_items(id)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS pet_equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owned_pet_id INTEGER NOT NULL,
    item_id INTEGER NOT NULL,
    slot TEXT NOT NULL,
    equipped_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE (owned_pet_id, slot),

    FOREIGN KEY (owned_pet_id) REFERENCES owned_pets(id)
      ON DELETE CASCADE,

    FOREIGN KEY (item_id) REFERENCES owned_items(item_id)
      ON DELETE CASCADE
  );
`);

// ==========================================
// ПОЧАТКОВІ 20 НАВЧАЛЬНИХ СЛІВ
// ==========================================

const count = db.prepare(
  "SELECT COUNT(*) AS count FROM words"
).get().count;

if (count === 0) {
  const seedPath = path.join(__dirname, "seed-words.json");
  const words = JSON.parse(fs.readFileSync(seedPath, "utf8"));

  const insert = db.prepare(`
    INSERT INTO words
    (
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

  const insertMany = db.transaction((items) => {
    for (const item of items) {
      insert.run(item);
    }
  });

  insertMany(words);
}


// ==========================================
// СТАТИСТИКА НАВЧАННЯ
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS learning_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity TEXT NOT NULL,
    completion_key TEXT NOT NULL,

    correct_answers INTEGER NOT NULL DEFAULT 0
      CHECK (correct_answers >= 0),

    incorrect_answers INTEGER NOT NULL DEFAULT 0
      CHECK (incorrect_answers >= 0),

    total_questions INTEGER NOT NULL DEFAULT 0
      CHECK (total_questions >= 0),

    level TEXT
      CHECK (level IS NULL OR level IN ('A1', 'A2', 'B1')),

    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    UNIQUE(activity, completion_key)
  );

  CREATE INDEX IF NOT EXISTS learning_sessions_date
  ON learning_sessions(created_at);

  CREATE INDEX IF NOT EXISTS learning_sessions_activity
  ON learning_sessions(activity);

  CREATE TABLE IF NOT EXISTS site_time_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_key TEXT NOT NULL UNIQUE,

    started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    total_seconds INTEGER NOT NULL DEFAULT 0
      CHECK (total_seconds >= 0),

    active_seconds INTEGER NOT NULL DEFAULT 0
      CHECK (active_seconds >= 0)
  );

  CREATE INDEX IF NOT EXISTS site_time_sessions_started
  ON site_time_sessions(started_at);
`);
// ==========================================
// СИСТЕМА ДОСВІДУ (XP)
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS player_experience (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    total_xp INTEGER NOT NULL DEFAULT 0
      CHECK (total_xp >= 0)
  );

  CREATE TABLE IF NOT EXISTS xp_claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    activity TEXT NOT NULL,
    completion_key TEXT NOT NULL,
    xp INTEGER NOT NULL CHECK (xp >= 0),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(activity, completion_key)
  );
`);

db.prepare(`
  INSERT OR IGNORE INTO player_experience (id, total_xp)
  VALUES (1, 0)
`).run();
// ==========================================
// ВИВЧЕНІ СЛОВА КОРИСТУВАЧА
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS learned_words (
    word_id INTEGER PRIMARY KEY,
    learned_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (word_id) REFERENCES words(id)
      ON DELETE CASCADE
  );
`);
// ==========================================
// ЩОДЕННІ ЗАВДАННЯ
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS daily_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_date TEXT NOT NULL,
    task_id TEXT NOT NULL,
    progress INTEGER NOT NULL DEFAULT 0,
    target INTEGER NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    reward_claimed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    UNIQUE(task_date, task_id)
  );
`);

module.exports = db;
