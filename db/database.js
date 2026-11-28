const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const isVercel = Boolean(process.env.VERCEL);
const DB_PATH = isVercel
  ? path.join('/tmp', 'inventory.db')
  : path.join(__dirname, 'inventory.db');

let dbInstance = null;
let initPromise = null;

const SEED_ITEMS = [
  ['SKU-1001', 'ThinkPad X1 Carbon Gen 12', 'Electronics', 14, 1450.00, 'in_stock', 'Enterprise ultrabook laptop for engineering team'],
  ['SKU-1002', 'Dell UltraSharp 27" 4K Monitor', 'Electronics', 6, 520.00, 'low_stock', 'IPS USB-C hub monitor for workstation desks'],
  ['SKU-1003', 'Logitech MX Master 3S Mouse', 'Accessories', 28, 99.00, 'in_stock', 'Wireless ergonomic productivity mouse'],
  ['SKU-1004', 'Keychron K8 Pro Mechanical Keyboard', 'Accessories', 4, 119.00, 'low_stock', 'Hot-swappable wireless mechanical keyboard'],
  ['SKU-1005', 'Herman Miller Aeron Chair', 'Furniture', 9, 1295.00, 'in_stock', 'Ergonomic mesh office task chair'],
  ['SKU-1006', 'Standing Desk Converter 36"', 'Furniture', 0, 240.00, 'out_of_stock', 'Height-adjustable dual-monitor desk riser'],
  ['SKU-1007', 'CalDigit TS4 Thunderbolt 4 Dock', 'Accessories', 11, 399.00, 'in_stock', '18-port connectivity dock for workstations'],
  ['SKU-1008', 'Sony WH-1000XM5 Headphones', 'Audio', 3, 349.00, 'low_stock', 'Active noise-canceling wireless headset'],
  ['SKU-1009', 'A4 Copy Paper Box (5 Reams)', 'Office Supplies', 45, 32.50, 'in_stock', '80 GSM multipurpose printer paper'],
  ['SKU-1010', 'USB-C to HDMI 2.1 Braided Cable', 'Accessories', 0, 22.00, 'out_of_stock', '6ft 4K@120Hz display adapter cable']
];

function persistDb(db) {
  try {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  } catch (err) {
    console.warn('Database persistence warning:', err.message);
  }
}

async function getDb() {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const SQL = await initSqlJs({
      locateFile: (file) => require.resolve(`sql.js/dist/${file}`)
    });

    let db;
    if (fs.existsSync(DB_PATH)) {
      const fileBuffer = fs.readFileSync(DB_PATH);
      db = new SQL.Database(fileBuffer);
    } else {
      db = new SQL.Database();
    }

    db.run(`
      CREATE TABLE IF NOT EXISTS items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sku TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 0,
        price REAL NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'in_stock',
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const countRes = db.exec('SELECT COUNT(*) AS total FROM items;');
    const total = countRes[0]?.values?.[0]?.[0] || 0;

    if (total === 0) {
      const now = new Date().toISOString();
      const stmt = db.prepare(`
        INSERT INTO items (sku, name, category, quantity, price, status, notes, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
      `);
      for (const row of SEED_ITEMS) {
        stmt.run([...row, now, now]);
      }
      stmt.free();
      persistDb(db);
    }

    dbInstance = db;
    return dbInstance;
  })();

  return initPromise;
}

function queryAll(db, sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(db, sql, params = []) {
  const rows = queryAll(db, sql, params);
  return rows[0] || null;
}

module.exports = {
  getDb,
  persistDb,
  queryAll,
  queryOne
};
