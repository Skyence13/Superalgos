// ===== SHOPPING LIST =====
const Shopping = {
    items: [],

    init() {
        this.setDefaultDates()
        this.bindEvents()
        this.load()
    },

    setDefaultDates() {
        const fromEl = document.getElementById('shop-from')
        const toEl = document.getElementById('shop-to')
        if (!fromEl.value) {
            const today = new Date()
            fromEl.value = this.dateStr(today)
            const to = new Date(today)
            to.setDate(to.getDate() + 7)
            toEl.value = this.dateStr(to)
        }
    },

    bindEvents() {
        document.getElementById('shop-refresh-btn').addEventListener('click', () => this.load())
        document.getElementById('shop-uncheck-all-btn').addEventListener('click', () => this.uncheckAll())
    },

    dateStr(date) {
        return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
    },

    async load() {
        const from = document.getElementById('shop-from').value
        const to = document.getElementById('shop-to').value
        const container = document.getElementById('shopping-list')
        container.innerHTML = '<p class="shopping-empty">Loading...</p>'

        try {
            const res = await fetch(`/api/shopping?from=${from}&to=${to}`)
            const data = await res.json()
            this.items = data.items || []
            this.render()
        } catch (e) {
            container.innerHTML = '<p class="shopping-empty">Failed to load shopping list.</p>'
        }
    },

    render() {
        const container = document.getElementById('shopping-list')
        container.innerHTML = ''

        if (this.items.length === 0) {
            container.innerHTML = '<p class="shopping-empty">No ingredients found for this date range.</p>'
            return
        }

        for (const item of this.items) {
            const el = document.createElement('div')
            el.className = 'shopping-item' + (item.checked ? ' checked' : '')
            el.dataset.key = item.key

            const qtyStr = item.quantity !== null
                ? `${item.quantity}${item.unit ? ' ' + item.unit : ''}`
                : (item.unit || '')

            el.innerHTML = `
                <input type="checkbox" ${item.checked ? 'checked' : ''} aria-label="${item.ingredient_name}">
                <span class="shopping-item-name">${escHtml(item.ingredient_name)}</span>
                ${qtyStr ? `<span class="shopping-item-qty">${escHtml(qtyStr)}</span>` : ''}
            `

            el.querySelector('input[type="checkbox"]').addEventListener('change', async (e) => {
                const checked = e.target.checked
                el.classList.toggle('checked', checked)

                // Update item state locally
                const found = this.items.find(i => i.key === item.key)
                if (found) found.checked = checked

                try {
                    await fetch('/api/shopping/check', {
                        method: 'POST',
                        headers: {'Content-Type':'application/json'},
                        body: JSON.stringify({ key: item.key, checked })
                    })
                } catch (err) {
                    // Revert on failure
                    e.target.checked = !checked
                    el.classList.toggle('checked', !checked)
                    if (found) found.checked = !checked
                }
            })

            container.appendChild(el)
        }
    },

    async uncheckAll() {
        const checkedItems = this.items.filter(i => i.checked)
        if (checkedItems.length === 0) return

        await Promise.all(checkedItems.map(item =>
            fetch('/api/shopping/check', {
                method: 'POST',
                headers: {'Content-Type':'application/json'},
                body: JSON.stringify({ key: item.key, checked: false })
            })
        ))

        for (const item of this.items) item.checked = false
        this.render()
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Shopping initializes when tab is activated (see app.js)
    // Also auto-init if it's the first tab shown
    const shopPanel = document.getElementById('tab-shopping')
    if (shopPanel.classList.contains('active')) Shopping.init()
})
