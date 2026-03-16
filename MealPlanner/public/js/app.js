// ===== GLOBAL STATE =====
const App = {
    currentDate: new Date(),
    selectedDate: null,
    recipes: [],

    async init() {
        this.setupTabs()
        await this.loadRecipes()
    },

    setupTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'))
                document.querySelectorAll('.tab-panel').forEach(p => {
                    p.classList.remove('active')
                    p.classList.add('hidden')
                })
                btn.classList.add('active')
                const panel = document.getElementById(`tab-${tab}`)
                panel.classList.remove('hidden')
                panel.classList.add('active')

                if (tab === 'shopping') Shopping.init()
                if (tab === 'recipes') RecipeView.render()
            })
        })
    },

    async loadRecipes() {
        try {
            const res = await fetch('/api/recipes')
            App.recipes = await res.json()
        } catch (e) {
            console.error('Failed to load recipes', e)
        }
    }
}

// ===== MODAL HELPERS =====
function openModal(id) {
    document.getElementById(id).classList.remove('hidden')
    document.body.style.overflow = 'hidden'
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden')
    document.body.style.overflow = ''
}

// Close on backdrop click or close buttons
document.addEventListener('click', e => {
    if (e.target.classList.contains('modal-backdrop') || e.target.classList.contains('modal-close')) {
        document.querySelectorAll('.modal:not(.hidden)').forEach(m => {
            m.classList.add('hidden')
        })
        document.body.style.overflow = ''
    }
})

// ===== INGREDIENT ROW BUILDER =====
function buildIngredientRow(ing = {}) {
    const row = document.createElement('div')
    row.className = 'ingredient-row'
    row.innerHTML = `
        <input class="ing-name" type="text" placeholder="Ingredient" value="${ing.ingredient_name || ''}">
        <input class="ing-qty" type="number" placeholder="Qty" value="${ing.quantity || ''}" min="0" step="0.01">
        <input class="ing-unit" type="text" placeholder="Unit" value="${ing.unit || ''}">
        <button class="remove-ing-btn" title="Remove">&#10005;</button>
    `
    row.querySelector('.remove-ing-btn').addEventListener('click', () => row.remove())
    return row
}

function collectIngredients(container) {
    const rows = container.querySelectorAll('.ingredient-row')
    return Array.from(rows).map(row => ({
        ingredient_name: row.querySelector('.ing-name').value.trim(),
        quantity: parseFloat(row.querySelector('.ing-qty').value) || null,
        unit: row.querySelector('.ing-unit').value.trim() || null
    })).filter(i => i.ingredient_name)
}

document.addEventListener('DOMContentLoaded', () => App.init())
