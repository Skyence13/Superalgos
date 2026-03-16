const express = require('express')
const router = express.Router()
const { getDb } = require('../database')

// GET /api/shopping?from=YYYY-MM-DD&to=YYYY-MM-DD
// Returns aggregated ingredient list for all meals in the date range
router.get('/', (req, res) => {
    const db = getDb()
    let { from, to } = req.query

    if (!from) {
        from = new Date().toISOString().slice(0, 10)
    }
    if (!to) {
        const d = new Date()
        d.setDate(d.getDate() + 7)
        to = d.toISOString().slice(0, 10)
    }

    // Fetch recipe-based meal ingredients (scaled by servings_multiplier)
    const recipeIngredients = db.prepare(`
        SELECT
            ri.ingredient_name,
            ri.quantity * mp.servings_multiplier AS quantity,
            ri.unit,
            mp.date
        FROM meal_plans mp
        JOIN recipe_ingredients ri ON ri.recipe_id = mp.recipe_id
        WHERE mp.date >= ? AND mp.date <= ? AND mp.recipe_id IS NOT NULL
    `).all(from, to)

    // Fetch custom meal ingredients
    const customIngredients = db.prepare(`
        SELECT
            mpi.ingredient_name,
            mpi.quantity,
            mpi.unit,
            mp.date
        FROM meal_plans mp
        JOIN meal_plan_ingredients mpi ON mpi.meal_plan_id = mp.id
        WHERE mp.date >= ? AND mp.date <= ? AND mp.recipe_id IS NULL
    `).all(from, to)

    // Aggregate by (ingredient_name lowercase + unit)
    const aggregated = {}
    for (const ing of [...recipeIngredients, ...customIngredients]) {
        const key = `${ing.ingredient_name.toLowerCase().trim()}|${(ing.unit || '').toLowerCase().trim()}`
        if (!aggregated[key]) {
            aggregated[key] = {
                ingredient_name: ing.ingredient_name,
                unit: ing.unit || '',
                total_quantity: 0,
                has_quantity: false
            }
        }
        if (ing.quantity !== null && ing.quantity !== undefined) {
            aggregated[key].total_quantity += ing.quantity
            aggregated[key].has_quantity = true
        }
    }

    // Fetch check states (user_id NULL for now — no auth)
    const checks = db.prepare(
        'SELECT ingredient_key, checked FROM shopping_checks WHERE user_id IS NULL'
    ).all()
    const checkMap = {}
    for (const c of checks) {
        checkMap[c.ingredient_key] = c.checked
    }

    const items = Object.entries(aggregated).map(([key, item]) => ({
        key,
        ingredient_name: item.ingredient_name,
        unit: item.unit,
        quantity: item.has_quantity ? Math.round(item.total_quantity * 100) / 100 : null,
        checked: checkMap[key] === 1
    })).sort((a, b) => a.ingredient_name.localeCompare(b.ingredient_name))

    res.json({ from, to, items })
})

// POST /api/shopping/check — toggle or set check state
router.post('/check', (req, res) => {
    const { key, checked } = req.body
    if (!key) return res.status(400).json({ error: 'key is required' })

    const db = getDb()
    const checkedVal = checked ? 1 : 0
    const checkedAt = checked ? new Date().toISOString() : null

    db.prepare(`
        INSERT INTO shopping_checks (user_id, ingredient_key, checked, checked_at)
        VALUES (NULL, ?, ?, ?)
        ON CONFLICT(user_id, ingredient_key) DO UPDATE SET checked = excluded.checked, checked_at = excluded.checked_at
    `).run(key, checkedVal, checkedAt)

    res.json({ success: true, key, checked: checkedVal === 1 })
})

module.exports = router
