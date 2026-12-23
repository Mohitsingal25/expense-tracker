# Expense Tracker

A full-stack expense tracker built with Node.js, Express, MongoDB, and plain HTML, CSS, and JavaScript.

## Features

- Sign up, sign in, and sign out with hashed passwords and HTTP-only session cookies
- Add, edit, delete, and filter income and expense transactions
- Per-account transaction isolation on every transaction API
- Monthly and all-time balance summaries

## Project layout

- `backend/` — Express API, MongoDB models, and tests
- `frontend/` — browser interface and the two background images used by its styles
- `render.yaml` — Render Blueprint service configuration

## Run locally

Requirements: Node.js 20.19 or newer and a MongoDB database.

1. Clone the repository and enter the backend folder:

   ```sh
   git clone https://github.com/Mohitsingal25/expense-tracker.git
   cd expense-tracker/backend
   ```

2. Install dependencies:

   ```sh
   npm install
   ```

3. Create `backend/.env` with your own database connection string:

   ```dotenv
   MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
   ```

4. Start the server and open <http://localhost:5000>:

   ```sh
   npm start
   ```

The server serves both the API and frontend. Do not open `frontend/index.html` directly.

## Tests

Run `npm test` from `backend/`. The account-isolation integration test requires `MONGO_TEST_URI` to point to a separate, disposable test database; never use a production database for tests.

## Deploy to Render

Connect the repository to Render as a Blueprint and set `MONGO_URI` to your own MongoDB connection string. Render generates `JWT_SECRET` from `render.yaml`. Keep both values private and never commit `.env` files.

This project is suitable as a portfolio/demo application, not as a security-certified financial service. Before using real financial data, use a least-privilege database account, restrict database network access where your hosting plan permits, and rotate any credentials that have been shared.
