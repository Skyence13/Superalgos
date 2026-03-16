// ===== CALENDAR =====
const Calendar = {
    year: new Date().getFullYear(),
    month: new Date().getMonth(), // 0-indexed
    mealDates: new Set(), // dates that have meals (YYYY-MM-DD)
    selectedDate: null,
    editingMealId: null,

    init() {
        this.render()
        this.bindNav()
        this.loadMealDatesForMonth()
        document.getElementById('day-panel-close').addEventListener('click', () => this.closeDayPanel())
        document.getElementById('add-meal-btn').addEventListener('click', () => MealModal.open(this.selectedDate))
    },

    bindNav() {
        document.getElementById('cal-prev').addEventListener('click', () => {
            this.month--
            if (this.month < 0) { this.month = 11; this.year-- }
            this.render()
            this.loadMealDatesForMonth()
        })
        document.getElementById('cal-next').addEventListener('click', () => {
            this.month++
            if (this.month > 11) { this.month = 0; this.year++ }
            this.render()
            this.loadMealDatesForMonth()
        })
    },

    render() {
        const months = ['January','February','March','April','May','June',
                        'July','August','September','October','November','December']
        document.getElementById('cal-month-label').textContent = `${months[this.month]} ${this.year}`

        const grid = document.getElementById('calendar-grid')
        grid.innerHTML = ''

        const firstDay = new Date(this.year, this.month, 1).getDay()
        const daysInMonth = new Date(this.year, this.month + 1, 0).getDate()
        const daysInPrevMonth = new Date(this.year, this.month, 0).getDate()
        const today = new Date()
        const todayStr = this.dateStr(today.getFullYear(), today.getMonth(), today.getDate())

        // Previous month padding
        for (let i = firstDay - 1; i >= 0; i--) {
            const d = daysInPrevMonth - i
            const prevMonth = this.month === 0 ? 11 : this.month - 1
            const prevYear = this.month === 0 ? this.year - 1 : this.year
            grid.appendChild(this.createDayCell(d, prevYear, prevMonth, true))
        }

        // Current month days
        for (let d = 1; d <= daysInMonth; d++) {
            const cell = this.createDayCell(d, this.year, this.month, false)
            const ds = this.dateStr(this.year, this.month, d)
            if (ds === todayStr) cell.classList.add('today')
            if (ds === this.selectedDate) cell.classList.add('selected')
            if (this.mealDates.has(ds)) cell.classList.add('has-meals')
            grid.appendChild(cell)
        }

        // Next month padding to fill 6 rows
        const total = firstDay + daysInMonth
        const remaining = total % 7 === 0 ? 0 : 7 - (total % 7)
        const nextMonth = this.month === 11 ? 0 : this.month + 1
        const nextYear = this.month === 11 ? this.year + 1 : this.year
        for (let d = 1; d <= remaining; d++) {
            grid.appendChild(this.createDayCell(d, nextYear, nextMonth, true))
        }
    },

    createDayCell(day, year, month, otherMonth) {
        const cell = document.createElement('div')
        cell.className = 'cal-day' + (otherMonth ? ' other-month' : '')
        const ds = this.dateStr(year, month, day)
        cell.innerHTML = `<span class="cal-day-num">${day}</span><span class="cal-day-dot"></span>`
        cell.addEventListener('click', () => {
            if (otherMonth) {
                this.year = year
                this.month = month
                this.render()
                this.loadMealDatesForMonth()
            }
            this.selectDate(ds)
        })
        return cell
    },

    dateStr(year, month, day) {
        return `${year}-${String(month + 1).padStart(2,'0')}-${String(day).padStart(2,'0')}`
    },

    selectDate(dateStr) {
        this.selectedDate = dateStr
        this.render()
        this.openDayPanel(dateStr)
    },

    async loadMealDatesForMonth() {
        // Load all dates in the current month that have meals
        const from = this.dateStr(this.year, this.month, 1)
        const lastDay = new Date(this.year, this.month + 1, 0).getDate()
        const to = this.dateStr(this.year, this.month, lastDay)

        try {
            const res = await fetch(`/api/shopping?from=${from}&to=${to}`)
            const data = await res.json()
            // We just need to know which days have meals — re-fetch for individual days
            // For a lightweight approach, load each day check by querying the month range
        } catch (e) {}

        // Simpler: we refresh dot indicators after opening a day panel
    },

    async openDayPanel(dateStr) {
        const panel = document.getElementById('day-panel')
        panel.classList.remove('hidden')

        const label = new Date(dateStr + 'T00:00:00')
        document.getElementById('day-panel-title').textContent = label.toLocaleDateString('en-US', {
            weekday: 'long', month: 'long', day: 'numeric'
        })

        await this.loadDayMeals(dateStr)
    },

    closeDayPanel() {
        document.getElementById('day-panel').classList.add('hidden')
        this.selectedDate = null
        this.render()
    },

    async loadDayMeals(dateStr) {
        const list = document.getElementById('day-meals-list')
        list.innerHTML = '<p class="no-meals-msg">Loading...</p>'

        try {
            const res = await fetch(`/api/mealplans?date=${dateStr}`)
            const meals = await res.json()
            this.renderDayMeals(meals, dateStr)

            // Update dot on calendar
            if (meals.length > 0) this.mealDates.add(dateStr)
            else this.mealDates.delete(dateStr)
            this.render()
        } catch (e) {
            list.innerHTML = '<p class="no-meals-msg">Failed to load meals.</p>'
        }
    },

    renderDayMeals(meals, dateStr) {
        const list = document.getElementById('day-meals-list')
        list.innerHTML = ''

        if (meals.length === 0) {
            list.innerHTML = '<p class="no-meals-msg">No meals planned. Add one below!</p>'
            return
        }

        const groups = { breakfast: [], lunch: [], dinner: [], snack: [] }
        for (const m of meals) {
            if (groups[m.meal_type]) groups[m.meal_type].push(m)
        }

        for (const [type, items] of Object.entries(groups)) {
            if (items.length === 0) continue
            const group = document.createElement('div')
            group.className = 'meal-group'
            group.innerHTML = `<div class="meal-group-title">${type}</div>`

            for (const meal of items) {
                const name = meal.recipe_name || meal.custom_name || 'Unnamed meal'
                const portion = meal.recipe_id
                    ? `${meal.servings_multiplier}x (${Math.round(meal.recipe_base_servings * meal.servings_multiplier * 10) / 10} servings)`
                    : ''

                const item = document.createElement('div')
                item.className = 'meal-item'
                item.innerHTML = `
                    <span class="meal-item-name">${this.escHtml(name)}</span>
                    ${portion ? `<span class="meal-item-portion">${portion}</span>` : ''}
                    <div class="meal-item-actions">
                        <button class="edit-meal-btn" title="Edit" data-id="${meal.id}">&#9998;</button>
                        <button class="delete-meal-btn" title="Delete" data-id="${meal.id}">&#128465;</button>
                    </div>
                `
                item.querySelector('.delete-meal-btn').addEventListener('click', async () => {
                    if (confirm('Remove this meal?')) {
                        await fetch(`/api/mealplans/${meal.id}`, { method: 'DELETE' })
                        await this.loadDayMeals(dateStr)
                    }
                })
                item.querySelector('.edit-meal-btn').addEventListener('click', () => {
                    MealModal.openEdit(meal, dateStr)
                })
                group.appendChild(item)
            }
            list.appendChild(group)
        }
    },

    escHtml(str) {
        return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
    }
}

// ===== MEAL MODAL =====
const MealModal = {
    currentDate: null,
    selectedMealType: null,
    editingMeal: null,

    open(dateStr) {
        this.currentDate = dateStr
        this.editingMeal = null
        this.selectedMealType = null
        document.getElementById('meal-modal-title').textContent = 'Add Meal'
        this.showStep1()
        openModal('meal-modal')
    },

    openEdit(meal, dateStr) {
        this.currentDate = dateStr
        this.editingMeal = meal
        this.selectedMealType = meal.meal_type

        document.getElementById('meal-modal-title').textContent = 'Edit Meal'

        if (meal.recipe_id) {
            this.showStep1()
            // Pre-select meal type
            setTimeout(() => {
                document.querySelectorAll('.meal-type-btn').forEach(b => {
                    b.classList.toggle('selected', b.dataset.type === meal.meal_type)
                })
                this.showStepRecipe(meal)
            }, 0)
        } else {
            this.showStep1()
            setTimeout(() => {
                document.querySelectorAll('.meal-type-btn').forEach(b => {
                    b.classList.toggle('selected', b.dataset.type === meal.meal_type)
                })
                this.showStepCustom(meal)
            }, 0)
        }
        openModal('meal-modal')
    },

    showStep(stepId) {
        ['meal-step-1','meal-step-2','meal-step-recipe','meal-step-custom'].forEach(id => {
            document.getElementById(id).classList.add('hidden')
        })
        document.getElementById(stepId).classList.remove('hidden')
    },

    showStep1() {
        this.showStep('meal-step-1')
        document.querySelectorAll('.meal-type-btn').forEach(btn => {
            btn.classList.remove('selected')
            btn.onclick = () => {
                document.querySelectorAll('.meal-type-btn').forEach(b => b.classList.remove('selected'))
                btn.classList.add('selected')
                this.selectedMealType = btn.dataset.type
                this.showStep('meal-step-2')
            }
        })

        document.getElementById('meal-from-recipe-btn').onclick = () => this.showStepRecipe()
        document.getElementById('meal-custom-btn').onclick = () => this.showStepCustom()
    },

    showStepRecipe(existingMeal = null) {
        this.showStep('meal-step-recipe')
        const select = document.getElementById('meal-recipe-select')
        select.innerHTML = '<option value="">Choose a recipe...</option>'
        for (const r of App.recipes) {
            const opt = document.createElement('option')
            opt.value = r.id
            opt.textContent = r.name
            if (existingMeal && existingMeal.recipe_id == r.id) opt.selected = true
            select.appendChild(opt)
        }

        const multiplier = document.getElementById('meal-multiplier')
        const hintEl = document.getElementById('recipe-serving-hint')
        const portionsRow = document.getElementById('recipe-portions-row')

        multiplier.value = existingMeal ? existingMeal.servings_multiplier : 1

        const updateHint = () => {
            const rId = parseInt(select.value)
            const recipe = App.recipes.find(r => r.id === rId)
            if (recipe) {
                portionsRow.classList.remove('hidden')
                const servings = Math.round(recipe.servings * parseFloat(multiplier.value) * 10) / 10
                hintEl.textContent = `Base: ${recipe.servings} servings → Planned: ${servings} servings`
            } else {
                portionsRow.classList.add('hidden')
                hintEl.textContent = ''
            }
        }

        select.onchange = updateHint
        multiplier.oninput = updateHint
        if (existingMeal) updateHint()

        document.getElementById('meal-recipe-back-btn').onclick = () => this.showStep('meal-step-2')
        document.getElementById('meal-recipe-save-btn').onclick = () => this.saveRecipeMeal()
    },

    showStepCustom(existingMeal = null) {
        this.showStep('meal-step-custom')
        const nameInput = document.getElementById('meal-custom-name')
        nameInput.value = existingMeal ? (existingMeal.custom_name || '') : ''

        const ingList = document.getElementById('custom-ingredients-list')
        ingList.innerHTML = ''
        if (existingMeal && existingMeal.ingredients) {
            for (const ing of existingMeal.ingredients) ingList.appendChild(buildIngredientRow(ing))
        }

        document.getElementById('add-custom-ingredient-btn').onclick = () => {
            ingList.appendChild(buildIngredientRow())
        }

        document.getElementById('meal-custom-back-btn').onclick = () => this.showStep('meal-step-2')
        document.getElementById('meal-custom-save-btn').onclick = () => this.saveCustomMeal()
    },

    async saveRecipeMeal() {
        const recipeId = parseInt(document.getElementById('meal-recipe-select').value)
        if (!recipeId) { alert('Please select a recipe.'); return }
        const multiplier = parseFloat(document.getElementById('meal-multiplier').value) || 1

        const body = {
            date: this.currentDate,
            meal_type: this.selectedMealType,
            recipe_id: recipeId,
            servings_multiplier: multiplier
        }

        try {
            if (this.editingMeal) {
                await fetch(`/api/mealplans/${this.editingMeal.id}`, {
                    method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
                })
            } else {
                await fetch('/api/mealplans', {
                    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
                })
            }
            closeModal('meal-modal')
            await Calendar.loadDayMeals(this.currentDate)
            await App.loadRecipes()
        } catch (e) {
            alert('Failed to save meal.')
        }
    },

    async saveCustomMeal() {
        const name = document.getElementById('meal-custom-name').value.trim()
        if (!name) { alert('Please enter a meal name.'); return }
        const ingredients = collectIngredients(document.getElementById('custom-ingredients-list'))

        const body = {
            date: this.currentDate,
            meal_type: this.selectedMealType,
            custom_name: name,
            ingredients
        }

        try {
            if (this.editingMeal) {
                await fetch(`/api/mealplans/${this.editingMeal.id}`, {
                    method: 'PUT', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
                })
            } else {
                await fetch('/api/mealplans', {
                    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body)
                })
            }
            closeModal('meal-modal')
            await Calendar.loadDayMeals(this.currentDate)
        } catch (e) {
            alert('Failed to save meal.')
        }
    }
}

document.addEventListener('DOMContentLoaded', () => Calendar.init())
