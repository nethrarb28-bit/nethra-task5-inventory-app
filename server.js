const path = require('path');
const express = require('express');
const itemsRouter = require('./routes/items');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    service: 'Nethra R — Full-Stack Inventory Management System',
    internship: 'YR NOVATECH — Task 5: Full Stack Real-World Application',
    documentation: '/api-docs',
    endpoints: {
      listItems: 'GET /api/items?search=&category=&status=&page=1&limit=5',
      getItem: 'GET /api/items/:id',
      createItem: 'POST /api/items',
      updateItem: 'PUT /api/items/:id',
      deleteItem: 'DELETE /api/items/:id'
    }
  });
});

app.get('/api-docs', (req, res) => {
  res.status(200).json({
    title: 'Inventory Manager Full-Stack API Documentation',
    version: '1.0.0',
    database: 'SQLite (sql.js)',
    model: {
      id: 'integer (primary key, auto-increment)',
      sku: 'string (unique, required)',
      name: 'string (required)',
      category: 'string (required)',
      quantity: 'integer (>= 0)',
      price: 'number (>= 0)',
      status: 'in_stock | low_stock | out_of_stock',
      notes: 'string (optional)',
      created_at: 'ISO timestamp',
      updated_at: 'ISO timestamp'
    },
    routes: [
      { method: 'GET', path: '/api/items', description: 'Paginated, searchable, filterable list of inventory items' },
      { method: 'GET', path: '/api/items/:id', description: 'Retrieve single inventory item by ID' },
      { method: 'POST', path: '/api/items', description: 'Create new inventory item' },
      { method: 'PUT', path: '/api/items/:id', description: 'Update existing inventory item' },
      { method: 'DELETE', path: '/api/items/:id', description: 'Delete inventory item by ID' }
    ]
  });
});

app.use('/api/items', itemsRouter);

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
