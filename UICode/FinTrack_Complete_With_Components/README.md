
FinTrack UI - React
===================

This is a modular React frontend for the provided Flask API (FinTrack.py).

Features included (frontend only):
- Login / Signup pages (JWT authentication)
- Dashboard with charts, transactions table, AI suggestions (calls API endpoints)
- Category Management (create, list, set budget)
- Transactions Management (add manually, import CSV/PDF upload UI)
- Tax calculation page (manual and Form16 upload UI)
- Reports page (basic export UI)
- Modular components, service wrapper (axios)

How to run:
1. Install node and npm/yarn.
2. Copy the Flask API (FinTrack.py) and run it locally: `python FinTrack.py`
3. From project root, run `npm install` then `npm start` to run dev server.
   (This project uses standard Create-React-App conventions; you can use CRA tools to bootstrap or paste into your own CRA app)

Notes:
- This scaffold provides full UI code and sample images. Some endpoints require the Flask API to be running and accessible.
- File uploads: frontend sends files to /transactions/import and /taxes/calculateusingForm16 endpoints.



Additional UI enhancements added:
- Tailwind-ready config files (tailwind.config.js, postcss.config.js, src/index.css)
- Mock data for offline/demo mode (src/mock/mockData.js)
- Dashboard: improved charts (bar, pie, line), filters, date range
- Transactions: local demo storage and export CSV
- Reports: export buttons

To enable Tailwind locally run:
1. npm install -D tailwindcss postcss autoprefixer
2. npx tailwindcss init -p
3. Ensure `tailwind.config.js` content paths include ./src/**/* and rebuild dev server.
