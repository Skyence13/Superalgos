const express = require('express')
const path = require('path')
const { getDb } = require('./database')

const app = express()
const PORT = process.env.PORT || 3001

// Initialize database on startup
getDb()

app.use(express.json())
app.use(express.static(path.join(__dirname, 'public')))

// API routes
app.use('/api/recipes', require('./routes/recipes'))
app.use('/api/mealplans', require('./routes/mealplans'))
app.use('/api/shopping', require('./routes/shopping'))

// Serve the SPA for any non-API route
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'))
})

app.listen(PORT, () => {
    console.log(`Meal Planner running on http://localhost:${PORT}`)
})
