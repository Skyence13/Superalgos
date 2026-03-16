// ===== RECIPE VIEW =====
const RecipeView = {
    async render() {
        await App.loadRecipes()
        const grid = document.getElementById('recipes-grid')
        grid.innerHTML = ''

        if (App.recipes.length === 0) {
            grid.innerHTML = '<p style="color:var(--text-muted);font-style:italic;padding:1rem">No recipes yet. Add your first one!</p>'
            return
        }

        for (const recipe of App.recipes) {
            const card = document.createElement('div')
            card.className = 'recipe-card'
            card.innerHTML = `
                <h3>${escHtml(recipe.name)}</h3>
                <p class="recipe-meta">${recipe.servings} serving${recipe.servings !== 1 ? 's' : ''} &bull; ${recipe.ingredient_count} ingredient${recipe.ingredient_count !== 1 ? 's' : ''}</p>
            `
            card.addEventListener('click', () => RecipeModal.openView(recipe.id))
            grid.appendChild(card)
        }
    }
}

// ===== RECIPE FORM MODAL =====
const RecipeModal = {
    editingId: null,

    openAdd() {
        this.editingId = null
        document.getElementById('recipe-modal-title').textContent = 'Add Recipe'
        document.getElementById('recipe-name').value = ''
        document.getElementById('recipe-servings').value = 4
        document.getElementById('recipe-instructions').value = ''

        const ingList = document.getElementById('recipe-ingredients-list')
        ingList.innerHTML = ''
        ingList.appendChild(buildIngredientRow())

        openModal('recipe-modal')
    },

    openEdit(recipe) {
        this.editingId = recipe.id
        document.getElementById('recipe-modal-title').textContent = 'Edit Recipe'
        document.getElementById('recipe-name').value = recipe.name
        document.getElementById('recipe-servings').value = recipe.servings
        document.getElementById('recipe-instructions').value = recipe.instructions || ''

        const ingList = document.getElementById('recipe-ingredients-list')
        ingList.innerHTML = ''
        if (recipe.ingredients && recipe.ingredients.length > 0) {
            for (const ing of recipe.ingredients) ingList.appendChild(buildIngredientRow(ing))
        } else {
            ingList.appendChild(buildIngredientRow())
        }

        closeModal('recipe-view-modal')
        openModal('recipe-modal')
    },

    async openView(id) {
        try {
            const res = await fetch(`/api/recipes/${id}`)
            const recipe = await res.json()

            document.getElementById('recipe-view-name').textContent = recipe.name
            document.getElementById('recipe-view-servings').textContent = `Base: ${recipe.servings} serving${recipe.servings !== 1 ? 's' : ''}`

            const tbody = document.getElementById('recipe-view-ingredients')
            if (recipe.ingredients.length === 0) {
                tbody.innerHTML = '<tr><td colspan="3" style="color:var(--text-muted);font-style:italic">No ingredients listed</td></tr>'
            } else {
                tbody.innerHTML = `
                    <tr><th>Ingredient</th><th>Quantity</th><th>Unit</th></tr>
                    ${recipe.ingredients.map(i => `
                        <tr>
                            <td>${escHtml(i.ingredient_name)}</td>
                            <td>${i.quantity !== null ? i.quantity : '-'}</td>
                            <td>${escHtml(i.unit || '-')}</td>
                        </tr>
                    `).join('')}
                `
            }

            const instrEl = document.getElementById('recipe-view-instructions')
            instrEl.textContent = recipe.instructions || 'No instructions provided.'

            document.getElementById('recipe-view-edit-btn').onclick = () => RecipeModal.openEdit(recipe)
            document.getElementById('recipe-view-delete-btn').onclick = async () => {
                if (confirm(`Delete recipe "${recipe.name}"? This cannot be undone.`)) {
                    await fetch(`/api/recipes/${id}`, { method: 'DELETE' })
                    closeModal('recipe-view-modal')
                    await RecipeView.render()
                }
            }

            openModal('recipe-view-modal')
        } catch (e) {
            alert('Failed to load recipe.')
        }
    },

    async save() {
        const name = document.getElementById('recipe-name').value.trim()
        if (!name) { alert('Recipe name is required.'); return }

        const body = {
            name,
            servings: parseFloat(document.getElementById('recipe-servings').value) || 1,
            instructions: document.getElementById('recipe-instructions').value.trim(),
            ingredients: collectIngredients(document.getElementById('recipe-ingredients-list'))
        }

        try {
            if (this.editingId) {
                await fetch(`/api/recipes/${this.editingId}`, {
                    method: 'PUT',
                    headers: {'Content-Type':'application/json'},
                    body: JSON.stringify(body)
                })
            } else {
                await fetch('/api/recipes', {
                    method: 'POST',
                    headers: {'Content-Type':'application/json'},
                    body: JSON.stringify(body)
                })
            }
            closeModal('recipe-modal')
            await App.loadRecipes()
            await RecipeView.render()
        } catch (e) {
            alert('Failed to save recipe.')
        }
    }
}

function escHtml(str) {
    if (!str) return ''
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('add-recipe-btn').addEventListener('click', () => RecipeModal.openAdd())
    document.getElementById('recipe-save-btn').addEventListener('click', () => RecipeModal.save())
    document.getElementById('add-recipe-ingredient-btn').addEventListener('click', () => {
        document.getElementById('recipe-ingredients-list').appendChild(buildIngredientRow())
    })
})
