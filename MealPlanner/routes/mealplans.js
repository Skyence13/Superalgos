const express = require('express')
const router = express.Router()
const { getDb } = require('../database')

// GET /api/mealplans?date=YYYY-MM-DD
router.get('/', (req, res) => {
    const { date } = req.query
    if (!date) return res.status(400).json({ error: 'date query param required' })

    const db = getDb()
    const meals = db.prepare(`
        SELECT mp.*, r.name as recipe_name, r.servings as recipe_base_servings
        FROM meal_plans mp
        LEFT JOIN recipes r ON r.id = mp.recipe_id
        WHERE mp.date = ?
        ORDER BY CASE mp.meal_type
            WHEN 'breakfast' THEN 1
            WHEN 'lunch' THEN 2
            WHEN 'dinner' THEN 3
            WHEN 'snack' THEN 4
            ELSE 5
        END
    `).all(date)

    for (const meal of meals) {
        if (meal.recipe_id) {
            meal.ingredients = db.prepare(`
                SELECT ingredient_name, quantity * ? as quantity, unit
                FROM recipe_ingredients WHERE recipe_id = ?
            `).all(meal.servings_multiplier, meal.recipe_id)
        } else {
            meal.ingredients = db.prepare(
                'SELECT ingredient_name, quantity, unit FROM meal_plan_ingredients WHERE meal_plan_id = ?'
            ).all(meal.id)
        }
    }

    res.json(meals)
})

// POST /api/mealplans — add a meal to a date
router.post('/', (req, res) => {
    const { date, meal_type, recipe_id, custom_name, servings_multiplier, ingredients } = req.body
    if (!date || !meal_type) return res.status(400).json({ error: 'date and meal_type are required' })

    const validTypes = ['breakfast', 'lunch', 'dinner', 'snack']
    if (!validTypes.includes(meal_type)) {
        return res.status(400).json({ error: 'meal_type must be breakfast, lunch, dinner, or snack' })
    }

    const db = getDb()

    const mealId = db.transaction(() => {
        const info = db.prepare(`
            INSERT INTO meal_plans (date, meal_type, recipe_id, custom_name, servings_multiplier)
            VALUES (?, ?, ?, ?, ?)
        `).run(date, meal_type, recipe_id || null, custom_name || null, servings_multiplier || 1.0)

        const id = info.lastInsertRowid

        if (!recipe_id && Array.isArray(ingredients)) {
            const insertIng = db.prepare(
                'INSERT INTO meal_plan_ingredients (meal_plan_id, ingredient_name, quantity, unit) VALUES (?, ?, ?, ?)'
            )
            for (const ing of ingredients) {
                if (ing.ingredient_name) {
                    insertIng.run(id, ing.ingredient_name, ing.quantity || null, ing.unit || null)
                }
            }
        }

        return id
    })()

    const meal = db.prepare(`
        SELECT mp.*, r.name as recipe_name
        FROM meal_plans mp
        LEFT JOIN recipes r ON r.id = mp.recipe_id
        WHERE mp.id = ?
    `).get(mealId)

    if (meal.recipe_id) {
        meal.ingredients = db.prepare(`
            SELECT ingredient_name, quantity * ? as quantity, unit
            FROM recipe_ingredients WHERE recipe_id = ?
        `).all(meal.servings_multiplier, meal.recipe_id)
    } else {
        meal.ingredients = db.prepare(
            'SELECT ingredient_name, quantity, unit FROM meal_plan_ingredients WHERE meal_plan_id = ?'
        ).all(mealId)
    }

    res.status(201).json(meal)
})

// PUT /api/mealplans/:id — update a planned meal
router.put('/:id', (req, res) => {
    const { meal_type, recipe_id, custom_name, servings_multiplier, ingredients } = req.body
    const db = getDb()

    const meal = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(req.params.id)
    if (!meal) return res.status(404).json({ error: 'Meal plan not found' })

    db.transaction(() => {
        db.prepare(`
            UPDATE meal_plans SET meal_type = ?, recipe_id = ?, custom_name = ?, servings_multiplier = ?
            WHERE id = ?
        `).run(
            meal_type || meal.meal_type,
            recipe_id !== undefined ? recipe_id : meal.recipe_id,
            custom_name !== undefined ? custom_name : meal.custom_name,
            servings_multiplier !== undefined ? servings_multiplier : meal.servings_multiplier,
            req.params.id
        )

        if (!recipe_id && Array.isArray(ingredients)) {
            db.prepare('DELETE FROM meal_plan_ingredients WHERE meal_plan_id = ?').run(req.params.id)
            const insertIng = db.prepare(
                'INSERT INTO meal_plan_ingredients (meal_plan_id, ingredient_name, quantity, unit) VALUES (?, ?, ?, ?)'
            )
            for (const ing of ingredients) {
                if (ing.ingredient_name) {
                    insertIng.run(req.params.id, ing.ingredient_name, ing.quantity || null, ing.unit || null)
                }
            }
        }
    })()

    const updated = db.prepare(`
        SELECT mp.*, r.name as recipe_name
        FROM meal_plans mp
        LEFT JOIN recipes r ON r.id = mp.recipe_id
        WHERE mp.id = ?
    `).get(req.params.id)

    if (updated.recipe_id) {
        updated.ingredients = db.prepare(`
            SELECT ingredient_name, quantity * ? as quantity, unit
            FROM recipe_ingredients WHERE recipe_id = ?
        `).all(updated.servings_multiplier, updated.recipe_id)
    } else {
        updated.ingredients = db.prepare(
            'SELECT ingredient_name, quantity, unit FROM meal_plan_ingredients WHERE meal_plan_id = ?'
        ).all(req.params.id)
    }

    res.json(updated)
})

// DELETE /api/mealplans/:id
router.delete('/:id', (req, res) => {
    const db = getDb()
    const meal = db.prepare('SELECT * FROM meal_plans WHERE id = ?').get(req.params.id)
    if (!meal) return res.status(404).json({ error: 'Meal plan not found' })

    db.prepare('DELETE FROM meal_plans WHERE id = ?').run(req.params.id)
    res.json({ success: true })
})

module.exports = router
