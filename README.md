# Mini Expense Tracker 💰

A simple full-stack expense tracker app built with **Node.js**, **Express**, **MongoDB Atlas**, and **HTML/CSS/JS**.  
Track your daily expenses easily with a clean and user-friendly interface.

## Features

- Add, edit, and delete expenses
- Categorize expenses by type
- View expense history
- Date-based filtering
- Responsive design

## Project Structure

mini-expense-tracker/
│
├── backend/ # Node.js + Express server
│ ├── .env # Environment variables (ignored in Git)
│ └── ...
│
├── frontend/ # HTML/CSS/JS client
└── README.md



## Setup

1. Clone the repository:

```bash
git clone https://github.com/username/mini-expense-tracker.git
cd mini-expense-tracker/backend


2. Install dependencies:

npm install


3. Create a .env file in backend/ and add:

MONGO_URI=your_mongodb_connection_string
PORT=5000


4. Start the backend server:

node server.js

5. Open frontend/index.html in your browser.

Tech Stack

Backend: Node.js, Express, MongoDB Atlas

Frontend: HTML, CSS, JavaScript

Version Control: Git & GitHub

Notes

.env is ignored and should not be pushed to GitHub.

Use your own MongoDB Atlas connection string for testing.

## Render Deployment

1. Push this repository to GitHub.
2. In Render, create a **Blueprint** and connect this repository.
3. Set `MONGO_URI` to the MongoDB Atlas connection string.
4. Render will generate `JWT_SECRET` and deploy the backend and frontend together.

## Local Development

1. In `backend/`, create `.env` with `MONGO_URI` set to your MongoDB connection string.
2. Run `npm install` and then `npm start` from `backend/`.
3. Open `http://localhost:5000` and create an account.

The app hashes passwords, stores authentication in an HTTP-only cookie, and scopes transactions to the signed-in account. Do not commit `.env` or share database credentials.