# KAOS

A personal daily workspace for fast-switching between tasks and logging everyday expenses—built to stay lightweight, clutter-free, and instant to use in the browser.

## Core Features (v1)

### 1. Fast-Switch Navigation
- Single-page workspace with instant switching between **Tasks** and **Expenses** (or a side-by-side split view on wider screens).
- Fast input fields so adding a task or expense takes only a few seconds.

### 2. Daily Task Manager
- Add, check off, and delete tasks.
- Quick focus labels (e.g., **Now**, **Today**, **Later**) to keep priorities clear without visual clutter.
- Filter views for **All**, **Active**, and **Completed** tasks.

### 3. Expense Logger
- Log an expense with **Amount (₹)**, **Category** (Food, Travel, Bills, Misc), **Note**, and **Date**.
- Live summary showing **Today's Spend** and **Monthly Total**.
- Ability to delete or clear entries easily.

## Design Direction
- Clean, minimal UI with generous spacing and readable typography.
- Responsive layout that works cleanly on both laptop and mobile screens.
- Calm color palette with clear visual hierarchy.

## Tech Stack
- **HTML5 (`index.html`)** — semantic app structure
- **CSS3 (`style.css`)** — styling, layout, and responsive rules
- **Vanilla JavaScript (`app.js`)** — interactivity, view switching, and state management
- **Storage:** Browser `localStorage` so data persists locally with zero setup or backend

## Project Structure
- `index.html` — main page markup
- `style.css` — styles and theme variables
- `app.js` — task and expense logic plus `localStorage` persistence
- `README.md` — project plan and documentation

## Running Locally
Open `index.html` directly in any modern web browser.
