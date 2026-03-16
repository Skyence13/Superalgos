const express = require('express')
const router = express.Router()
const { getDb } = require('../database')

// GET /api/recipes — list all recipes (with ingredient count)
router.get('/', (req, res) => {
    const db = getDb()
    const recipes = db.prepare(`
        SELECT r.*, COUNT(ri.id) as ingredient_count
        FROM recipes r
        LEFT JOIN recipe_ingredients ri ON ri.recipe_id = r.id
        GROUP BY r.id
        ORDER BY r.name
    `).all()
    res.json(recipes)
})

// GET /api/recipes/:id — single recipe with ingredients
router.get('/:id', (req, res) => {
    const db = getDb()
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id)
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' })

    recipe.ingredients = db.prepare(
        'SELECT * FROM recipe_ingredients WHERE recipe_id = ? ORDER BY id'
    ).all(req.params.id)

    res.json(recipe)
})

// POST /api/recipes — create recipe with ingredients
router.post('/', (req, res) => {
    const { name, instructions, servings, ingredients } = req.body
    if (!name) return res.status(400).json({ error: 'name is required' })

    const db = getDb()
    const insertRecipe = db.prepare(
        'INSERT INTO recipes (name, instructions, servings) VALUES (?, ?, ?)'
    )
    const insertIngredient = db.prepare(
        'INSERT INTO recipe_ingredients (recipe_id, ingredient_name, quantity, unit) VALUES (?, ?, ?, ?)'
    )

    const result = db.transaction(() => {
        const info = insertRecipe.run(name, instructions || '', servings || 1)
        const recipeId = info.lastInsertRowid
        if (Array.isArray(ingredients)) {
            for (const ing of ingredients) {
                if (ing.ingredient_name) {
                    insertIngredient.run(recipeId, ing.ingredient_name, ing.quantity || null, ing.unit || null)
                }
            }
        }
        return recipeId
    })()

    const created = db.prepare('SELECT * FROM recipes WHERE id = ?').get(result)
    created.ingredients = db.prepare(
        'SELECT * FROM recipe_ingredients WHERE recipe_id = ?'
    ).all(result)

    res.status(201).json(created)
})

// PUT /api/recipes/:id — update recipe and replace ingredients
router.put('/:id', (req, res) => {
    const { name, instructions, servings, ingredients } = req.body
    const db = getDb()

    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id)
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' })

    db.transaction(() => {
        db.prepare(
            'UPDATE recipes SET name = ?, instructions = ?, servings = ? WHERE id = ?'
        ).run(
            name || recipe.name,
            instructions !== undefined ? instructions : recipe.instructions,
            servings || recipe.servings,
            req.params.id
        )

        db.prepare('DELETE FROM recipe_ingredients WHERE recipe_id = ?').run(req.params.id)

        if (Array.isArray(ingredients)) {
            const insertIng = db.prepare(
                'INSERT INTO recipe_ingredients (recipe_id, ingredient_name, quantity, unit) VALUES (?, ?, ?, ?)'
            )
            for (const ing of ingredients) {
                if (ing.ingredient_name) {
                    insertIng.run(req.params.id, ing.ingredient_name, ing.quantity || null, ing.unit || null)
                }
            }
        }
    })()

    const updated = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id)
    updated.ingredients = db.prepare(
        'SELECT * FROM recipe_ingredients WHERE recipe_id = ?'
    ).all(req.params.id)

    res.json(updated)
})

// DELETE /api/recipes/:id
router.delete('/:id', (req, res) => {
    const db = getDb()
    const recipe = db.prepare('SELECT * FROM recipes WHERE id = ?').get(req.params.id)
    if (!recipe) return res.status(404).json({ error: 'Recipe not found' })

    db.prepare('DELETE FROM recipes WHERE id = ?').run(req.params.id)
    res.json({ success: true })
})

module.exports = router
