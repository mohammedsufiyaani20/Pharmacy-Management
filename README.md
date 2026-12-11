# PharmaCare DBMS — Pharmacy Management System

A full-stack **Pharmacy Management System** combining a modern **React + Tailwind CSS** interface with a **PHP 8 + MySQL (XAMPP / phpMyAdmin)** backend, plus seamless **Vercel** deployment support.

## Architecture & Tech Stack
- **React Frontend (`src/`, Vite + Tailwind CSS + Lucide Icons):** Modern dashboard with category valuation charts, instant medicine search/filtering, modal CRUD, interactive multi-line prescription dispensing with printable receipts, RBAC user management, and CSV exports.
- **PHP + MySQL Backend (`api/`, `config/db.php`, `database/schema.sql`):**
  - Classic PHP UI at `http://localhost/pms-project/`
  - React UI powered by PHP + MySQL REST API at `http://localhost/pms-project/dist/` (or `npm run dev` on `http://localhost:5173`)
- **Cloud / Vercel Mode (`vercel.json`):** When deployed on Vercel without a local XAMPP MySQL server, the React app automatically switches to a persistent browser-backed interactive store seeded with the exact `pharmacy_db` dataset so every module works live out of the box.

## Running Locally with XAMPP
1. Start **Apache** and **MySQL** in XAMPP (or link this folder to `C:\xampp\htdocs\pms-project`).
2. Open:
   - **React UI (connected to PHP + MySQL):** `http://localhost/pms-project/dist/`
   - **Classic PHP UI:** `http://localhost/pms-project/`
   - **phpMyAdmin:** `http://localhost/phpmyadmin/` (`pharmacy_db`)
3. For React hot-reload development:
   ```bash
   npm install
   npm run dev
   ```

## Deploying to Vercel
1. Push this repository to GitHub.
2. Import the repository in [Vercel](https://vercel.com/new) (auto-detects Vite + `vercel.json`: `npm run build` -> `dist`).
3. Click **Deploy**.

### Default Demo Accounts
- **Admin:** `admin` / `admin123`
- **Pharmacist:** `pharmacist` / `pharma123`
