const express = require('express');
const router = express.Router();
const { getDb, persistDb, queryAll, queryOne } = require('../db/database');

const ALLOWED_STATUSES = ['in_stock', 'low_stock', 'out_of_stock'];

function computeStatus(quantity, requestedStatus) {
  if (requestedStatus && ALLOWED_STATUSES.includes(requestedStatus)) {
    return requestedStatus;
  }
  if (quantity <= 0) return 'out_of_stock';
  if (quantity <= 5) return 'low_stock';
  return 'in_stock';
}

function validateItem(body, isUpdate = false) {
  const errors = [];

  if (!isUpdate || body.sku !== undefined) {
    if (!body.sku || typeof body.sku !== 'string' || !body.sku.trim()) {
      errors.push('SKU is required and must be a non-empty string.');
    }
  }

  if (!isUpdate || body.name !== undefined) {
    if (!body.name || typeof body.name !== 'string' || !body.name.trim()) {
      errors.push('Item name is required and must be a non-empty string.');
    }
  }

  if (!isUpdate || body.category !== undefined) {
    if (!body.category || typeof body.category !== 'string' || !body.category.trim()) {
      errors.push('Category is required and must be a non-empty string.');
    }
  }

  if (body.quantity !== undefined) {
    const qty = Number(body.quantity);
    if (!Number.isInteger(qty) || qty < 0) {
      errors.push('Quantity must be a non-negative integer.');
    }
  }

  if (body.price !== undefined) {
    const price = Number(body.price);
    if (Number.isNaN(price) || price < 0) {
      errors.push('Price must be a non-negative number.');
    }
  }

  if (body.status !== undefined && body.status !== '' && !ALLOWED_STATUSES.includes(body.status)) {
    errors.push(`Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`);
  }

  return errors;
}

// GET /api/items?search=&category=&status=&page=1&limit=5
router.get('/', async (req, res, next) => {
  try {
    const db = await getDb();
    const search = (req.query.search || '').trim().toLowerCase();
    const category = (req.query.category || '').trim();
    const status = (req.query.status || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 5));

    if (status && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status filter. Allowed: ${ALLOWED_STATUSES.join(', ')}`
      });
    }

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push('(LOWER(name) LIKE ? OR LOWER(sku) LIKE ? OR LOWER(notes) LIKE ?)');
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }

    if (status) {
      conditions.push('status = ?');
      params.push(status);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = queryOne(db, `SELECT COUNT(*) AS total FROM items ${whereClause};`, params);
    const totalItems = countRow ? countRow.total : 0;
    const totalPages = Math.max(1, Math.ceil(totalItems / limit));
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * limit;

    const items = queryAll(
      db,
      `SELECT * FROM items ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?;`,
      [...params, limit, offset]
    );

    const categories = queryAll(db, 'SELECT DISTINCT category FROM items ORDER BY category ASC;').map(
      (r) => r.category
    );

    const summary = queryOne(
      db,
      `SELECT
        COUNT(*) AS totalSkus,
        COALESCE(SUM(quantity), 0) AS totalUnits,
        COALESCE(SUM(quantity * price), 0) AS totalValue,
        SUM(CASE WHEN status = 'low_stock' OR status = 'out_of_stock' THEN 1 ELSE 0 END) AS alertCount
       FROM items;`
    );

    return res.status(200).json({
      success: true,
      data: items,
      pagination: {
        page: safePage,
        limit,
        totalItems,
        totalPages,
        hasPrev: safePage > 1,
        hasNext: safePage < totalPages
      },
      categories,
      summary
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/items/:id
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Item ID must be a positive integer.' });
    }

    const db = await getDb();
    const item = queryOne(db, 'SELECT * FROM items WHERE id = ?;', [id]);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found.' });
    }

    return res.status(200).json({ success: true, data: item });
  } catch (err) {
    next(err);
  }
});

// POST /api/items
router.post('/', async (req, res, next) => {
  try {
    const errors = validateItem(req.body || {}, false);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed.', errors });
    }

    const db = await getDb();
    const sku = req.body.sku.trim().toUpperCase();
    const duplicate = queryOne(db, 'SELECT id FROM items WHERE UPPER(sku) = ?;', [sku]);
    if (duplicate) {
      return res.status(409).json({ success: false, message: `SKU "${sku}" already exists.` });
    }

    const quantity = req.body.quantity !== undefined ? Number(req.body.quantity) : 0;
    const price = req.body.price !== undefined ? Number(req.body.price) : 0;
    const status = computeStatus(quantity, req.body.status);
    const now = new Date().toISOString();

    db.run(
      `INSERT INTO items (sku, name, category, quantity, price, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        sku,
        req.body.name.trim(),
        req.body.category.trim(),
        quantity,
        price,
        status,
        (req.body.notes || '').trim(),
        now,
        now
      ]
    );
    persistDb(db);

    const created = queryOne(db, 'SELECT * FROM items WHERE sku = ?;', [sku]);
    return res.status(201).json({
      success: true,
      message: 'Inventory item created successfully.',
      data: created
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/items/:id
router.put('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Item ID must be a positive integer.' });
    }

    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM items WHERE id = ?;', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Inventory item not found.' });
    }

    const errors = validateItem(req.body || {}, true);
    if (errors.length > 0) {
      return res.status(400).json({ success: false, message: 'Validation failed.', errors });
    }

    const sku = req.body.sku !== undefined ? req.body.sku.trim().toUpperCase() : existing.sku;
    if (sku !== existing.sku) {
      const conflict = queryOne(db, 'SELECT id FROM items WHERE UPPER(sku) = ? AND id != ?;', [sku, id]);
      if (conflict) {
        return res.status(409).json({ success: false, message: `SKU "${sku}" already exists.` });
      }
    }

    const quantity = req.body.quantity !== undefined ? Number(req.body.quantity) : existing.quantity;
    const price = req.body.price !== undefined ? Number(req.body.price) : existing.price;
    const status =
      req.body.status !== undefined
        ? computeStatus(quantity, req.body.status)
        : computeStatus(quantity, null);
    const now = new Date().toISOString();

    db.run(
      `UPDATE items
       SET sku = ?, name = ?, category = ?, quantity = ?, price = ?, status = ?, notes = ?, updated_at = ?
       WHERE id = ?;`,
      [
        sku,
        req.body.name !== undefined ? req.body.name.trim() : existing.name,
        req.body.category !== undefined ? req.body.category.trim() : existing.category,
        quantity,
        price,
        status,
        req.body.notes !== undefined ? req.body.notes.trim() : existing.notes,
        now,
        id
      ]
    );
    persistDb(db);

    const updated = queryOne(db, 'SELECT * FROM items WHERE id = ?;', [id]);
    return res.status(200).json({
      success: true,
      message: 'Inventory item updated successfully.',
      data: updated
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/items/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ success: false, message: 'Item ID must be a positive integer.' });
    }

    const db = await getDb();
    const existing = queryOne(db, 'SELECT * FROM items WHERE id = ?;', [id]);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Inventory item not found.' });
    }

    db.run('DELETE FROM items WHERE id = ?;', [id]);
    persistDb(db);

    return res.status(200).json({
      success: true,
      message: 'Inventory item deleted successfully.',
      deletedId: id
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
