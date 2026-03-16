const Database = require('better-sqlite3')
const path = require('path')

const DB_PATH = path.join(__dirname, 'mealplanner.db')

let db

function getDb() {
    if (!db) {
        db = new Database(DB_PATH)
        db.pragma('journal_mode = WAL')
        db.pragma('foreign_keys = ON')
        initSchema()
    }
    return db
}

function initSchema() {
    db.exec(`
        -- User accounts (scaffold only — no auth UI yet)
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Recipes
        CREATE TABLE IF NOT EXISTS recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            name TEXT NOT NULL,
            instructions TEXT,
            servings REAL NOT NULL DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );

        -- Ingredients belonging to a recipe
        CREATE TABLE IF NOT EXISTS recipe_ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
            ingredient_name TEXT NOT NULL,
            quantity REAL,
            unit TEXT
        );

        -- A planned meal on a specific date
        CREATE TABLE IF NOT EXISTS meal_plans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            date TEXT NOT NULL,
            meal_type TEXT NOT NULL,
            recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL,
            custom_name TEXT,
            servings_multiplier REAL DEFAULT 1.0
        );

        -- Custom ingredients for non-recipe meals
        CREATE TABLE IF NOT EXISTS meal_plan_ingredients (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            meal_plan_id INTEGER NOT NULL REFERENCES meal_plans(id) ON DELETE CASCADE,
            ingredient_name TEXT NOT NULL,
            quantity REAL,
            unit TEXT
        );

        -- Tracks which shopping list items have been checked off
        CREATE TABLE IF NOT EXISTS shopping_checks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            ingredient_key TEXT NOT NULL,
            checked INTEGER DEFAULT 0,
            checked_at DATETIME,
            UNIQUE(user_id, ingredient_key)
        );
    `)
}

module.exports = { getDb }
