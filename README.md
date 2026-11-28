# StockPulse — Full-Stack Inventory Management Application (YR NOVATECH — Task 5)

A complete full-stack CRUD inventory management web application built with **Node.js**, **Express**, **SQLite (`sql.js`)**, and a responsive browser dashboard.

## Architecture Overview
- **Frontend (`public/index.html`)**: Single-page dark-themed dashboard providing real-time inventory metrics, search and multi-filter controls, server-backed pagination, loading indicators, validation/error banners, and full CRUD actions (`Create`, `Read`, `Update`, `Delete`, plus quick `+1`/`-1` stock adjustments).
- **Backend REST API (`server.js` & `routes/items.js`)**: Express REST API exposing `/api/items`, `/api/items/:id`, `/api`, and `/api-docs` with structured JSON error handling, duplicate SKU protection, and automatic stock status classification (`in_stock`, `low_stock`, `out_of_stock`).
- **Database Persistence (`db/database.js`)**: SQLite database managed via `sql.js` (`db/inventory.db` locally, `/tmp/inventory.db` in serverless environments), automatically creating the `items` schema and seeding 10 sample inventory records on first startup.
- **Serverless Entrypoint (`api/index.js` & `vercel.json`)**: Routes `/api/*` and `/api-docs` to the Express app while serving static frontend assets from `public/`.

## Setup & Local Execution Instructions
1. Extract the project folder and open it in Visual Studio Code.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the application server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000` in your browser to interact with the UI, or visit `http://localhost:3000/api-docs` for endpoint documentation.

## API Endpoints
- `GET /api/items?search=&category=&status=&page=1&limit=5` — List items with search, category/status filters, and pagination
- `GET /api/items/:id` — Retrieve a single inventory item
- `POST /api/items` — Create a new inventory item
- `PUT /api/items/:id` — Update an inventory item or adjust stock quantity
- `DELETE /api/items/:id` — Delete an inventory item
- `GET /api-docs` — JSON API specification
